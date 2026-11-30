import "server-only";

import { Data, Effect } from "effect";
import { normalizeMuscleGroups } from "@/features/exercise-library/lib/normalizeMuscleGroups";
import type { CreatePresetInput } from "@/features/presets/lib/validatePreset";
import { PresetsDb } from "@/features/presets/server/presets.db";
import { ensureExerciseIdsByNormalizedName } from "@/features/workout-form/server/workout-form.service";
import { DatabaseError } from "@/lib/db/database";
import { withTransaction } from "@/lib/db/sql";
import { normalizeName } from "@/lib/normalizeName";

class PresetNotFoundError extends Data.TaggedError("NOT_FOUND") {}

export const listPresets = (userId: string) =>
	Effect.gen(function* () {
		const presets = yield* PresetsDb;

		return yield* presets.list(userId);
	});

export const getPresetById = (input: { presetId: string; userId: string }) =>
	Effect.gen(function* () {
		const presets = yield* PresetsDb;
		const preset = yield* presets.getById(input);

		if (preset === null) {
			return yield* new PresetNotFoundError();
		}

		return preset;
	});

export const createPreset = (input: { userId: string; preset: CreatePresetInput }) =>
	Effect.gen(function* () {
		const normalizedExercises = input.preset.exercises.map((exercise) => ({
			name: exercise.name.trim(),
			normalizedName: normalizeName(exercise.name),
			muscleGroups: normalizeMuscleGroups(exercise.muscleGroups),
			setCount: exercise.setCount,
		}));

		return yield* withTransaction(
			Effect.gen(function* () {
				const presets = yield* PresetsDb;

				const exerciseIdsByName = yield* ensureExerciseIdsByNormalizedName({
					userId: input.userId,
					exercises: normalizedExercises,
				});

				const presetExercises = yield* Effect.forEach(normalizedExercises, (exercise) => {
					const exerciseId = exerciseIdsByName.get(exercise.normalizedName);

					if (exerciseId === undefined) {
						return Effect.fail(
							new DatabaseError({ cause: new Error("Exercise was not found after the insert") }),
						);
					}

					return Effect.succeed({ exerciseId, setCount: exercise.setCount });
				});

				const createdPreset = yield* presets.create({
					userId: input.userId,
					name: input.preset.name.trim(),
					icon: input.preset.icon,
				});

				yield* presets.insertExercises({
					presetId: createdPreset.id,
					exercises: presetExercises,
				});

				return createdPreset;
			}),
		);
	});
