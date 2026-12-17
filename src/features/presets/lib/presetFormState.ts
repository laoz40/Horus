import {
	getUnclassifiedExerciseNames,
	type ExerciseMuscleGroupChoices,
	type MuscleGroupCheckEvent,
} from "@/features/exercise-library/lib/exerciseMuscleGroupPrompt";
import type { MuscleGroupCategory } from "@/features/exercise-library/lib/muscleGroupCategories";
import type { PickedExercise } from "@/features/exercise-picker/components/MuscleGroupExerciseBrowser";
import {
	CreatePresetInputSchema,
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

type PresetSubmissionEvent =
	| MuscleGroupCheckEvent
	| { event: "SUBMIT" }
	| { event: "CONFIRM_MUSCLE_GROUPS"; choices: ExerciseMuscleGroupChoices }
	| { event: "CANCEL_MUSCLE_GROUPS" }
	| { event: "SAVE_SUCCEEDED" }
	| { event: "SAVE_FAILED" };

export type PresetFormEvent = PresetEditEvent | PresetSubmissionEvent;

export type PresetFormEffect =
	| { kind: "checkMuscleGroups"; names: string[] }
	| { kind: "savePreset"; preset: CreatePresetInput }
	| { kind: "showError"; message: string };

interface PresetFormTransition {
	state: PresetFormState;
	effect?: PresetFormEffect;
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

function applyMuscleGroupChoices<Exercise extends CreatePresetInput["exercises"][number]>(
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

function transitionToSave(
	state: PresetFormState,
	draft: CreatePresetInput,
	choices: ExerciseMuscleGroupChoices,
): PresetFormTransition {
	const preset = { ...draft, exercises: applyMuscleGroupChoices(draft.exercises, choices) };

	return {
		state: {
			...state,
			exercises: applyMuscleGroupChoices(state.exercises, choices),
			activePickerCardId: null,
			submission: { kind: "submitting" },
		},
		effect: { kind: "savePreset", preset },
	};
}

function transitionPresetSubmit(state: PresetFormState): PresetFormTransition | null {
	if (state.submission.kind !== "editing") return null;

	const parsed = CreatePresetInputSchema.safeParse({
		name: state.name,
		icon: state.icon,
		exercises: state.exercises.map(({ name, muscleGroups, setCount }) => ({
			name,
			muscleGroups,
			setCount,
		})),
	});

	if (!parsed.success) {
		const [firstIssue] = parsed.error.issues;

		return {
			state,
			effect: { kind: "showError", message: firstIssue?.message ?? "Invalid preset data." },
		};
	}

	const names = getUnclassifiedExerciseNames(parsed.data.exercises);

	if (names.length === 0) return transitionToSave(state, parsed.data, new Map());

	return {
		state: {
			...state,
			activePickerCardId: null,
			submission: { kind: "checkingMuscleGroups", draft: parsed.data },
		},
		effect: { kind: "checkMuscleGroups", names },
	};
}

function transitionPresetMuscleGroupsChecked(
	state: PresetFormState,
	names: string[],
): PresetFormTransition | null {
	if (state.submission.kind !== "checkingMuscleGroups") return null;

	if (names.length > 0) {
		return {
			state: {
				...state,
				submission: {
					kind: "selectingMuscleGroups",
					names,
					draft: state.submission.draft,
				},
			},
		};
	}

	return transitionToSave(state, state.submission.draft, new Map());
}

function transitionPresetSubmissionKind(
	state: PresetFormState,
	expectedKind: "selectingMuscleGroups" | "submitting",
	nextSubmission: { kind: "editing" } | { kind: "submitted" },
): PresetFormTransition | null {
	if (state.submission.kind !== expectedKind) return null;

	return { state: { ...state, submission: nextSubmission } };
}

function transitionPresetEdit(state: PresetFormState, event: PresetEditEvent): PresetFormState {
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

function transitionPresetSubmission(
	state: PresetFormState,
	event: PresetSubmissionEvent,
): PresetFormTransition | null {
	switch (event.event) {
		case "SUBMIT":
			return transitionPresetSubmit(state);
		case "MUSCLE_GROUPS_CHECKED":
			return transitionPresetMuscleGroupsChecked(state, event.names);
		case "MUSCLE_GROUP_CHECK_FAILED":
			if (state.submission.kind !== "checkingMuscleGroups") return null;

			return {
				state: { ...state, submission: { kind: "editing" } },
				effect: { kind: "showError", message: "Could not check your exercises. Try again." },
			};
		case "CONFIRM_MUSCLE_GROUPS":
			if (state.submission.kind !== "selectingMuscleGroups") return null;

			return transitionToSave(state, state.submission.draft, event.choices);
		case "CANCEL_MUSCLE_GROUPS":
			return transitionPresetSubmissionKind(state, "selectingMuscleGroups", { kind: "editing" });
		case "SAVE_SUCCEEDED":
			return transitionPresetSubmissionKind(state, "submitting", { kind: "submitted" });
		case "SAVE_FAILED":
			return transitionPresetSubmissionKind(state, "submitting", { kind: "editing" });
		default: {
			const exhaustive: never = event;

			return exhaustive;
		}
	}
}

const SUBMISSION_EVENT_MAP = {
	SUBMIT: true,
	MUSCLE_GROUPS_CHECKED: true,
	MUSCLE_GROUP_CHECK_FAILED: true,
	CONFIRM_MUSCLE_GROUPS: true,
	CANCEL_MUSCLE_GROUPS: true,
	SAVE_SUCCEEDED: true,
	SAVE_FAILED: true,
} satisfies Record<PresetSubmissionEvent["event"], true>;

function isPresetSubmissionEvent(event: PresetFormEvent): event is PresetSubmissionEvent {
	return event.event in SUBMISSION_EVENT_MAP;
}

export function transitionPresetForm(
	state: PresetFormState,
	event: PresetFormEvent,
): PresetFormTransition | null {
	if (isPresetSubmissionEvent(event)) return transitionPresetSubmission(state, event);

	if (state.submission.kind !== "editing") return null;

	return { state: transitionPresetEdit(state, event) };
}
