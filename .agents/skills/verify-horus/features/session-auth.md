# Session and auth

Horus has no passwords: users sign in with an email OTP (delivered by Resend) or OAuth (Google/GitHub). The dashboard shows signed-out UI when there is no session. `/welcome` redirects signed-out visitors to `/login` and visitors who already have a name to `/`. Verification runs authenticate a dedicated verify user by minting a session row in the dev DB (`drive.mjs auth`), which bypasses the email round-trip.

## Sub-features

- `doctor-session` — the profile cookie yields a valid session (`/api/auth/get-session` returns a user).
- `mint-session` — `drive.mjs auth` creates/reuses the verify user and injects a working session cookie.
- `otp-login` — manual: enter email on `/login`, receive OTP by email, enter code; users without a name land on `/welcome`, others redirect to `/`.
- `sign-out` — ends the session on this device from the dashboard account menu, `/settings`, or `/settings/account`.
- `welcome-redirect` — `/welcome` redirects signed-in named users to `/` and signed-out visitors to `/login`.

## How to get to it (user POV)

- `/login` — the sign-in page (OTP form + OAuth).
- Dashboard avatar (`aria-label="Open account menu"`) → "Sign out", or "Settings" → inline "Sign out" on `/settings`, or "Account" → "Sign out" card on `/settings/account`.

## Driving it with drive.mjs

Preconditions: app up; profile at `/tmp/horus-verify-profile` exists (created on first drive).

- **Check session (precondition for all other features):**
  `node .agents/skills/verify-horus/helpers/drive.mjs doctor`
  → `app: up`, `session: authenticated: verify-agent@horus.local`. If `NOT authenticated`, run `auth` and re-run `doctor`.
- **Mint session:** `node .agents/skills/verify-horus/helpers/drive.mjs auth` → `Minted session for verify-agent@horus.local and injected signed cookie into profile.`
- **OTP login (manual, headed):** `node .agents/skills/verify-horus/helpers/drive.mjs login` → window opens at `/login`; complete it by hand; script exits once get-session returns the user. Note: this signs in as the **user's real account**.
- **Sign out + `/welcome` redirects:**
  `flow --out signout --steps '[{"goto":"/welcome"},{"expectUrl":"/"},{"expectText":"Welcome back,"},{"goto":"/settings/account"},{"click":{"name":"Sign out"}},{"expectUrl":"/"},{"expectText":"Not Signed In"},{"sessionDump":true},{"click":{"name":"Let me test"}},{"expectText":"Legend"},{"goto":"/welcome"},{"expectUrl":"/login"},{"expectText":"Log in to Horus"}]'`
  → sessionDump prints `null`; dashboard shows the `"Not Signed In"` dialog and `"Welcome,"` / `"Legend"` after dismissal; `/welcome` redirects to `/login`. Afterwards re-run `auth` and `doctor` to restore the verify session.

## Gotchas

- The login page is an EMAIL_OTP view; OTP codes expire after 5 minutes. Real email addresses send through Resend (`@horus.local` addresses bypass Resend and only store the OTP in Upstash Redis); `drive.mjs` uses minted sessions instead of reading OTPs.
- `SITE_URL` is `http://localhost:8000`; better-auth validates the request Origin, so always drive `localhost`, never `127.0.0.1` (both serve, but only `localhost` passes auth).
- Never sign out the verify session except when testing sign-out; restore with `auth` afterwards.
- After `auth`, the new cookie applies to flows only (each flow relaunches the profile); doctor confirms it took effect.
