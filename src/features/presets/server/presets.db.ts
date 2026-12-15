import "server-only";

import { Array, Context, Effect, Layer, Option, Schema } from "effect";
import { SqlClient, SqlSchema } from "effect/sql";
import {
	MUSCLE_GROUP_CATEGORIES,
	type MuscleGroupCategory,
} from "@/features/exercise-library/lib/muscleGroupCategories";
import { DatabaseError, withDatabaseError } from "@/lib/db/database";

const presetIconSchema = Schema.Literals(MUSCLE_GROUP_CATEGORIES);

const presetQuerySchema = Schema.Struct({
	presetId: Schema.String,
	userId: Schema.String,
});

const presetRowSchema = Schema.Struct({
	id: Schema.String,
	name: Schema.String,
	icon: Schema.NullOr(presetIconSchema),
});

const presetExerciseRowSchema = Schema.Struct({
	exerciseId: Schema.String,
	name: Schema.String,
	muscleGroups: Schema.mutable(Schema.Array(presetIconSchema)),
	setCount: Schema.Int,
});

type StoredPreset = typeof presetRowSchema.Type;

interface StoredPresetDetail extends StoredPreset {
	exercises: Array<typeof presetExerciseRowSchema.Type>;
}

interface PresetExerciseWriteRow {
	exerciseId: string;
	setCount: number;
}

export class PresetsDb extends Context.Service<
	PresetsDb,
	{
		readonly list: (userId: string) => Effect.Effect<StoredPreset[], DatabaseError>;
		readonly getById: (
			query: typeof presetQuerySchema.Type,
		) => Effect.Effect<StoredPresetDetail | null, DatabaseError>;
		readonly create: (input: {
			userId: string;
			name: string;
			icon: MuscleGroupCategory | null;
		}) => Effect.Effect<StoredPreset, DatabaseError>;
		readonly update: (input: {
			presetId: string;
			userId: string;
			name: string;
			icon: MuscleGroupCategory | null;
		}) => Effect.Effect<StoredPreset | null, DatabaseError>;
		readonly delete: (
			query: typeof presetQuerySchema.Type,
		) => Effect.Effect<StoredPreset | null, DatabaseError>;
		readonly deleteExercises: (presetId: string) => Effect.Effect<void, DatabaseError>;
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
			getById: (query) =>
				Effect.gen(function* () {
					const findPresetQuery = SqlSchema.findOneOption({
						Request: presetQuerySchema,
						Result: presetRowSchema,
						execute: ({ presetId, userId }) => sql`
							SELECT id, name, icon
							FROM presets
							WHERE id = ${presetId}::uuid AND user_id = ${userId}
							LIMIT 1
						`,
					});

					const preset = Option.getOrNull(yield* findPresetQuery(query));

					if (preset === null) return null;

					const findExercisesQuery = SqlSchema.findAll({
						Request: Schema.String,
						Result: presetExerciseRowSchema,
						execute: (presetId) => sql`
							SELECT
								e.id AS "exerciseId",
								e.name,
								coalesce(
									array_agg(mg.name ORDER BY mg.name) FILTER (WHERE mg.name IS NOT NULL),
									array[]::text[]
								) AS "muscleGroups",
								pe.set_count AS "setCount"
							FROM preset_exercises pe
							JOIN exercises e ON e.id = pe.exercise_id
							LEFT JOIN exercise_muscle_groups emg ON emg.exercise_id = e.id
							LEFT JOIN muscle_groups mg ON mg.id = emg.muscle_group_id
							WHERE pe.preset_id = ${presetId}::uuid
							GROUP BY pe.id, e.id
							ORDER BY pe.position ASC
						`,
					});

					const exercises = yield* findExercisesQuery(preset.id);

					return { ...preset, exercises };
				}).pipe(withDatabaseError),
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
			update: (input) => {
				const updatePresetQuery = SqlSchema.findOneOption({
					Request: Schema.Struct({
						...presetQuerySchema.fields,
						name: Schema.String,
						icon: Schema.NullOr(presetIconSchema),
					}),
					Result: presetRowSchema,
					execute: (preset) => sql`
						UPDATE presets
						SET name = ${preset.name}, icon = ${preset.icon}
						WHERE id = ${preset.presetId}::uuid AND user_id = ${preset.userId}
						RETURNING id, name, icon
					`,
				});

				return updatePresetQuery(input).pipe(Effect.map(Option.getOrNull), withDatabaseError);
			},
			delete: (query) => {
				const deletePresetQuery = SqlSchema.findOneOption({
					Request: presetQuerySchema,
					Result: presetRowSchema,
					execute: ({ presetId, userId }) => sql`
						DELETE FROM presets
						WHERE id = ${presetId}::uuid AND user_id = ${userId}
						RETURNING id, name, icon
					`,
				});

				return deletePresetQuery(query).pipe(Effect.map(Option.getOrNull), withDatabaseError);
			},
			deleteExercises: (presetId) => {
				const deleteExercisesQuery = SqlSchema.void({
					Request: Schema.String,
					execute: (id) => sql`
						DELETE FROM preset_exercises
						WHERE preset_id = ${id}::uuid
					`,
				});

				return deleteExercisesQuery(presetId).pipe(withDatabaseError);
			},
			insertExercises: ({ presetId, exercises }) => {
				const rows = exercises.map((exercise, position) => ({
					preset_id: presetId,
					exercise_id: exercise.exerciseId,
					position,
					set_count: exercise.setCount,
				}));

				if (!Array.isArrayNonEmpty(rows)) return Effect.void;

				return sql`INSERT INTO preset_exercises ${sql.insert(rows)}`.pipe(
					Effect.asVoid,
					withDatabaseError,
				);
			},
		} satisfies PresetsDb["Service"];
	}),
);
