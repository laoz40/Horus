import type { ExerciseMuscleGroupChoices } from "@/features/exercise-library/lib/exerciseMuscleGroupPrompt";
import type { MuscleGroupCategory } from "@/features/exercise-library/lib/muscleGroupCategories";
import type { PickedExercise } from "@/features/exercise-picker/components/MuscleGroupExerciseBrowser";
import {
	DEFAULT_PRESET_SET_COUNT,
	MAX_PRESET_SET_COUNT,
	MIN_PRESET_SET_COUNT,
	type CreatePresetInput,
	type PresetDetail,
} from "@/features/presets/lib/validatePreset";
import { normalizeName } from "@/lib/normalizeName";

export type PresetFormMode = { kind: "create" } | { kind: "edit"; preset: PresetDetail };

export interface PresetExerciseDraft {
	id: string;
	name: string;
	muscleGroups: MuscleGroupCategory[];
	setCount: number;
}

type PresetSubmissionState =
	| { kind: "editing" }
	| { kind: "checkingMuscleGroups"; draft: CreatePresetInput }
	| { kind: "selectingMuscleGroups"; names: string[]; draft: CreatePresetInput }
	| { kind: "submitting" }
	| { kind: "submitted" };

export interface PresetFormState {
	name: string;
	icon: MuscleGroupCategory | null;
	exercises: PresetExerciseDraft[];
	activePickerCardId: string | null;
	submission: PresetSubmissionState;
}

type PresetEditEvent =
	| { event: "SET_NAME"; name: string }
	| { event: "TOGGLE_ICON"; icon: MuscleGroupCategory }
	| { event: "OPEN_PICKER"; cardId: string }
	| { event: "CLOSE_PICKER" }
	| { event: "SELECT_EXERCISE"; cardId: string; exercise: PickedExercise }
	| { event: "ADJUST_SET_COUNT"; cardId: string; change: -1 | 1 }
	| { event: "ADD_EXERCISE" }
	| { event: "REMOVE_EXERCISE"; cardId: string };

export type PresetSubmissionEvent =
	| { event: "SUBMIT" }
	| { event: "MUSCLE_GROUPS_CHECKED"; names: string[] }
	| { event: "MUSCLE_GROUP_CHECK_FAILED" }
	| { event: "CONFIRM_MUSCLE_GROUPS"; choices: ExerciseMuscleGroupChoices }
	| { event: "CANCEL_MUSCLE_GROUPS" }
	| { event: "SAVE_SUCCEEDED" }
	| { event: "SAVE_FAILED" };

export type PresetFormEvent = PresetEditEvent | PresetSubmissionEvent;

const SUBMISSION_EVENTS = {
	SUBMIT: true,
	MUSCLE_GROUPS_CHECKED: true,
	MUSCLE_GROUP_CHECK_FAILED: true,
	CONFIRM_MUSCLE_GROUPS: true,
	CANCEL_MUSCLE_GROUPS: true,
	SAVE_SUCCEEDED: true,
	SAVE_FAILED: true,
} satisfies Record<PresetSubmissionEvent["event"], true>;

export function isPresetSubmissionEvent(event: PresetFormEvent): event is PresetSubmissionEvent {
	return event.event in SUBMISSION_EVENTS;
}

function createPresetExerciseDraft(id: string): PresetExerciseDraft {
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

function applyPresetExerciseSelection(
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

function applySetCountAdjustment(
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

function applyRemovePresetExercise(state: PresetFormState, cardId: string): PresetFormState {
	return {
		...state,
		activePickerCardId: state.activePickerCardId === cardId ? null : state.activePickerCardId,
		exercises: state.exercises.filter((item) => item.id !== cardId),
	};
}

export function applyMuscleGroupChoices<Exercise extends CreatePresetInput["exercises"][number]>(
	exercises: Exercise[],
	choices: ExerciseMuscleGroupChoices,
): Exercise[] {
	if (choices.size === 0) return exercises;

	return exercises.map((exercise) => {
		const muscleGroups = choices.get(normalizeName(exercise.name));

		if (!muscleGroups?.length) return exercise;

		return { ...exercise, muscleGroups };
	});
}

export function transitionPresetEdit(
	state: PresetFormState,
	event: PresetEditEvent,
): PresetFormState {
	switch (event.event) {
		case "SET_NAME":
			return { ...state, name: event.name };
		case "TOGGLE_ICON":
			return { ...state, icon: state.icon === event.icon ? null : event.icon };
		case "OPEN_PICKER":
			return { ...state, activePickerCardId: event.cardId };
		case "CLOSE_PICKER":
			return { ...state, activePickerCardId: null };
		case "SELECT_EXERCISE":
			return applyPresetExerciseSelection(state, event.cardId, event.exercise);
		case "ADJUST_SET_COUNT":
			return applySetCountAdjustment(state, event.cardId, event.change);
		case "ADD_EXERCISE":
			return {
				...state,
				exercises: [...state.exercises, createPresetExerciseDraft(crypto.randomUUID())],
			};
		case "REMOVE_EXERCISE":
			return applyRemovePresetExercise(state, event.cardId);
		default: {
			const exhaustive: never = event;

			return exhaustive;
		}
	}
}
