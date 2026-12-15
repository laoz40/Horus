import { spawnSync } from "node:child_process";
import { appendFileSync } from "node:fs";
import { parseArgs } from "node:util";

const NON_RUNTIME_EXACT_PATHS = new Set([
	".fallowrc.json",
	".github/CODEOWNERS",
	".gitignore",
	".oxfmtrc.json",
	".oxlintrc.json",
]);

const NON_RUNTIME_PREFIXES = [".agents/", ".github/ISSUE_TEMPLATE/", "docs/", "tools/oxlint/"];

const RUNTIME_MARKDOWN_BLOCKLIST_PREFIXES = ["src/", "public/", "tests/", "migrations/"];

const MARKDOWN_PATTERN = /\.mdx?$/i;

interface E2ESelectionResult {
	run: boolean;
	reason: string;
	triggeringFiles: string[];
}

function isNonRuntimePath(filePath: string): boolean {
	const normalized = filePath.replaceAll("\\", "/").replace(/^\.\//, "");

	if (!normalized || normalized.split("/").includes("..")) {
		return false;
	}

	if (
		MARKDOWN_PATTERN.test(normalized) &&
		!RUNTIME_MARKDOWN_BLOCKLIST_PREFIXES.some((prefix) => normalized.startsWith(prefix))
	) {
		return true;
	}

	if (NON_RUNTIME_EXACT_PATHS.has(normalized)) {
		return true;
	}

	return NON_RUNTIME_PREFIXES.some((prefix) => normalized.startsWith(prefix));
}

function evaluateE2ESelection(changedFiles: readonly string[]): E2ESelectionResult {
	if (changedFiles.length === 0) {
		return {
			run: true,
			reason: "No changed files detected; running E2E as a safety fallback.",
			triggeringFiles: [],
		};
	}

	const triggeringFiles = changedFiles.filter((filePath) => !isNonRuntimePath(filePath));

	if (triggeringFiles.length === 0) {
		return {
			run: false,
			reason: `All ${changedFiles.length} changed file(s) are non-runtime docs, agent files, or local tooling.`,
			triggeringFiles: [],
		};
	}

	const sample = triggeringFiles.slice(0, 5).join(", ");
	const suffix = triggeringFiles.length > 5 ? ` (+${triggeringFiles.length - 5} more)` : "";

	return {
		run: true,
		reason: `${triggeringFiles.length} changed file(s) can affect runtime, build, or E2E: ${sample}${suffix}`,
		triggeringFiles,
	};
}

function listChangedFiles(baseRef: string, headRef: string): string[] | null {
	if (baseRef.startsWith("-") || headRef.startsWith("-")) {
		return null;
	}

	// --no-renames emits both the old and new paths so renames crossing the runtime boundary always run E2E.
	const result = spawnSync(
		"git",
		["diff", "--no-renames", "--name-only", "-z", `${baseRef}...${headRef}`, "--"],
		{ encoding: "utf8", maxBuffer: 10 * 1024 * 1024 },
	);

	if (result.status !== 0 || result.error) {
		return null;
	}

	return result.stdout.split("\0").filter((entry) => entry.length > 0);
}

function writeGitHubOutputs(result: E2ESelectionResult, changedFiles: readonly string[]): void {
	const outputPath = process.env.GITHUB_OUTPUT;

	if (outputPath) {
		const singleLineReason = result.reason.replaceAll(/[\r\n]+/g, " ");
		appendFileSync(outputPath, `run=${result.run ? "true" : "false"}\n`);
		appendFileSync(outputPath, `reason=${singleLineReason}\n`);
	}

	const summaryPath = process.env.GITHUB_STEP_SUMMARY;

	if (summaryPath && !result.run) {
		const listed = changedFiles.slice(0, 20).map((filePath) => `- \`${filePath}\``);

		if (changedFiles.length > 20) {
			listed.push(`- ...and ${changedFiles.length - 20} more`);
		}

		appendFileSync(
			summaryPath,
			`Skipped E2E tests: ${result.reason}\n\nChanged files:\n${listed.join("\n")}\n`,
		);
	}
}

const parsed = parseArgs({
	args: process.argv.slice(2),
	allowPositionals: true,
	options: {
		base: { type: "string" },
		head: { type: "string" },
		files: { type: "boolean", default: false },
	},
});

let changedFiles: string[] | null = null;

let selection: E2ESelectionResult;

if (parsed.values.files) {
	changedFiles = parsed.positionals;
	selection = evaluateE2ESelection(changedFiles);
} else if (parsed.values.base && parsed.values.head) {
	changedFiles = listChangedFiles(parsed.values.base, parsed.values.head);

	if (changedFiles === null) {
		selection = {
			run: true,
			reason: "Unable to diff base and head commits; running E2E as a safety fallback.",
			triggeringFiles: [],
		};
	} else {
		selection = evaluateE2ESelection(changedFiles);
	}
} else {
	console.error(
		"Usage: bun tools/ci/should-run-e2e.ts --base <ref> --head <ref> | --files <path...>",
	);
	process.exit(2);
}

writeGitHubOutputs(selection, changedFiles ?? []);

console.log(`E2E: ${selection.run ? "run" : "skip"} (${selection.reason})`);
