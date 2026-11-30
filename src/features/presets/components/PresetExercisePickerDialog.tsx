"use client";

import { useRef, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ExerciseNameInputDropdown } from "@/features/exercise-picker/components/ExerciseNameInputDropdown";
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
	const portalContainerRef = useRef<HTMLDivElement | null>(null);

	const picker = useExerciseAutocomplete(query, setQuery, onSelect);

	return (
		<div
			ref={portalContainerRef}
			className="flex min-h-0 flex-1 flex-col gap-3">
			<ExerciseNameInputDropdown
				picker={picker}
				portalContainer={portalContainerRef}
				onCreateCustom={(name) => onSelect({ name, muscleGroups: [] })}
			/>
			<MuscleGroupExerciseBrowser onSelectExercise={onSelect} />
		</div>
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
