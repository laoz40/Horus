"use client";

import { IconLoader2, IconPlus, IconSearch, IconXboxX } from "@tabler/icons-react";
import { useRef, type ComponentProps, type ReactNode, type SyntheticEvent } from "react";
import { Button } from "@/components/ui/button";
import {
	InputGroup,
	InputGroupAddon,
	InputGroupButton,
	InputGroupInput,
} from "@/components/ui/input-group";
import type { PickedExercise } from "@/features/exercise-picker/components/MuscleGroupExerciseBrowser";
import type { ExerciseAutocompleteState } from "@/features/exercise-picker/hooks/useExerciseAutocomplete";
import { MAX_EXERCISE_NAME_LENGTH } from "@/features/exercise-library/lib/exerciseName";
import { normalizeName } from "@/lib/normalizeName";

const PLACEHOLDER = "Enter an exercise...";

// Keep the input focused through a tap. iOS can emit mousedown without pointerdown.
function preventInputBlur(event: SyntheticEvent) {
	event.preventDefault();
}

const suggestionButtonProps = {
	type: "button",
	variant: "outline",
	className: "min-h-11 w-full justify-start px-3 text-base font-normal",
	onPointerDown: preventInputBlur,
	onMouseDown: preventInputBlur,
} satisfies ComponentProps<typeof Button>;

function getSearchLabel(isDbSearchLoading: boolean, isOnlineSearchLoading: boolean) {
	if (isDbSearchLoading) return "Searching database";

	if (isOnlineSearchLoading) return "Loading";

	return "Search Online";
}

interface ExerciseNamePickerField extends ExerciseAutocompleteState {
	inputRef?: (element: HTMLInputElement | null) => void;
	name?: string;
	onBlur?: () => void;
}

interface ExerciseNamePickerProps {
	picker: ExerciseNamePickerField;
	error?: string;
	children: ReactNode;
}

export function ExerciseNamePicker({ picker, error, children }: ExerciseNamePickerProps) {
	const nameInput = useRef<HTMLInputElement>(null);

	const {
		query,
		inputRef,
		name,
		onBlur,
		showSuggestions,
		suggestions,
		isDbSearchLoading,
		isOnlineSearchLoading,
		send,
	} = picker;

	const trimmedQuery = query.trim();
	const normalizedQuery = normalizeName(trimmedQuery);

	const canCreate =
		trimmedQuery.length >= 2 &&
		!suggestions.some((item) => item.normalizedName === normalizedQuery);

	const isSearching = isDbSearchLoading || isOnlineSearchLoading;

	function selectExercise(exercise: PickedExercise, fromKeyboard: boolean) {
		if (fromKeyboard) nameInput.current?.focus();
		else nameInput.current?.blur();

		void send({ kind: "select", exercise });
	}

	return (
		<div
			className="flex min-h-0 flex-1 flex-col gap-3"
			onBlur={(event) => {
				if (!event.currentTarget.contains(event.relatedTarget)) void send({ kind: "close" });
			}}>
			<div className="relative w-full shrink-0">
				<InputGroup className="h-11 w-full rounded-none border-x-0 border-t-0 border-b border-transparent bg-transparent! shadow-none has-[[data-slot=input-group-control]:focus-visible]:ring-0 has-[>[data-align=inline-end]]:[&>input]:pr-0">
					<InputGroupInput
						ref={(element) => {
							nameInput.current = element;
							inputRef?.(element);
						}}
						name={name}
						value={query}
						className="px-0 font-semibold placeholder:opacity-0"
						placeholder={PLACEHOLDER}
						maxLength={MAX_EXERCISE_NAME_LENGTH}
						autoComplete="off"
						aria-label="Exercise name"
						onFocus={() => void send({ kind: "open" })}
						onClick={() => void send({ kind: "open" })}
						onChange={(event) => void send({ kind: "type", name: event.target.value })}
						onKeyDown={(event) => {
							if (event.key === "Escape") void send({ kind: "close" });
						}}
						onBlur={onBlur}
					/>
					{query && (
						<InputGroupAddon
							align="inline-end"
							className="pr-0"
							tabIndex={-1}>
							<InputGroupButton
								size="icon-sm"
								aria-label="Clear exercise name"
								onPointerDown={preventInputBlur}
								onMouseDown={preventInputBlur}
								onClick={() => {
									nameInput.current?.focus();
									void send({ kind: "clear" });
								}}>
								<IconXboxX />
							</InputGroupButton>
						</InputGroupAddon>
					)}
					{trimmedQuery.length === 0 && (
						<div
							className="pointer-events-none absolute inset-y-0 left-0 flex items-center gap-2 text-muted-foreground"
							aria-hidden="true">
							<IconSearch className="size-5 shrink-0" />
							<span className="text-xl font-semibold">{PLACEHOLDER}</span>
						</div>
					)}
				</InputGroup>
				{error && <span className="text-sm text-destructive">{error}</span>}
			</div>

			{showSuggestions && (
				<div className="-mx-1 flex min-h-0 grow basis-0 flex-col gap-2 overflow-y-auto overscroll-contain px-1">
					<ul className="flex flex-col gap-1.5">
						{canCreate && (
							<li>
								<Button
									{...suggestionButtonProps}
									onClick={(event) => selectExercise({ name: trimmedQuery }, event.detail === 0)}>
									<IconPlus />
									<span className="truncate">Create &ldquo;{trimmedQuery}&rdquo;</span>
								</Button>
							</li>
						)}
						{suggestions.map((exercise) => (
							<li key={exercise.normalizedName}>
								<Button
									{...suggestionButtonProps}
									onClick={(event) => selectExercise(exercise, event.detail === 0)}>
									<span className="truncate">{exercise.name}</span>
								</Button>
							</li>
						))}
					</ul>
					<Button
						type="button"
						variant="ghost"
						className="min-h-11 w-full justify-start px-2 text-base text-muted-foreground underline aria-disabled:opacity-50"
						aria-disabled={isSearching}
						onPointerDown={preventInputBlur}
						onMouseDown={preventInputBlur}
						onClick={() => void send({ kind: "request-online" })}>
						{isSearching && <IconLoader2 className="size-4 animate-spin" />}
						{getSearchLabel(isDbSearchLoading, isOnlineSearchLoading)}
					</Button>
				</div>
			)}
			{!showSuggestions && children}
		</div>
	);
}
