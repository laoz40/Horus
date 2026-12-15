import "server-only";

import { Effect, Layer } from "effect";
import { z } from "zod";
import { MUSCLE_GROUP_CATEGORIES } from "@/features/exercise-library/lib/muscleGroupCategories";
import { sqlClient } from "@/lib/db/sql";
import { workoutHistoryDb } from "@/features/workout-history/server/workout-history.db";
import { prHistoryDb } from "@/features/personal-records/server/pr-history.db";
import { logDatabaseError, protectedProcedure } from "@/server/procedures";
import {
	deleteAllWorkouts,
	deleteWorkout,
	listWorkouts,
} from "@/features/workout-history/server/workout-history.service";

const database = Layer.mergeAll(workoutHistoryDb, prHistoryDb).pipe(Layer.provideMerge(sqlClient));

const deleteWorkoutInputSchema = z.object({ workoutId: z.uuid() }).strict();

const deleteWorkoutOutputSchema = z
	.object({
		deletedWorkoutId: z.uuid(),
		deletedWorkoutName: z.string(),
	})
	.strict();

const deleteAllWorkoutsOutputSchema = z
	.object({
		deletedCount: z.number().int().positive(),
	})
	.strict();

const historyInputSchema = z.object({
	limit: z.number().int().min(1).max(25),
	offset: z.number().int().nonnegative(),
});

const historyItemSchema = z.object({
	id: z.uuid(),
	createdAt: z.number(),
	name: z.string(),
	durationSeconds: z.number().nullable(),
	totalVolume: z.number(),
	totalPrSets: z.number(),
	exerciseCount: z.number(),
	muscleGroups: z.array(z.enum(MUSCLE_GROUP_CATEGORIES)),
});

export type WorkoutHistoryItem = z.infer<typeof historyItemSchema>;

const historySchema = z.object({
	items: z.array(historyItemSchema),
	nextOffset: z.number().int().nonnegative().nullable(),
});

export const workoutHistoryRouter = {
	deleteAll: protectedProcedure
		.errors({
			NO_WORKOUTS: {
				message: "No workouts were found",
			},
			DATABASE_ERROR: {
				message: "The database operation failed",
			},
		})
		.input(z.object({}).strict())
		.output(deleteAllWorkoutsOutputSchema)
		.handler(({ context, errors }) =>
			Effect.runPromise(
				deleteAllWorkouts(context.userId).pipe(
					Effect.provide(database),
					Effect.catchTags({
						NO_WORKOUTS: () => Effect.fail(errors.NO_WORKOUTS()),
						DatabaseError: (error) =>
							logDatabaseError(
								"Failed to delete all workouts",
								error.cause,
								errors.DATABASE_ERROR(),
							),
					}),
					Effect.annotateLogs(context.logAnnotations),
				),
			),
		),
	delete: protectedProcedure
		.errors({
			NOT_FOUND: {
				message: "The requested workout was not found",
			},
			DATABASE_ERROR: {
				message: "The database operation failed",
			},
		})
		.input(deleteWorkoutInputSchema)
		.output(deleteWorkoutOutputSchema)
		.handler(({ input, context, errors }) =>
			Effect.runPromise(
				deleteWorkout(input.workoutId, context.userId).pipe(
					Effect.provide(database),
					Effect.map((workout) => ({
						deletedWorkoutId: workout.id,
						deletedWorkoutName: workout.name,
					})),
					Effect.catchTags({
						NOT_FOUND: () => Effect.fail(errors.NOT_FOUND()),
						DatabaseError: (error) =>
							logDatabaseError("Failed to delete workout", error.cause, errors.DATABASE_ERROR()),
					}),
					Effect.annotateLogs(context.logAnnotations),
				),
			),
		),
	list: protectedProcedure
		.errors({
			DATABASE_ERROR: {
				message: "The database operation failed",
			},
		})
		.input(historyInputSchema)
		.output(historySchema)
		.handler(({ input, context, errors }) =>
			Effect.runPromise(
				listWorkouts({ ...input, userId: context.userId }).pipe(
					Effect.provide(database),
					Effect.catchTags({
						DatabaseError: (error) =>
							logDatabaseError("Failed to list workouts", error.cause, errors.DATABASE_ERROR()),
					}),
					Effect.annotateLogs(context.logAnnotations),
				),
			),
		),
};
