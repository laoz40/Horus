"use client";

import { useState } from "react";
import { isDefinedError, type InferClientErrorUnion } from "@orpc/client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { createStore, useStore } from "zustand";
import { createCheckNewExercisesMutationOptions } from "@/features/exercise-library/lib/exerciseMuscleGroupPrompt";
import {
	createInitialPresetFormState,
	transitionPresetForm,
	type PresetFormEffect,
	type PresetFormEvent,
	type PresetFormMode,
	type PresetFormState,
} from "@/features/presets/lib/presetFormState";
import type { CreatePresetInput } from "@/features/presets/lib/validatePreset";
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
		createCheckNewExercisesMutationOptions((event) => store.getState().send(event)),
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

	function runEffect(effect: PresetFormEffect) {
		switch (effect.kind) {
			case "checkMuscleGroups":
				checkExercises.mutate(effect.names);

				return;
			case "savePreset":
				savePreset(effect.preset);

				return;
			case "showError":
				showErrorToast(effect.message);

				return;
			default: {
				const exhaustive: never = effect;

				return exhaustive;
			}
		}
	}

	const [store] = useState(() =>
		createStore<PresetFormStore>()((set, get) => ({
			state: createInitialPresetFormState(mode),
			send(event) {
				const transition = transitionPresetForm(get().state, event);

				if (!transition) return;

				set({ state: transition.state });

				if (transition.effect) runEffect(transition.effect);
			},
		})),
	);

	const state = useStore(store, (current) => current.state);
	const isBusy = state.submission.kind !== "editing";

	return {
		state,
		isBusy,
		send: store.getState().send,
	};
}
