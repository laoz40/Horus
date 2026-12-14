import { useController, useFormContext } from "react-hook-form";
import type { MuscleGroupCategory } from "@/features/exercise-library/lib/muscleGroupCategories";
import { useExerciseAutocomplete } from "@/features/exercise-picker/hooks/useExerciseAutocomplete";
import type { Workout } from "@/features/workout-form/lib/validateWorkout";

export function useExerciseNamePicker(exerciseIndex: number) {
	const { control, setValue } = useFormContext<Workout>();

	const {
		field: { ref: inputRef, ...field },
	} = useController({ control, name: `exercises.${exerciseIndex}.global.name` });

	function updateExercise(name: string, muscleGroups: MuscleGroupCategory[] = []) {
		field.onChange(name);
		setValue(`exercises.${exerciseIndex}.exerciseId`, undefined);
		setValue(`exercises.${exerciseIndex}.global.muscleGroups`, muscleGroups);
	}

	const autocomplete = useExerciseAutocomplete(
		field.value,
		(name) => updateExercise(name),
		(exercise) => updateExercise(exercise.name, exercise.muscleGroups),
	);

	return {
		...autocomplete,
		inputRef,
		name: field.name,
		onBlur: field.onBlur,
	};
}
