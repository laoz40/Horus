"use client";

import { IconLoader2, IconPlus, IconSearch, IconXboxX } from "@tabler/icons-react";
import { Effect } from "effect";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
	InputGroup,
	InputGroupAddon,
	InputGroupButton,
	InputGroupInput,
} from "@/components/ui/input-group";
import {
	MuscleGroupExerciseBrowser,
	type PickedExercise,
} from "@/features/exercise-picker/components/MuscleGroupExerciseBrowser";
import { useExerciseSuggestions } from "@/features/exercise-picker/hooks/useExerciseSuggestions";
import { MAX_EXERCISE_NAME_LENGTH } from "@/features/workout-form/lib/validateWorkout";
import { normalizeName } from "@/lib/normalizeName";

interface PresetExercisePickerDialogProps {
	activeCardId: string | null;
	initialName: string;
	onClose: () => void;
	onSelect: (exercise: PickedExercise) => void;
}

function getSearchOnlineLabel(isDbSearchLoading: boolean, isOnlineSearchLoading: boolean) {
	if (isDbSearchLoading) return "Searching database";

	if (isOnlineSearchLoading) return "Loading";

	return "Search Online";
}

function ExerciseSearchResults({
	query,
	onSelect,
}: {
	query: string;
	onSelect: (exercise: PickedExercise) => void;
}) {
	const isOnlineRequestPendingRef = useRef(false);

	const { suggestions, isDbSearchLoading, isOnlineSearchLoading, fetchMoreSuggestions } =
		useExerciseSuggestions(query, true);

	const trimmedQuery = query.trim();
	const normalizedQuery = normalizeName(trimmedQuery);
	const hasExactMatch = suggestions.some((item) => item.normalizedName === normalizedQuery);
	const canCreateCustom = !hasExactMatch && trimmedQuery.length >= 2;
	const isSearching = isDbSearchLoading || isOnlineSearchLoading;

	function requestOnlineSearch() {
		if (isSearching || isOnlineRequestPendingRef.current) return;

		isOnlineRequestPendingRef.current = true;

		void Effect.runPromise(
			Effect.promise(fetchMoreSuggestions).pipe(
				Effect.ensuring(
					Effect.sync(() => {
						isOnlineRequestPendingRef.current = false;
					}),
				),
			),
		);
	}

	return (
		<div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto overscroll-contain">
			{canCreateCustom && (
				<Button
					type="button"
					variant="secondary"
					className="min-h-11 w-full justify-start gap-2 px-3 text-base"
					onClick={() => onSelect({ name: trimmedQuery, muscleGroups: [] })}>
					<IconPlus className="size-4 shrink-0" />
					<span className="truncate">Create &ldquo;{trimmedQuery}&rdquo;</span>
				</Button>
			)}

			<ul className="flex flex-col gap-1.5">
				{suggestions.map((exercise) => (
					<li key={exercise.normalizedName}>
						<Button
							type="button"
							variant="outline"
							className="min-h-11 w-full justify-start px-3 text-base font-normal"
							onClick={() =>
								onSelect({ name: exercise.name, muscleGroups: exercise.muscleGroups })
							}>
							{exercise.name}
						</Button>
					</li>
				))}
			</ul>

			<button
				type="button"
				className="flex w-full items-center justify-start gap-2 p-2 text-base text-muted-foreground underline disabled:opacity-50"
				disabled={isSearching}
				onClick={requestOnlineSearch}>
				{isSearching && <IconLoader2 className="size-4 animate-spin" />}
				{getSearchOnlineLabel(isDbSearchLoading, isOnlineSearchLoading)}
			</button>
		</div>
	);
}

function PickerBody({
	initialName,
	onSelect,
}: {
	initialName: string;
	onSelect: (exercise: PickedExercise) => void;
}) {
	const [query, setQuery] = useState(initialName);
	const hasQuery = query.trim().length > 0;

	return (
		<div className="flex min-h-0 flex-1 flex-col gap-3">
			<InputGroup>
				<InputGroupAddon align="inline-start">
					<IconSearch className="size-4 text-muted-foreground" />
				</InputGroupAddon>
				<InputGroupInput
					value={query}
					onChange={(event) => setQuery(event.target.value)}
					placeholder="Search or create exercise..."
					maxLength={MAX_EXERCISE_NAME_LENGTH}
					autoComplete="off"
					aria-label="Search exercises"
				/>
				{query && (
					<InputGroupAddon align="inline-end">
						<InputGroupButton
							size="icon-sm"
							aria-label="Clear search"
							onClick={() => setQuery("")}>
							<IconXboxX />
						</InputGroupButton>
					</InputGroupAddon>
				)}
			</InputGroup>

			{hasQuery && (
				<ExerciseSearchResults
					query={query}
					onSelect={onSelect}
				/>
			)}
			{!hasQuery && <MuscleGroupExerciseBrowser onSelectExercise={onSelect} />}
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
