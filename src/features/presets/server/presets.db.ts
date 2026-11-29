import "server-only";

import { Context, Effect, Layer, Schema } from "effect";
import { SqlClient, SqlSchema } from "effect/sql";
import {
	MUSCLE_GROUP_CATEGORIES,
	type MuscleGroupCategory,
} from "@/features/exercise-library/lib/muscleGroupCategories";
import { DatabaseError, withDatabaseError } from "@/lib/db/database";

const presetIconSchema = Schema.Literals(MUSCLE_GROUP_CATEGORIES);

const presetRowSchema = Schema.Struct({
	id: Schema.String,
	name: Schema.String,
	icon: Schema.NullOr(presetIconSchema),
});

type StoredPreset = typeof presetRowSchema.Type;

type PresetExerciseWriteRow = {
	exerciseId: string;
	setCount: number;
};

export class PresetsDb extends Context.Service<
	PresetsDb,
	{
		readonly list: (userId: string) => Effect.Effect<StoredPreset[], DatabaseError>;
		readonly create: (input: {
			userId: string;
			name: string;
			icon: MuscleGroupCategory | null;
		}) => Effect.Effect<StoredPreset, DatabaseError>;
		readonly insertExercises: (input: {
			presetId: string;
			exercises: readonly PresetExerciseWriteRow[];
		}) => Effect.Effect<void, DatabaseError>;
	}
>()("horus/PresetsDb") {}

export const presetsDb = Layer.effect(
	PresetsDb,
	Effect.gen(function* () {
		const sql = yield* SqlClient.SqlClient;

		return {
			list: (userId) => {
				const listPresetsQuery = SqlSchema.findAll({
					Request: Schema.String,
					Result: presetRowSchema,
					execute: (ownerId) => sql`
						SELECT id, name, icon
						FROM presets
						WHERE user_id = ${ownerId}
						ORDER BY created_at ASC, id ASC
					`,
				});

				return listPresetsQuery(userId).pipe(withDatabaseError);
			},
			create: (input) => {
				const insertPresetQuery = SqlSchema.findOne({
					Request: Schema.Struct({
						userId: Schema.String,
						name: Schema.String,
						icon: Schema.NullOr(presetIconSchema),
					}),
					Result: presetRowSchema,
					execute: (preset) => sql`
						INSERT INTO presets (user_id, name, icon)
						VALUES (${preset.userId}, ${preset.name}, ${preset.icon})
						RETURNING id, name, icon
					`,
				});

				return insertPresetQuery(input).pipe(withDatabaseError);
			},
			insertExercises: ({ presetId, exercises }) => {
				if (exercises.length === 0) return Effect.void;

				const rows = exercises.map((exercise, position) => ({
					preset_id: presetId,
					exercise_id: exercise.exerciseId,
					position,
					set_count: exercise.setCount,
				}));

				return sql`INSERT INTO preset_exercises ${sql.insert(rows)}`.pipe(
					Effect.asVoid,
					withDatabaseError,
				);
			},
		} satisfies PresetsDb["Service"];
	}),
);
