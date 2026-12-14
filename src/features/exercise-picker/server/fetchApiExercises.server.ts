import "server-only";

import { Data, Effect } from "effect";
import { z } from "zod";

import {
	MUSCLE_GROUP_CATEGORIES,
	type MuscleGroupCategory,
} from "@/features/exercise-library/lib/muscleGroupCategories";
import { createSuggestionObject } from "@/features/exercise-picker/lib/convertExerciseData";
import type { ExerciseSuggestion } from "@/features/exercise-picker/lib/convertExerciseData";
import { WgerExerciseResponseSchema } from "@/features/exercise-picker/server/wgerTypes";
import { normalizeName } from "@/lib/normalizeName";

class RateLimitedError extends Data.TaggedError("RATE_LIMITED") {}

class RequestFailedError extends Data.TaggedError("REQUEST_FAILED")<{
	readonly reason: "network" | "http" | "invalid-json" | "invalid-response" | "timeout";
	readonly cause: unknown;
}> {}

type FetchApiExercisesError = RateLimitedError | RequestFailedError;

type WgerExerciseResponse = z.infer<typeof WgerExerciseResponseSchema>;

type WgerExercise = WgerExerciseResponse["results"][number];

const fetchWgerExercises = (query: string) =>
	Effect.gen(function* () {
		const url = new URL("https://wger.de/api/v2/exerciseinfo/");
		url.searchParams.set("language__code", "en");
		url.searchParams.set("limit", "10");
		url.searchParams.set("name__search", query);

		// Keep the fetch signal alive through the body read; close it on completion or interruption.
		const signal = yield* Effect.abortSignal;

		const response = yield* Effect.tryPromise({
			try: () =>
				fetch(url.toString(), {
					method: "GET",
					signal,
					next: {
						revalidate: 60 * 60 * 24 * 30, // cache for 30 days
					},
				}),
			catch: (cause) => new RequestFailedError({ reason: "network", cause }),
		});

		if (response.status === 429) {
			return yield* new RateLimitedError();
		}

		if (!response.ok) {
			return yield* new RequestFailedError({
				reason: "http",
				cause: { status: response.status, statusText: response.statusText },
			});
		}

		const responseBody: unknown = yield* Effect.tryPromise({
			try: () => response.json(),
			catch: (cause) =>
				new RequestFailedError({
					reason: cause instanceof SyntaxError ? "invalid-json" : "network",
					cause,
				}),
		});

		const parsedResponse = WgerExerciseResponseSchema.safeParse(responseBody);

		if (!parsedResponse.success) {
			return yield* new RequestFailedError({
				reason: "invalid-response",
				cause: parsedResponse.error,
			});
		}

		return parsedResponse.data;
	}).pipe(
		Effect.scoped,
		Effect.timeout("10 seconds"),
		Effect.catchTag("TimeoutError", (cause) =>
			Effect.fail(new RequestFailedError({ reason: "timeout", cause })),
		),
	);

const WGER_MUSCLE_TO_CATEGORY = new Map<string, MuscleGroupCategory>([
	["chest", "chest"],
	["pectoralis major", "chest"],
	["back", "back"],
	["lats", "back"],
	["latissimus dorsi", "back"],
	["trapezius", "back"],
	["shoulders", "shoulders"],
	["anterior deltoid", "shoulders"],
	["abs", "core"],
	["rectus abdominis", "core"],
	["obliquus externus abdominis", "core"],
	["biceps", "biceps"],
	["biceps brachii", "biceps"],
	["brachialis", "biceps"],
	["triceps", "triceps"],
	["triceps brachii", "triceps"],
	["glutes", "glutes"],
	["gluteus maximus", "glutes"],
	["legs", "legs"],
	["quads", "legs"],
	["quadriceps femoris", "legs"],
	["hamstrings", "legs"],
	["biceps femoris", "legs"],
	["calves", "legs"],
	["gastrocnemius", "legs"],
	["soleus", "legs"],
]);

function mapWgerLabelToCategory(label: string | null | undefined): MuscleGroupCategory | undefined {
	if (!label?.trim()) return undefined;

	return WGER_MUSCLE_TO_CATEGORY.get(normalizeName(label));
}

function mapWgerMuscleGroups(exercise: WgerExercise): MuscleGroupCategory[] {
	const mapped = new Set<MuscleGroupCategory>();

	for (const muscle of [...(exercise.muscles ?? []), ...(exercise.muscles_secondary ?? [])]) {
		const category = mapWgerLabelToCategory(muscle.name_en) ?? mapWgerLabelToCategory(muscle.name);

		if (category) mapped.add(category);
	}

	if (mapped.size === 0) {
		const fallbackCategory = mapWgerLabelToCategory(exercise.category?.name);

		if (fallbackCategory) mapped.add(fallbackCategory);
	}

	return MUSCLE_GROUP_CATEGORIES.filter((category) => mapped.has(category));
}

const convertWgerExercise = (exercise: WgerExercise): ExerciseSuggestion | undefined => {
	const englishTranslation = exercise.translations?.find(
		(translation) => translation.language === 2 && translation.name.trim().length > 0,
	);

	if (!englishTranslation) return undefined;

	const name = englishTranslation.name;

	if (!name) return undefined;

	return createSuggestionObject({
		id: String(exercise.id),
		name,
		muscleGroups: mapWgerMuscleGroups(exercise),
	});
};

export const fetchApiExercises = (
	query: string,
): Effect.Effect<ExerciseSuggestion[], FetchApiExercisesError> =>
	Effect.gen(function* () {
		const parsedResponse = yield* fetchWgerExercises(query);

		return parsedResponse.results.flatMap((exercise) => {
			const suggestion = convertWgerExercise(exercise);

			if (!suggestion) {
				return [];
			}

			return [suggestion];
		});
	});
