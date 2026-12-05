import { expect, type Page } from "@playwright/test";

export async function selectExercise(page: Page, name: string): Promise<void> {
	await page.getByRole("textbox", { name: "Exercise name" }).fill(name);

	const suggestion = page.getByRole("button", { name, exact: true });
	await expect(suggestion).toBeVisible({ timeout: 10_000 });
	await suggestion.click();

	await expect(page.getByRole("textbox", { name: "Weight (kg)", exact: true })).toBeVisible();
}

async function dismissRestTimer(page: Page): Promise<void> {
	const finishRest = page.getByRole("button", { name: /^Stop timer[?!]$/ });
	const timerTab = page.getByRole("button", { name: /^\d{2}:\d{2}$/ });

	await expect(finishRest.or(timerTab)).toBeVisible({ timeout: 15_000 });

	if (await finishRest.isVisible()) {
		await finishRest.click();

		return;
	}

	// Drawer auto-open can lag in headless CI; the side tab still opens it.
	await timerTab.click();
	await finishRest.click();
}

// Adds one Bench Press exercise with a single logged+completed set on /workouts/new —
// the shared happy-path prefix for the create/edit/history flows.
export async function addCompletedBenchSet(page: Page): Promise<void> {
	await page.goto("/workouts/new");
	await selectExercise(page, "Bench Press");

	const weightInput = page.getByRole("textbox", { name: "Weight (kg)", exact: true });
	const repsInput = page.getByPlaceholder("reps");

	await weightInput.fill("60");
	await repsInput.fill("8");
	await repsInput.press("Tab");
	await expect(weightInput).toHaveValue("60");
	await expect(repsInput).toHaveValue("8");

	// Completing a set opens the Rest Timer dialog, which blocks the page until dismissed.
	await page.getByRole("checkbox", { name: "Color success" }).click();
	await dismissRestTimer(page);
}

// Finishes the workout: opens the Save dialog, names it, and waits for the saved
// toast plus the history redirect. Create and update both navigate immediately while
// the mutation finishes in the background.
export async function saveWorkout(page: Page, name: string): Promise<void> {
	await page.getByRole("button", { name: "Finish" }).click();
	await page.getByRole("textbox", { name: "Enter workout name" }).fill(name);
	await page.getByRole("button", { name: "Save" }).click();
	await expect(page.getByText(`Saved ${name}`)).toBeVisible({ timeout: 20_000 });
	await expect(page).toHaveURL(/\/workouts$/, { timeout: 10_000 });
}
