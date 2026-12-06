"use client";

import { type ReactNode, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { IconPlus } from "@tabler/icons-react";

import { PageHeader } from "@/components/PageHeader";
import PageLoadingSpinner from "@/components/PageLoadingSpinner";
import { Button } from "@/components/ui/button";
import ExerciseEditor from "@/features/exercise-library/components/ExerciseEditor";
import ExerciseList from "@/features/exercise-library/components/ExerciseList";
import type {
	ExerciseCatalogItem,
	ExerciseEditorState,
} from "@/features/exercise-library/lib/exerciseEditor";
import { orpc } from "@/lib/orpc/client";

export default function ExercisesSettingsPage() {
	const [editor, setEditor] = useState<ExerciseEditorState>({ state: "closed" });

	function openCreateEditor() {
		setEditor({ state: "create" });
	}

	function openEditEditor(exercise: ExerciseCatalogItem) {
		setEditor({ state: "edit", exercise });
	}

	function closeEditor() {
		setEditor((current) => {
			if (current !== editor) return current;

			return { state: "closed" };
		});
	}

	return (
		<>
			<ExercisesPageShell onAddExercise={openCreateEditor}>
				<ExercisesListContent onSelectExercise={openEditEditor} />
			</ExercisesPageShell>
			<ExerciseEditor
				editor={editor}
				onClose={closeEditor}
			/>
		</>
	);
}

function ExercisesListContent({
	onSelectExercise,
}: {
	onSelectExercise: (exercise: ExerciseCatalogItem) => void;
}) {
	const exercisesQuery = useQuery(orpc.exercises.list.queryOptions());

	if (exercisesQuery.isPending) {
		return (
			<PageLoadingSpinner
				label="Loading exercises"
				className="min-h-40"
			/>
		);
	}

	if (exercisesQuery.isError) {
		return <p className="py-8 text-center text-sm text-destructive">Failed to load exercises.</p>;
	}

	return (
		<ExerciseList
			exercises={exercisesQuery.data.exercises}
			onSelectExercise={onSelectExercise}
		/>
	);
}

function ExercisesPageShell({
	children,
	onAddExercise,
}: {
	children: ReactNode;
	onAddExercise: () => void;
}) {
	return (
		<div className="flex flex-col gap-4 p-4">
			<PageHeader
				title="Exercises"
				backHref="/settings"
				backLabel="Back to settings"
				trailing={
					<Button
						type="button"
						variant="ghost"
						size="icon"
						aria-label="Add exercise"
						onClick={onAddExercise}>
						<IconPlus className="size-6" />
					</Button>
				}
			/>
			{children}
		</div>
	);
}
