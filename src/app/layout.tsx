import type { Metadata, Viewport } from "next";
import "glisse/styles.css";
import "@/app/globals.css";
import { ThemeProvider } from "next-themes";
import { Oxanium } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import { themeProviderProps } from "@/lib/theme";
import { Providers } from "@/app/providers";

export const metadata: Metadata = {
	title: "Horus",
	description: "A web app to track gym workouts and show cool stats.",
	manifest: "/manifest.webmanifest",
	appleWebApp: {
		capable: true,
		statusBarStyle: "black-translucent",
		title: "Horus",
	},
};

export const viewport: Viewport = {
	width: "device-width",
	initialScale: 1,
	maximumScale: 1,
	userScalable: false,
	viewportFit: "cover",
};

const oxanium = Oxanium({
	subsets: ["latin"],
});

export default function RootLayout({
	children,
}: Readonly<{
	children: React.ReactNode;
}>) {
	return (
		<html
			lang="en"
			className={oxanium.className}
			suppressHydrationWarning>
			<body className="relative flex h-dvh w-full flex-col dark:bg-background">
				<ThemeProvider {...themeProviderProps}>
					{/* In the iOS PWA, viewport-fit=cover lets fixed toasts overlap the status bar and notch.
					Sonner's mobile offset defaults to 16px, so add the safe area explicitly. */}
					<Toaster mobileOffset={{ top: "calc(env(safe-area-inset-top, 0px) + 16px)" }} />
					<Providers>{children}</Providers>
				</ThemeProvider>
			</body>
		</html>
	);
}
