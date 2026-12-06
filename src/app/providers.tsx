"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthUIProvider } from "@daveyplate/better-auth-ui";
import { useTheme } from "next-themes";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";

import { authClient } from "@/lib/auth-client";

function getGlisseTheme(resolvedTheme: string | undefined): "light" | "dark" | undefined {
	if (resolvedTheme === "light") return "light";

	if (resolvedTheme !== undefined) return "dark";

	return undefined;
}

export function Providers({ children }: { children: ReactNode }) {
	const router = useRouter();
	const { resolvedTheme } = useTheme();
	const glisseTheme = getGlisseTheme(resolvedTheme);

	const [queryClient] = useState(
		() =>
			new QueryClient({
				defaultOptions: {
					queries: {
						retry: false,
					},
				},
			}),
	);

	return (
		<QueryClientProvider client={queryClient}>
			<AuthUIProvider
				authClient={authClient}
				navigate={(url) => router.push(url)}
				replace={(url) => router.replace(url)}
				onSessionChange={() => {
					// Clear router cache (protected routes)
					router.refresh();
				}}
				Link={Link}
				credentials={false}
				emailOTP
				avatar
				additionalFields={{
					weight: {
						label: "Weight",
						placeholder: "This doesn't do anything yet",
						description: "Please enter your weight",
						required: false,
						type: "number",
					},
				}}
				account={{
					basePath: "/settings",
					fields: ["image", "name", "weight"],
				}}
				social={{
					providers: ["google", "github"],
				}}
				basePath="/"
				viewPaths={{
					SIGN_IN: "login",
					EMAIL_OTP: "login",
				}}>
				<div
					className="contents"
					data-theme={glisseTheme}
					suppressHydrationWarning>
					{children}
				</div>
			</AuthUIProvider>
		</QueryClientProvider>
	);
}
