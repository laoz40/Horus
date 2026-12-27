import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

import { Client } from "pg";

const REPO_ROOT = process.cwd();

const ENV_LOCAL_PATH = path.join(REPO_ROOT, ".env.local");

const PG_BASE_URL = "postgresql://postgres:postgres@127.0.0.1:5432";

const MAX_PG_IDENTIFIER = 63;

const DB_PREFIX = "horus_";

const STRIPPED_FROM_SOURCE_ENV = new Set([
	"DATABASE_URL",
	"DATABASE_URL_UNPOOLED",
	"SITE_URL",
	"NEXT_PUBLIC_SITE_URL",
	"PORT",
]);

const STRIPPED_FROM_LOCAL_ENV = new Set(["DATABASE_URL", "DATABASE_URL_UNPOOLED"]);

function parseSourceEnvArg(argv: string[]): string | undefined {
	const flagIndex = argv.indexOf("--source-env");

	if (flagIndex === -1) return undefined;

	const value = argv[flagIndex + 1];

	if (!value || value.startsWith("--")) {
		throw new Error("Missing path after --source-env");
	}

	return path.resolve(value);
}

function getWorktreeIdentifier(): string {
	const branch = execFileSync("git", ["rev-parse", "--abbrev-ref", "HEAD"], {
		encoding: "utf8",
	}).trim();

	if (branch && branch !== "HEAD") return branch;

	return path.basename(REPO_ROOT);
}

function deriveDatabaseName(identifier: string): string {
	const sanitized = identifier
		.toLowerCase()
		.replaceAll(/[^a-z0-9]+/g, "_")
		.replaceAll(/^_+|_+$/g, "");

	const base = sanitized || "worktree";
	const maxBody = MAX_PG_IDENTIFIER - DB_PREFIX.length;

	if (base.length <= maxBody) return `${DB_PREFIX}${base}`;

	const hash = createHash("sha256").update(identifier).digest("hex").slice(0, 8);
	const truncated = base.slice(0, maxBody - hash.length - 1).replaceAll(/_+$/g, "");

	return `${DB_PREFIX}${truncated}_${hash}`;
}

function ensurePostgresRunning(): void {
	execFileSync("docker", ["compose", "up", "-d", "--wait"], {
		cwd: REPO_ROOT,
		stdio: "inherit",
	});
}

async function ensureDatabaseExists(dbName: string): Promise<void> {
	const client = new Client({ connectionString: `${PG_BASE_URL}/postgres` });
	await client.connect();

	try {
		const existing = await client.query("SELECT 1 FROM pg_database WHERE datname = $1", [dbName]);

		if (existing.rowCount === 0) {
			await client.query(`CREATE DATABASE "${dbName}"`);
			console.log(`Created database ${dbName}`);
		}
	} finally {
		await client.end();
	}
}

function resolveProjectEnvPath(): string | undefined {
	const projectRoot = process.env.T3CODE_PROJECT_ROOT;

	if (!projectRoot) return undefined;

	if (path.resolve(projectRoot) === path.resolve(REPO_ROOT)) return undefined;

	return path.join(projectRoot, ".env.local");
}

function resolveEnvTemplate(sourceEnvArg: string | undefined) {
	if (sourceEnvArg) {
		return {
			content: fs.readFileSync(sourceEnvArg, "utf8"),
			strippedKeys: STRIPPED_FROM_SOURCE_ENV,
		};
	}

	const projectEnvPath = resolveProjectEnvPath();

	if (!fs.existsSync(ENV_LOCAL_PATH) && projectEnvPath && fs.existsSync(projectEnvPath)) {
		return {
			content: fs.readFileSync(projectEnvPath, "utf8"),
			strippedKeys: STRIPPED_FROM_SOURCE_ENV,
		};
	}

	if (fs.existsSync(ENV_LOCAL_PATH)) {
		return {
			content: fs.readFileSync(ENV_LOCAL_PATH, "utf8"),
			strippedKeys: STRIPPED_FROM_LOCAL_ENV,
		};
	}

	return { content: "", strippedKeys: STRIPPED_FROM_LOCAL_ENV };
}

function writeWorktreeEnv(databaseUrl: string, sourceEnvArg: string | undefined): void {
	const { content, strippedKeys } = resolveEnvTemplate(sourceEnvArg);
	const keptLines: string[] = [];

	for (const line of content.split(/\r?\n/)) {
		const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)=/);

		if (match?.[1] && strippedKeys.has(match[1])) continue;
		keptLines.push(line);
	}

	while (keptLines.at(-1) === "") keptLines.pop();
	keptLines.push(`DATABASE_URL=${databaseUrl}`, "");

	fs.writeFileSync(ENV_LOCAL_PATH, keptLines.join("\n"));
}

async function main(): Promise<void> {
	const sourceEnvArg = parseSourceEnvArg(process.argv.slice(2));
	const dbName = deriveDatabaseName(getWorktreeIdentifier());
	const databaseUrl = `${PG_BASE_URL}/${dbName}`;

	ensurePostgresRunning();
	await ensureDatabaseExists(dbName);
	writeWorktreeEnv(databaseUrl, sourceEnvArg);

	execFileSync("bun", ["run", "db:migrate"], {
		cwd: REPO_ROOT,
		stdio: "inherit",
	});

	console.log(`Worktree database ready: ${databaseUrl}`);
}

await main();
