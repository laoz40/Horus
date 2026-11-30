import { Match } from "effect";
import { authClient } from "@/lib/auth-client";

export type DashboardSession =
	| { kind: "loading" }
	| { kind: "authenticated"; user: typeof authClient.$Infer.Session.user }
	| { kind: "unauthenticated" }
	| { kind: "unavailable" };

export function useDashboardSession(): DashboardSession {
	const { data, isPending, error } = authClient.useSession();

	// A background refresh does not invalidate an existing session.
	if (data?.user) return { kind: "authenticated", user: data.user };

	if (isPending) return { kind: "loading" };

	if (error && error.status !== 401) return { kind: "unavailable" };

	return { kind: "unauthenticated" };
}

export function useDashboardUserId(serverUserId: string | null) {
	const session = useDashboardSession();

	// Render server data immediately, but follow subsequent client session changes.
	const userId = Match.value(session).pipe(
		Match.when({ kind: "authenticated" }, ({ user }) => user.id),
		Match.when({ kind: "unauthenticated" }, () => null),
		Match.orElse(() => serverUserId),
	);

	return {
		userId,
		isSignedIn: userId !== null,
		isAuthenticated: session.kind === "authenticated",
	};
}
