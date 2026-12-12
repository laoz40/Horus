import EditPresetLoader from "@/features/presets/components/EditPresetLoader";

interface EditPresetPageProps {
	params: Promise<{ id: string }>;
}

export default async function EditPresetPage({ params }: EditPresetPageProps) {
	const { id } = await params;

	return (
		<div className="flex min-h-0 flex-1 flex-col">
			<EditPresetLoader presetId={id} />
		</div>
	);
}
