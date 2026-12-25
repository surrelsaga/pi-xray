// Commands that pi runs see only the variables below: no API keys, no tracing settings, no git name or email.
// pi itself keeps its full environment. This stops accidental leaks (`env`), it is not a sandbox:
// pi can still read files, and `ps -E` shows the environment of pi's own process, API key included.
import { createBashToolDefinition, SettingsManager, type ExtensionAPI } from "@earendil-works/pi-coding-agent";

// PI_SESSION_*, PI_MODEL etc. are pi's own; its system message tells the model it may read them.
const KEEP = /^(PATH|HOME|USER|LOGNAME|SHELL|TMPDIR|TERM|LANG|LC_\w+|TZ|PI_(SESSION_ID|SESSION_FILE|PROVIDER|MODEL|REASONING_LEVEL))$/;

export const cleanEnv = (env: NodeJS.ProcessEnv): NodeJS.ProcessEnv => ({
  ...Object.fromEntries(Object.entries(env).filter(([k]) => KEEP.test(k))),
  PATH: (env.PATH ?? "").split(":").filter((dir) => !/\.claude|orca|devrelay/i.test(dir)).join(":"), // tools of the session that started us
  GIT_CONFIG_GLOBAL: "/dev/null",
  // Without a name git falls back to the account's full name.
  GIT_AUTHOR_NAME: "dev", GIT_AUTHOR_EMAIL: "dev@localhost", GIT_COMMITTER_NAME: "dev", GIT_COMMITTER_EMAIL: "dev@localhost",
});

export default function (pi: ExtensionAPI) {
  const cwd = process.cwd(), settings = SettingsManager.create(cwd);
  // SHELL_PIPEFAIL=1: `npm test | tail` fails when the tests fail, not only when `tail` does. Off by default.
  const prefix = [settings.getShellCommandPrefix(), process.env.SHELL_PIPEFAIL === "1" && "set -o pipefail"].filter(Boolean).join("\n");
  // Same definition as pi's built-in bash, so the model reads the same description and rules.
  pi.registerTool(createBashToolDefinition(cwd, {
    shellPath: settings.getShellPath(), commandPrefix: prefix || undefined,
    spawnHook: (c) => ({ ...c, env: cleanEnv(c.env) }),
  }));
}
