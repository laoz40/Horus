"use client";

import { Effect } from "effect";
import { useRef, useState } from "react";
import type { PickedExercise } from "@/features/exercise-picker/components/MuscleGroupExerciseBrowser";
import { useExerciseSuggestions } from "@/features/exercise-picker/hooks/useExerciseSuggestions";

type PickerState = { kind: "closed" } | { kind: "open" };

type PickerEvent =
	| { kind: "open" | "close" | "request-online" }
	| { kind: "type"; name: string }
	| { kind: "select"; exercise: PickedExercise }
	| { kind: "clear" };

export function useExerciseAutocomplete(
	query: string,
	onQueryChange: (name: string) => void,
	onSelect: (exercise: PickedExercise) => void,
) {
	const [state, setState] = useState<PickerState>({ kind: "closed" });
	// Prevent overlapping requests before Query's fetching status reaches the next render.
	const isOnlineRequestPendingRef = useRef(false);

	const showSuggestions = state.kind === "open" && query.trim().length > 0;

	const { suggestions, isDbSearchLoading, isOnlineSearchLoading, fetchMoreSuggestions } =
		useExerciseSuggestions(query, showSuggestions);

	const canRequestOnline = showSuggestions && !isDbSearchLoading && !isOnlineSearchLoading;

	function send(event: PickerEvent) {
		switch (event.kind) {
			case "open":
				setState({ kind: "open" });

				return;
			case "close":
				setState({ kind: "closed" });

				return;
			case "clear":
				setState({ kind: "closed" });
				onQueryChange("");

				return;
			case "type":
				setState({ kind: "open" });
				onQueryChange(event.name);

				return;
			case "select":
				setState({ kind: "closed" });
				onSelect(event.exercise);

				return;
			case "request-online":
				if (!canRequestOnline || isOnlineRequestPendingRef.current) return;

				isOnlineRequestPendingRef.current = true;

				return Effect.runPromise(
					Effect.promise(fetchMoreSuggestions).pipe(
						Effect.ensuring(
							Effect.sync(() => {
								isOnlineRequestPendingRef.current = false;
							}),
						),
					),
				);
			default: {
				const exhaustive: never = event;

				return exhaustive;
			}
		}
	}

	return { query, showSuggestions, suggestions, isDbSearchLoading, isOnlineSearchLoading, send };
}

export type ExerciseAutocompleteState = ReturnType<typeof useExerciseAutocomplete>;
