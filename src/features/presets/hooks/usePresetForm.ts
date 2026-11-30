"use client";

import { useRef, useState } from "react";
import { isDefinedError, type InferClientErrorUnion } from "@orpc/client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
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
import { CreatePresetInputSchema } from "@/features/presets/lib/validatePreset";
import { orpc } from "@/lib/orpc/client";
import { invalidatePresetCache } from "@/lib/orpc/mutationCache";
import { showErrorToast, showPresetSaveToast } from "@/lib/toastMessages";

type PresetSaveError =
	| InferClientErrorUnion<(typeof orpc.presets.create)["call"]>
	| InferClientErrorUnion<(typeof orpc.presets.update)["call"]>;

export function usePresetForm(mode: PresetFormMode) {
	const router = useRouter();
	const queryClient = useQueryClient();
	const saveLocked = useRef(false);

	const [state, setState] = useState<PresetFormState>(() => createInitialPresetFormState(mode));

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

	function submitPreset() {
		if (saveLocked.current || state.submission.kind !== "editing") return;

		const parsed = CreatePresetInputSchema.safeParse({
			name: state.name,
			icon: state.icon,
			exercises: state.exercises.map((exercise) => ({
				name: exercise.name,
				muscleGroups: exercise.muscleGroups,
				setCount: exercise.setCount,
			})),
		});

		if (!parsed.success) {
			const [firstIssue] = parsed.error.issues;
			showErrorToast(firstIssue?.message ?? "Invalid preset data.");

			return;
		}

		saveLocked.current = true;
		setState((current) => ({
			...current,
			activePickerCardId: null,
			submission: { kind: "submitting" },
		}));

		let request: Promise<{ name: string }>;

		if (mode.kind === "edit") {
			request = updatePresetMutation.mutateAsync({ ...parsed.data, id: mode.preset.id });
		} else {
			request = createPresetMutation.mutateAsync(parsed.data);
		}

		void request.catch(() => {
			saveLocked.current = false;
		});

		showPresetSaveToast(request);
	}

	function send(event: PresetFormEvent) {
		if (state.submission.kind !== "editing") return;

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
		isBusy: state.submission.kind !== "editing",
		send,
	};
}
