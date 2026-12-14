import type { MuscleGroupCategory } from "@/features/exercise-library/lib/muscleGroupCategories";
import type { PickedExercise } from "@/features/exercise-picker/components/MuscleGroupExerciseBrowser";
import {
	DEFAULT_PRESET_SET_COUNT,
	MAX_PRESET_SET_COUNT,
	MIN_PRESET_SET_COUNT,
	type PresetDetail,
} from "@/features/presets/lib/validatePreset";

export type PresetFormMode = { kind: "create" } | { kind: "edit"; preset: PresetDetail };

export interface PresetExerciseDraft {
	id: string;
	name: string;
	muscleGroups: MuscleGroupCategory[];
	setCount: number;
}

type PresetSubmissionState = { kind: "editing" } | { kind: "submitting" } | { kind: "submitted" };

export interface PresetFormState {
	name: string;
	icon: MuscleGroupCategory | null;
	exercises: PresetExerciseDraft[];
	activePickerCardId: string | null;
	submission: PresetSubmissionState;
}

export type PresetFormEvent =
	| { event: "SET_NAME"; name: string }
	| { event: "TOGGLE_ICON"; icon: MuscleGroupCategory }
	| { event: "OPEN_PICKER"; cardId: string }
	| { event: "CLOSE_PICKER" }
	| { event: "SELECT_EXERCISE"; cardId: string; exercise: PickedExercise }
	| { event: "ADJUST_SET_COUNT"; cardId: string; change: -1 | 1 }
	| { event: "ADD_EXERCISE" }
	| { event: "REMOVE_EXERCISE"; cardId: string }
	| { event: "SUBMIT" };

export function createPresetExerciseDraft(id: string): PresetExerciseDraft {
	return {
		id,
		name: "",
		muscleGroups: [],
		setCount: DEFAULT_PRESET_SET_COUNT,
	};
}

export function createInitialPresetFormState(mode: PresetFormMode): PresetFormState {
	if (mode.kind === "edit") {
		let exercises = [createPresetExerciseDraft(crypto.randomUUID())];

		if (mode.preset.exercises.length > 0) {
			exercises = mode.preset.exercises.map((exercise) => ({
				id: crypto.randomUUID(),
				name: exercise.name,
				muscleGroups: [...exercise.muscleGroups],
				setCount: exercise.setCount,
			}));
		}

		return {
			name: mode.preset.name,
			icon: mode.preset.icon,
			exercises,
			activePickerCardId: null,
			submission: { kind: "editing" },
		};
	}

	return {
		name: "",
		icon: null,
		exercises: [createPresetExerciseDraft(crypto.randomUUID())],
		activePickerCardId: null,
		submission: { kind: "editing" },
	};
}

function clampSetCount(nextCount: number): number {
	return Math.min(MAX_PRESET_SET_COUNT, Math.max(MIN_PRESET_SET_COUNT, nextCount));
}

export function applyPresetExerciseSelection(
	state: PresetFormState,
	cardId: string,
	exercise: PickedExercise,
): PresetFormState {
	return {
		...state,
		activePickerCardId: null,
		exercises: state.exercises.map((item) => {
			if (item.id !== cardId) return item;

			return {
				...item,
				name: exercise.name,
				muscleGroups: exercise.muscleGroups ?? [],
			};
		}),
	};
}

export function applySetCountAdjustment(
	state: PresetFormState,
	cardId: string,
	change: -1 | 1,
): PresetFormState {
	return {
		...state,
		exercises: state.exercises.map((item) => {
			if (item.id !== cardId) return item;

			return {
				...item,
				setCount: clampSetCount(item.setCount + change),
			};
		}),
	};
}

export function applyRemovePresetExercise(state: PresetFormState, cardId: string): PresetFormState {
	return {
		...state,
		activePickerCardId: state.activePickerCardId === cardId ? null : state.activePickerCardId,
		exercises: state.exercises.filter((item) => item.id !== cardId),
	};
}
