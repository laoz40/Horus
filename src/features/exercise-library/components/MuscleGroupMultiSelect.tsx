"use client";

import { Badge } from "@/components/ui/badge";
import { MUSCLE_CATEGORY_OPTIONS } from "@/features/exercise-library/lib/muscleGroupOptions";
import type { MuscleGroupCategory } from "@/features/exercise-library/lib/muscleGroupCategories";
import { cn } from "@/lib/utils";

interface MuscleGroupMultiSelectProps {
	selectedMuscleGroups: MuscleGroupCategory[];
	onChange: (muscleGroups: MuscleGroupCategory[]) => void;
}

function toggleMuscleGroup(
	selectedMuscleGroups: MuscleGroupCategory[],
	muscleGroup: MuscleGroupCategory,
): MuscleGroupCategory[] {
	if (selectedMuscleGroups.includes(muscleGroup)) {
		return selectedMuscleGroups.filter((selected) => selected !== muscleGroup);
	}

	return [...selectedMuscleGroups, muscleGroup];
}

export default function MuscleGroupMultiSelect({
	selectedMuscleGroups,
	onChange,
}: MuscleGroupMultiSelectProps) {
	return (
		<div className="flex flex-wrap gap-2">
			{MUSCLE_CATEGORY_OPTIONS.map((option) => {
				const isSelected = selectedMuscleGroups.includes(option.category);

				return (
					<button
						key={option.category}
						type="button"
						aria-pressed={isSelected}
						onClick={() => onChange(toggleMuscleGroup(selectedMuscleGroups, option.category))}
						className="rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
						<Badge
							variant={isSelected ? "default" : "outline"}
							className={cn(
								"cursor-pointer px-2.5 py-1 text-sm",
								!isSelected && "text-muted-foreground",
							)}>
							{option.label}
						</Badge>
					</button>
				);
			})}
		</div>
	);
}
