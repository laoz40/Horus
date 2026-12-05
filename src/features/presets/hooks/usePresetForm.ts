"use client";

import { useRef, useState } from "react";
import { isDefinedError, type InferClientErrorUnion } from "@orpc/client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import {
	useExerciseMuscleGroupPrompt,
	type ExerciseMuscleGroupChoices,
} from "@/features/exercise-library/hooks/useExerciseMuscleGroupPrompt";
import {
	applyPresetExerciseSelection,
	applyRemovePresetExercise,
	applySetCountAdjustment,
	createInitialPresetFormState,
	createPresetExerciseDraft,
	type PresetFormEvent,
	type PresetFormMode,
	type PresetFormState,
} from "@/features/presets/lib/presetFormState";
import {
	CreatePresetInputSchema,
	type CreatePresetInput,
} from "@/features/presets/lib/validatePreset";
import { normalizeName } from "@/lib/normalizeName";
import { orpc } from "@/lib/orpc/client";
import { invalidatePresetCache } from "@/lib/orpc/mutationCache";
import { showErrorToast, showPresetSaveToast } from "@/lib/toastMessages";

type PresetSaveError =
	| InferClientErrorUnion<(typeof orpc.presets.create)["call"]>
	| InferClientErrorUnion<(typeof orpc.presets.update)["call"]>;

function applyMuscleGroupChoices<Exercise extends CreatePresetInput["exercises"][number]>(
	exercises: Exercise[],
	choices: ExerciseMuscleGroupChoices,
) {
	if (choices.size === 0) return exercises;

	return exercises.map((exercise) => {
		const muscleGroups = choices.get(normalizeName(exercise.name));

		if (!muscleGroups?.length) return exercise;

		return { ...exercise, muscleGroups };
	});
}

export function usePresetForm(mode: PresetFormMode) {
	const router = useRouter();
	const queryClient = useQueryClient();
	const saveLocked = useRef(false);

	const [state, setState] = useState<PresetFormState>(() => createInitialPresetFormState(mode));
	const muscleGroupPrompt = useExerciseMuscleGroupPrompt();
	const isBusy = state.submission.kind !== "editing" || muscleGroupPrompt.state.kind !== "idle";

	async function handleSaveSuccess() {
		setState((current) => ({ ...current, submission: { kind: "submitted" } }));
		await invalidatePresetCache(queryClient);
		router.push("/");
	}

	function handleSaveError(error: PresetSaveError) {
		setState((current) => ({ ...current, submission: { kind: "editing" } }));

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

	function savePreset(draft: CreatePresetInput, choices: ExerciseMuscleGroupChoices) {
		saveLocked.current = true;
		setState((current) => ({
			...current,
			exercises: applyMuscleGroupChoices(current.exercises, choices),
			activePickerCardId: null,
			submission: { kind: "submitting" },
		}));

		const preset = { ...draft, exercises: applyMuscleGroupChoices(draft.exercises, choices) };
		let request: Promise<{ name: string }>;

		if (mode.kind === "edit") {
			request = updatePresetMutation.mutateAsync({ ...preset, id: mode.preset.id });
		} else {
			request = createPresetMutation.mutateAsync(preset);
		}

		void request.catch(() => {
			saveLocked.current = false;
		});

		showPresetSaveToast(request);
	}

	function submitPreset() {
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

			return;
		}

		muscleGroupPrompt.send({
			event: "START",
			exercises: parsed.data.exercises,
			onContinue: (choices) => savePreset(parsed.data, choices),
		});
	}

	function send(event: PresetFormEvent) {
		if (isBusy || saveLocked.current) return;

		switch (event.event) {
			case "SET_NAME":
				setState((current) => ({ ...current, name: event.name }));

				return;
			case "TOGGLE_ICON":
				setState((current) => ({
					...current,
					icon: current.icon === event.icon ? null : event.icon,
				}));

				return;
			case "OPEN_PICKER":
				setState((current) => ({ ...current, activePickerCardId: event.cardId }));

				return;
			case "CLOSE_PICKER":
				setState((current) => ({ ...current, activePickerCardId: null }));

				return;
			case "SELECT_EXERCISE":
				setState((current) => applyPresetExerciseSelection(current, event.cardId, event.exercise));

				return;
			case "ADJUST_SET_COUNT":
				setState((current) => applySetCountAdjustment(current, event.cardId, event.change));

				return;
			case "ADD_EXERCISE":
				setState((current) => ({
					...current,
					exercises: [...current.exercises, createPresetExerciseDraft(crypto.randomUUID())],
				}));

				return;
			case "REMOVE_EXERCISE":
				setState((current) => applyRemovePresetExercise(current, event.cardId));

				return;
			case "SUBMIT":
				submitPreset();

				return;
			default: {
				const exhaustive: never = event;

				return exhaustive;
			}
		}
	}

	return {
		state,
		isBusy,
		muscleGroupPrompt,
		send,
	};
}
