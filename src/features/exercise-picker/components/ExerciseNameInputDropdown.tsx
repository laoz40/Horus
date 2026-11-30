"use client";

import { Autocomplete } from "@base-ui/react/autocomplete";
import { IconLoader2, IconPlus, IconSearch, IconXboxX } from "@tabler/icons-react";
import { useRef } from "react";
import type { Ref, RefObject, SyntheticEvent } from "react";
import {
	InputGroup,
	InputGroupAddon,
	InputGroupButton,
	InputGroupInput,
} from "@/components/ui/input-group";
import type { ExerciseAutocompleteState } from "@/features/exercise-picker/hooks/useExerciseAutocomplete";
import { MAX_EXERCISE_NAME_LENGTH } from "@/features/workout-form/lib/validateWorkout";
import { normalizeName } from "@/lib/normalizeName";

// Keep the keyboard open when tapping Search Online. iOS can also send a
// synthetic mousedown without pointerdown, so both events use this guard.
const preventInputBlur = (event: SyntheticEvent) => {
	event.preventDefault();
};

function getSearchLabel(isDbSearchLoading: boolean, isOnlineSearchLoading: boolean) {
	if (isDbSearchLoading) return "Searching database";

	if (isOnlineSearchLoading) return "Loading";

	return "Search Online";
}

interface ExerciseNameInputDropdownProps {
	picker: ExerciseAutocompleteState & {
		inputRef?: Ref<HTMLInputElement>;
		name?: string;
		onBlur?: () => void;
	};
	placeholder?: string;
	portalContainer?: RefObject<HTMLElement | null>;
	onCreateCustom?: (name: string) => void;
}

export function ExerciseNameInputDropdown({
	picker,
	placeholder = "Search an exercise...",
	portalContainer,
	onCreateCustom,
}: ExerciseNameInputDropdownProps) {
	const anchorRef = useRef<HTMLDivElement | null>(null);

	const {
		query,
		inputRef,
		name: fieldName,
		onBlur,
		state,
		suggestions,
		isDbSearchLoading,
		isOnlineSearchLoading,
		send,
	} = picker;

	const trimmedQuery = query.trim();
	const isEmpty = trimmedQuery.length === 0;
	const isSearching = isDbSearchLoading || isOnlineSearchLoading;
	const normalizedQuery = normalizeName(trimmedQuery);
	const hasExactMatch = suggestions.some((item) => item.normalizedName === normalizedQuery);
	const canCreateCustom = Boolean(onCreateCustom) && !hasExactMatch && trimmedQuery.length >= 2;

	return (
		<Autocomplete.Root
			items={suggestions.map((exercise) => exercise.name)}
			filter={null}
			value={query}
			open={state.kind === "open" && !isEmpty}
			openOnInputClick
			onOpenChange={(open) => void send({ kind: open ? "open" : "close" })}
			onValueChange={(nextName, details) => {
				if (details.reason === "clear-press") {
					void send({ kind: "clear" });

					return;
				}

				if (details.reason === "item-press") {
					const exercise = suggestions.find((suggestion) => suggestion.name === nextName);
					void send({ kind: "select", exercise: exercise ?? { name: nextName } });

					return;
				}

				void send({ kind: "type", name: nextName });
			}}>
			<div className="relative w-full">
				<Autocomplete.InputGroup
					ref={anchorRef}
					render={<InputGroup />}
					className="h-11 w-full rounded-none border-x-0 border-t-0 border-b border-transparent bg-transparent! shadow-none has-[[data-slot=input-group-control]:focus-visible]:ring-0 has-[>[data-align=inline-end]]:[&>input]:pr-0">
					<Autocomplete.Input
						ref={inputRef}
						name={fieldName}
						render={<InputGroupInput className="px-0 font-semibold placeholder:opacity-0" />}
						placeholder={placeholder}
						maxLength={MAX_EXERCISE_NAME_LENGTH}
						autoComplete="off"
						aria-label="Exercise name"
						onFocus={() => void send({ kind: "open" })}
						onBlur={onBlur}
					/>
					{query && (
						<InputGroupAddon
							align="inline-end"
							className="pr-0">
							<Autocomplete.Clear
								render={<InputGroupButton size="icon-sm" />}
								aria-label="Clear exercise name">
								<IconXboxX />
							</Autocomplete.Clear>
						</InputGroupAddon>
					)}
				</Autocomplete.InputGroup>

				{isEmpty && (
					<div
						className="pointer-events-none absolute inset-y-0 left-0 flex items-center gap-2 text-muted-foreground"
						aria-hidden="true">
						<IconSearch className="size-5 shrink-0" />
						<span className="text-xl font-semibold">{placeholder}</span>
					</div>
				)}
			</div>

			<Autocomplete.Portal container={portalContainer}>
				<Autocomplete.Positioner
					anchor={anchorRef}
					side="bottom"
					align="start"
					sideOffset={6}
					collisionAvoidance={{ side: "none", align: "none", fallbackAxisSide: "none" }}
					className="z-50">
					<Autocomplete.Popup className="relative max-h-96 w-(--anchor-width) overflow-hidden rounded-md bg-popover text-popover-foreground shadow-md ring-1 ring-foreground/10">
						<div className="max-h-72 scroll-py-1 overflow-y-auto overscroll-contain p-1">
							{canCreateCustom && onCreateCustom && (
								<button
									type="button"
									className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-base font-medium text-primary hover:bg-accent"
									onPointerDown={preventInputBlur}
									onMouseDown={preventInputBlur}
									onClick={() => onCreateCustom(trimmedQuery)}>
									<IconPlus className="size-4 shrink-0" />
									<span className="truncate">Create &ldquo;{trimmedQuery}&rdquo;</span>
								</button>
							)}
							<Autocomplete.List>
								{suggestions.map((exercise) => (
									<Autocomplete.Item
										key={exercise.normalizedName}
										value={exercise.name}
										className="relative flex w-full cursor-default items-center gap-2 rounded-sm py-1.5 pr-8 pl-2 text-left text-base outline-hidden select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground">
										{exercise.name}
									</Autocomplete.Item>
								))}
							</Autocomplete.List>
							<button
								type="button"
								className="flex w-full items-center justify-start gap-2 p-2 text-base text-muted-foreground underline disabled:opacity-50"
								disabled={isSearching}
								onPointerDown={preventInputBlur}
								onMouseDown={preventInputBlur}
								onClick={() => void send({ kind: "request-online" })}>
								{isSearching && <IconLoader2 className="size-4 animate-spin" />}
								{getSearchLabel(isDbSearchLoading, isOnlineSearchLoading)}
							</button>
						</div>
					</Autocomplete.Popup>
				</Autocomplete.Positioner>
			</Autocomplete.Portal>
		</Autocomplete.Root>
	);
}
