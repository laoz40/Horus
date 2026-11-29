# Settings

`/settings` holds the account bar (name/email linking to account), theme dropdown, notifications toggle, exercise catalog link, and data management including inline sign-out and "Delete all workouts". `/settings/account` holds better-auth account/security cards, the explicit "Sign out" card, and "Delete Account". Several actions here are destructive — they act on the signed-in user, which must be the verify user.

## Sub-features

- `account-bar` — SettingsAccountSection shows the signed-in identity; chevron row labeled "Account" links to `/settings/account`.
- `theme` — ModeToggle dropdown (Light / Dark / Black / System); choice persists across reloads.
- `notifications` — "Allow notifications" switch (`role="switch"`) on `/settings`, stored in `localStorage`.
- `exercises` — "Manage exercises" row links to `/settings/exercises` (exercise library search, add, edit name/muscle groups, delete unused, merge on name collision).
- `delete-all-workouts` — confirm dialog "Delete all workouts?" removes every workout for the signed-in user; success toast is `Deleted N workout(s)`.
- `sign-out-main` — inline "Sign out" button on `/settings` (SettingsDataSection).
- `sign-out-account` — "Sign out" card on `/settings/account` (detailed in `session-auth.md`).
- `delete-account` — better-auth "Delete Account" card permanently removes the verify user (last resort; requires re-minting user+session afterwards).

## How to get to it (user POV)

- Dashboard avatar (`aria-label="Open account menu"`) → "Settings" → `/settings` (or "Account" directly to `/settings/account`); signed-out header shows a direct `aria-label="Settings"` icon link.
- Settings account bar → "Account" → `/settings/account`.

## Driving it with drive.mjs

Preconditions: doctor authenticated as verify-agent@horus.local. **Stop and re-verify the session email before any destructive step.**

- **Account bar:** `flow --out settings --steps '[{"goto":"/settings"},{"expectText":"Settings"},{"expectText":"verify-agent@horus.local"},{"expectText":"Account"},{"screenshot":"01-settings.png"}]'` → identity visible.
- **Theme:** open the theme dropdown (`{"click":{"name":"Toggle theme"}}`), wait `300`, pick an option with `role="menuitem"` (e.g. `{"click":{"role":"menuitem","name":"Black"}}`), reload `/settings`, assert the chosen mode label, and restore `"System"`.
- **Exercise editing:** open `/settings/exercises`, choose "Add exercise", fill the "Name" field, then "Save". Expect "Exercise added" and verify the exercise remains after revisiting the exercise library. Open its "Edit <name>" button, change the name, save, and verify the renamed entry after revisiting. For cleanup, open "Edit <name>" on an unused exercise, click "Delete", confirm `"Delete"` (`exact: true`), and expect `"Exercise deleted"`.
- **Exercise name collision:** create two exercises through the UI. Rename one to the other's name and save. Expect "Merge exercises?". Cancel and verify the editor remains open. Save again, then "Merge". The dialog stays visible with "Merging" while the request runs; on success it closes and the exercise library contains only the target. If the request fails, verify the confirmation stays open, the error toast appears, and "Merge" is available to retry. Also check adding an exercise with an existing name, which merges muscle groups into the existing exercise.
- **Delete all workouts:** seed 1+ workouts via `create-workout.md`, note the DB count, then `{"goto":"/settings"},{"click":{"name":"Delete all workouts"}}` → dialog "Delete all workouts?" / "This will permanently delete all workouts." → confirm with **Delete** → toast `Deleted N workout(s)`; DB query `SELECT count(*) FROM workouts WHERE user_id = 'verify-agent'` returns `0`.

## Gotchas

- "Delete all workouts" and "Delete Account" are real destructive mutations scoped to the signed-in user. Never run them unless the doctor output in the same minute confirmed the verify user — if a manual `login` (real account) was used, do NOT drive these.
- `delete-account` removes the verify user row; workouts cascade. Recreating it requires `drive.mjs auth` (which re-inserts the user) — expect that, don't treat it as a failure.
- Theme control is a labeled dropdown (`sr-only` "Toggle theme") with `role="menuitem"` options; selecting `"System"` displays the resolved mode (`"Light"` or `"Dark"`) on the trigger.
- Enabling `"Allow notifications"` calls `Notification.requestPermission()` — in headless Chromium without granted notification permission, toggling it on shows an error toast and reverts to unchecked.
