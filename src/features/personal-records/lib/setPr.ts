export type SetPrType = "weight" | "volume" | "bodyweightReps";

export interface SetPrFlags {
	readonly weight: boolean;
	readonly volume: boolean;
	readonly bodyweightReps: boolean;
}

export const setPrLabels = {
	weight: "Weight PR",
	volume: "Volume PR",
	bodyweightReps: "Bodyweight Reps PR",
} satisfies Record<SetPrType, string>;

export function buildSetPrTypes(flags: SetPrFlags): SetPrType[] {
	const prTypes: SetPrType[] = [];

	if (flags.weight) {
		prTypes.push("weight");
	}

	if (flags.volume) {
		prTypes.push("volume");
	}

	if (flags.bodyweightReps) {
		prTypes.push("bodyweightReps");
	}

	return prTypes;
}
