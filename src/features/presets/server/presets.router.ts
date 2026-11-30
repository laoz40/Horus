import "server-only";

import { Effect, Layer } from "effect";
import { z } from "zod";
import {
	CreatePresetInputSchema,
	PresetDetailSchema,
	PresetListItemSchema,
	PresetListOutputSchema,
	UpdatePresetInputSchema,
} from "@/features/presets/lib/validatePreset";
import { presetsDb } from "@/features/presets/server/presets.db";
import {
	createPreset,
	deletePreset,
	getPresetById,
	listPresets,
	updatePreset,
} from "@/features/presets/server/presets.service";
import { workoutExerciseDb } from "@/features/workout-form/server/workout-exercises.db";
import type { DatabaseError } from "@/lib/db/database";
import { sqlClient } from "@/lib/db/sql";
import { databaseError, logDatabaseError, protectedProcedure } from "@/server/procedures";

const database = Layer.mergeAll(presetsDb, workoutExerciseDb).pipe(Layer.provideMerge(sqlClient));

const listPresetsInputSchema = z.object({ userId: z.string().optional() }).strict().optional();

const presetByIdInputSchema = z.object({ id: z.uuid() }).strict();

const presetNotFoundError = {
	...databaseError,
	NOT_FOUND: {
		message: "The requested preset was not found",
	},
};

function presetNotFoundErrorHandlers<NotFoundError, DatabaseRpcError>(
	errors: {
		NOT_FOUND: () => NotFoundError;
		DATABASE_ERROR: () => DatabaseRpcError;
	},
	databaseErrorMessage: string,
) {
	return {
		NOT_FOUND: () => Effect.fail(errors.NOT_FOUND()),
		DatabaseError: (error: DatabaseError) =>
			logDatabaseError(databaseErrorMessage, error.cause, errors.DATABASE_ERROR()),
	};
}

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
		.errors(presetNotFoundError)
		.input(presetByIdInputSchema)
		.output(PresetDetailSchema)
		.handler(({ input, context, errors }) =>
			Effect.runPromise(
				getPresetById({ presetId: input.id, userId: context.userId }).pipe(
					Effect.provide(database),
					Effect.catchTags(presetNotFoundErrorHandlers(errors, "Failed to load preset")),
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
	update: protectedProcedure
		.errors(presetNotFoundError)
		.input(UpdatePresetInputSchema)
		.output(PresetListItemSchema)
		.handler(({ input, context, errors }) =>
			Effect.runPromise(
				updatePreset({
					userId: context.userId,
					presetId: input.id,
					preset: { name: input.name, icon: input.icon, exercises: input.exercises },
				}).pipe(
					Effect.provide(database),
					Effect.catchTags(presetNotFoundErrorHandlers(errors, "Failed to update preset")),
					Effect.annotateLogs(context.logAnnotations),
				),
			),
		),
	delete: protectedProcedure
		.errors(presetNotFoundError)
		.input(presetByIdInputSchema)
		.output(PresetListItemSchema)
		.handler(({ input, context, errors }) =>
			Effect.runPromise(
				deletePreset({ presetId: input.id, userId: context.userId }).pipe(
					Effect.provide(database),
					Effect.catchTags(presetNotFoundErrorHandlers(errors, "Failed to delete preset")),
					Effect.annotateLogs(context.logAnnotations),
				),
			),
		),
};
