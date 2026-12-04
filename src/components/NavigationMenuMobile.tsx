"use client";

import { IconChartBarPopularFilled } from "@/components/icons/IconChartBarPopularFilled";
import {
	IconBarbell,
	IconBarbellFilled,
	IconChartBarPopular,
	IconPlayerPlayFilled,
	type Icon,
} from "@tabler/icons-react";
import { Glass, TabBar } from "glisse";
import { useTheme } from "next-themes";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { startTransition, useOptimistic } from "react";

const navigationMenuItems: {
	title: string;
	href: string;
	icon: Icon;
	iconActive: Icon;
}[] = [
	{ title: "Workouts", href: "/", icon: IconBarbell, iconActive: IconBarbellFilled },
	{
		title: "Progress",
		href: "/progress",
		icon: IconChartBarPopular,
		iconActive: IconChartBarPopularFilled,
	},
];

function getActiveHref(pathname: string): string | null {
	return (
		navigationMenuItems.find(
			(item) => pathname === item.href || (item.href !== "/" && pathname.startsWith(item.href)),
		)?.href ?? null
	);
}

function getGlisseTheme(resolvedTheme: string | undefined): "light" | "dark" | undefined {
	if (resolvedTheme === "light") return "light";

	if (resolvedTheme !== undefined) return "dark";

	return undefined;
}

export default function NavigationMenuMobile() {
	const pathname = usePathname();
	const router = useRouter();
	const { resolvedTheme } = useTheme();
	const [activePathname, setActivePathname] = useOptimistic(pathname);

	const activeHref = getActiveHref(activePathname);
	const glisseTheme = getGlisseTheme(resolvedTheme);

	const tabItems = navigationMenuItems.map((item) => {
		const active = activeHref === item.href;
		const NavIcon = active ? item.iconActive : item.icon;

		return {
			value: item.href,
			label: item.title,
			href: item.href,
			icon: <NavIcon aria-hidden="true" />,
		};
	});

	return (
		<nav
			aria-label="Main navigation"
			data-theme={glisseTheme}
			suppressHydrationWarning
			className="ios-safe-area-bottom pointer-events-none fixed inset-x-0 bottom-0 z-40">
			<div className="mx-auto mb-4 flex w-full max-w-5xl items-center justify-between gap-4 px-4">
				<TabBar
					role="none"
					className="pointer-events-auto"
					items={tabItems}
					value={activeHref}
					link={Link}
					onValueChange={(nextHref) => {
						if (nextHref === activeHref) return;
						startTransition(() => {
							setActivePathname(nextHref);
							router.push(nextHref);
						});
					}}
				/>
				<Link
					href="/workouts/new"
					aria-label="Start Workout"
					className="pointer-events-auto inline-flex shrink-0 rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
					<Glass
						interactive
						className="nav-action-glass flex size-15 items-center justify-center rounded-full">
						<IconPlayerPlayFilled
							className="size-7"
							aria-hidden="true"
						/>
					</Glass>
				</Link>
			</div>
		</nav>
	);
}
