import { orpc } from "@/lib/orpc/client";

export const WORKOUTS_PER_PAGE = 7;

export const workoutHistoryQueryOptions = orpc.workouts.list.infiniteOptions({
	input: (offset: number) => ({ limit: WORKOUTS_PER_PAGE, offset }),
	initialPageParam: 0,
	getNextPageParam: (lastPage) => lastPage.nextOffset ?? undefined,
	throwOnError: true,
});
