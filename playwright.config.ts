import { defineConfig, type PlaywrightTestConfig } from "@playwright/test";

const BASE_URL = process.env.E2E_BASE_URL ?? "http://localhost:8000";

const baseUrl = new URL(BASE_URL);

const serverPort = baseUrl.port || (baseUrl.protocol === "https:" ? "443" : "80");

const isCI = Boolean(process.env.CI);

const serverMode = process.env.HORUS_TEST_SERVER ?? "dev";

const outputDir = process.env.E2E_OUTPUT_DIR ?? "./tests/test-results";

const htmlReportDir = process.env.PLAYWRIGHT_HTML_OUTPUT_DIR ?? "tests/playwright-report";

const config: PlaywrightTestConfig = {
	testDir: "./tests",
	globalSetup: "./tests/global-setup.ts",
	// Keep default run artifacts inside tests/; local runs isolate via E2E_OUTPUT_DIR.
	outputDir,
	reporter: [["list"]],
	timeout: 60_000,
	// Every test shares the dev Neon DB through the app — keep runs serial.
	workers: 1,
	use: {
		baseURL: BASE_URL,
		// better-auth validates the Origin against SITE_URL, so tests must drive
		// `localhost`, never `127.0.0.1`.
		// Mobile-first app: drive at phone width (matches the verify-horus harness).
		viewport: { width: 390, height: 844 },
		storageState: "tests/.auth/user.json",
	},
};

// CI starts the server in the workflow so Playwright is not stuck waiting on webServer
// teardown after all tests pass (Bun/Next.js child processes can outlive SIGKILL on GHA).
if (!isCI) {
	config.reporter = [["list"], ["html", { outputFolder: htmlReportDir, open: "never" }]];
	config.webServer = {
		command:
			serverMode === "production"
				? `bun run build && bunx next start --hostname 127.0.0.1 --port ${serverPort}`
				: `bunx next dev --hostname 127.0.0.1 --port ${serverPort}`,
		url: BASE_URL,
		env: {
			SITE_URL: BASE_URL,
			NEXT_PUBLIC_SITE_URL: BASE_URL,
		},
		// Only reuse a server when the caller explicitly identifies it as their dev server.
		reuseExistingServer: serverMode === "attach",
		timeout: serverMode === "production" ? 300_000 : 120_000,
	};
}

export default defineConfig(config);
