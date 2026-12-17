import { useState } from "react";
import type { UseFormReturn } from "react-hook-form";
import { isDefinedError } from "@orpc/client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { createStore, useStore } from "zustand";
import {
	getUnclassifiedExerciseNames,
	type ExerciseMuscleGroupChoices,
} from "@/features/exercise-library/lib/exerciseMuscleGroupPrompt";
import type { WorkoutFormMode } from "@/features/workout-form/components/WorkoutForm";
import type { Workout } from "@/features/workout-form/lib/validateWorkout";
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
	| { event: "FINISH"; workout: Workout }
	| { event: "MUSCLE_GROUPS_CHECKED"; names: string[] }
	| { event: "MUSCLE_GROUP_CHECK_FAILED" }
	| { event: "CONFIRM_MUSCLE_GROUPS"; choices: ExerciseMuscleGroupChoices }
	| { event: "CANCEL_MUSCLE_GROUPS" }
	| { event: "CANCEL_NAMING" }
	| { event: "SAVE"; workout: Workout }
	| { event: "SAVE_FAILED" };

interface WorkoutSubmissionStore {
	state: WorkoutSubmissionState;
	send: (event: WorkoutSubmissionEvent, auth: WorkoutSubmitAuth) => void;
}

function returnToIdle(
	state: WorkoutSubmissionState,
	expectedKind: "selectingMuscleGroups" | "naming" | "submitting",
): WorkoutSubmissionState | null {
	if (state.kind !== expectedKind) return null;

	return { kind: "idle" };
}

function handleMuscleGroupsChecked(
	state: WorkoutSubmissionState,
	names: string[],
): WorkoutSubmissionState | null {
	if (state.kind !== "checkingMuscleGroups") return null;

	if (names.length > 0) return { kind: "selectingMuscleGroups", names };

	return { kind: "naming" };
}

function confirmMuscleGroups(
	state: WorkoutSubmissionState,
	choices: ExerciseMuscleGroupChoices,
	methods: WorkoutFormMethods,
): WorkoutSubmissionState | null {
	if (state.kind !== "selectingMuscleGroups") return null;

	methods.getValues("exercises").forEach(({ global }, index) => {
		const muscleGroups = choices.get(normalizeName(global.name));

		if (muscleGroups?.length)
			methods.setValue(`exercises.${index}.global.muscleGroups`, muscleGroups);
	});

	return { kind: "naming" };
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

	const checkExercises = useMutation(
		orpc.exercises.findNewExerciseNames.mutationOptions({
			onSuccess: (names) => send({ event: "MUSCLE_GROUPS_CHECKED", names }),
			onError: () => send({ event: "MUSCLE_GROUP_CHECK_FAILED" }),
		}),
	);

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

	function finishWorkout(
		state: WorkoutSubmissionState,
		workout: Workout,
		auth: WorkoutSubmitAuth,
	): WorkoutSubmissionState | null {
		if (state.kind !== "idle" || auth.isAuthPending) return null;

		if (!auth.isSignedIn) return { kind: "naming" };

		const names = getUnclassifiedExerciseNames(
			workout.exercises.map(({ global, exerciseId }) => ({ ...global, exerciseId })),
		);

		if (names.length === 0) return { kind: "naming" };

		checkExercises.mutate({ names });

		return { kind: "checkingMuscleGroups" };
	}

	function saveWorkout(
		state: WorkoutSubmissionState,
		workout: Workout,
		auth: WorkoutSubmitAuth,
	): WorkoutSubmissionState | null {
		if (state.kind !== "naming" || !auth.isSignedIn) return null;

		const durationSeconds = Math.max(0, Math.floor((Date.now() - startedAtMs) / 1000));
		const workoutResult = parseWorkoutForSave(workout, durationSeconds);

		if (!workoutResult.success) {
			const [firstIssue] = workoutResult.error.issues;

			showErrorToast(firstIssue?.message ?? "Invalid workout data.");

			return { kind: "idle" };
		}

		let saveRequest: Promise<{ workout: { name: string } }>;

		if (mode.kind === "create") {
			saveRequest = createWorkout.mutateAsync({ workout: workoutResult.data });
		} else {
			saveRequest = updateWorkout.mutateAsync({
				workoutId: mode.workoutId,
				workout: workoutResult.data,
			});
		}

		showWorkoutSaveToast(saveRequest);

		return { kind: "submitting" };
	}

	function handleEvent(
		state: WorkoutSubmissionState,
		event: WorkoutSubmissionEvent,
		auth: WorkoutSubmitAuth,
	): WorkoutSubmissionState | null {
		switch (event.event) {
			case "FINISH":
				return finishWorkout(state, event.workout, auth);
			case "MUSCLE_GROUPS_CHECKED":
				return handleMuscleGroupsChecked(state, event.names);
			case "MUSCLE_GROUP_CHECK_FAILED":
				if (state.kind !== "checkingMuscleGroups") return null;

				showErrorToast("Could not check your exercises. Try again.");

				return { kind: "idle" };
			case "CONFIRM_MUSCLE_GROUPS":
				return confirmMuscleGroups(state, event.choices, methods);
			case "CANCEL_MUSCLE_GROUPS":
				return returnToIdle(state, "selectingMuscleGroups");
			case "CANCEL_NAMING":
				return returnToIdle(state, "naming");
			case "SAVE":
				return saveWorkout(state, event.workout, auth);
			case "SAVE_FAILED":
				return returnToIdle(state, "submitting");
			default: {
				const exhaustive: never = event;

				return exhaustive;
			}
		}
	}

	const [store] = useState(function initializeStore() {
		return createStore<WorkoutSubmissionStore>()((set, get) => ({
			state: { kind: "idle" },
			send(event, auth) {
				const next = handleEvent(get().state, event, auth);

				if (next) set({ state: next });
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
