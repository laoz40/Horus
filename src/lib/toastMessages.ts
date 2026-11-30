import { ORPCError } from "@orpc/client";
import { toast } from "sonner";

const toastPosition = "top-center";

const topMargin = {
	top: "40px",
};

const actionButtonStyle = {
	background: "var(--muted)",
	color: "var(--muted-foreground)",
};

// const undoAction = {
// 	label: "Undo",
// 	onClick: () => {
// 		toast.dismiss();
// 	},
// };
const dismissAction = {
	label: "Dismiss",
	onClick: () => {
		toast.dismiss();
	},
};

export const showWorkoutDeletedToast = (workoutName: string) => {
	toast.info(`Deleted ${workoutName}`, {
		position: toastPosition,
		style: topMargin,
		action: dismissAction,
		actionButtonStyle,
	});
};

export const showWorkoutsDeletedToast = (deletedCount: number) => {
	toast.success(`Deleted ${deletedCount} workout${deletedCount === 1 ? "" : "s"}`, {
		position: toastPosition,
		style: topMargin,
		action: dismissAction,
		actionButtonStyle,
	});
};

export const showExerciseDeletedToast = () => {
	toast.info("Exercise deleted", {
		position: toastPosition,
		style: topMargin,
		duration: 2000,
		action: dismissAction,
		actionButtonStyle,
	});
};

export const showSetDeletedToast = () => {
	toast.info("Set deleted", {
		position: toastPosition,
		style: topMargin,
		duration: 2000,
		action: dismissAction,
		actionButtonStyle,
	});
};

export const showSetPrToast = (
	exerciseName: string,
	prType: "weight" | "volume" | "bodyweightReps",
) => {
	const messageByPrType = {
		weight: `New weight PR for ${exerciseName}`,
		volume: `New volume PR for ${exerciseName}`,
		bodyweightReps: `New bodyweight reps PR for ${exerciseName}`,
	} as const;

	toast.success(messageByPrType[prType], {
		position: toastPosition,
		style: topMargin,
		action: dismissAction,
		actionButtonStyle,
	});
};

export const showWorkoutSaveToast = (promise: Promise<{ workout: { name: string } }>) => {
	toast.promise(promise, {
		loading: "Saving workout",
		success: (result) => `Saved ${result.workout.name}`,
		error: (cause: unknown) => {
			if (!(cause instanceof ORPCError) || !cause.defined) return "Failed to save workout.";

			switch (cause.code) {
				case "INVALID_INPUT":
					return "Invalid workout data.";
				case "DATABASE_ERROR":
					return "Couldn't access the database. Please try again.";
				case "UNAUTHORIZED":
					return "You must be signed in to save workouts.";
				case "NOT_FOUND":
					return "Couldn't find workout in the database.";
				default:
					return "Failed to save workout.";
			}
		},
		position: toastPosition,
		action: dismissAction,
		actionButtonStyle,
	});
};

export const showPresetSaveToast = (promise: Promise<{ name: string }>) => {
	toast.promise(promise, {
		loading: "Saving preset",
		success: (result) => `Saved ${result.name}`,
		error: (cause: unknown) => {
			if (!(cause instanceof ORPCError) || !cause.defined) return "Failed to save preset.";

			switch (cause.code) {
				case "DATABASE_ERROR":
					return "Couldn't access the database. Please try again.";
				case "UNAUTHORIZED":
					return "You must be signed in to save presets.";
				default:
					return "Failed to save preset.";
			}
		},
		position: toastPosition,
		action: dismissAction,
		actionButtonStyle,
	});
};

export const showErrorToast = (message: string) => {
	toast.error(message, {
		position: toastPosition,
		style: topMargin,
		action: dismissAction,
		actionButtonStyle,
	});
};

export const showInfoToast = (message: string) => {
	toast.info(message, {
		position: toastPosition,
		style: topMargin,
		action: dismissAction,
		actionButtonStyle,
	});
};

let isToasterReady = false;

const pendingToasts: Array<() => void> = [];

export const notifyToasterReady = () => {
	isToasterReady = true;

	while (pendingToasts.length > 0) {
		pendingToasts.shift()?.();
	}
};

export const showPresetUnavailableToast = (presetId: string, message: string) => {
	const showToast = () => {
		toast.info(message, {
			id: `preset-unavailable-${presetId}`,
			position: toastPosition,
			style: topMargin,
			action: dismissAction,
			actionButtonStyle,
		});
	};

	if (isToasterReady) {
		showToast();

		return;
	}

	pendingToasts.push(showToast);
};
