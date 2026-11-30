"use client";

import { IconEdit, IconLoader2, IconTrash } from "@tabler/icons-react";
import Link from "next/link";
import { useRef } from "react";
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
import { Button } from "@/components/ui/button";
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import type {
	PresetActionEvent,
	PresetActionState,
} from "@/features/presets/hooks/usePresetActions";

interface PresetActionsDrawerProps {
	state: PresetActionState;
	send: (event: PresetActionEvent) => void;
	onFlowClosed: () => void;
}

export function PresetActionsDrawer({ state, send, onFlowClosed }: PresetActionsDrawerProps) {
	const editLinkRef = useRef<HTMLAnchorElement | null>(null);

	const menuPreset = state.kind === "menu" ? state.preset : null;

	const deletePreset =
		state.kind === "confirmDelete" || state.kind === "deleting" ? state.preset : null;

	const isDeleting = state.kind === "deleting";

	return (
		<>
			<Drawer
				open={menuPreset !== null}
				onOpenChange={(open) => {
					if (!open) send({ event: "CLOSE_MENU" });
				}}>
				<DrawerContent
					aria-describedby={undefined}
					onOpenAutoFocus={(event) => {
						event.preventDefault();
						editLinkRef.current?.focus();
					}}
					onCloseAutoFocus={(event) => {
						event.preventDefault();

						if (state.kind === "closed") {
							onFlowClosed();
						}
					}}
					className="ios-safe-area-bottom inset-x-0 bottom-0 mx-auto w-full max-w-lg rounded-t-xl border-t px-4 pt-3 pb-6">
					<div
						className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-muted"
						aria-hidden="true"
					/>
					<DrawerHeader className="pb-2 text-left">
						<DrawerTitle className="truncate">{menuPreset?.name}</DrawerTitle>
					</DrawerHeader>
					{menuPreset !== null && (
						<div className="flex flex-col gap-1">
							<Button
								asChild
								variant="ghost"
								size="lg"
								className="w-full justify-start gap-3">
								<Link
									ref={editLinkRef}
									href={`/presets/${encodeURIComponent(menuPreset.id)}/edit`}
									onClick={() => send({ event: "CLOSE_MENU" })}>
									<IconEdit className="size-4" />
									Edit
								</Link>
							</Button>
							<Button
								type="button"
								variant="ghost"
								size="lg"
								className="w-full justify-start gap-3 text-destructive hover:bg-destructive/10 hover:text-destructive"
								onClick={() => send({ event: "REQUEST_DELETE" })}>
								<IconTrash className="size-4" />
								Delete
							</Button>
						</div>
					)}
				</DrawerContent>
			</Drawer>

			<AlertDialog
				open={deletePreset !== null}
				onOpenChange={(open) => {
					if (!open) send({ event: "CANCEL_DELETE" });
				}}>
				<AlertDialogContent
					size="sm"
					onCloseAutoFocus={(event) => {
						event.preventDefault();
						onFlowClosed();
					}}>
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
		</>
	);
}
