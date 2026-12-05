# Create a workout

From `/workouts/new` the user logs a workout: pick an exercise via the muscle-group grid (Chest, Back, …) or the Exercise name field, fill per-set weight (kg) and reps, mark sets complete (which starts a Rest Timer drawer), then finish via a "Save Workout" dialog. Saving shows a "Saved <name>" toast, redirects to `/workouts`, and persists the workout, its exercises and sets to Neon. PR toasts fire on set completion.

## Sub-features

- `pick-exercise-grid` — with no exercise name yet, tap a muscle-group button (e.g. "Chest"), then an exercise button (e.g. "Bench Press").
- `pick-exercise-search` uses the Exercise name field. Suggestions appear as buttons below the field. "Search Online" loads more suggestions. When the name has at least two characters and no exact match, the first button is Create with the typed name.
- `log-sets` — inputs labeled "Weight (kg)" and "Reps". Adding a set focuses its weight input. The weight placeholder uses the last completed set in the current exercise, then the latest saved completed set, then `kg`. The `kg` placeholder pulses while loading recent sets. Completing a set (checkbox "Color success") validates positive whole-number reps and starts the "Rest Timer" drawer. In edit mode, each set's checkbox becomes a delete button (showing `"Set deleted"`).
- `difficulty-and-notes` — collapsible `"Difficulty"` (0–4 slider) and `"Notes"` (`"Write a note..."`) sections per exercise.
- `recent-sets` — bottom-bar `"Recent sets"` (`aria-label="Recent sets"`) opens the `"Most Recent Sets"` dialog for the active exercise.
- `discard-confirm` — top-bar `"Back"` (`aria-label="Back"`) opens `"Discard workout?"` (`"Keep editing"` / `"Discard"`).
- `exercise-selection` — switching exercises preserves edit mode; deleting the selected exercise returns to normal mode with the next exercise selected, or the previous one when deleting the last entry.
- `rest-timer` — completing a set opens drawer "Rest Timer" with a primary-color "Stop timer?" button before two minutes and a destructive "Stop timer!" button from two minutes onward; the page behind it is blocked until dismissed.
- `save` — top-bar "Finish" validates the workout before opening the save dialogs. Invalid workouts stay on the form. "Save" validates again and immediately shows a spinner with "Saving workout". New workouts stay on the form until saving and refreshing history succeeds, then redirect to `/workouts`. A failed create shows an error and keeps all entered values available for retry. Existing-workout edits still navigate immediately. The same toast changes to "Saved <name>" after saving and refreshing history, or an error if saving fails.
- `custom-exercise-muscle-groups` — tapping "Finish" with a new exercise that has no muscle groups opens "Set muscle groups" first. Pick muscle groups for each new exercise and tap "Continue" to name the workout. Leaving the groups blank saves the exercise unassigned. "Cancel" returns to the workout form.
- `edit-existing` — `/workouts/<id>/edit` loads the saved workout for changes (drive like create, with the name pre-filled).
- `auth-gate` — signed-out users can open the form without a prompt; the Save dialog shows "You need an account to create and save workouts." and a "Sign in" link to `/login`. The initial "Not Signed In" alert appears on the dashboard.

## How to get to it (user POV)

- Floating "Start Workout" link (`role="link"`, `aria-label="Start Workout"`) → `/workouts/new`.
- Dashboard → Workout history → a workout card's options (`aria-label="Workout options"`) → "Edit" → `/workouts/<id>/edit`.

## Driving it with drive.mjs

Preconditions: doctor authenticated; note the verify user's `workouts` row count before the run.

- **Pick a suggested exercise** with `{"fill":{"name":"Exercise name","value":"Bench"}},{"click":{"name":"Bench Press","exact":true}},{"fill":{"label":"Weight (kg)","value":"60"}}`. The set inputs appear after selection. The preset picker uses the same search field and buttons.
- **Create and save a workout** (muscle-group path; verified working):

```json
[
	{ "goto": "/workouts/new" },
	{ "wait": 2000 },
	{ "click": { "name": "Chest" } },
	{ "wait": 800 },
	{ "click": { "name": "Bench Press" } },
	{ "fill": { "label": "Weight (kg)", "value": "60" } },
	{ "fill": { "placeholder": "reps", "value": "8" } },
	{ "click": { "role": "checkbox", "name": "Color success" } },
	{ "click": { "name": "Stop timer?" } },
	{ "click": { "name": "Finish" } },
	{ "wait": 800 },
	{ "fill": { "name": "Enter workout name", "value": "Verify Run Workout" } },
	{ "click": { "name": "Save" } },
	{ "expectToast": "Saved Verify Run Workout" },
	{ "expectUrl": "/workouts" },
	{ "screenshot": "03-after-save.png" }
]
```

- **DB side effect:**
  `node .agents/skills/verify-horus/helpers/db-query.mjs --sql "SELECT w.id, w.name, w.duration_seconds FROM workouts w WHERE w.user_id = 'verify-agent' ORDER BY w.created_at DESC LIMIT 3"`
  → the new row exists. Sets via the `workout_sets`/`workout_exercises` joins (`weight`, `reps`, `completed`).
- **Save a custom exercise** by typing an unused name, tapping its Create button, logging a set, and tapping "Finish". Expect "Set muscle groups" and the exercise name. Tap a muscle group such as "Chest", then "Continue". Name the workout in "Save Workout" and tap "Save". Confirm the history redirect and the stored group through `exercises`, `exercise_muscle_groups`, and `muscle_groups` for the verify user.
- **Read-back proof:** `flow --out create-readback --steps '[{"goto":"/workouts"},{"expectText":"Verify Run Workout"},{"screenshot":"04-history-readback.png"}]'`.
- **Selection and deletion:** add a second exercise, select it, and tap "Edit". Switch exercises through the bottom selector and by scrolling; expect "Done" and "Delete Exercise" to remain visible. Delete the selected exercise and confirm "Delete" in the dialog. Expect "Edit" and "Add Exercise" with a remaining exercise selected. Repeat for the last exercise; expect no "Done" or "Delete Exercise" controls. Capture a screenshot and snapshot after each deletion. Also cancel a deletion and verify editing remains active.

## Gotchas

- **Rest Timer blocks everything**: completing a set opens the "Rest Timer" drawer and the page behind it is inert — clicking "Finish" silently does nothing until you click "Stop timer?" or "Stop timer!". Always dismiss it right after completing a set.
- **Hydration race on first click**: clicking "Finish" immediately after `goto` can fire before React attaches handlers. Keep a `{"wait": 2000}` after `goto` before interacting.
- The save dialog name field is labeled "Enter workout name" — use `{"fill": {"name": "Enter workout name", ...}}`.
- Use the textbox named "Exercise name". Tab moves to the clear button, then through the suggestions.
- Set completion is the checkbox with `aria-label="Color success"`. Heatmap/PR aggregates only count completed sets.
- Finish validates before opening the save dialog; Save validates again. Validation requires at least one exercise name of 2+ characters with a nonempty set and positive whole-number reps on each nonempty set. Blank weight saves as zero; fully blank rows are omitted. Invalid workouts stay on the form and scroll to the first invalid exercise.
- The duration timer starts on page load and is saved as `duration_seconds`.
- Cleanup: this feature creates rows — delete the verify user's workouts afterwards (SKILL.md Cleanup).
