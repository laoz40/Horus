import { IconChevronLeft } from "@tabler/icons-react";
import { Glass } from "glisse";
import Link from "next/link";
import type { ComponentProps, ReactElement } from "react";

import { cn } from "@/lib/utils";

const backNavTriggerClassName =
	"inline-flex shrink-0 rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50";

interface BackNavLinkProps extends ComponentProps<typeof Link> {
	children?: never;
	href: string;
}

interface BackNavButtonElementProps extends ComponentProps<"button"> {
	children?: never;
	href?: never;
}

type BackNavButtonProps = BackNavLinkProps | BackNavButtonElementProps;

function BackNavGlass() {
	return (
		<Glass
			interactive
			className="nav-action-glass flex size-10 items-center justify-center rounded-full">
			<IconChevronLeft
				className="size-6"
				aria-hidden="true"
			/>
		</Glass>
	);
}

export function BackNavButton(props: BackNavButtonProps): ReactElement {
	if (props.href !== undefined) {
		const { className, ...linkProps } = props;

		return (
			<Link
				className={cn(backNavTriggerClassName, className)}
				{...linkProps}>
				<BackNavGlass />
			</Link>
		);
	}

	const { className, type = "button", ...buttonProps } = props;

	return (
		<button
			type={type}
			className={cn(backNavTriggerClassName, className)}
			{...buttonProps}>
			<BackNavGlass />
		</button>
	);
}
