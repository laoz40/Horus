"use client";

import { useState } from "react";
import { isDefinedError } from "@orpc/client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import type { PresetListItem } from "@/features/presets/lib/validatePreset";
import { orpc } from "@/lib/orpc/client";
import { removeDeletedPresetAndInvalidateCache } from "@/lib/orpc/mutationCache";
import { showErrorToast, showPresetDeletedToast } from "@/lib/toastMessages";

export type PresetActionState =
	| { kind: "closed" }
	| { kind: "menu"; preset: PresetListItem }
	| { kind: "confirmDelete"; preset: PresetListItem }
	| { kind: "deleting"; preset: PresetListItem };

export type PresetActionEvent =
	| { event: "OPEN_MENU"; preset: PresetListItem }
	| { event: "CLOSE_MENU" }
	| { event: "REQUEST_DELETE" }
	| { event: "CANCEL_DELETE" }
	| { event: "CONFIRM_DELETE" }
	| { event: "SETTLED" };

export function usePresetActions() {
	const router = useRouter();
	const queryClient = useQueryClient();
	const [state, setState] = useState<PresetActionState>({ kind: "closed" });

	const deletePresetMutation = useMutation(
		orpc.presets.delete.mutationOptions({
			onSettled: () => send({ event: "SETTLED" }),
			onSuccess: async (deletedPreset) => {
				const listQueryKey = orpc.presets.list.key();
				await queryClient.cancelQueries({ queryKey: listQueryKey });
				queryClient.setQueriesData<PresetListItem[]>({ queryKey: listQueryKey }, (presets) => {
					if (!presets) return presets;

					return presets.filter((preset) => preset.id !== deletedPreset.id);
				});
				showPresetDeletedToast(deletedPreset.name);
				await removeDeletedPresetAndInvalidateCache(queryClient, deletedPreset.id);
			},
			onError: (error) => {
				if (!isDefinedError(error)) {
					showErrorToast("Failed to delete preset.");
					console.error(error);

					return;
				}

				switch (error.code) {
					case "UNAUTHORIZED":
						router.push("/login");

						return;
					case "NOT_FOUND":
						showErrorToast("Preset not found.");
						void queryClient.invalidateQueries({ queryKey: orpc.presets.list.key() });

						return;
					case "DATABASE_ERROR":
						showErrorToast("Failed to delete preset.");

						return;
					default: {
						const exhaustiveError: never = error;

						return exhaustiveError;
					}
				}
			},
		}),
	);

	function send(event: PresetActionEvent) {
		switch (event.event) {
			case "OPEN_MENU":
				if (state.kind === "deleting") return;
				setState({ kind: "menu", preset: event.preset });

				return;
			case "CLOSE_MENU":
				if (state.kind !== "menu") return;
				setState({ kind: "closed" });

				return;
			case "REQUEST_DELETE":
				if (state.kind !== "menu") return;
				setState({ kind: "confirmDelete", preset: state.preset });

				return;
			case "CANCEL_DELETE":
				if (state.kind !== "confirmDelete") return;
				setState({ kind: "closed" });

				return;
			case "CONFIRM_DELETE":
				if (state.kind !== "confirmDelete") return;
				setState({ kind: "deleting", preset: state.preset });
				deletePresetMutation.mutate({ id: state.preset.id });

				return;
			case "SETTLED":
				setState((current) => {
					if (current.kind === "deleting") {
						return { kind: "closed" };
					}

					return current;
				});

				return;
			default: {
				const exhaustive: never = event;

				return exhaustive;
			}
		}
	}

	return { state, send };
}
