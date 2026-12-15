"use client";

import "@/app/globals.css";
import { ThemeProvider } from "next-themes";
import { Button } from "@/components/ui/button";
import { themeProviderProps } from "@/lib/theme";

interface NextError extends Error {
	digest?: string;
}

// Replaces the root layout when the error escapes every other boundary,
// so it must render its own <html>/<body>.
export default function GlobalError({ retry }: { error: NextError; retry: () => void }) {
	return (
		<html
			lang="en"
			suppressHydrationWarning>
			<body className="flex h-dvh flex-col items-center justify-center gap-3">
				<ThemeProvider {...themeProviderProps}>
					<p className="text-sm text-muted-foreground">Something went wrong.</p>
					<Button
						type="button"
						onClick={retry}
						variant="outline">
						Try again
					</Button>
				</ThemeProvider>
			</body>
		</html>
	);
}
