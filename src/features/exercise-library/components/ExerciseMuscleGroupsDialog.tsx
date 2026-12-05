import { useState } from "react";
import { IconLoader2 } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogClose,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import MuscleGroupMultiSelect from "@/features/exercise-library/components/MuscleGroupMultiSelect";
import type {
	ExerciseMuscleGroupChoices,
	ExerciseMuscleGroupPromptState,
} from "@/features/exercise-library/hooks/useExerciseMuscleGroupPrompt";
import { normalizeName } from "@/lib/normalizeName";

interface ExerciseMuscleGroupsDialogProps {
	state: Exclude<ExerciseMuscleGroupPromptState, { kind: "idle" }>;
	confirmLabel: string;
	onCancel: () => void;
	onConfirm: (choices: ExerciseMuscleGroupChoices) => void;
}

export function ExerciseMuscleGroupsDialog({
	state,
	confirmLabel,
	onCancel,
	onConfirm,
}: ExerciseMuscleGroupsDialogProps) {
	const [groupsByName, setGroupsByName] = useState<ExerciseMuscleGroupChoices>(() => new Map());

	const isChecking = state.kind === "checking-exercises";

	return (
		<Dialog
			open
			onOpenChange={(open) => {
				if (!open && !isChecking) onCancel();
			}}>
			<DialogContent
				className="max-h-11/12 overflow-y-auto"
				showCloseButton={!isChecking}>
				{isChecking && (
					<DialogHeader>
						<DialogTitle className="flex items-center justify-center gap-2 sm:justify-start">
							<IconLoader2
								aria-hidden
								className="size-4 animate-spin"
							/>
							Checking exercises
						</DialogTitle>
						<DialogDescription>Looking for these exercises in your library.</DialogDescription>
					</DialogHeader>
				)}
				{!isChecking && (
					<>
						<DialogHeader>
							<DialogTitle>Set muscle groups</DialogTitle>
							<DialogDescription>Assign muscle groups for your new exercises.</DialogDescription>
						</DialogHeader>
						<div className="flex flex-col gap-4">
							{state.names.map((name) => {
								const normalizedName = normalizeName(name);

								return (
									<fieldset key={normalizedName}>
										<legend className="mb-2 text-sm font-medium wrap-anywhere">{name}</legend>
										<MuscleGroupMultiSelect
											selectedMuscleGroups={groupsByName.get(normalizedName) ?? []}
											onChange={(groups) =>
												setGroupsByName((current) => new Map(current).set(normalizedName, groups))
											}
										/>
									</fieldset>
								);
							})}
						</div>
						<DialogFooter className="flex-row justify-end">
							<DialogClose asChild>
								<Button variant="secondary">Cancel</Button>
							</DialogClose>
							<Button onClick={() => onConfirm(groupsByName)}>{confirmLabel}</Button>
						</DialogFooter>
					</>
				)}
			</DialogContent>
		</Dialog>
	);
}
