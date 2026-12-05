# Dashboard

The dashboard (`/`) is the home screen: a personalized greeting with an account menu, the "Year in Training" heatmap of completed sets per day, a Workout history link, then the "Presets" section and Create a Preset button. Floating navigation groups Workouts and Progress on the left, with a separate circular Start Workout link on the right. Signed-out visitors see "Welcome," and "Legend" instead of their name, plus Settings and Sign in links.

## Sub-features

- `greeting` — signed-in shows "Welcome back," + verify user's name ("Verify Agent") and an account menu (`aria-label="Open account menu"` with Account, Settings, Sign out); signed-out shows "Welcome," + "Legend" with Settings and Sign in links.
- `sign-in-prompt` — signed-out visitors see "Not Signed In"; "Let me test" dismisses it with error toast "Any progress will not be saved.", and "Sign in" (`role="link"`) opens `/login`. Starting a workout after dismissal does not show a second prompt.
- `start-workout` — "Start Workout" (`role="link"`) navigates to `/workouts/new`.
- `preset-create` — "Create a Preset" opens `/presets/new`. Saving a preset with a new exercise opens "Set muscle groups" before saving. "Save preset" saves the preset and any selected groups.
- `history` — "Workout history" (`role="link"`) below the year view opens `/workouts`.
- `preset-edit` — a preset tile's options menu has an "Edit" item. Saving uses the same muscle-group prompt for newly added custom exercises.
- `year-in-training` — heatmap section titled "Year in Training" renders (showing `"Your consistency map starts with your next workout."` for a fresh verify user); the "Training year" combobox selects years from the user's training history.

## How to get to it (user POV)

- App root `/` (navbar item "Workouts", `aria-label="Main navigation"`).

## Driving it with drive.mjs

Preconditions: doctor authenticated.

- **Greeting and heatmap:**
  `flow --out dashboard --steps '[{"goto":"/"},{"expectText":"Welcome back"},{"expectText":"Verify Agent"},{"expectText":"Year in Training"},{"screenshot":"01-dashboard.png"},{"snapshot":true}]'`.
- **Save a preset with a custom exercise:** open the "Create a Preset" link, fill "Preset name", tap "Select exercise", then type an unused name in "Exercise name" and tap its Create button. Tap "Save", expect "Set muscle groups", then choose a group and tap "Save preset". Confirm the saved preset on the dashboard and check the exercise's group in the database.
- **Start Workout:** `flow --out dashboard-start --steps '[{"goto":"/"},{"click":{"role":"link","name":"Start Workout"}},{"expectUrl":"/workouts/new"}]'` → URL changes to the workout form.
- **Nonempty heatmap:** complete `create-workout.md` first (needs at least one completed set today).

## Gotchas

- The greeting is client-rendered from the session; allow the skeleton to resolve — `expectText` polls up to 10s, which is enough.
- "Welcome" alone also matches signed-out text; assert `"Welcome back"` for the authenticated case.
- Heatmap counts only sets with `completed = true`, bucketed by UTC day; uncompleted sets never show up.
- Inside the open account menu (`Open account menu`), the item labels (`Account`, `Settings`, `Sign out`) sit in `leading-0` spans that Playwright's `expectText` treats as hidden — assert the user email (`verify-agent@horus.local`) or click them by `role: "menuitem"`.
