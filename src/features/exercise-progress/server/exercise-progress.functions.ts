import {
	markExerciseWeightProgressionPeriodPeaks,
	type ExerciseWeightProgressionPoint,
} from "@/features/exercise-progress/lib/exerciseWeightProgression";
import type {
	RecentSetRow,
	WeeklyWeightProgressionRow,
} from "@/features/exercise-progress/server/exercise-progress.db";
import { buildSetPrTypes } from "@/features/personal-records/lib/setPr";

export function buildWeeklyWeightProgression(
	rows: WeeklyWeightProgressionRow[],
): ExerciseWeightProgressionPoint[] {
	return markExerciseWeightProgressionPeriodPeaks(rows);
}

export function buildRecentSets(rows: RecentSetRow[]) {
	return rows.map((row) => {
		const prTypes = buildSetPrTypes(row.allTimePrs);

		return {
			id: row.id,
			weight: row.weight,
			reps: row.reps,
			completedAtMs: row.completedAtMs,
			isPr: prTypes.length > 0,
			prTypes,
		};
	});
}
