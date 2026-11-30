import "server-only";

import { Effect, Layer } from "effect";
import { z } from "zod";
import {
	CreatePresetInputSchema,
	PresetDetailSchema,
	PresetListItemSchema,
	PresetListOutputSchema,
} from "@/features/presets/lib/validatePreset";
import { presetsDb } from "@/features/presets/server/presets.db";
import {
	createPreset,
	getPresetById,
	listPresets,
} from "@/features/presets/server/presets.service";
import { workoutExerciseDb } from "@/features/workout-form/server/workout-exercises.db";
import { sqlClient } from "@/lib/db/sql";
import { databaseError, logDatabaseError, protectedProcedure } from "@/server/procedures";

const database = Layer.mergeAll(presetsDb, workoutExerciseDb).pipe(Layer.provideMerge(sqlClient));

const listPresetsInputSchema = z.object({ userId: z.string().optional() }).strict().optional();

export const presetsRouter = {
	list: protectedProcedure
		.errors(databaseError)
		.input(listPresetsInputSchema)
		.output(PresetListOutputSchema)
		.handler(({ input, context, errors }) => {
			if (input?.userId !== undefined && input.userId !== context.userId) {
				throw errors.UNAUTHORIZED();
			}

			return Effect.runPromise(
				listPresets(context.userId).pipe(
					Effect.provide(database),
					Effect.catchTags({
						DatabaseError: (error) =>
							logDatabaseError("Failed to list presets", error.cause, errors.DATABASE_ERROR()),
					}),
					Effect.annotateLogs(context.logAnnotations),
				),
			);
		}),
	getById: protectedProcedure
		.errors({
			...databaseError,
			NOT_FOUND: {
				message: "The requested preset was not found",
			},
		})
		.input(z.object({ id: z.uuid() }).strict())
		.output(PresetDetailSchema)
		.handler(({ input, context, errors }) =>
			Effect.runPromise(
				getPresetById({ presetId: input.id, userId: context.userId }).pipe(
					Effect.provide(database),
					Effect.catchTags({
						NOT_FOUND: () => Effect.fail(errors.NOT_FOUND()),
						DatabaseError: (error) =>
							logDatabaseError("Failed to load preset", error.cause, errors.DATABASE_ERROR()),
					}),
					Effect.annotateLogs(context.logAnnotations),
				),
			),
		),
	create: protectedProcedure
		.errors(databaseError)
		.input(CreatePresetInputSchema)
		.output(PresetListItemSchema)
		.handler(({ input, context, errors }) =>
			Effect.runPromise(
				createPreset({ userId: context.userId, preset: input }).pipe(
					Effect.provide(database),
					Effect.catchTags({
						DatabaseError: (error) =>
							logDatabaseError("Failed to create preset", error.cause, errors.DATABASE_ERROR()),
					}),
					Effect.annotateLogs(context.logAnnotations),
				),
			),
		),
};
