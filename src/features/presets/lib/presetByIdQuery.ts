import { orpc } from "@/lib/orpc/client";
import { shouldRetryByIdQuery } from "@/lib/orpc/retryByIdQuery";

export function presetByIdQueryOptions(presetId: string, options?: { enabled?: boolean }) {
	return orpc.presets.getById.queryOptions({
		input: { id: presetId },
		enabled: options?.enabled,
		// Always resolve fresh Preset data per workout start and avoid mid-workout refetches.
		gcTime: 0,
		refetchOnWindowFocus: false,
		refetchOnReconnect: false,
		retry: shouldRetryByIdQuery,
	});
}
