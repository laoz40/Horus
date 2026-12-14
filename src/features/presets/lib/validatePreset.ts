import * as z from "zod";
import { MUSCLE_GROUP_CATEGORIES } from "@/features/exercise-library/lib/muscleGroupCategories";
import { MAX_EXERCISE_NAME_LENGTH } from "@/features/exercise-library/lib/exerciseName";

export const MAX_PRESET_NAME_LENGTH = 64;

export const DEFAULT_PRESET_SET_COUNT = 3;

export const MIN_PRESET_SET_COUNT = 1;

export const MAX_PRESET_SET_COUNT = 99;

const MAX_PRESET_EXERCISES = 50;

const PresetIconSchema = z.enum(MUSCLE_GROUP_CATEGORIES);

const PresetExerciseInputSchema = z
	.object({
		name: z
			.string()
			.trim()
			.min(1, "Select an exercise for every card.")
			.min(2, "Please enter a real exercise")
			.max(
				MAX_EXERCISE_NAME_LENGTH,
				`Exercise name must be ${MAX_EXERCISE_NAME_LENGTH} characters or less.`,
			),
		muscleGroups: z.array(z.enum(MUSCLE_GROUP_CATEGORIES)).optional(),
		setCount: z
			.number()
			.int()
			.min(MIN_PRESET_SET_COUNT, "Each exercise needs at least 1 set.")
			.max(MAX_PRESET_SET_COUNT, `Keep sets to ${MAX_PRESET_SET_COUNT} or fewer.`),
	})
	.strict();

export const CreatePresetInputSchema = z
	.object({
		name: z
			.string()
			.trim()
			.min(1, "Enter a preset name.")
			.max(
				MAX_PRESET_NAME_LENGTH,
				`Preset name must be ${MAX_PRESET_NAME_LENGTH} characters or less.`,
			),
		icon: PresetIconSchema.nullable().default(null),
		exercises: z
			.array(PresetExerciseInputSchema)
			.min(1, "Add at least one exercise.")
			.max(MAX_PRESET_EXERCISES, `Keep presets to ${MAX_PRESET_EXERCISES} exercises or fewer.`),
	})
	.strict();

export const UpdatePresetInputSchema = CreatePresetInputSchema.extend({
	id: z.uuid(),
}).strict();

export const PresetListItemSchema = z
	.object({
		id: z.uuid(),
		name: z.string(),
		icon: PresetIconSchema.nullable(),
	})
	.strict();

export const PresetListOutputSchema = z.array(PresetListItemSchema);

const PresetExerciseDetailSchema = z
	.object({
		exerciseId: z.uuid(),
		name: z.string(),
		muscleGroups: z.array(z.enum(MUSCLE_GROUP_CATEGORIES)),
		setCount: z.number().int().min(MIN_PRESET_SET_COUNT).max(MAX_PRESET_SET_COUNT),
	})
	.strict();

export const PresetDetailSchema = PresetListItemSchema.extend({
	exercises: z.array(PresetExerciseDetailSchema),
}).strict();

export type CreatePresetInput = z.infer<typeof CreatePresetInputSchema>;

export type PresetListItem = z.infer<typeof PresetListItemSchema>;

export type PresetDetail = z.infer<typeof PresetDetailSchema>;
