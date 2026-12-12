import PresetForm from "@/features/presets/components/PresetForm";

export default function CreatePresetPage() {
	return (
		<div className="flex min-h-0 flex-1 flex-col">
			<PresetForm mode={{ kind: "create" }} />
		</div>
	);
}
