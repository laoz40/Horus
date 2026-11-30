"use client";

import { IconDotsVertical, IconLoader2, IconPlayerPlayFilled, IconPlus } from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRef, useState } from "react";
import Section from "@/components/Section";
import { Button } from "@/components/ui/button";
import { useDashboardSession } from "@/features/dashboard/hooks/useDashboardSession";
import { MuscleGroupIcon } from "@/features/exercise-picker/components/MuscleGroupIcon";
import { PresetActionsDrawer } from "@/features/presets/components/PresetActionsDrawer";
import { usePresetActions } from "@/features/presets/hooks/usePresetActions";
import type { PresetListItem } from "@/features/presets/lib/validatePreset";
import { orpc } from "@/lib/orpc/client";

const LONG_PRESS_DELAY_MS = 500;

const LONG_PRESS_MOVE_THRESHOLD_PX = 10;

const LONG_PRESS_CLICK_SUPPRESSION_MS = 500;

type PresetsGridState =
	| { kind: "idle" }
	| { kind: "loading" }
	| { kind: "error" }
	| { kind: "ready"; presets: PresetListItem[] };

function PresetTile({
	preset,
	onOpenActions,
}: {
	preset: PresetListItem;
	onOpenActions: (preset: PresetListItem, invoker: HTMLElement | null) => void;
}) {
	const fallbackLetter = Array.from(preset.name.trim())[0]?.toUpperCase() ?? "";
	const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
	const startPointRef = useRef<{ x: number; y: number } | null>(null);
	const longPressActiveRef = useRef(false);
	const suppressClickUntilRef = useRef(0);

	function cancelLongPress() {
		if (timerRef.current !== null) {
			clearTimeout(timerRef.current);
			timerRef.current = null;
		}

		startPointRef.current = null;

		if (longPressActiveRef.current) {
			longPressActiveRef.current = false;
			suppressClickUntilRef.current = Date.now() + LONG_PRESS_CLICK_SUPPRESSION_MS;
		}
	}

	const [attachTileRef] = useState(() => (element: HTMLDivElement | null) => {
		if (!element) return;

		return () => {
			if (timerRef.current !== null) {
				clearTimeout(timerRef.current);
				timerRef.current = null;
			}

			startPointRef.current = null;
			longPressActiveRef.current = false;
		};
	});

	return (
		<div
			ref={attachTileRef}
			className="relative min-w-0">
			<Link
				href={`/workouts/new?preset=${encodeURIComponent(preset.id)}`}
				style={{ WebkitTouchCallout: "none" }}
				className="flex min-h-20 min-w-0 flex-col items-center justify-center gap-1.5 rounded-lg border bg-card px-3 py-3 text-center text-card-foreground shadow-sm transition-colors select-none hover:bg-accent/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none active:bg-accent"
				onPointerDown={(event) => {
					if (!event.isPrimary || event.button !== 0) return;

					const invoker = event.currentTarget;
					cancelLongPress();
					suppressClickUntilRef.current = 0;
					startPointRef.current = { x: event.clientX, y: event.clientY };
					timerRef.current = setTimeout(() => {
						timerRef.current = null;
						startPointRef.current = null;
						longPressActiveRef.current = true;
						onOpenActions(preset, invoker);
					}, LONG_PRESS_DELAY_MS);
				}}
				onPointerMove={(event) => {
					const startPoint = startPointRef.current;

					if (timerRef.current === null || startPoint === null) return;

					if (
						Math.hypot(event.clientX - startPoint.x, event.clientY - startPoint.y) >
						LONG_PRESS_MOVE_THRESHOLD_PX
					) {
						cancelLongPress();
					}
				}}
				onPointerUp={cancelLongPress}
				onPointerCancel={cancelLongPress}
				onPointerLeave={cancelLongPress}
				onContextMenu={(event) => {
					if (
						timerRef.current !== null ||
						longPressActiveRef.current ||
						Date.now() < suppressClickUntilRef.current
					) {
						event.preventDefault();
					}
				}}
				onClick={(event) => {
					if (event.detail === 0) return;

					if (!longPressActiveRef.current && Date.now() >= suppressClickUntilRef.current) return;

					event.preventDefault();
					longPressActiveRef.current = false;
					suppressClickUntilRef.current = 0;
				}}>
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
			</Link>
			<Button
				type="button"
				variant="ghost"
				size="icon-sm"
				aria-label={`Preset options for ${preset.name}`}
				className="absolute top-1 right-1 text-muted-foreground hover:text-foreground"
				onClick={(event) => onOpenActions(preset, event.currentTarget)}>
				<IconDotsVertical className="size-4" />
			</Button>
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
	onOpenActions,
}: {
	state: PresetsGridState;
	onOpenActions: (preset: PresetListItem, invoker: HTMLElement | null) => void;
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
							onOpenActions={onOpenActions}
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
	const actionInvokerRef = useRef<HTMLElement | null>(null);

	function handleOpenActions(preset: PresetListItem, invoker: HTMLElement | null) {
		actionInvokerRef.current = invoker;
		actions.send({ event: "OPEN_MENU", preset });
	}

	function handleActionsClosed() {
		const invoker = actionInvokerRef.current;
		actionInvokerRef.current = null;

		if (invoker?.isConnected) {
			invoker.focus();
		}
	}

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
				onOpenActions={handleOpenActions}
			/>
			<PresetActionsDrawer
				state={actions.state}
				send={actions.send}
				onFlowClosed={handleActionsClosed}
			/>
		</Section>
	);
}
