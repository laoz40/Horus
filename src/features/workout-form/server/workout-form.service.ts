import "server-only";

import { Effect } from "effect";
import type { WorkoutForSave } from "@/features/workout-form/lib/validateWorkout";
import { withTransaction } from "@/lib/db/sql";
import { normalizeName } from "@/lib/normalizeName";
import {
	WorkoutExerciseDb,
	type ExerciseGlobal,
	type PreparedWorkoutWriteExercise,
} from "@/features/workout-form/server/workout-exercises.db";
import { WorkoutFormDb } from "@/features/workout-form/server/workout-form.db";
import type { WorkoutUpdateInput } from "@/features/workout-form/server/workout-form.db";
import {
	calculateSetPrsFromHistory,
	recalculateExercisePrHistory,
} from "@/features/personal-records/server/pr-history.service";
import { buildPrTotalsByWorkoutId } from "@/features/personal-records/server/pr-history.functions";
import { requireWorkout } from "@/features/workout-view/server/workout-view.functions";
import {
	attachExerciseIdsToWorkout,
	getMissingExercises,
	getWorkoutExerciseChanges,
	buildNewWorkoutPrSets,
	normalizeWorkoutForWrite,
	validateUniqueWorkoutChildIds,
} from "@/features/workout-form/server/workout-form.functions";

type WorkoutSaveInput = {
	userId: string;
	workout: WorkoutForSave;
};

export const findNewExerciseNames = ({ userId, names }: { userId: string; names: string[] }) =>
	Effect.gen(function* () {
		const normalizedNames = new Map(names.map((name) => [normalizeName(name), name]));
		const db = yield* WorkoutExerciseDb;
		const storedExercises = yield* db.find({ userId, names: [...normalizedNames.keys()] });

		for (const exercise of storedExercises) normalizedNames.delete(exercise.normalizedName);

		return [...normalizedNames.values()];
	});

export const ensureExerciseIdsByNormalizedName = (input: {
	userId: string;
	exercises: readonly ExerciseGlobal[];
}) =>
	Effect.gen(function* () {
		if (input.exercises.length === 0) return new Map<string, string>();

		const db = yield* WorkoutExerciseDb;

		let storedExercises = yield* db.find({
			userId: input.userId,
			names: input.exercises.map((exercise) => exercise.normalizedName),
		});

		const missing = getMissingExercises({ exercises: input.exercises, storedExercises });

		if (missing.length > 0) {
			const createdExercises = yield* db.create({ userId: input.userId, exercises: missing });

			storedExercises = [...storedExercises, ...createdExercises];
		}

		return new Map(storedExercises.map((exercise) => [exercise.normalizedName, exercise.id]));
	});

const createMissingExercisesAndAttachIds = (input: {
	userId: string;
	exercises: PreparedWorkoutWriteExercise[];
}) =>
	Effect.gen(function* () {
		if (input.exercises.length === 0) return [];

		const exerciseIdsByName = yield* ensureExerciseIdsByNormalizedName({
			userId: input.userId,
			exercises: input.exercises.map((exercise) => exercise.global),
		});

		return yield* attachExerciseIdsToWorkout({ exercises: input.exercises, exerciseIdsByName });
	});

export const createWorkout = (createInput: WorkoutSaveInput) =>
	Effect.gen(function* () {
		const workout = yield* validateAndNormalizeWorkout(createInput.workout);

		return yield* withTransaction(
			Effect.gen(function* () {
				const workouts = yield* WorkoutFormDb;
				const workoutId = yield* workouts.create({ ...createInput, workout });

				const exercisesWithDatabaseIds = yield* createMissingExercisesAndAttachIds({
					userId: createInput.userId,
					exercises: workout.exercises,
				});

				const newWorkoutSets = buildNewWorkoutPrSets(workoutId, exercisesWithDatabaseIds);

				const prStatuses = yield* calculateSetPrsFromHistory({
					userId: createInput.userId,
					sets: newWorkoutSets,
				});

				const prStatusesBySetId = new Map(prStatuses.map((status) => [status.setId, status]));
				const totalPrSets = buildPrTotalsByWorkoutId(prStatuses).get(workoutId) ?? 0;
				yield* workouts.insertExercises({ workoutId, exercises: exercisesWithDatabaseIds });
				yield* workouts.insertSets({ exercises: exercisesWithDatabaseIds, prStatusesBySetId });
				yield* workouts.updatePrTotal({ workoutId, totalPrSets });

				return workoutId;
			}),
		);
	});

const updateWorkoutAndRecalculatePrs = (updateInput: WorkoutUpdateInput) =>
	withTransaction(
		Effect.gen(function* () {
			const workouts = yield* WorkoutFormDb;

			const workout = yield* workouts.getForUpdate({
				workoutId: updateInput.workoutId,
				userId: updateInput.userId,
			});

			if (!workout) return null;
			const previousExercises = yield* workouts.getExercises(updateInput.workoutId);

			const exercisesWithDatabaseIds = yield* createMissingExercisesAndAttachIds({
				userId: updateInput.userId,
				exercises: updateInput.workout.exercises,
			});

			const { hasExerciseChanges, affectedExerciseIds } = getWorkoutExerciseChanges({
				previous: previousExercises,
				current: exercisesWithDatabaseIds,
			});

			yield* workouts.updateNameAndDuration(updateInput);

			if (!hasExerciseChanges) return workout.id;

			// The replacement write must retain badges for exercises we do not recalculate.
			const prStatusesBySetId = new Map(
				previousExercises.flatMap((exercise) =>
					exercise.sets.map(
						(set) => [set.id, { ...set, setId: set.id, workoutId: workout.id }] as const,
					),
				),
			);

			yield* workouts.deleteExercises(updateInput.workoutId);
			yield* workouts.insertExercises({
				workoutId: updateInput.workoutId,
				exercises: exercisesWithDatabaseIds,
			});
			yield* workouts.insertSets({ exercises: exercisesWithDatabaseIds, prStatusesBySetId });
			yield* recalculateExercisePrHistory({
				userId: updateInput.userId,
				exerciseIds: affectedExerciseIds,
				cutoff: { workoutId: workout.id, createdAt: workout.createdAt },
			});

			return workout.id;
		}),
	);

const validateAndNormalizeWorkout = (workout: WorkoutForSave) =>
	Effect.gen(function* () {
		yield* validateUniqueWorkoutChildIds(workout);

		return normalizeWorkoutForWrite(workout);
	});

export const updateWorkout = (updateInput: WorkoutSaveInput & { workoutId: string }) =>
	Effect.gen(function* () {
		const workout = yield* validateAndNormalizeWorkout(updateInput.workout);
		const workoutId = yield* updateWorkoutAndRecalculatePrs({ ...updateInput, workout });

		return yield* requireWorkout(workoutId);
	});
