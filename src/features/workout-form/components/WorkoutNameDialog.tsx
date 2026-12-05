import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogClose,
	DialogContent,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { getCurrentDay } from "@/lib/date";
import { MAX_WORKOUT_NAME_LENGTH, type Workout } from "@/features/workout-form/lib/validateWorkout";
import Link from "next/link";
import type { FormEventHandler } from "react";
import { useFormContext } from "react-hook-form";

interface WorkoutNameDialogProps {
	open: boolean;
	isSignedIn: boolean;
	onClose: () => void;
	onSave: FormEventHandler<HTMLFormElement>;
}

export function WorkoutNameDialog({ open, isSignedIn, onClose, onSave }: WorkoutNameDialogProps) {
	const { register } = useFormContext<Workout>();

	return (
		<Dialog
			open={open}
			onOpenChange={(nextOpen) => {
				if (!nextOpen) onClose();
			}}>
			<DialogContent
				className="sm:max-w-sm"
				onOpenAutoFocus={(event) => {
					event.preventDefault();

					if (event.currentTarget instanceof HTMLElement) event.currentTarget.focus();
				}}
				aria-describedby={undefined}>
				<DialogHeader>
					<DialogTitle>Save Workout</DialogTitle>
				</DialogHeader>
				<form
					className="flex flex-col gap-4"
					onSubmit={(event) => {
						if (isSignedIn) return onSave(event);

						event.preventDefault();
					}}>
					<FieldGroup>
						<Field>
							<FieldLabel htmlFor="name-1">Enter workout name</FieldLabel>
							<Input
								id="name-1"
								maxLength={MAX_WORKOUT_NAME_LENGTH}
								placeholder={`${getCurrentDay()} Workout`}
								{...register("name")}
							/>
						</Field>
					</FieldGroup>
					{!isSignedIn && (
						<p className="text-sm text-destructive">
							You need an account to create and save workouts.
						</p>
					)}
					<DialogFooter className="flex flex-row justify-between">
						{isSignedIn && (
							<>
								<DialogClose asChild>
									<Button
										type="button"
										variant="secondary">
										Cancel
									</Button>
								</DialogClose>
								<Button type="submit">Save</Button>
							</>
						)}
						{!isSignedIn && (
							<>
								<DialogClose asChild>
									<Button
										type="button"
										variant="secondary">
										Close
									</Button>
								</DialogClose>
								<Button asChild>
									<Link href="/login">Sign in</Link>
								</Button>
							</>
						)}
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}
