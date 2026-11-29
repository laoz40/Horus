"use client";

import ExerciseMutationLabel from "@/features/exercise-library/components/ExerciseMutationLabel";

import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
	getExerciseMergeDialogDescription,
	getExerciseMergeDialogLead,
} from "@/features/exercise-library/lib/exerciseMergeDialog";

interface ExerciseMergeDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	sourceName: string;
	targetName: string;
	sourceWorkoutCount: number;
	kind: "create" | "edit";
	onMerge: () => void;
	isMerging: boolean;
}

export default function ExerciseMergeDialog({
	open,
	onOpenChange,
	sourceName,
	targetName,
	sourceWorkoutCount,
	kind,
	onMerge,
	isMerging,
}: ExerciseMergeDialogProps) {
	return (
		<AlertDialog
			open={open}
			onOpenChange={onOpenChange}>
			<AlertDialogContent size="sm">
				<AlertDialogHeader>
					<AlertDialogTitle>Merge exercises?</AlertDialogTitle>
					<AlertDialogDescription className="text-balance">
						{getExerciseMergeDialogLead(sourceName, targetName)}
					</AlertDialogDescription>
					<AlertDialogDescription className="text-balance">
						{getExerciseMergeDialogDescription({
							targetName,
							sourceWorkoutCount,
							kind,
						})}
					</AlertDialogDescription>
				</AlertDialogHeader>
				<AlertDialogFooter>
					<AlertDialogCancel disabled={isMerging}>Cancel</AlertDialogCancel>
					<AlertDialogAction
						disabled={isMerging}
						onClick={(event) => {
							// Keep confirmation visible while merging and after a failed request.
							event.preventDefault();
							onMerge();
						}}>
						<ExerciseMutationLabel
							isPending={isMerging}
							label="Merge"
							pendingLabel="Merging"
						/>
					</AlertDialogAction>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	);
}
