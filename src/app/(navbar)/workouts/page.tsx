import { PageHeader } from "@/components/PageHeader";
import SearchBar from "@/features/workout-history/components/SearchBar";
import HistoryFeedErrorBoundary from "@/features/workout-history/components/HistoryFeedErrorBoundary";

export default function HistoryPage() {
	return (
		<div className="px-4 pt-4 pb-10 md:px-8 md:pt-6 md:pb-12">
			<div className="mx-auto flex w-full flex-col gap-6 md:gap-8">
				<PageHeader
					title="Workout History"
					backHref="/"
					backLabel="Back to workouts"
				/>
				<SearchBar />
				<HistoryFeedErrorBoundary />
			</div>
		</div>
	);
}
