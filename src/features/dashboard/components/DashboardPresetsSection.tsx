"use client";

import {
	IconDotsVertical,
	IconEdit,
	IconLoader2,
	IconPlayerPlayFilled,
	IconPlus,
	IconTrash,
} from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import Section from "@/components/Section";
import { Button } from "@/components/ui/button";
import {
	ContextMenu,
	ContextMenuContent,
	ContextMenuItem,
	ContextMenuTrigger,
} from "@/components/ui/context-menu";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useDashboardSession } from "@/features/dashboard/hooks/useDashboardSession";
import { MuscleGroupIcon } from "@/features/exercise-picker/components/MuscleGroupIcon";
import { DeletePresetDialog } from "@/features/presets/components/DeletePresetDialog";
import { usePresetActions } from "@/features/presets/hooks/usePresetActions";
import type { PresetListItem } from "@/features/presets/lib/validatePreset";
import { orpc } from "@/lib/orpc/client";

type PresetsGridState =
	| { kind: "idle" }
	| { kind: "loading" }
	| { kind: "error" }
	| { kind: "ready"; presets: PresetListItem[] };

function PresetTile({
	preset,
	onRequestDelete,
}: {
	preset: PresetListItem;
	onRequestDelete: (preset: PresetListItem) => void;
}) {
	const fallbackLetter = Array.from(preset.name.trim())[0]?.toUpperCase() ?? "";
	const editHref = `/presets/${encodeURIComponent(preset.id)}/edit`;

	return (
		<div className="relative min-w-0">
			<ContextMenu>
				<ContextMenuTrigger asChild>
					<Link
						href={`/workouts/new?preset=${encodeURIComponent(preset.id)}`}
						className="flex min-h-20 min-w-0 flex-col items-center justify-center gap-1.5 rounded-lg border bg-card px-3 py-3 text-center text-card-foreground shadow-sm transition-colors select-none hover:bg-accent/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none active:bg-accent">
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
						<span className="line-clamp-2 w-full text-sm font-semibold break-words">
							{preset.name}
						</span>
					</Link>
				</ContextMenuTrigger>
				<ContextMenuContent>
					<ContextMenuItem asChild>
						<Link href={editHref}>
							<IconEdit />
							Edit
						</Link>
					</ContextMenuItem>
					<ContextMenuItem
						variant="destructive"
						onSelect={() => onRequestDelete(preset)}>
						<IconTrash />
						Delete
					</ContextMenuItem>
				</ContextMenuContent>
			</ContextMenu>

			<DropdownMenu>
				<DropdownMenuTrigger asChild>
					<Button
						type="button"
						variant="ghost"
						size="icon-sm"
						aria-label={`Preset options for ${preset.name}`}
						className="absolute top-1 right-1 text-muted-foreground hover:text-foreground">
						<IconDotsVertical className="size-4" />
					</Button>
				</DropdownMenuTrigger>
				<DropdownMenuContent align="end">
					<DropdownMenuItem asChild>
						<Link href={editHref}>
							<IconEdit />
							Edit
						</Link>
					</DropdownMenuItem>
					<DropdownMenuItem
						variant="destructive"
						onSelect={() => onRequestDelete(preset)}>
						<IconTrash />
						Delete
					</DropdownMenuItem>
				</DropdownMenuContent>
			</DropdownMenu>
		</div>
	);
}

function PresetsEmptyState() {
	return (
		<div className="flex flex-col items-center gap-3 rounded-lg border border-dashed bg-card px-4 py-6 text-center shadow-sm">
			<div className="flex flex-col gap-1">
				<p className="text-sm font-semibold text-card-foreground">No presets yet</p>
				<p className="text-xs text-muted-foreground">
					Save your go-to routines to start workouts faster.
				</p>
			</div>
			<div className="flex flex-wrap items-center justify-center gap-2">
				<Button
					asChild
					size="sm">
					<Link href="/presets/new">
						<IconPlus data-icon="inline-start" />
						Create a Preset
					</Link>
				</Button>
				<Button
					asChild
					variant="outline"
					size="sm">
					<Link href="/workouts/new">
						<IconPlayerPlayFilled data-icon="inline-start" />
						Start Workout
					</Link>
				</Button>
			</div>
		</div>
	);
}

function PresetsGridBody({
	state,
	onRequestDelete,
}: {
	state: PresetsGridState;
	onRequestDelete: (preset: PresetListItem) => void;
}) {
	switch (state.kind) {
		case "idle":
			return <PresetsEmptyState />;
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
			if (state.presets.length === 0) return <PresetsEmptyState />;

			return (
				<div className="grid grid-cols-2 gap-2">
					{state.presets.map((preset) => (
						<PresetTile
							key={preset.id}
							preset={preset}
							onRequestDelete={onRequestDelete}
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
	const actions = usePresetActions();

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
		<Section
			header="Presets"
			action={
				<Button
					asChild
					variant="ghost"
					size="icon-xs"
					className="text-muted-foreground hover:text-foreground">
					<Link
						href="/presets/new"
						aria-label="Create a Preset">
						<IconPlus className="size-4" />
					</Link>
				</Button>
			}>
			<PresetsGridBody
				state={state}
				onRequestDelete={(preset) => actions.send({ event: "REQUEST_DELETE", preset })}
			/>
			<DeletePresetDialog
				state={actions.state}
				send={actions.send}
			/>
		</Section>
	);
}
