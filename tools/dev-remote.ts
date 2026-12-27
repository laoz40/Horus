import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

import dotenv from "dotenv";
import { z } from "zod";

import { findFreePort } from "./free-port.ts";

const REPO_ROOT = path.resolve(import.meta.dirname, "..");

const tailscaleStatusSchema = z.object({
	Self: z.object({ DNSName: z.string().optional() }).optional(),
});

const tailscaleServeSchema = z.object({
	Web: z
		.record(
			z.string(),
			z.object({
				Handlers: z.record(z.string(), z.object({ Proxy: z.string().optional() })).optional(),
			}),
		)
		.optional(),
});

function runTailscale(args: string[]): string {
	const result = spawnSync("tailscale", args, { encoding: "utf8" });

	if (result.error) {
		throw result.error;
	}

	if (result.status !== 0) {
		throw new Error(result.stderr.trim() || `tailscale ${args.join(" ")} failed`);
	}

	return result.stdout;
}

function getDnsName(): string {
	const status = tailscaleStatusSchema.parse(JSON.parse(runTailscale(["status", "--json"])));
	const dnsName = status.Self?.DNSName?.replace(/\.$/u, "");

	if (!dnsName) {
		throw new Error("Could not determine Tailscale DNS name from `tailscale status --json`");
	}

	return dnsName;
}

function findExistingServeUrl(port: number): string | undefined {
	const config = tailscaleServeSchema.parse(
		JSON.parse(runTailscale(["serve", "status", "--json"])),
	);

	const target = `http://127.0.0.1:${port}`;

	for (const [hostPort, entry] of Object.entries(config.Web ?? {})) {
		if (entry.Handlers?.["/"]?.Proxy === target) {
			if (hostPort.endsWith(":443")) {
				return `https://${hostPort.slice(0, -4)}`;
			}

			return `https://${hostPort}`;
		}
	}

	return undefined;
}

function readEnvLocalOrigins(): string | undefined {
	const envLocalPath = path.join(REPO_ROOT, ".env.local");

	if (!fs.existsSync(envLocalPath)) {
		return undefined;
	}

	return dotenv.parse(fs.readFileSync(envLocalPath, "utf8")).EXTRA_TRUSTED_ORIGINS;
}

function mergeExtraTrustedOrigins(remoteOrigin: string): string {
	const raw = process.env.EXTRA_TRUSTED_ORIGINS ?? readEnvLocalOrigins() ?? "";
	const origins = new Set<string>();

	for (const entry of raw.split(",")) {
		const trimmed = entry.trim();

		if (trimmed.length > 0) {
			origins.add(trimmed);
		}
	}

	origins.add(remoteOrigin);

	return [...origins].join(",");
}

const port = await findFreePort();

const localOrigin = `http://localhost:${port}`;

let createdServePort: number | undefined;

let cleanedUp = false;

let remoteUrl = findExistingServeUrl(port);

if (!remoteUrl) {
	const dnsName = getDnsName();

	runTailscale(["serve", "--bg", `--https=${port}`, `http://127.0.0.1:${port}`]);
	createdServePort = port;
	remoteUrl = `https://${dnsName}:${port}`;
}

const server = spawn(
	"bunx",
	["next", "dev", "--hostname", "127.0.0.1", "--port", String(port), ...process.argv.slice(2)],
	{
		stdio: "inherit",
		env: {
			...process.env,
			SITE_URL: localOrigin,
			NEXT_PUBLIC_SITE_URL: localOrigin,
			EXTRA_TRUSTED_ORIGINS: mergeExtraTrustedOrigins(remoteUrl),
		},
	},
);

const cleanup = () => {
	if (cleanedUp) {
		return;
	}

	cleanedUp = true;

	if (createdServePort !== undefined) {
		const servePort = createdServePort;

		createdServePort = undefined;
		spawnSync("tailscale", ["serve", `--https=${servePort}`, "off"], { stdio: "ignore" });
	}

	server.kill("SIGTERM");
};

process.on("SIGINT", cleanup);

process.on("SIGTERM", cleanup);

console.log(`\nRemote URL: ${remoteUrl}\n`);

try {
	const exitCode = await new Promise<number>((resolve, reject) => {
		server.once("error", reject);
		server.once("exit", (code) => resolve(code ?? 0));
	});

	process.exitCode = exitCode;
} finally {
	cleanup();
}
