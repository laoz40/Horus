import Dashboard, { DashboardPlaceholder } from "@/features/dashboard/components/Dashboard";

export default function DashboardLoading() {
	return (
		<Dashboard>
			<DashboardPlaceholder kind="loading" />
		</Dashboard>
	);
}
