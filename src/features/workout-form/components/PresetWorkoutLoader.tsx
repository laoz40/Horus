"use client";

import { isDefinedError, type InferClientErrorUnion } from "@orpc/client";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import * as z from "zod";
import PageLoadingSpinner from "@/components/PageLoadingSpinner";
import { presetByIdQueryOptions } from "@/features/presets/lib/presetByIdQuery";
import WorkoutForm from "@/features/workout-form/components/WorkoutForm";
import { buildWorkoutFromPreset } from "@/features/workout-form/lib/WorkoutFormDefaults";
import { orpc } from "@/lib/orpc/client";
import { showPresetUnavailableToast } from "@/lib/toastMessages";

interface PresetWorkoutLoaderProps {
	presetId: string;
}

const presetIdSchema = z.uuid();

function getPresetLoadFallbackMessage(
	error: InferClientErrorUnion<(typeof orpc.presets.getById)["call"]>,
): string {
	if (!isDefinedError(error)) {
		return "Couldn't load preset. Starting a blank workout.";
	}

	switch (error.code) {
		case "NOT_FOUND":
			return "Preset not found. Starting a blank workout.";
		case "UNAUTHORIZED":
			return "Sign in to load presets. Starting a blank workout.";
		case "DATABASE_ERROR":
			return "Couldn't load preset. Starting a blank workout.";
		default: {
			const exhaustiveError: never = error;

			return exhaustiveError;
		}
	}
}

function PresetFallbackWorkout({ presetId, message }: { presetId: string; message: string }) {
	const [notifyRef] = useState(() => (element: HTMLDivElement | null) => {
		if (!element) return;

		// Defer one frame so Sonner's Toaster subscribes before this toast fires on direct loads.
		const frameId = requestAnimationFrame(() => {
			showPresetUnavailableToast(presetId, message);
		});

		return () => cancelAnimationFrame(frameId);
	});

	return (
		<div
			ref={notifyRef}
			className="flex min-h-0 flex-1 flex-col">
			<WorkoutForm mode={{ kind: "create" }} />
		</div>
	);
}

export default function PresetWorkoutLoader({ presetId }: PresetWorkoutLoaderProps) {
	const isValidPresetId = presetIdSchema.safeParse(presetId).success;

	const presetQuery = useQuery(presetByIdQueryOptions(presetId, { enabled: isValidPresetId }));

	if (!isValidPresetId) {
		return (
			<PresetFallbackWorkout
				key={`invalid-${presetId}`}
				presetId={presetId}
				message="Preset not found. Starting a blank workout."
			/>
		);
	}

	if (presetQuery.data !== undefined) {
		return (
			<WorkoutForm
				key={presetId}
				mode={{ kind: "create", initialData: buildWorkoutFromPreset(presetQuery.data) }}
			/>
		);
	}

	if (presetQuery.isPending || presetQuery.isFetching) {
		return <PageLoadingSpinner label="Loading preset" />;
	}

	if (presetQuery.isError) {
		return (
			<PresetFallbackWorkout
				key={`error-${presetId}`}
				presetId={presetId}
				message={getPresetLoadFallbackMessage(presetQuery.error)}
			/>
		);
	}

	return <PageLoadingSpinner label="Loading preset" />;
}
