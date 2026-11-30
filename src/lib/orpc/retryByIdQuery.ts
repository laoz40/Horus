import { isDefinedError, type ORPCError } from "@orpc/client";

type ByIdQueryError =
	| Error
	| ORPCError<"DATABASE_ERROR", unknown>
	| ORPCError<"NOT_FOUND", unknown>
	| ORPCError<"UNAUTHORIZED", unknown>;

// Retry transient failures up to 2 times (3 attempts total); skip NOT_FOUND and UNAUTHORIZED.
export function shouldRetryByIdQuery(failureCount: number, error: ByIdQueryError): boolean {
	if (!isDefinedError(error)) {
		return failureCount < 2;
	}

	switch (error.code) {
		case "DATABASE_ERROR":
			return failureCount < 2;
		case "NOT_FOUND":
		case "UNAUTHORIZED":
			return false;
		default: {
			const exhaustiveError: never = error;

			return exhaustiveError;
		}
	}
}
