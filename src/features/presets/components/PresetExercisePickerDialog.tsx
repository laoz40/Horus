"use client";

import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ExerciseNamePicker } from "@/features/exercise-picker/components/ExerciseNamePicker";
import {
	MuscleGroupExerciseBrowser,
	type PickedExercise,
} from "@/features/exercise-picker/components/MuscleGroupExerciseBrowser";
import { useExerciseAutocomplete } from "@/features/exercise-picker/hooks/useExerciseAutocomplete";

interface PresetExercisePickerDialogProps {
	activeCardId: string | null;
	initialName: string;
	onClose: () => void;
	onSelect: (exercise: PickedExercise) => void;
}

function PickerBody({
	initialName,
	onSelect,
}: {
	initialName: string;
	onSelect: (exercise: PickedExercise) => void;
}) {
	const [query, setQuery] = useState(initialName);
	const picker = useExerciseAutocomplete(query, setQuery, onSelect);

	return (
		<ExerciseNamePicker picker={picker}>
			<MuscleGroupExerciseBrowser onSelectExercise={onSelect} />
		</ExerciseNamePicker>
	);
}

export function PresetExercisePickerDialog({
	activeCardId,
	initialName,
	onClose,
	onSelect,
}: PresetExercisePickerDialogProps) {
	return (
		<Dialog
			open={activeCardId !== null}
			onOpenChange={(open) => {
				if (!open) onClose();
			}}>
			<DialogContent
				aria-describedby={undefined}
				onOpenAutoFocus={(event) => {
					event.preventDefault();

					if (event.currentTarget instanceof HTMLElement) event.currentTarget.focus();
				}}
				className="flex h-4/5 max-h-dvh flex-col overflow-hidden sm:max-w-lg">
				<DialogHeader className="shrink-0">
					<DialogTitle>Select Exercise</DialogTitle>
				</DialogHeader>
				{activeCardId !== null && (
					<PickerBody
						key={activeCardId}
						initialName={initialName}
						onSelect={onSelect}
					/>
				)}
			</DialogContent>
		</Dialog>
	);
}
