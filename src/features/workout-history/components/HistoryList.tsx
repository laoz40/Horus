"use client";

import type { WorkoutHistoryItem } from "@/features/workout-history/server/workout-history.router";

import WorkoutCard from "@/features/workout-history/components/WorkoutCard";
import { WorkoutCardSkeletonList } from "@/features/workout-history/components/HistoryWorkoutCardSkeleton";
import { WORKOUTS_PER_PAGE } from "@/features/workout-history/lib/workoutHistoryQuery";

export default function HistoryList({
	workouts,
	isLoading,
	isPrPending,
}: {
	workouts: WorkoutHistoryItem[];
	isLoading: boolean;
	isPrPending: boolean;
}) {
	if (workouts.length === 0) {
		if (isLoading) {
			return <WorkoutCardSkeletonList count={WORKOUTS_PER_PAGE} />;
		}

		return (
			<div className="space-y-4 md:space-y-5">
				<div className="border border-border/80 bg-card px-5 py-10 text-center text-sm text-muted-foreground">
					No saved workouts. Try creating one!
				</div>
			</div>
		);
	}

	return (
		<div className="space-y-4 md:space-y-5">
			{workouts.map((workout) => (
				<WorkoutCard
					key={workout.id}
					workout={workout}
					isPrPending={isPrPending}
				/>
			))}
		</div>
	);
}
