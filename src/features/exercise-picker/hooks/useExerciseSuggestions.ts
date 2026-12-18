"use client";

import { Effect } from "effect";
import { ORPCError } from "@orpc/client";
import { useDeferredValue } from "react";
import { CancelledError, useQuery, useQueryClient } from "@tanstack/react-query";
import { showErrorToast } from "@/lib/toastMessages";
import { deduplicateExercises } from "@/features/exercise-picker/lib/convertExerciseData";
import { fetchDefaultExercises } from "@/features/exercise-picker/lib/fetchExercises";
import { sortExercisesAlphabetically } from "@/features/exercise-picker/lib/sortExercises";
import type { ExerciseSuggestion } from "@/features/exercise-picker/lib/convertExerciseData";
import { orpc } from "@/lib/orpc/client";

function buildExerciseSuggestions(
	query: string,
	deferredQuery: string,
	dbSearchResults: ExerciseSuggestion[] | undefined,
	defaultExercises: ExerciseSuggestion[],
	onlineExercises: ExerciseSuggestion[],
): ExerciseSuggestion[] {
	// Only use database results when they belong to the text currently in the input.
	// This prevents results for an older deferred query from appearing after the user types more.
	const isDbResultCurrent = query.length > 0 && deferredQuery === query;
	let dbExercises: ExerciseSuggestion[] = [];

	if (isDbResultCurrent) {
		dbExercises = dbSearchResults ?? [];
	}

	return sortExercisesAlphabetically(
		deduplicateExercises(deduplicateExercises(defaultExercises, dbExercises), onlineExercises),
	);
}

export function useExerciseSuggestions(rawQuery: string, isOpen: boolean) {
	const queryClient = useQueryClient();

	const query = rawQuery.trim();
	const deferredQuery = useDeferredValue(query);
	// An empty query disables the DB search immediately.
	const dbSearchQuery = query.length === 0 ? "" : deferredQuery;

	const exerciseSearch = useQuery(
		orpc.exercises.search.queryOptions({
			input: { query: dbSearchQuery },
			enabled: isOpen && dbSearchQuery.length > 0,
		}),
	);

	const onlineSearchOptions = orpc.exercises.searchOnline.queryOptions({
		input: { query },
		staleTime: 1000 * 60 * 1,
		gcTime: 1000 * 60 * 3,
	});

	// Query cancels the request when its last picker observer detaches.
	const onlineSearch = useQuery({
		...onlineSearchOptions,
		enabled: false,
		subscribed: isOpen && query.length > 0,
	});

	let suggestions: ExerciseSuggestion[] = [];

	if (isOpen) {
		suggestions = buildExerciseSuggestions(
			query,
			dbSearchQuery,
			exerciseSearch.data,
			sortExercisesAlphabetically(fetchDefaultExercises(query)),
			onlineSearch.data ?? [],
		);
	}

	const isDbSearchLoading =
		isOpen && query.length > 0 && (deferredQuery !== query || exerciseSearch.isFetching);

	function fetchMoreSuggestions() {
		const { queryKey } = onlineSearchOptions;

		if (!isOpen || !query || queryClient.getQueryState(queryKey)?.fetchStatus !== "idle") return;

		return Effect.runPromise(
			Effect.tryPromise({
				try: () =>
					queryClient.fetchQuery({
						...onlineSearchOptions,
						// Retain requested terms throughout a long picker session, even after switching terms.
						gcTime: Number.POSITIVE_INFINITY,
						queryFn: async ({ signal }) => {
							const exercises = await orpc.exercises.searchOnline.call({ query }, { signal });

							return deduplicateExercises(queryClient.getQueryData(queryKey) ?? [], exercises);
						},
					}),
				catch: (error) => {
					if (error instanceof CancelledError) return "cancelled" as const;

					if (error instanceof ORPCError && error.defined && error.code === "RATE_LIMITED") {
						return "rate-limited" as const;
					}

					return "failed" as const;
				},
			}).pipe(
				Effect.match({
					onSuccess: () => undefined,
					onFailure: (reason) => {
						if (reason === "cancelled") return;

						showErrorToast(
							reason === "rate-limited"
								? "Too many requests. Please try again later."
								: "Failed to fetch exercises.",
						);
					},
				}),
			),
		);
	}

	return {
		suggestions,
		isDbSearchLoading,
		isLoading: isDbSearchLoading || (isOpen && onlineSearch.isFetching),
		isOnlineSearchLoading: isOpen && onlineSearch.isFetching,
		fetchMoreSuggestions,
	};
}
