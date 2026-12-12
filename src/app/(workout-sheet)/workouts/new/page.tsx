import PresetWorkoutLoader from "@/features/workout-form/components/PresetWorkoutLoader";
import WorkoutForm from "@/features/workout-form/components/WorkoutForm";

interface CreateWorkoutPageProps {
	searchParams: Promise<{ preset?: string | string[] }>;
}

export default async function CreateWorkoutPage({ searchParams }: CreateWorkoutPageProps) {
	const { preset } = await searchParams;
	const rawPresetId = Array.isArray(preset) ? preset[0] : preset;

	if (rawPresetId !== undefined) {
		return (
			<div className="flex min-h-0 flex-1 flex-col">
				<PresetWorkoutLoader presetId={rawPresetId.trim()} />
			</div>
		);
	}

	return (
		<div className="flex min-h-0 flex-1 flex-col">
			<WorkoutForm mode={{ kind: "create" }} />
		</div>
	);
}
