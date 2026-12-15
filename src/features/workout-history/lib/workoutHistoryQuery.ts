import type { QueryClient } from "@tanstack/react-query";
import type { MuscleGroupCategory } from "@/features/exercise-library/lib/muscleGroupCategories";
import type { WorkoutForSave } from "@/features/workout-form/lib/validateWorkout";
import { orpc } from "@/lib/orpc/client";

export const WORKOUTS_PER_PAGE = 7;

export const workoutHistoryQueryOptions = orpc.workouts.list.infiniteOptions({
	input: (offset: number) => ({ limit: WORKOUTS_PER_PAGE, offset }),
	initialPageParam: 0,
	getNextPageParam: (lastPage) => lastPage.nextOffset ?? undefined,
	select: (history) => history.pages.flatMap((page) => page.items),
	throwOnError: true,
});

export type WorkoutHistoryItem = Awaited<
	ReturnType<typeof orpc.workouts.list.call>
>["items"][number];

const historyQuery = { queryKey: workoutHistoryQueryOptions.queryKey, exact: true };

export async function applyWorkoutHistoryEdit({
	queryClient,
	workoutId,
	workout,
}: {
	queryClient: QueryClient;
	workoutId: string;
	workout: WorkoutForSave;
}) {
	await queryClient.cancelQueries(historyQuery);

	const fields = summarizeWorkoutEdit(workout);

	const previousWorkout = changeCachedWorkout({
		queryClient,
		workoutId,
		change: (item) => [{ ...item, ...fields }],
	});

	if (!previousWorkout) return;

	return () => {
		// Restore the editable summary fields. PR totals may have been refreshed in the meantime.
		const { name, durationSeconds, totalVolume, exerciseCount, muscleGroups } = previousWorkout;
		changeCachedWorkout({
			queryClient,
			workoutId,
			change: (item) => [
				{ ...item, name, durationSeconds, totalVolume, exerciseCount, muscleGroups },
			],
		});
	};
}

export async function removeWorkoutFromHistory(queryClient: QueryClient, workoutId: string) {
	await queryClient.cancelQueries(historyQuery);
	changeCachedWorkout({ queryClient, workoutId, change: () => [] });
}

export function refreshWorkoutHistory(
	queryClient: QueryClient,
	reason: "save" | "delete" | "merge",
) {
	return queryClient.invalidateQueries({
		...historyQuery,
		// A save waits for fresh summaries and PR totals even while the feed is unmounted.
		refetchType: reason === "save" ? "all" : "active",
	});
}

function changeCachedWorkout({
	queryClient,
	workoutId,
	change,
}: {
	queryClient: QueryClient;
	workoutId: string;
	change: (item: WorkoutHistoryItem) => WorkoutHistoryItem[];
}): WorkoutHistoryItem | undefined {
	let previousWorkout: WorkoutHistoryItem | undefined;

	queryClient.setQueryData(historyQuery.queryKey, (history) => {
		if (!history) return history;

		return {
			...history,
			pages: history.pages.map((page) => ({
				...page,
				items: page.items.flatMap((item) => {
					if (item.id !== workoutId) return [item];

					previousWorkout ??= item;

					return change(item);
				}),
			})),
		};
	});

	return previousWorkout;
}

interface WorkoutEditSummary {
	name: string;
	durationSeconds: number | null;
	totalVolume: number;
	exerciseCount: number;
	muscleGroups: MuscleGroupCategory[];
}

function summarizeWorkoutEdit(workout: WorkoutForSave): WorkoutEditSummary {
	const totalVolume = workout.exercises.reduce(
		(workoutTotal, exercise) =>
			workoutTotal +
			exercise.sets.reduce(
				(exerciseTotal, set) =>
					set.completed ? exerciseTotal + set.weight * set.reps : exerciseTotal,
				0,
			),
		0,
	);

	const muscleGroups = [
		...new Set(workout.exercises.flatMap((exercise) => exercise.global.muscleGroups ?? [])),
	].toSorted((left, right) => left.localeCompare(right));

	return {
		name: workout.name,
		durationSeconds: workout.durationSeconds,
		totalVolume,
		exerciseCount: workout.exercises.length,
		muscleGroups,
	};
}
