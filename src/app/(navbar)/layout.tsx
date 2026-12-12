"use client";

import NavigationMenuMobile from "@/components/NavigationMenuMobile";
import { cn } from "@/lib/utils";
import { usePathname } from "next/navigation";
import type { ReactElement, ReactNode } from "react";

export default function NavLayout({ children }: { children: ReactNode }): ReactElement {
	const pathname = usePathname();
	const showNavbar = pathname === "/" || pathname === "/progress";

	return (
		<div className="flex min-h-0 w-full flex-1 flex-col">
			<main className="ios-safe-area-top no-scrollbar relative flex min-h-0 w-full flex-1 flex-col overflow-hidden">
				<div
					data-page-scroll
					className={cn(
						"mx-auto flex min-h-0 w-full max-w-5xl flex-1 flex-col overflow-y-auto",
						showNavbar ? "floating-navigation-space" : "ios-safe-area-bottom",
					)}>
					{children}
				</div>
			</main>
			{showNavbar && <NavigationMenuMobile />}
		</div>
	);
}
