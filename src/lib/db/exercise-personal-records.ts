import "server-only";

import { Schema } from "effect";
import type { SqlClient } from "effect/sql";

interface ExercisePersonalRecordQuery {
	readonly userId: string;
	readonly normalizedExerciseName: string;
}

interface ExercisePrSummaryCutoff {
	readonly createdAt: Date;
	readonly workoutId: string;
}

type ExercisePrSummaryQuery =
	| {
			readonly userId: string;
			readonly normalizedExerciseName: string;
			readonly cutoff?: ExercisePrSummaryCutoff;
	  }
	| {
			readonly userId: string;
			readonly exerciseIds: readonly string[];
			readonly cutoff?: ExercisePrSummaryCutoff;
	  };

export const exercisePrSummaryFields = {
	hasHistory: Schema.Boolean,
	highestWeight: Schema.Finite,
	highestVolume: Schema.Finite,
	highestBodyweightReps: Schema.Finite,
};

export function exercisePrSummaryQuery(sql: SqlClient.SqlClient, query: ExercisePrSummaryQuery) {
	const empty = sql``;

	// Build the query shape for either a single exercise name or a batch of exercise IDs.
	let selectExerciseId = empty;
	let exerciseJoin = empty;
	let exerciseFilter = empty;
	let groupBy = empty;

	if ("normalizedExerciseName" in query) {
		// Combine all matching exercises into one summary row.
		exerciseJoin = sql`INNER JOIN exercises ON exercises.id = w_exercises.exercise_id`;
		exerciseFilter = sql`
			AND exercises.user_id = ${query.userId}
			AND exercises.normalized_name = ${query.normalizedExerciseName}
		`;
	} else {
		// Return one summary row per exercise ID.
		selectExerciseId = sql`w_exercises.exercise_id AS "exerciseId",`;
		exerciseFilter = sql`AND w_exercises.exercise_id = ANY(${query.exerciseIds}::uuid[])`;
		groupBy = sql`GROUP BY w_exercises.exercise_id`;
	}

	// Optionally exclude the cutoff workout and anything after it (workout ID breaks ties).
	let cutoffFilter = empty;

	if (query.cutoff) {
		cutoffFilter = sql`
			AND (
				workouts.created_at < ${query.cutoff.createdAt}
				OR (
					workouts.created_at = ${query.cutoff.createdAt}
					AND workouts.id < ${query.cutoff.workoutId}::uuid
				)
			)
		`;
	}

	// Compute PR highs across completed sets only.
	return sql`
		SELECT
			${selectExerciseId}
			count(*) > 0 AS "hasHistory",
			coalesce(
				max(w_sets.weight) FILTER (WHERE w_sets.weight > 0),
				0
			)::double precision AS "highestWeight",
			coalesce(
				max(w_sets.weight * w_sets.reps) FILTER (WHERE w_sets.weight > 0),
				0
			)::double precision AS "highestVolume",
			coalesce(
				max(w_sets.reps) FILTER (WHERE w_sets.weight = 0),
				0
			)::double precision AS "highestBodyweightReps"
		FROM workout_sets AS w_sets
		INNER JOIN workout_exercises AS w_exercises
			ON w_exercises.id = w_sets.workout_exercise_id
		INNER JOIN workouts ON workouts.id = w_exercises.workout_id
		${exerciseJoin}
		WHERE workouts.user_id = ${query.userId}
			AND w_sets.completed = true
			${exerciseFilter}
			${cutoffFilter}
		${groupBy}
	`;
}

export function exercisePrLookup(
	sql: SqlClient.SqlClient,
	{ userId, normalizedExerciseName }: ExercisePersonalRecordQuery,
) {
	return sql`
		matching_completed_sets AS (
			SELECT
				w_sets.id AS set_id,
				w_sets.weight AS set_weight,
				w_sets.reps AS set_reps,
				(extract(epoch FROM workouts.created_at) * 1000)::double precision AS completed_at_ms,
				workouts.id AS workout_id,
				w_exercises.position AS exercise_position,
				w_sets.position AS set_position
			FROM workout_sets AS w_sets
			INNER JOIN workout_exercises AS w_exercises
				ON w_exercises.id = w_sets.workout_exercise_id
			INNER JOIN workouts ON workouts.id = w_exercises.workout_id
			INNER JOIN exercises ON exercises.id = w_exercises.exercise_id
			WHERE workouts.user_id = ${userId}
				AND exercises.user_id = ${userId}
				AND exercises.normalized_name = ${normalizedExerciseName}
				AND w_sets.completed = true
		),
		weight_pr AS (
			SELECT set_id, set_weight, set_reps, completed_at_ms
			FROM matching_completed_sets
			WHERE set_weight > 0
			ORDER BY set_weight DESC, completed_at_ms ASC, workout_id ASC, exercise_position ASC, set_position ASC
			LIMIT 1
		),
		volume_pr AS (
			SELECT set_id, set_weight, set_reps, completed_at_ms
			FROM matching_completed_sets
			WHERE set_weight * set_reps > 0
			ORDER BY set_weight * set_reps DESC, completed_at_ms ASC, workout_id ASC, exercise_position ASC, set_position ASC
			LIMIT 1
		),
		bodyweight_reps_pr AS (
			SELECT set_id, set_weight, set_reps, completed_at_ms
			FROM matching_completed_sets
			WHERE set_weight = 0 AND set_reps > 0
			ORDER BY set_reps DESC, completed_at_ms ASC, workout_id ASC, exercise_position ASC, set_position ASC
			LIMIT 1
		)
	`;
}
