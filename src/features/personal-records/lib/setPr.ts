export type SetPrType = "weight" | "volume" | "bodyweightReps";

export interface SetPrStatus {
	readonly weight: boolean;
	readonly volume: boolean;
	readonly bodyweightReps: boolean;
}

export const setPrLabels = {
	weight: "Weight PR",
	volume: "Volume PR",
	bodyweightReps: "Bodyweight Reps PR",
} satisfies Record<SetPrType, string>;

export function buildSetPrTypes(status: SetPrStatus): SetPrType[] {
	const prTypes: SetPrType[] = [];

	if (status.weight) {
		prTypes.push("weight");
	}

	if (status.volume) {
		prTypes.push("volume");
	}

	if (status.bodyweightReps) {
		prTypes.push("bodyweightReps");
	}

	return prTypes;
}
