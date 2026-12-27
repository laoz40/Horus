import { spawn } from "node:child_process";
import { tmpdir } from "node:os";
import path from "node:path";

import { findFreePort } from "./free-port.ts";

const shouldIsolate =
	!process.env.CI && process.env.HORUS_TEST_SERVER !== "attach" && !process.env.E2E_BASE_URL;

const env: NodeJS.ProcessEnv = { ...process.env };

if (shouldIsolate) {
	const port = await findFreePort();
	const baseUrl = `http://localhost:${port}`;

	env.E2E_BASE_URL = baseUrl;
	env.E2E_OUTPUT_DIR ??= path.join(tmpdir(), `horus-e2e-${process.pid}`);
	env.PLAYWRIGHT_HTML_OUTPUT_DIR ??= path.join(tmpdir(), `horus-e2e-report-${process.pid}`);

	console.log(`E2E server: ${baseUrl}`);
}

const runner = spawn("bunx", ["playwright", "test", ...process.argv.slice(2)], {
	stdio: "inherit",
	env,
});

const stop = () => {
	runner.kill("SIGTERM");
};

process.on("SIGINT", stop);

process.on("SIGTERM", stop);

const exitCode = await new Promise<number>((resolve, reject) => {
	runner.once("error", reject);
	runner.once("exit", (code) => resolve(code ?? 1));
});

process.exitCode = exitCode;
