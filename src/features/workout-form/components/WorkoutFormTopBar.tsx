"use client";

import { type ReactElement } from "react";

import { ConfirmNavButton } from "@/components/ConfirmNavButton";
import { useWorkoutTimer } from "@/features/workout-form/hooks/useWorkoutTimer";
import { formatDurationFull } from "@/lib/time";
import type { WorkoutFormMode } from "@/features/workout-form/components/WorkoutForm";

import WorkoutExitLink from "@/features/workout-form/components/WorkoutExitLink";

interface WorkoutFormTopBarProps {
	initialDurationSeconds: number;
	startedAtMs: number;
	mode: WorkoutFormMode["kind"];
	isSubmitting: boolean;
	isFinishDisabled: boolean;
}

interface WorkoutDurationProps {
	initialDurationSeconds: number;
	startedAtMs: number;
}

function WorkoutDuration({
	initialDurationSeconds,
	startedAtMs,
}: WorkoutDurationProps): ReactElement {
	const { durationSeconds } = useWorkoutTimer({ initialDurationSeconds, startedAtMs });

	return <span>{formatDurationFull(durationSeconds)}</span>;
}

export default function WorkoutFormTopBar({
	initialDurationSeconds,
	startedAtMs,
	mode,
	isSubmitting,
	isFinishDisabled,
}: WorkoutFormTopBarProps): ReactElement {
	return (
		<div className="ios-safe-area-top relative right-1/2 left-1/2 -mr-[50vw] -ml-[50vw] w-screen border-b bg-sidebar dark:bg-sidebar">
			<div className="mx-auto flex max-w-5xl flex-row items-center justify-between px-4 py-2">
				<WorkoutExitLink
					href={mode === "edit" ? "/workouts" : "/"}
					isCreate={mode === "create"}
				/>
				<WorkoutDuration
					initialDurationSeconds={initialDurationSeconds}
					startedAtMs={startedAtMs}
				/>
				<ConfirmNavButton
					type="submit"
					form="workout-form"
					isPending={isSubmitting}
					disabled={isFinishDisabled}
					aria-label={isSubmitting ? "Saving" : "Finish"}
				/>
			</div>
		</div>
	);
}
