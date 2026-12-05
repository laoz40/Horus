import "server-only";

import { Effect } from "effect";
import { withTransaction } from "@/lib/db/sql";
import { recalculateExercisePrHistory } from "@/features/personal-records/server/pr-history.service";
import { ExerciseDb } from "@/features/exercise-library/server/exercises.db";
import { normalizeName } from "@/lib/normalizeName";
import { normalizeMuscleGroups } from "@/features/exercise-library/lib/normalizeMuscleGroups";
import { DatabaseError } from "@/lib/db/database";
import {
	ExerciseNameCollisionError,
	ExerciseNotFoundError,
	requireUnusedExercise,
	requireUserExercise,
} from "@/features/exercise-library/server/library.functions";

interface ExerciseLibraryWriteInput {
	name: string;
	muscleGroups?: string[];
}

interface MergeExerciseLibraryInput {
	sourceId: string;
	targetId: string;
	sourceMuscleGroups?: string[];
}

export const listUserExercises = (userId: string) =>
	Effect.gen(function* () {
		const db = yield* ExerciseDb;

		return yield* db.listUserExercises(userId);
	});

function normalizeExerciseInput(input: ExerciseLibraryWriteInput) {
	return {
		name: input.name.trim(),
		normalizedName: normalizeName(input.name),
		muscleGroups: normalizeMuscleGroups(input.muscleGroups),
	};
}

export const findNewExerciseNames = ({ userId, names }: { userId: string; names: string[] }) =>
	Effect.gen(function* () {
		const namesByNormalizedName = new Map(names.map((name) => [normalizeName(name), name]));
		const db = yield* ExerciseDb;

		const existing = yield* db.findByNormalizedNames({
			userId,
			names: [...namesByNormalizedName.keys()],
		});

		for (const exercise of existing) namesByNormalizedName.delete(exercise.normalizedName);

		return [...namesByNormalizedName.values()];
	});

function insertNewExercises({
	userId,
	exercises,
}: {
	userId: string;
	exercises: ReturnType<typeof normalizeExerciseInput>[];
}) {
	return Effect.gen(function* () {
		const db = yield* ExerciseDb;
		const inserted = yield* db.insertExercises({ userId, exercises });

		const insertedIds = new Map(inserted.map((exercise) => [exercise.normalizedName, exercise.id]));

		const groups = exercises.flatMap((exercise) => {
			const exerciseId = insertedIds.get(exercise.normalizedName);

			if (exerciseId === undefined) return [];

			return exercise.muscleGroups.map((group) => ({ ...group, exerciseId }));
		});

		yield* db.addMuscleGroups(groups);

		return inserted;
	});
}

export const ensureExerciseIdsByNormalizedName = ({
	userId,
	exercises,
}: {
	userId: string;
	exercises: readonly ExerciseLibraryWriteInput[];
}) =>
	Effect.gen(function* () {
		if (exercises.length === 0) return new Map<string, string>();

		const db = yield* ExerciseDb;

		const exercisesByName = new Map(
			exercises
				.toReversed()
				.map(normalizeExerciseInput)
				.map((exercise) => [exercise.normalizedName, exercise]),
		);

		const existing = yield* db.findByNormalizedNames({
			userId,
			names: [...exercisesByName.keys()],
		});

		const exerciseIds = new Map(existing.map((exercise) => [exercise.normalizedName, exercise.id]));

		const missing = [...exercisesByName.values()].filter(
			(exercise) => !exerciseIds.has(exercise.normalizedName),
		);

		if (missing.length === 0) return exerciseIds;

		const inserted = yield* insertNewExercises({ userId, exercises: missing });

		for (const exercise of inserted) exerciseIds.set(exercise.normalizedName, exercise.id);

		if (inserted.length < missing.length) {
			// A concurrent save can create an Exercise between the lookup and the insert.
			const names = missing
				.values()
				.map((exercise) => exercise.normalizedName)
				.filter((name) => !exerciseIds.has(name))
				.toArray();

			const concurrent = yield* db.findByNormalizedNames({ userId, names });

			for (const exercise of concurrent) exerciseIds.set(exercise.normalizedName, exercise.id);
		}

		return exerciseIds;
	});

interface ExerciseNameQuery {
	userId: string;
	normalizedName: string;
	excludingExerciseId?: string;
}

const getUserExercise = (userId: string, exerciseId: string) =>
	Effect.gen(function* () {
		const db = yield* ExerciseDb;

		return yield* requireUserExercise(yield* db.getUserExercise({ userId, exerciseId }));
	});

const validateExerciseNameAvailability = ({
	userId,
	normalizedName,
	excludingExerciseId,
}: ExerciseNameQuery) =>
	Effect.gen(function* () {
		const db = yield* ExerciseDb;

		const [existing] = yield* db.findByNormalizedNames({
			userId,
			names: [normalizedName],
		});

		if (!existing || existing.id === excludingExerciseId) {
			return;
		}

		const existingExercise = yield* getUserExercise(userId, existing.id);

		return yield* new ExerciseNameCollisionError({ existingExercise });
	});

interface CreateExerciseInput {
	userId: string;
	exercise: ExerciseLibraryWriteInput;
}

export const createUserExercise = (input: CreateExerciseInput) =>
	Effect.gen(function* () {
		const exercise = normalizeExerciseInput(input.exercise);

		return yield* withTransaction(
			Effect.gen(function* () {
				const [created] = yield* insertNewExercises({
					userId: input.userId,
					exercises: [exercise],
				});

				if (!created) {
					yield* validateExerciseNameAvailability({
						userId: input.userId,
						normalizedName: exercise.normalizedName,
					});

					return yield* new DatabaseError({
						cause: new Error("Exercise name conflict could not be resolved"),
					});
				}

				const db = yield* ExerciseDb;
				const row = yield* db.getUserExercise({ userId: input.userId, exerciseId: created.id });

				if (!row) {
					return yield* new DatabaseError({ cause: new Error("Created exercise was not found") });
				}

				return row;
			}),
		);
	});

interface UpdateExerciseInput extends CreateExerciseInput {
	exerciseId: string;
}

export const updateUserExercise = (input: UpdateExerciseInput) =>
	Effect.gen(function* () {
		const exercise = normalizeExerciseInput(input.exercise);
		yield* getUserExercise(input.userId, input.exerciseId);
		yield* validateExerciseNameAvailability({
			userId: input.userId,
			normalizedName: exercise.normalizedName,
			excludingExerciseId: input.exerciseId,
		});

		return yield* withTransaction(
			Effect.gen(function* () {
				const db = yield* ExerciseDb;

				const updatedExerciseId = yield* db.updateUserExercise({
					userId: input.userId,
					exerciseId: input.exerciseId,
					name: exercise.name,
					normalizedName: exercise.normalizedName,
				});

				if (updatedExerciseId === null) return yield* new ExerciseNotFoundError();
				yield* replaceMuscleGroupsIfChanged(db, input.exerciseId, exercise.muscleGroups);

				const row = yield* db.getUserExercise({
					userId: input.userId,
					exerciseId: input.exerciseId,
				});

				return yield* requireUserExercise(row);
			}),
		);
	});

function muscleGroupNamesMatch(currentNames: string[], incomingNames: string[]) {
	const currentSorted = currentNames.toSorted();
	const incomingSorted = incomingNames.toSorted();

	return (
		currentSorted.length === incomingSorted.length &&
		currentSorted.every((name, index) => name === incomingSorted[index])
	);
}

function replaceMuscleGroupsIfChanged(
	db: ExerciseDb["Service"],
	exerciseId: string,
	groups: ReturnType<typeof normalizeMuscleGroups>,
) {
	return Effect.gen(function* () {
		const currentNames = yield* db.getMuscleGroupNames(exerciseId);
		const incomingNames = groups.map((group) => group.normalizedName);

		if (muscleGroupNamesMatch(currentNames, incomingNames)) return;

		yield* db.deleteMuscleGroups(exerciseId);
		yield* db.addMuscleGroups(groups.map((group) => ({ ...group, exerciseId })));
	});
}

export const deleteUserExercise = (userId: string, exerciseId: string) =>
	Effect.gen(function* () {
		const exercise = yield* requireUnusedExercise(yield* getUserExercise(userId, exerciseId));
		const db = yield* ExerciseDb;
		yield* db.deleteUserExercise({ userId, exerciseId: exercise.id });

		return { deleted: true as const };
	});

export const mergeUserExercises = (userId: string, input: MergeExerciseLibraryInput) =>
	Effect.gen(function* () {
		const { sourceId, targetId } = input;

		if (sourceId === targetId) {
			const db = yield* ExerciseDb;
			yield* db.getUserExercise({ userId, exerciseId: sourceId });

			return yield* new ExerciseNotFoundError();
		}

		let sourceMuscleGroups: ReturnType<typeof normalizeMuscleGroups> | null = null;

		if (input.sourceMuscleGroups) {
			sourceMuscleGroups = normalizeMuscleGroups(input.sourceMuscleGroups);
		}

		yield* getUserExercise(userId, sourceId);
		yield* getUserExercise(userId, targetId);

		yield* withTransaction(
			Effect.gen(function* () {
				const db = yield* ExerciseDb;

				const [source, target] = yield* Effect.all(
					[
						db.getUserExercise({ userId, exerciseId: sourceId }),
						db.getUserExercise({ userId, exerciseId: targetId }),
					],
					{ concurrency: "unbounded" },
				);

				if (!source || !target) return yield* new ExerciseNotFoundError();

				if (sourceMuscleGroups !== null) {
					yield* replaceMuscleGroupsIfChanged(db, sourceId, sourceMuscleGroups);
				}

				const cutoff = yield* db.findMergeCutoff({ userId, sourceId, targetId });
				yield* db.unionMuscleGroups({ sourceId, targetId });
				yield* db.moveWorkoutExercises({ sourceId, targetId });
				yield* db.movePresetExercises({ sourceId, targetId });
				yield* db.deleteUserExercise({ userId, exerciseId: sourceId });

				if (cutoff) {
					yield* recalculateExercisePrHistory({
						userId,
						exerciseIds: [sourceId, targetId],
						cutoff,
					});
				}
			}),
		);

		const targetExercise = yield* getUserExercise(userId, targetId);

		return { targetExercise };
	});
