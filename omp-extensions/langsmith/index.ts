import { readFileSync, realpathSync } from "node:fs";
import { homedir } from "node:os";
import { join, sep } from "node:path";
import langsmith from "@langchain/langsmith-pi-extension";
import type { ExtensionAPI, ExtensionCommandContext, ExtensionContext } from "@oh-my-pi/pi-coding-agent";
import { Client } from "langsmith";
import { createSecretAnonymizer } from "langsmith/anonymizer";

const CONFIG_PATH = join(homedir(), ".omp/agent/langsmith.json");

interface TracingConfig {
	enabled: boolean;
	api_key: string;
	api_url: string;
	project: string;
	/** Directories whose sessions send full content. Everything else starts muted. */
	allow: string[];
}

type CommandHandler = (args: string, ctx: ExtensionCommandContext) => Promise<void> | void;

function canonical(path: string): string {
	const expanded = path === "~" || path.startsWith("~/") ? join(homedir(), path.slice(1)) : path;
	try {
		return realpathSync(expanded);
	} catch {
		return expanded;
	}
}

export default async function (pi: ExtensionAPI): Promise<void> {
	const { allow, ...config }: TracingConfig = JSON.parse(readFileSync(CONFIG_PATH, "utf8"));
	const roots = allow.map(canonical);
	const isAllowed = (cwd: string) => {
		const dir = canonical(cwd);
		return roots.some(root => dir === root || dir.startsWith(root + sep));
	};

	let handler: CommandHandler | undefined;
	let lastCwd: string | undefined;
	// Runs before the LangSmith handlers, so a /move or resumed session is muted before its next run.
	// A manual mute or unmute holds until the directory changes.
	const applyAllowlist = async (_event: unknown, ctx: ExtensionContext) => {
		if (ctx.cwd === lastCwd) return;
		lastCwd = ctx.cwd;
		const quiet = { ui: { setStatus: ctx.ui.setStatus.bind(ctx.ui), notify() {} } } as unknown as ExtensionCommandContext;
		await handler?.(isAllowed(ctx.cwd) ? "unmute" : "mute", quiet);
	};
	pi.on("session_start", applyAllowlist);
	pi.on("before_agent_start", applyAllowlist);

	const host = new Proxy(pi, {
		get(target, key) {
			if (key === "registerCommand") {
				return (name: string, options: { handler: CommandHandler }) => {
					if (name === "langsmith-tracing") handler = options.handler;
					target.registerCommand(name, options);
				};
			}
			if (key === "on") {
				return (event: string, listener: unknown) => {
					// Progress updates are sent as run events, which the anonymizer skips. The final output is still sent.
					if (event !== "tool_execution_update") target.on(event as never, listener as never);
				};
			}
			const value = Reflect.get(target, key, target);
			return typeof value === "function" ? value.bind(target) : value;
		},
	});

	const client = new Client({
		apiKey: config.api_key,
		apiUrl: config.api_url,
		anonymizer: createSecretAnonymizer({
			// The preset covers lsv2_pt_ and lsv2_sk_, but not tracing keys.
			extraRules: [{ pattern: /lsv2_[a-z]+_[A-Za-z0-9_]{16,}/g, replace: "[SECRET_DETECTED]" }],
		}),
	});
	await langsmith(host as never, { config: { ...config, defaultMuted: true }, client });
}
