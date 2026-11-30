"use client";

import { IconLoader2, IconTrash } from "@tabler/icons-react";
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogMedia,
	AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import type {
	PresetActionEvent,
	PresetActionState,
} from "@/features/presets/hooks/usePresetActions";

interface DeletePresetDialogProps {
	state: PresetActionState;
	send: (event: PresetActionEvent) => void;
}

export function DeletePresetDialog({ state, send }: DeletePresetDialogProps) {
	const deletePreset =
		state.kind === "confirmDelete" || state.kind === "deleting" ? state.preset : null;

	const isDeleting = state.kind === "deleting";

	return (
		<AlertDialog
			open={deletePreset !== null}
			onOpenChange={(open) => {
				if (!open) send({ event: "CANCEL_DELETE" });
			}}>
			<AlertDialogContent size="sm">
				<AlertDialogHeader>
					<AlertDialogMedia className="bg-destructive/10 text-destructive dark:bg-destructive/20 dark:text-destructive">
						<IconTrash />
					</AlertDialogMedia>
					<AlertDialogTitle>Delete preset?</AlertDialogTitle>
					<AlertDialogDescription>
						{deletePreset
							? `This will permanently delete "${deletePreset.name}". Workouts you already logged won't be affected.`
							: ""}
					</AlertDialogDescription>
				</AlertDialogHeader>
				<AlertDialogFooter>
					<AlertDialogCancel
						variant="secondary"
						disabled={isDeleting}>
						Cancel
					</AlertDialogCancel>
					<AlertDialogAction
						variant="destructive"
						disabled={isDeleting}
						onClick={(event) => {
							event.preventDefault();
							send({ event: "CONFIRM_DELETE" });
						}}>
						{isDeleting && <IconLoader2 className="size-4 animate-spin" />}
						{isDeleting ? "Deleting" : "Delete"}
					</AlertDialogAction>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	);
}
