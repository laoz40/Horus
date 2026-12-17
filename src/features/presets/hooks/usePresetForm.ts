"use client";

import { useState } from "react";
import { isDefinedError, type InferClientErrorUnion } from "@orpc/client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { createStore, useStore } from "zustand";
import {
	getUnclassifiedExerciseNames,
	type ExerciseMuscleGroupChoices,
} from "@/features/exercise-library/lib/exerciseMuscleGroupPrompt";
import {
	applyMuscleGroupChoices,
	createInitialPresetFormState,
	isPresetSubmissionEvent,
	transitionPresetEdit,
	type PresetFormEvent,
	type PresetFormMode,
	type PresetFormState,
	type PresetSubmissionEvent,
} from "@/features/presets/lib/presetFormState";
import {
	CreatePresetInputSchema,
	type CreatePresetInput,
} from "@/features/presets/lib/validatePreset";
import { orpc } from "@/lib/orpc/client";
import { invalidatePresetCache } from "@/lib/orpc/mutationCache";
import { showErrorToast, showPresetSaveToast } from "@/lib/toastMessages";

type PresetSaveError =
	| InferClientErrorUnion<(typeof orpc.presets.create)["call"]>
	| InferClientErrorUnion<(typeof orpc.presets.update)["call"]>;

interface PresetFormStore {
	state: PresetFormState;
	send: (event: PresetFormEvent) => void;
}

function failMuscleGroupCheck(state: PresetFormState): PresetFormState | null {
	if (state.submission.kind !== "checkingMuscleGroups") return null;

	showErrorToast("Could not check your exercises. Try again.");

	return { ...state, submission: { kind: "editing" } };
}

export function usePresetForm(mode: PresetFormMode) {
	const router = useRouter();
	const queryClient = useQueryClient();

	async function handleSaveSuccess() {
		store.getState().send({ event: "SAVE_SUCCEEDED" });
		await invalidatePresetCache(queryClient);
		router.push("/");
	}

	function handleSaveError(error: PresetSaveError) {
		store.getState().send({ event: "SAVE_FAILED" });

		if (!isDefinedError(error)) {
			console.error(error);

			return;
		}

		switch (error.code) {
			case "UNAUTHORIZED":
				router.push("/login");

				return;
			case "NOT_FOUND":
				void queryClient.invalidateQueries({ queryKey: orpc.presets.key() });

				return;
			case "DATABASE_ERROR":
				return;
			default: {
				const exhaustiveError: never = error;

				return exhaustiveError;
			}
		}
	}

	const checkExercises = useMutation(
		orpc.exercises.findNewExerciseNames.mutationOptions({
			onSuccess: (names) => store.getState().send({ event: "MUSCLE_GROUPS_CHECKED", names }),
			onError: () => store.getState().send({ event: "MUSCLE_GROUP_CHECK_FAILED" }),
		}),
	);

	const createPresetMutation = useMutation(
		orpc.presets.create.mutationOptions({
			onSuccess: handleSaveSuccess,
			onError: handleSaveError,
		}),
	);

	const updatePresetMutation = useMutation(
		orpc.presets.update.mutationOptions({
			onSuccess: handleSaveSuccess,
			onError: handleSaveError,
		}),
	);

	function savePreset(preset: CreatePresetInput) {
		let request: Promise<{ name: string }>;

		if (mode.kind === "edit") {
			request = updatePresetMutation.mutateAsync({ ...preset, id: mode.preset.id });
		} else {
			request = createPresetMutation.mutateAsync(preset);
		}

		showPresetSaveToast(request);
	}

	function submitWithChoices(
		state: PresetFormState,
		draft: CreatePresetInput,
		choices: ExerciseMuscleGroupChoices,
	): PresetFormState {
		const preset = { ...draft, exercises: applyMuscleGroupChoices(draft.exercises, choices) };

		savePreset(preset);

		return {
			...state,
			exercises: applyMuscleGroupChoices(state.exercises, choices),
			activePickerCardId: null,
			submission: { kind: "submitting" },
		};
	}

	function submitPreset(state: PresetFormState): PresetFormState | null {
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

			showErrorToast(firstIssue?.message ?? "Invalid preset data.");

			return null;
		}

		const names = getUnclassifiedExerciseNames(parsed.data.exercises);

		if (names.length === 0) return submitWithChoices(state, parsed.data, new Map());

		checkExercises.mutate({ names });

		return {
			...state,
			activePickerCardId: null,
			submission: { kind: "checkingMuscleGroups", draft: parsed.data },
		};
	}

	function handleMuscleGroupsChecked(
		state: PresetFormState,
		names: string[],
	): PresetFormState | null {
		if (state.submission.kind !== "checkingMuscleGroups") return null;

		if (names.length > 0) {
			return {
				...state,
				submission: {
					kind: "selectingMuscleGroups",
					names,
					draft: state.submission.draft,
				},
			};
		}

		return submitWithChoices(state, state.submission.draft, new Map());
	}

	function handleSubmissionEvent(
		state: PresetFormState,
		event: PresetSubmissionEvent,
	): PresetFormState | null {
		switch (event.event) {
			case "SUBMIT":
				return submitPreset(state);
			case "MUSCLE_GROUPS_CHECKED":
				return handleMuscleGroupsChecked(state, event.names);
			case "MUSCLE_GROUP_CHECK_FAILED":
				return failMuscleGroupCheck(state);
			case "CONFIRM_MUSCLE_GROUPS":
				if (state.submission.kind !== "selectingMuscleGroups") return null;

				return submitWithChoices(state, state.submission.draft, event.choices);
			case "CANCEL_MUSCLE_GROUPS":
				if (state.submission.kind !== "selectingMuscleGroups") return null;

				return { ...state, submission: { kind: "editing" } };
			case "SAVE_SUCCEEDED":
				if (state.submission.kind !== "submitting") return null;

				return { ...state, submission: { kind: "submitted" } };
			case "SAVE_FAILED":
				if (state.submission.kind !== "submitting") return null;

				return { ...state, submission: { kind: "editing" } };
			default: {
				const exhaustive: never = event;

				return exhaustive;
			}
		}
	}

	const [store] = useState(() =>
		createStore<PresetFormStore>()((set, get) => ({
			state: createInitialPresetFormState(mode),
			send(event) {
				const { state } = get();
				let next: PresetFormState | null = null;

				if (isPresetSubmissionEvent(event)) {
					next = handleSubmissionEvent(state, event);
				} else if (state.submission.kind === "editing") {
					next = transitionPresetEdit(state, event);
				}

				if (next) set({ state: next });
			},
		})),
	);

	const state = useStore(store, (current) => current.state);

	return {
		state,
		isBusy: state.submission.kind !== "editing",
		send: store.getState().send,
	};
}
