import "server-only";

import { Context, Effect, Layer, Schema } from "effect";
import { SqlClient, SqlSchema } from "effect/sql";
import { DatabaseError, withDatabaseError } from "@/lib/db/database";
import {
	exercisePersonalRecordCtes,
	exercisePrAggregateFields,
	exercisePrAggregateQuery,
} from "@/lib/db/exercise-personal-records";
import type { ExercisePrs } from "@/features/personal-records/server/pr-history.functions";

const personalRecordsQuerySchema = Schema.Struct({
	userId: Schema.String,
	normalizedExerciseName: Schema.String,
});

const personalRecordSetSchema = Schema.Struct({
	id: Schema.NullOr(Schema.String),
	weight: Schema.NullOr(Schema.Finite),
	reps: Schema.NullOr(Schema.Finite),
	completedAtMs: Schema.NullOr(Schema.Finite),
});

const personalRecordsRowSchema = Schema.Struct({
	hasHistory: Schema.Boolean,
	weightId: Schema.NullOr(Schema.String),
	weightWeight: Schema.NullOr(Schema.Finite),
	weightReps: Schema.NullOr(Schema.Finite),
	weightCompletedAtMs: Schema.NullOr(Schema.Finite),
	volumeId: Schema.NullOr(Schema.String),
	volumeWeight: Schema.NullOr(Schema.Finite),
	volumeReps: Schema.NullOr(Schema.Finite),
	volumeCompletedAtMs: Schema.NullOr(Schema.Finite),
	bodyweightRepsId: Schema.NullOr(Schema.String),
	bodyweightRepsWeight: Schema.NullOr(Schema.Finite),
	bodyweightRepsReps: Schema.NullOr(Schema.Finite),
	bodyweightRepsCompletedAtMs: Schema.NullOr(Schema.Finite),
});

export interface ExercisePersonalRecordsRow {
	hasHistory: boolean;
	weight: {
		id: string;
		weight: number;
		reps: number;
		completedAtMs: number;
	} | null;
	volume: {
		id: string;
		weight: number;
		reps: number;
		completedAtMs: number;
	} | null;
	bodyweightReps: {
		id: string;
		weight: number;
		reps: number;
		completedAtMs: number;
	} | null;
}

function mapPersonalRecordSet(
	set: typeof personalRecordSetSchema.Type,
): ExercisePersonalRecordsRow["weight"] {
	if (set.id === null || set.weight === null || set.reps === null) {
		return null;
	}

	return {
		id: set.id,
		weight: set.weight,
		reps: set.reps,
		completedAtMs: set.completedAtMs ?? 0,
	};
}

export class PersonalRecordsDb extends Context.Service<
	PersonalRecordsDb,
	{
		readonly getExercisePr: (query: {
			userId: string;
			normalizedExerciseName: string;
		}) => Effect.Effect<ExercisePrs, DatabaseError>;
		readonly getExercisePersonalRecords: (query: {
			userId: string;
			normalizedExerciseName: string;
		}) => Effect.Effect<ExercisePersonalRecordsRow[], DatabaseError>;
	}
>()("horus/PersonalRecordsDb") {}

export const personalRecordsDb = Layer.effect(
	PersonalRecordsDb,
	Effect.gen(function* () {
		const sql = yield* SqlClient.SqlClient;

		const getExercisePr = SqlSchema.findOne({
			Request: personalRecordsQuerySchema,
			Result: Schema.Struct(exercisePrAggregateFields),
			execute: (query) => exercisePrAggregateQuery(sql, query),
		});

		const getExercisePersonalRecords = SqlSchema.findAll({
			Request: personalRecordsQuerySchema,
			Result: personalRecordsRowSchema,
			execute: (query) => sql`
				WITH ${exercisePersonalRecordCtes(sql, query)}
				SELECT
					(SELECT count(*) > 0 FROM matching_completed_sets) AS "hasHistory",
					weight_pr.set_id AS "weightId",
					weight_pr.set_weight::double precision AS "weightWeight",
					weight_pr.set_reps::double precision AS "weightReps",
					weight_pr.completed_at_ms AS "weightCompletedAtMs",
					volume_pr.set_id AS "volumeId",
					volume_pr.set_weight::double precision AS "volumeWeight",
					volume_pr.set_reps::double precision AS "volumeReps",
					volume_pr.completed_at_ms AS "volumeCompletedAtMs",
					bodyweight_reps_pr.set_id AS "bodyweightRepsId",
					bodyweight_reps_pr.set_weight::double precision AS "bodyweightRepsWeight",
					bodyweight_reps_pr.set_reps::double precision AS "bodyweightRepsReps",
					bodyweight_reps_pr.completed_at_ms AS "bodyweightRepsCompletedAtMs"
				FROM (SELECT 1) AS _one
				LEFT JOIN weight_pr ON true
				LEFT JOIN volume_pr ON true
				LEFT JOIN bodyweight_reps_pr ON true
			`,
		});

		return {
			getExercisePr: (query) => withDatabaseError(getExercisePr(query)),
			getExercisePersonalRecords: (query) =>
				getExercisePersonalRecords(query).pipe(
					Effect.map((rows) =>
						rows.map((row) => ({
							hasHistory: row.hasHistory,
							weight: mapPersonalRecordSet({
								id: row.weightId,
								weight: row.weightWeight,
								reps: row.weightReps,
								completedAtMs: row.weightCompletedAtMs,
							}),
							volume: mapPersonalRecordSet({
								id: row.volumeId,
								weight: row.volumeWeight,
								reps: row.volumeReps,
								completedAtMs: row.volumeCompletedAtMs,
							}),
							bodyweightReps: mapPersonalRecordSet({
								id: row.bodyweightRepsId,
								weight: row.bodyweightRepsWeight,
								reps: row.bodyweightRepsReps,
								completedAtMs: row.bodyweightRepsCompletedAtMs,
							}),
						})),
					),
					Effect.mapError((cause) => new DatabaseError({ cause })),
				),
		} satisfies PersonalRecordsDb["Service"];
	}),
);
