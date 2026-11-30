"use client";

import { isDefinedError, type InferClientErrorUnion } from "@orpc/client";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import * as z from "zod";
import PageLoadingSpinner from "@/components/PageLoadingSpinner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import PresetForm from "@/features/presets/components/PresetForm";
import { presetByIdQueryOptions } from "@/features/presets/lib/presetByIdQuery";
import { orpc } from "@/lib/orpc/client";

interface EditPresetLoaderProps {
	presetId: string;
}

type PresetLoadErrorAction =
	| { kind: "none" }
	| { kind: "retry"; onRetry: () => void }
	| { kind: "link"; href: string; label: string };

interface PresetLoadErrorProps {
	message: string;
	action: PresetLoadErrorAction;
}

const presetIdSchema = z.uuid();

function PresetLoadError({ message, action }: PresetLoadErrorProps) {
	return (
		<div className="ios-safe-area-top flex flex-1 items-center justify-center px-4 py-6 md:py-10">
			<Alert className="max-w-lg">
				<AlertTitle>Couldn&apos;t load preset</AlertTitle>
				<AlertDescription className="gap-4">
					<p>{message}</p>
					<div className="flex flex-wrap gap-2">
						{action.kind === "retry" && (
							<Button
								type="button"
								onClick={action.onRetry}>
								Try again
							</Button>
						)}
						{action.kind === "link" && (
							<Button asChild>
								<Link href={action.href}>{action.label}</Link>
							</Button>
						)}
						<Button
							asChild
							variant="outline">
							<Link href="/">Back to dashboard</Link>
						</Button>
					</div>
				</AlertDescription>
			</Alert>
		</div>
	);
}

function getPresetLoadErrorProps(
	error: InferClientErrorUnion<(typeof orpc.presets.getById)["call"]>,
	onRetry: () => void,
): PresetLoadErrorProps {
	if (!isDefinedError(error)) {
		return {
			message: "Something unexpected happened.",
			action: { kind: "retry", onRetry },
		};
	}

	switch (error.code) {
		case "NOT_FOUND":
			return {
				message: "This preset could not be found.",
				action: { kind: "none" },
			};
		case "UNAUTHORIZED":
			return {
				message: "You must sign in to edit this preset.",
				action: { kind: "link", href: "/login", label: "Sign in" },
			};
		case "DATABASE_ERROR":
			return {
				message: "The preset could not be loaded.",
				action: { kind: "retry", onRetry },
			};
		default: {
			const exhaustiveError: never = error;

			return exhaustiveError;
		}
	}
}

export default function EditPresetLoader({ presetId }: EditPresetLoaderProps) {
	const isValidPresetId = presetIdSchema.safeParse(presetId).success;
	const presetQuery = useQuery(presetByIdQueryOptions(presetId, { enabled: isValidPresetId }));

	if (!isValidPresetId) {
		return (
			<PresetLoadError
				message="This preset could not be found."
				action={{ kind: "none" }}
			/>
		);
	}

	const isNotFoundError =
		presetQuery.isError &&
		isDefinedError(presetQuery.error) &&
		presetQuery.error.code === "NOT_FOUND";

	if (isNotFoundError) {
		return (
			<PresetLoadError
				message="This preset could not be found."
				action={{ kind: "none" }}
			/>
		);
	}

	if (presetQuery.data !== undefined) {
		return (
			<PresetForm
				key={presetId}
				mode={{ kind: "edit", preset: presetQuery.data }}
			/>
		);
	}

	if (presetQuery.isError) {
		const errorProps = getPresetLoadErrorProps(presetQuery.error, () => {
			void presetQuery.refetch();
		});

		return (
			<PresetLoadError
				message={errorProps.message}
				action={errorProps.action}
			/>
		);
	}

	return <PageLoadingSpinner label="Loading preset" />;
}
