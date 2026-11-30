import { orpc } from "@/lib/orpc/client";
import { shouldRetryByIdQuery } from "@/lib/orpc/retryByIdQuery";

export function workoutByIdQueryOptions(workoutId: string) {
	return orpc.workouts.getById.queryOptions({
		input: { id: workoutId },
		retry: shouldRetryByIdQuery,
	});
}
