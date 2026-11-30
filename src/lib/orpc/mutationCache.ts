import type { QueryClient, QueryKey } from "@tanstack/react-query";
import { orpc } from "@/lib/orpc/client";

function refreshWorkoutDerivedData(queryClient: QueryClient) {
	void Promise.all([
		// Workout changes affect exercise usage counts, recent sets, and progress records.
		queryClient.invalidateQueries({ queryKey: orpc.exercises.key() }),
		// Completed sets determine the dashboard heatmap and available training years.
		queryClient.invalidateQueries({ queryKey: orpc.dashboard.key() }),
		// Invalidate all workout details because recalculated PR badges can affect other workouts.
		queryClient.invalidateQueries({ queryKey: orpc.workouts.getById.key() }),
	]);
}

export async function invalidateWorkoutCache(queryClient: QueryClient) {
	refreshWorkoutDerivedData(queryClient);

	// Refetch cached history lists so "Saved" waits for updated summaries and PR totals.
	await queryClient.invalidateQueries({
		queryKey: orpc.workouts.list.key({ type: "infinite" }),
		refetchType: "all",
	});
}

export async function removeDeletedWorkoutsAndInvalidateCache(
	queryClient: QueryClient,
	deleted: { kind: "one"; workoutId: string } | { kind: "all" },
) {
	let queryKey: QueryKey = orpc.workouts.getById.key();

	if (deleted.kind === "one") {
		queryKey = orpc.workouts.getById.key({ type: "query", input: { id: deleted.workoutId } });
	}

	// Cancel pending detail fetches before removing deleted workouts from the cache.
	await queryClient.cancelQueries({ queryKey });
	queryClient.removeQueries({ queryKey });
	refreshWorkoutDerivedData(queryClient);

	// Refresh history to remove deleted workouts and update remaining workouts' PR totals.
	await queryClient.invalidateQueries({
		queryKey: orpc.workouts.list.key({ type: "infinite" }),
	});
}

export function invalidateExerciseCache(
	queryClient: QueryClient,
	change: { kind: "catalog" } | { kind: "merge" },
) {
	// Refresh exercise lists, search, and progress to reflect catalog changes or merged sets.
	void queryClient.invalidateQueries({ queryKey: orpc.exercises.key() });
	// Invalidate workout and preset details so renamed or merged exercises appear.
	void queryClient.invalidateQueries({ queryKey: orpc.workouts.getById.key() });
	void queryClient.invalidateQueries({ queryKey: orpc.presets.getById.key() });

	if (change.kind === "merge") {
		// Merging exercises recalculates the PR totals displayed in history.
		void queryClient.invalidateQueries({ queryKey: orpc.workouts.list.key() });
	}
}

export async function invalidatePresetCache(queryClient: QueryClient) {
	// Creating or updating a preset can add new exercises to the Exercise Library.
	void queryClient.invalidateQueries({ queryKey: orpc.exercises.key() });
	void queryClient.invalidateQueries({
		queryKey: orpc.presets.getById.key(),
		refetchType: "none",
	});

	await queryClient.invalidateQueries({
		queryKey: orpc.presets.list.key(),
	});
}

export async function removeDeletedPresetAndInvalidateCache(
	queryClient: QueryClient,
	presetId: string,
) {
	const detailQueryKey = orpc.presets.getById.key({ type: "query", input: { id: presetId } });
	await queryClient.cancelQueries({ queryKey: detailQueryKey });
	queryClient.removeQueries({ queryKey: detailQueryKey });

	await queryClient.invalidateQueries({
		queryKey: orpc.presets.list.key(),
	});
}
