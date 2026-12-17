import type { MuscleGroupCategory } from "@/features/exercise-library/lib/muscleGroupCategories";
import { normalizeName } from "@/lib/normalizeName";

export type ExerciseMuscleGroupChoices = ReadonlyMap<string, MuscleGroupCategory[]>;

export type ExerciseMuscleGroupsDialogState =
	| { kind: "checkingMuscleGroups" }
	| { kind: "selectingMuscleGroups"; names: string[] };

interface PromptExercise {
	name: string;
	muscleGroups?: MuscleGroupCategory[];
	exerciseId?: string;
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
