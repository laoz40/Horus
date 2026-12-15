import { IconCheck, IconLoader2 } from "@tabler/icons-react";
import { Glass } from "glisse";
import type { ComponentProps, ReactElement } from "react";

import { cn } from "@/lib/utils";

const confirmNavTriggerClassName =
	"inline-flex shrink-0 rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50";

interface ConfirmNavButtonProps extends ComponentProps<"button"> {
	children?: never;
	isPending?: boolean;
}

function ConfirmNavIcon({ isPending }: { isPending: boolean }): ReactElement {
	if (isPending) {
		return (
			<IconLoader2
				className="size-6 animate-spin text-primary"
				aria-hidden="true"
			/>
		);
	}

	return (
		<IconCheck
			className="size-6 text-primary"
			aria-hidden="true"
		/>
	);
}

export function ConfirmNavButton({
	isPending = false,
	disabled = false,
	className,
	type = "button",
	...props
}: ConfirmNavButtonProps): ReactElement {
	const isDisabled = isPending || disabled;

	return (
		<button
			type={type}
			disabled={isDisabled}
			className={cn(confirmNavTriggerClassName, className)}
			{...props}>
			<Glass
				interactive={!isDisabled}
				className="nav-action-glass flex size-10 items-center justify-center rounded-full">
				<ConfirmNavIcon isPending={isPending} />
			</Glass>
		</button>
	);
}
