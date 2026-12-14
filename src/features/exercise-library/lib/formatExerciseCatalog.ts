import {
	CATEGORY_LABELS,
	MUSCLE_GROUP_CATEGORIES,
	type MuscleGroupCategory,
} from "@/features/exercise-library/lib/muscleGroupCategories";

export function formatMuscleGroups(muscleGroups: MuscleGroupCategory[]): string {
	const categories = MUSCLE_GROUP_CATEGORIES.filter((category) => muscleGroups.includes(category));

	if (categories.length === 0) {
		return "(no groups)";
	}

	return categories.map((category) => CATEGORY_LABELS[category]).join(" · ");
}

export function formatWorkoutCount(workoutCount: number): string {
	const label = workoutCount === 1 ? "workout" : "workouts";

	return `${workoutCount} ${label}`;
}
