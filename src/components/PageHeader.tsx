import type { ReactElement, ReactNode } from "react";

import { BackNavButton } from "@/components/BackNavButton";
import { cn } from "@/lib/utils";

interface PageHeaderProps {
	title: string;
	backHref: string;
	backLabel: string;
	trailing?: ReactNode;
	className?: string;
}

export function PageHeader({
	title,
	backHref,
	backLabel,
	trailing,
	className,
}: PageHeaderProps): ReactElement {
	return (
		<header className={cn("shrink-0", className)}>
			<div className="relative flex min-h-10 items-center justify-between gap-2">
				<BackNavButton
					href={backHref}
					aria-label={backLabel}
				/>
				<h1 className="pointer-events-none absolute inset-x-14 truncate text-center text-base font-semibold">
					{title}
				</h1>
				{Boolean(trailing) && <div className="flex shrink-0 items-center">{trailing}</div>}
			</div>
		</header>
	);
}
