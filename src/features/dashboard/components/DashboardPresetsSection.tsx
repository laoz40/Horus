"use client";

import { IconListNumbers, IconLoader2 } from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import Section from "@/components/Section";
import { Button } from "@/components/ui/button";
import { useDashboardSession } from "@/features/dashboard/hooks/useDashboardSession";
import { MuscleGroupIcon } from "@/features/exercise-picker/components/MuscleGroupIcon";
import type { PresetListItem } from "@/features/presets/lib/validatePreset";
import { orpc } from "@/lib/orpc/client";

type PresetsGridState =
	| { kind: "idle" }
	| { kind: "loading" }
	| { kind: "error" }
	| { kind: "ready"; presets: PresetListItem[] };

function PresetTile({ preset }: { preset: PresetListItem }) {
	const fallbackLetter = Array.from(preset.name.trim())[0]?.toUpperCase() ?? "";

	return (
		<div className="flex min-h-20 min-w-0 flex-col items-center justify-center gap-1.5 rounded-lg border bg-card px-3 py-3 text-center text-card-foreground shadow-sm">
			{preset.icon !== null && (
				<MuscleGroupIcon
					category={preset.icon}
					className="size-8 shrink-0 text-primary"
				/>
			)}
			{preset.icon === null && (
				<span
					aria-hidden="true"
					className="flex size-8 shrink-0 items-center justify-center text-2xl leading-none font-bold text-primary">
					{fallbackLetter}
				</span>
			)}
			<span className="line-clamp-2 w-full text-sm font-semibold break-words">{preset.name}</span>
		</div>
	);
}

function PresetsGridBody({ state }: { state: PresetsGridState }) {
	switch (state.kind) {
		case "idle":
			return null;
		case "loading":
			return (
				<div className="flex min-h-20 items-center justify-center gap-2 rounded-lg border bg-card p-3 text-sm text-muted-foreground shadow-sm">
					<IconLoader2
						className="size-4 animate-spin"
						aria-hidden="true"
					/>
					<span>Loading presets</span>
				</div>
			);
		case "error":
			return (
				<div className="rounded-lg border bg-card p-3 text-center text-sm text-destructive shadow-sm">
					Failed to load presets.
				</div>
			);
		case "ready":
			if (state.presets.length === 0) return null;

			return (
				<div className="grid grid-cols-2 gap-2">
					{state.presets.map((preset) => (
						<PresetTile
							key={preset.id}
							preset={preset}
						/>
					))}
				</div>
			);
		default: {
			const exhaustive: never = state;

			return exhaustive;
		}
	}
}

export default function DashboardPresetsSection() {
	const session = useDashboardSession();
	const isAuthenticated = session.kind === "authenticated";
	const userId = isAuthenticated ? session.user.id : undefined;

	const {
		data: presets = [],
		isPending,
		isError,
	} = useQuery(
		orpc.presets.list.queryOptions({
			input: { userId },
			enabled: isAuthenticated,
			staleTime: 30_000,
		}),
	);

	let state: PresetsGridState = { kind: "idle" };

	if (isAuthenticated && isPending) {
		state = { kind: "loading" };
	} else if (isAuthenticated && isError) {
		state = { kind: "error" };
	} else if (isAuthenticated) {
		state = { kind: "ready", presets };
	}

	return (
		<Section header="Presets">
			<div className="flex flex-col gap-2">
				<PresetsGridBody state={state} />
				<Button
					asChild
					variant="outline"
					size="lg"
					className="w-full">
					<Link href="/presets/new">
						<IconListNumbers data-icon="inline-start" />
						Create a Preset
					</Link>
				</Button>
			</div>
		</Section>
	);
}
