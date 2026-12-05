import { useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import type { MuscleGroupCategory } from "@/features/exercise-library/lib/muscleGroupCategories";
import { normalizeName } from "@/lib/normalizeName";
import { orpc } from "@/lib/orpc/client";
import { showErrorToast } from "@/lib/toastMessages";

export type ExerciseMuscleGroupChoices = ReadonlyMap<string, MuscleGroupCategory[]>;

export type ExerciseMuscleGroupPromptState =
	| { kind: "idle" }
	| { kind: "checking-exercises" }
	| { kind: "selecting-muscle-groups"; names: string[] };

type PromptExercise = { name: string; muscleGroups?: string[]; exerciseId?: string };

type ContinueWithChoices = (choices: ExerciseMuscleGroupChoices) => void;

type PromptEvent =
	| { event: "START"; exercises: PromptExercise[]; onContinue: ContinueWithChoices }
	| { event: "CONFIRM"; choices: ExerciseMuscleGroupChoices }
	| { event: "CANCEL" };

function getUnclassifiedExerciseNames(exercises: PromptExercise[]) {
	const seen = new Set<string>();
	const names: string[] = [];

	for (const { name, exerciseId, muscleGroups } of exercises) {
		const normalizedName = normalizeName(name);

		if (seen.has(normalizedName)) continue;
		seen.add(normalizedName);

		if (!exerciseId && !muscleGroups?.some((group) => group.trim())) names.push(name);
	}

	return names;
}

export function useExerciseMuscleGroupPrompt() {
	const [state, setState] = useState<ExerciseMuscleGroupPromptState>({ kind: "idle" });
	const continuation = useRef<ContinueWithChoices | null>(null);

	function finish(choices?: ExerciseMuscleGroupChoices) {
		const onContinue = continuation.current;
		continuation.current = null;
		setState({ kind: "idle" });

		if (choices) onContinue?.(choices);
	}

	const checkExercises = useMutation({
		mutationFn: (names: string[]) => orpc.exercises.findNewExerciseNames.call({ names }),
		onSuccess: (names) => {
			if (names.length > 0) {
				setState({ kind: "selecting-muscle-groups", names });

				return;
			}

			finish(new Map());
		},
		onError: () => {
			finish();
			showErrorToast("Could not check your exercises. Try again.");
		},
	});

	function send(event: PromptEvent) {
		switch (event.event) {
			case "START": {
				if (continuation.current) return;

				const names = getUnclassifiedExerciseNames(event.exercises);

				if (names.length === 0) {
					event.onContinue(new Map());

					return;
				}

				continuation.current = event.onContinue;
				setState({ kind: "checking-exercises" });
				checkExercises.mutate(names);

				return;
			}

			case "CONFIRM":
				if (state.kind === "selecting-muscle-groups") finish(event.choices);

				return;
			case "CANCEL":
				if (state.kind === "selecting-muscle-groups") finish();

				return;
			default: {
				const exhaustive: never = event;

				return exhaustive;
			}
		}
	}

	return { state, send };
}
