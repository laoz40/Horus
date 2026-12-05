"use client";

import {
	IconChevronLeft,
	IconIcons,
	IconLoader2,
	IconMinus,
	IconPlus,
	IconTrash,
} from "@tabler/icons-react";
import Link from "next/link";
import { useState } from "react";
import { BackNavButton, backNavIconClassName } from "@/components/BackNavButton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ExerciseMuscleGroupsDialog } from "@/features/exercise-library/components/ExerciseMuscleGroupsDialog";
import {
	CATEGORY_LABELS,
	MUSCLE_GROUP_CATEGORIES,
	type MuscleGroupCategory,
} from "@/features/exercise-library/lib/muscleGroupCategories";
import { MuscleGroupIcon } from "@/features/exercise-picker/components/MuscleGroupIcon";
import { PresetExercisePickerDialog } from "@/features/presets/components/PresetExercisePickerDialog";
import { usePresetForm } from "@/features/presets/hooks/usePresetForm";
import type {
	PresetExerciseDraft,
	PresetFormEvent,
	PresetFormMode,
} from "@/features/presets/lib/presetFormState";
import {
	MAX_PRESET_NAME_LENGTH,
	MAX_PRESET_SET_COUNT,
	MIN_PRESET_SET_COUNT,
} from "@/features/presets/lib/validatePreset";
import { cn } from "@/lib/utils";

function PresetTopBar({
	title,
	isBusy,
	onSave,
}: {
	title: string;
	isBusy: boolean;
	onSave: () => void;
}) {
	return (
		<div className="ios-safe-area-top relative right-1/2 left-1/2 -mr-[50vw] -ml-[50vw] w-screen shrink-0 border-b bg-sidebar dark:bg-sidebar">
			<div className="mx-auto flex max-w-5xl flex-row items-center justify-between px-4 py-2">
				<BackNavButton asChild>
					<Link
						href="/"
						aria-label="Back">
						<IconChevronLeft className={backNavIconClassName} />
					</Link>
				</BackNavButton>
				<h1 className="text-base font-semibold">{title}</h1>
				<Button
					type="button"
					size="sm"
					disabled={isBusy}
					onClick={onSave}>
					{isBusy && <IconLoader2 className="size-4 animate-spin" />}
					{isBusy ? "Saving" : "Save"}
				</Button>
			</div>
		</div>
	);
}

function PresetNameAndIconField({
	name,
	selectedIcon,
	disabled,
	onNameChange,
	onToggleIcon,
}: {
	name: string;
	selectedIcon: MuscleGroupCategory | null;
	disabled: boolean;
	onNameChange: (name: string) => void;
	onToggleIcon: (icon: MuscleGroupCategory) => void;
}) {
	const [open, setOpen] = useState(false);
	const fallbackLetter = Array.from(name.trim())[0]?.toUpperCase() ?? "";

	return (
		<Popover
			open={!disabled && open}
			onOpenChange={setOpen}>
			<PopoverAnchor asChild>
				<div className="flex items-center gap-2">
					<PopoverTrigger asChild>
						<Button
							type="button"
							variant="outline"
							size="icon"
							disabled={disabled}
							aria-label={
								selectedIcon
									? `Preset icon: ${CATEGORY_LABELS[selectedIcon]}`
									: "Choose preset icon"
							}
							className={cn(
								"shrink-0",
								selectedIcon && "border-primary/40 bg-primary/10 text-primary",
							)}>
							{selectedIcon && (
								<MuscleGroupIcon
									category={selectedIcon}
									className="size-5 text-primary"
								/>
							)}
							{!selectedIcon && fallbackLetter && (
								<span
									aria-hidden="true"
									className="text-base leading-none font-bold text-primary">
									{fallbackLetter}
								</span>
							)}
							{!selectedIcon && !fallbackLetter && (
								<IconIcons className="size-4 text-muted-foreground" />
							)}
						</Button>
					</PopoverTrigger>
					<Input
						id="preset-name"
						aria-label="Preset name"
						disabled={disabled}
						value={name}
						onChange={(event) => onNameChange(event.target.value)}
						placeholder="Preset name"
						maxLength={MAX_PRESET_NAME_LENGTH}
						autoComplete="off"
					/>
				</div>
			</PopoverAnchor>
			<PopoverContent
				align="start"
				className="w-(--radix-popover-trigger-width) p-2">
				<div className="grid grid-cols-4 gap-1.5">
					{MUSCLE_GROUP_CATEGORIES.map((category) => {
						const isSelected = selectedIcon === category;

						return (
							<Button
								key={category}
								type="button"
								variant="outline"
								aria-pressed={isSelected}
								className={cn(
									"h-auto min-h-14 flex-col gap-1 px-1 py-1.5 text-xs font-medium",
									isSelected && "border-primary bg-primary/10 text-primary",
								)}
								onClick={() => {
									onToggleIcon(category);
									setOpen(false);
								}}>
								<MuscleGroupIcon
									category={category}
									className="size-6 text-primary"
								/>
								{CATEGORY_LABELS[category]}
							</Button>
						);
					})}
				</div>
			</PopoverContent>
		</Popover>
	);
}

function PresetExerciseCard({
	exercise,
	disabled,
	send,
}: {
	exercise: PresetExerciseDraft;
	disabled: boolean;
	send: (event: PresetFormEvent) => void;
}) {
	const hasName = exercise.name.trim().length > 0;

	return (
		<div className="flex flex-col gap-2.5 rounded-lg border bg-muted/50 p-3 text-card-foreground">
			<Button
				type="button"
				variant="outline"
				disabled={disabled}
				className={cn(
					"min-h-11 w-full justify-start px-3 text-base font-medium",
					!hasName && "text-muted-foreground",
				)}
				onClick={() => send({ event: "OPEN_PICKER", cardId: exercise.id })}>
				<span className="truncate">{hasName ? exercise.name : "Select exercise"}</span>
			</Button>

			<div className="flex items-center justify-between gap-2">
				<div className="flex items-center gap-3">
					<span className="text-sm text-muted-foreground">Sets</span>
					<div className="flex items-center gap-2">
						<Button
							type="button"
							variant="outline"
							size="icon-sm"
							aria-label="Decrease sets"
							disabled={disabled || exercise.setCount <= MIN_PRESET_SET_COUNT}
							onClick={() => send({ event: "ADJUST_SET_COUNT", cardId: exercise.id, change: -1 })}>
							<IconMinus className="size-4" />
						</Button>
						<span className="w-8 text-center text-base font-semibold tabular-nums">
							{exercise.setCount}
						</span>
						<Button
							type="button"
							variant="outline"
							size="icon-sm"
							aria-label="Increase sets"
							disabled={disabled || exercise.setCount >= MAX_PRESET_SET_COUNT}
							onClick={() => send({ event: "ADJUST_SET_COUNT", cardId: exercise.id, change: 1 })}>
							<IconPlus className="size-4" />
						</Button>
					</div>
				</div>
				<Button
					type="button"
					variant="ghost"
					size="icon-sm"
					disabled={disabled}
					aria-label="Remove exercise"
					className="shrink-0 text-muted-foreground hover:text-destructive"
					onClick={() => send({ event: "REMOVE_EXERCISE", cardId: exercise.id })}>
					<IconTrash className="size-4" />
				</Button>
			</div>
		</div>
	);
}

export default function PresetForm({ mode }: { mode: PresetFormMode }) {
	const { state, isBusy, muscleGroupPrompt, send } = usePresetForm(mode);

	const activeCard = state.exercises.find((item) => item.id === state.activePickerCardId);

	return (
		<div className="flex min-h-0 flex-1 flex-col">
			<PresetTopBar
				title={mode.kind === "edit" ? "Edit Preset" : "New Preset"}
				isBusy={isBusy}
				onSave={() => send({ event: "SUBMIT" })}
			/>

			<div className="no-scrollbar ios-safe-area-bottom min-h-0 flex-1 overflow-y-auto">
				<div className="flex flex-col gap-5 px-4 py-4">
					<PresetNameAndIconField
						name={state.name}
						selectedIcon={state.icon}
						disabled={isBusy}
						onNameChange={(name) => send({ event: "SET_NAME", name })}
						onToggleIcon={(icon) => send({ event: "TOGGLE_ICON", icon })}
					/>

					<div className="flex flex-col gap-2">
						<div className="flex flex-col gap-2">
							{state.exercises.map((exercise) => (
								<PresetExerciseCard
									key={exercise.id}
									exercise={exercise}
									disabled={isBusy}
									send={send}
								/>
							))}
						</div>

						<Button
							type="button"
							variant="ghost"
							size="lg"
							disabled={isBusy}
							className="w-full text-muted-foreground"
							onClick={() => send({ event: "ADD_EXERCISE" })}>
							<IconPlus data-icon="inline-start" />
							Add Exercise
						</Button>
					</div>
				</div>
			</div>

			<PresetExercisePickerDialog
				activeCardId={state.activePickerCardId}
				initialName={activeCard?.name ?? ""}
				onClose={() => send({ event: "CLOSE_PICKER" })}
				onSelect={(exercise) => {
					if (state.activePickerCardId === null) return;

					send({ event: "SELECT_EXERCISE", cardId: state.activePickerCardId, exercise });
				}}
			/>
			{muscleGroupPrompt.state.kind !== "idle" && (
				<ExerciseMuscleGroupsDialog
					state={muscleGroupPrompt.state}
					confirmLabel="Save preset"
					onCancel={() => muscleGroupPrompt.send({ event: "CANCEL" })}
					onConfirm={(choices) => muscleGroupPrompt.send({ event: "CONFIRM", choices })}
				/>
			)}
		</div>
	);
}
