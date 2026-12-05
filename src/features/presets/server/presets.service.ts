import "server-only";

import { Data, Effect } from "effect";
import type { CreatePresetInput } from "@/features/presets/lib/validatePreset";
import { PresetsDb } from "@/features/presets/server/presets.db";
import { ensureExerciseIdsByNormalizedName } from "@/features/exercise-library/server/library.service";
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

function resolvePresetExercises(userId: string, exercises: CreatePresetInput["exercises"]) {
	return Effect.gen(function* () {
		const exerciseIdsByName = yield* ensureExerciseIdsByNormalizedName({
			userId,
			exercises,
		});

		return yield* Effect.forEach(exercises, (exercise) => {
			const exerciseId = exerciseIdsByName.get(normalizeName(exercise.name));

			if (exerciseId === undefined) {
				return Effect.fail(
					new DatabaseError({ cause: new Error("Exercise was not found after the insert") }),
				);
			}

			return Effect.succeed({ exerciseId, setCount: exercise.setCount });
		});
	});
}

export const createPreset = (input: { userId: string; preset: CreatePresetInput }) =>
	withTransaction(
		Effect.gen(function* () {
			const presets = yield* PresetsDb;
			const presetExercises = yield* resolvePresetExercises(input.userId, input.preset.exercises);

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

export const updatePreset = (input: {
	userId: string;
	presetId: string;
	preset: CreatePresetInput;
}) =>
	withTransaction(
		Effect.gen(function* () {
			const presets = yield* PresetsDb;

			const updatedPreset = yield* presets.update({
				presetId: input.presetId,
				userId: input.userId,
				name: input.preset.name.trim(),
				icon: input.preset.icon,
			});

			if (updatedPreset === null) {
				return yield* new PresetNotFoundError();
			}

			const presetExercises = yield* resolvePresetExercises(input.userId, input.preset.exercises);

			yield* presets.deleteExercises(updatedPreset.id);
			yield* presets.insertExercises({
				presetId: updatedPreset.id,
				exercises: presetExercises,
			});

			return updatedPreset;
		}),
	);

export const deletePreset = (input: { presetId: string; userId: string }) =>
	Effect.gen(function* () {
		const presets = yield* PresetsDb;
		const deletedPreset = yield* presets.delete(input);

		if (deletedPreset === null) {
			return yield* new PresetNotFoundError();
		}

		return deletedPreset;
	});
