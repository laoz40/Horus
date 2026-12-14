export const MUSCLE_GROUP_CATEGORIES = [
	"chest",
	"back",
	"shoulders",
	"core",
	"biceps",
	"triceps",
	"glutes",
	"legs",
] as const;

export type MuscleGroupCategory = (typeof MUSCLE_GROUP_CATEGORIES)[number];

export const CATEGORY_LABELS = {
	chest: "Chest",
	back: "Back",
	shoulders: "Shoulders",
	biceps: "Biceps",
	triceps: "Triceps",
	legs: "Legs",
	glutes: "Glutes",
	core: "Core",
} satisfies Record<MuscleGroupCategory, string>;
