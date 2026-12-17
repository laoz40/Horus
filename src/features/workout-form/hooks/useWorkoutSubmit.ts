import { useState } from "react";
import type { UseFormReturn } from "react-hook-form";
import { isDefinedError } from "@orpc/client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { createStore, useStore } from "zustand";
import {
	createCheckNewExercisesMutationOptions,
	getUnclassifiedExerciseNames,
	type ExerciseMuscleGroupChoices,
	type MuscleGroupCheckEvent,
} from "@/features/exercise-library/lib/exerciseMuscleGroupPrompt";
import type { WorkoutFormMode } from "@/features/workout-form/components/WorkoutForm";
import type { Workout, WorkoutForSave } from "@/features/workout-form/lib/validateWorkout";
import { parseWorkoutForSave } from "@/features/workout-form/lib/validateWorkout";
import { applyWorkoutHistoryEdit } from "@/features/workout-history/lib/workoutHistoryQuery";
import { authClient } from "@/lib/auth-client";
import { normalizeName } from "@/lib/normalizeName";
import { orpc } from "@/lib/orpc/client";
import { invalidateWorkoutCache } from "@/lib/orpc/mutationCache";
import { showErrorToast, showWorkoutSaveToast } from "@/lib/toastMessages";

interface WorkoutFormMethods {
	getValues: UseFormReturn<Workout>["getValues"];
	setValue: UseFormReturn<Workout>["setValue"];
}

interface UseWorkoutSubmitProps {
	startedAtMs: number;
	mode: WorkoutFormMode;
	methods: WorkoutFormMethods;
}

interface WorkoutSubmitAuth {
	isSignedIn: boolean;
	isAuthPending: boolean;
}

type WorkoutSubmissionState =
	| { kind: "idle" }
	| { kind: "checkingMuscleGroups" }
	| { kind: "selectingMuscleGroups"; names: string[] }
	| { kind: "naming" }
	| { kind: "submitting" };

type WorkoutSubmissionEvent =
	| MuscleGroupCheckEvent
	| { event: "FINISH"; workout: Workout }
	| { event: "CONFIRM_MUSCLE_GROUPS"; choices: ExerciseMuscleGroupChoices }
	| { event: "CANCEL_MUSCLE_GROUPS" }
	| { event: "CANCEL_NAMING" }
	| { event: "SAVE"; workout: Workout }
	| { event: "SAVE_FAILED" };

type WorkoutSubmitEffect =
	| { kind: "checkMuscleGroups"; names: string[] }
	| { kind: "applyMuscleGroups"; choices: ExerciseMuscleGroupChoices }
	| { kind: "saveWorkout"; workout: WorkoutForSave }
	| { kind: "showError"; message: string };

interface WorkoutSubmissionTransition {
	state: WorkoutSubmissionState;
	effect?: WorkoutSubmitEffect;
}

interface WorkoutSubmissionStore {
	state: WorkoutSubmissionState;
	send: (event: WorkoutSubmissionEvent, auth: WorkoutSubmitAuth) => void;
}

function transitionFinish(
	state: WorkoutSubmissionState,
	workout: Workout,
	auth: WorkoutSubmitAuth,
): WorkoutSubmissionTransition | null {
	if (state.kind !== "idle" || auth.isAuthPending) return null;

	if (!auth.isSignedIn) return { state: { kind: "naming" } };

	const names = getUnclassifiedExerciseNames(
		workout.exercises.map(({ global, exerciseId }) => ({ ...global, exerciseId })),
	);

	if (names.length === 0) return { state: { kind: "naming" } };

	return {
		state: { kind: "checkingMuscleGroups" },
		effect: { kind: "checkMuscleGroups", names },
	};
}

function transitionMuscleGroupsChecked(
	state: WorkoutSubmissionState,
	names: string[],
): WorkoutSubmissionTransition | null {
	if (state.kind !== "checkingMuscleGroups") return null;

	if (names.length > 0) return { state: { kind: "selectingMuscleGroups", names } };

	return { state: { kind: "naming" } };
}

function transitionSave(
	state: WorkoutSubmissionState,
	workout: Workout,
	auth: WorkoutSubmitAuth,
	startedAtMs: number,
): WorkoutSubmissionTransition | null {
	if (state.kind !== "naming" || !auth.isSignedIn) return null;

	const durationSeconds = Math.max(0, Math.floor((Date.now() - startedAtMs) / 1000));
	const workoutResult = parseWorkoutForSave(workout, durationSeconds);

	if (!workoutResult.success) {
		const [firstIssue] = workoutResult.error.issues;

		return {
			state: { kind: "idle" },
			effect: { kind: "showError", message: firstIssue?.message ?? "Invalid workout data." },
		};
	}

	return {
		state: { kind: "submitting" },
		effect: { kind: "saveWorkout", workout: workoutResult.data },
	};
}

function transitionToIdle(
	state: WorkoutSubmissionState,
	expectedKind: "selectingMuscleGroups" | "naming" | "submitting",
): WorkoutSubmissionTransition | null {
	if (state.kind !== expectedKind) return null;

	return { state: { kind: "idle" } };
}

function transitionWorkoutSubmission(
	state: WorkoutSubmissionState,
	event: WorkoutSubmissionEvent,
	auth: WorkoutSubmitAuth,
	startedAtMs: number,
): WorkoutSubmissionTransition | null {
	switch (event.event) {
		case "FINISH":
			return transitionFinish(state, event.workout, auth);
		case "MUSCLE_GROUPS_CHECKED":
			return transitionMuscleGroupsChecked(state, event.names);
		case "MUSCLE_GROUP_CHECK_FAILED":
			if (state.kind !== "checkingMuscleGroups") return null;

			return {
				state: { kind: "idle" },
				effect: { kind: "showError", message: "Could not check your exercises. Try again." },
			};
		case "CONFIRM_MUSCLE_GROUPS":
			if (state.kind !== "selectingMuscleGroups") return null;

			return {
				state: { kind: "naming" },
				effect: { kind: "applyMuscleGroups", choices: event.choices },
			};
		case "CANCEL_MUSCLE_GROUPS":
			return transitionToIdle(state, "selectingMuscleGroups");
		case "CANCEL_NAMING":
			return transitionToIdle(state, "naming");
		case "SAVE":
			return transitionSave(state, event.workout, auth, startedAtMs);
		case "SAVE_FAILED":
			return transitionToIdle(state, "submitting");
		default: {
			const exhaustive: never = event;

			return exhaustive;
		}
	}
}

export const useWorkoutSubmit = ({ startedAtMs, mode, methods }: UseWorkoutSubmitProps) => {
	const router = useRouter();
	const queryClient = useQueryClient();
	const { data: session, isPending: isAuthPending } = authClient.useSession();
	const isSignedIn = Boolean(session?.user);

	async function handleSaveSuccess() {
		router.refresh();
		await invalidateWorkoutCache(queryClient);
		router.push("/workouts");
	}

	const checkExercises = useMutation(createCheckNewExercisesMutationOptions(send));

	const createWorkout = useMutation(
		orpc.workouts.create.mutationOptions({
			onSuccess: handleSaveSuccess,
			onError: () => send({ event: "SAVE_FAILED" }),
		}),
	);

	const updateWorkout = useMutation(
		orpc.workouts.update.mutationOptions({
			onMutate: ({ workout, workoutId }) =>
				applyWorkoutHistoryEdit({ queryClient, workoutId, workout }),
			onSuccess: handleSaveSuccess,
			onError: (error, _input, rollback) => {
				rollback?.();
				send({ event: "SAVE_FAILED" });

				if (!isDefinedError(error)) {
					console.error(error);

					return;
				}

				switch (error.code) {
					case "INVALID_INPUT":
					case "DATABASE_ERROR":
						return;
					case "UNAUTHORIZED":
						router.push("/login");

						return;
					case "NOT_FOUND":
						router.push("/workouts");

						return;
					default: {
						const exhaustiveError: never = error;

						return exhaustiveError;
					}
				}
			},
		}),
	);

	function runEffect(effect: WorkoutSubmitEffect) {
		switch (effect.kind) {
			case "checkMuscleGroups":
				checkExercises.mutate(effect.names);

				return;
			case "applyMuscleGroups":
				methods.getValues("exercises").forEach(({ global }, index) => {
					const muscleGroups = effect.choices.get(normalizeName(global.name));

					if (muscleGroups?.length)
						methods.setValue(`exercises.${index}.global.muscleGroups`, muscleGroups);
				});

				return;
			case "saveWorkout": {
				let saveRequest: Promise<{ workout: { name: string } }>;

				if (mode.kind === "create") {
					saveRequest = createWorkout.mutateAsync({ workout: effect.workout });
				} else {
					saveRequest = updateWorkout.mutateAsync({
						workoutId: mode.workoutId,
						workout: effect.workout,
					});
				}

				showWorkoutSaveToast(saveRequest);

				return;
			}

			case "showError":
				showErrorToast(effect.message);

				return;
			default: {
				const exhaustive: never = effect;

				return exhaustive;
			}
		}
	}

	const [store] = useState(function initializeStore() {
		return createStore<WorkoutSubmissionStore>()((set, get) => ({
			state: { kind: "idle" },
			send(event, auth) {
				const next = transitionWorkoutSubmission(get().state, event, auth, startedAtMs);

				if (!next) return;

				set({ state: next.state });

				if (next.effect) runEffect(next.effect);
			},
		}));
	});

	const state = useStore(store, (current) => current.state);

	function send(event: WorkoutSubmissionEvent) {
		store.getState().send(event, { isSignedIn, isAuthPending });
	}

	return {
		state,
		isSignedIn,
		isAuthPending,
		send,
	};
};
