/// <reference types="react/canary" />

import { ViewTransition, type ReactElement, type ReactNode } from "react";

export default function NoNavLayout({ children }: { children: ReactNode }): ReactElement {
	return (
		<ViewTransition
			default="none"
			enter="workout-enter"
			exit="workout-exit">
			<main className="ios-safe-area-top no-scrollbar relative flex min-h-0 w-full flex-1 flex-col overflow-hidden bg-background">
				<div
					data-page-scroll
					className="ios-safe-area-bottom mx-auto flex min-h-0 w-full max-w-5xl flex-1 flex-col overflow-y-auto">
					{children}
				</div>
			</main>
		</ViewTransition>
	);
}
