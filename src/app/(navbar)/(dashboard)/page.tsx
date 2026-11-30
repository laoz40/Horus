import { Suspense } from "react";
import Dashboard, { DashboardPlaceholder } from "@/features/dashboard/components/Dashboard";
import DashboardData from "@/features/dashboard/components/DashboardData";

export default function DashboardPage() {
	return (
		<Dashboard>
			<Suspense fallback={<DashboardPlaceholder kind="loading" />}>
				<DashboardData />
			</Suspense>
		</Dashboard>
	);
}
