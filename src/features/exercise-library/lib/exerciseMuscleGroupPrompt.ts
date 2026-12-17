import type { MuscleGroupCategory } from "@/features/exercise-library/lib/muscleGroupCategories";
import { normalizeName } from "@/lib/normalizeName";
import { orpc } from "@/lib/orpc/client";

export type ExerciseMuscleGroupChoices = ReadonlyMap<string, MuscleGroupCategory[]>;

export type ExerciseMuscleGroupsDialogState =
	| { kind: "checkingMuscleGroups" }
	| { kind: "selectingMuscleGroups"; names: string[] };

export type MuscleGroupCheckEvent =
	| { event: "MUSCLE_GROUPS_CHECKED"; names: string[] }
	| { event: "MUSCLE_GROUP_CHECK_FAILED" };

interface PromptExercise {
	name: string;
	muscleGroups?: MuscleGroupCategory[];
	exerciseId?: string;
}

export function createCheckNewExercisesMutationOptions(
	send: (event: MuscleGroupCheckEvent) => void,
) {
	return {
		mutationFn: (names: string[]) => orpc.exercises.findNewExerciseNames.call({ names }),
		onSuccess: (names: string[]) => send({ event: "MUSCLE_GROUPS_CHECKED", names }),
		onError: () => send({ event: "MUSCLE_GROUP_CHECK_FAILED" }),
	};
}

export function getUnclassifiedExerciseNames(exercises: PromptExercise[]): string[] {
	const seen = new Set<string>();
	const names: string[] = [];

	for (const { name, exerciseId, muscleGroups } of exercises) {
		const normalizedName = normalizeName(name);

		if (seen.has(normalizedName)) continue;
		seen.add(normalizedName);

		if (!exerciseId && !muscleGroups?.length) names.push(name);
	}

	return names;
}
