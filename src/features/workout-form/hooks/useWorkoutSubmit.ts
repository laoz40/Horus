import { useRef, useState } from "react";
import type { UseFormReturn } from "react-hook-form";
import { isDefinedError } from "@orpc/client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useExerciseMuscleGroupPrompt } from "@/features/exercise-library/hooks/useExerciseMuscleGroupPrompt";
import type { Workout } from "@/features/workout-form/lib/validateWorkout";
import type { WorkoutFormMode } from "@/features/workout-form/components/WorkoutForm";
import { parseWorkoutForSave } from "@/features/workout-form/lib/validateWorkout";
import { invalidateWorkoutCache } from "@/lib/orpc/mutationCache";
import { applyWorkoutHistoryEdit } from "@/features/workout-history/lib/workoutHistoryQuery";
import { authClient } from "@/lib/auth-client";
import { normalizeName } from "@/lib/normalizeName";
import { orpc } from "@/lib/orpc/client";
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

type WorkoutSubmissionEvent =
	| { event: "FINISH"; workout: Workout }
	| { event: "CANCEL_NAMING" }
	| { event: "SAVE"; workout: Workout };

export const useWorkoutSubmit = ({ startedAtMs, mode, methods }: UseWorkoutSubmitProps) => {
	const router = useRouter();
	const queryClient = useQueryClient();
	const [nameDialogOpen, setNameDialogOpen] = useState(false);
	const muscleGroupPrompt = useExerciseMuscleGroupPrompt();
	const saveInProgress = useRef(false);
	const { data: session, isPending: isAuthPending } = authClient.useSession();
	const isSignedIn = Boolean(session?.user);

	const createWorkout = useMutation(
		orpc.workouts.create.mutationOptions({
			onSuccess: async () => {
				router.refresh();
				await invalidateWorkoutCache(queryClient);
				router.push("/workouts");
			},
		}),
	);

	const updateWorkout = useMutation(
		orpc.workouts.update.mutationOptions({
			onMutate: ({ workout, workoutId }) =>
				applyWorkoutHistoryEdit({ queryClient, workoutId, workout }),
			onSuccess: () => {
				router.refresh();

				return invalidateWorkoutCache(queryClient);
			},
			onError: (error, _input, rollback) => {
				rollback?.();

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

	function saveWorkout(draft: Workout) {
		const durationSeconds = Math.max(0, Math.floor((Date.now() - startedAtMs) / 1000));
		const workoutResult = parseWorkoutForSave(draft, durationSeconds);

		setNameDialogOpen(false);

		if (!workoutResult.success) {
			const [firstIssue] = workoutResult.error.issues;
			showErrorToast(firstIssue?.message ?? "Invalid workout data.");

			return;
		}

		saveInProgress.current = true;
		let saveRequest;

		if (mode.kind === "create") {
			saveRequest = createWorkout.mutateAsync({ workout: workoutResult.data });
		} else {
			saveRequest = updateWorkout.mutateAsync({
				workoutId: mode.workoutId,
				workout: workoutResult.data,
			});
		}

		const trackedRequest = saveRequest.finally(() => {
			saveInProgress.current = false;
		});

		showWorkoutSaveToast(trackedRequest);

		if (mode.kind === "edit") router.push("/workouts");
	}

	function finishWorkout(workout: Workout) {
		if (!isSignedIn) {
			setNameDialogOpen(true);

			return;
		}

		muscleGroupPrompt.send({
			event: "START",
			exercises: workout.exercises.map(({ global, exerciseId }) => ({ ...global, exerciseId })),
			onContinue: (choices) => {
				methods.getValues("exercises").forEach(({ global }, index) => {
					const muscleGroups = choices.get(normalizeName(global.name));

					if (muscleGroups?.length)
						methods.setValue(`exercises.${index}.global.muscleGroups`, muscleGroups);
				});
				setNameDialogOpen(true);
			},
		});
	}

	function send(event: WorkoutSubmissionEvent) {
		if (saveInProgress.current) return;

		switch (event.event) {
			case "FINISH":
				if (!nameDialogOpen && !isAuthPending) finishWorkout(event.workout);

				return;
			case "CANCEL_NAMING":
				setNameDialogOpen(false);

				return;
			case "SAVE":
				if (nameDialogOpen && isSignedIn) saveWorkout(event.workout);

				return;

			default: {
				const exhaustive: never = event;

				return exhaustive;
			}
		}
	}

	return {
		nameDialogOpen,
		isSignedIn,
		isAuthPending,
		muscleGroupPrompt,
		isSubmitting: createWorkout.isPending || updateWorkout.isPending,
		send,
	};
};
