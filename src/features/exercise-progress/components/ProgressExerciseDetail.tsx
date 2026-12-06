"use client";

import type { ReactElement } from "react";

import { PageHeader } from "@/components/PageHeader";
import PersonalRecordsSection from "@/features/personal-records/components/PersonalRecordsSection";
import RecentSetsSection from "@/features/exercise-progress/components/RecentSetsSection";
import WeightProgressionSection from "@/features/exercise-progress/components/WeightProgressionSection";

interface ProgressExerciseDetailProps {
	exerciseName: string;
}

export default function ProgressExerciseDetail({
	exerciseName,
}: ProgressExerciseDetailProps): ReactElement {
	return (
		<div className="flex min-h-0 flex-1 flex-col overflow-hidden">
			<div className="relative right-1/2 left-1/2 -mr-[50vw] -ml-[50vw] w-screen shrink-0 border-b bg-sidebar dark:bg-sidebar">
				<PageHeader
					title={exerciseName}
					backHref="/progress"
					backLabel="Back to progress"
					className="mx-auto max-w-5xl px-4 py-2"
				/>
			</div>

			<div className="no-scrollbar flex min-h-0 flex-1 flex-col overflow-y-auto px-4 pt-4 pb-6">
				<WeightProgressionSection exerciseName={exerciseName} />
				<RecentSetsSection exerciseName={exerciseName} />
				<PersonalRecordsSection exerciseName={exerciseName} />
			</div>
		</div>
	);
}
