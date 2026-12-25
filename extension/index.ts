// pi-xray: trace pi sessions into Sentry as gen_ai.* spans.
// Run with SENTRY_DSN set. TRACE_CONTENT=1 also sends prompts, outputs and tool results (demo repo only).
import { readFile } from "node:fs/promises";
import { userInfo } from "node:os";
import { resolve } from "node:path";
import * as Sentry from "@sentry/node";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

// Sentry kept 200,000 characters per attribute intact (tested Dec 24), so stay well under that.
const MAX = 100_000, MAX_STR = 20_000;

// `ls -la`, home paths and stack traces carry the OS username. Hide it from Sentry (pi still sees it).
const me = new RegExp(userInfo().username.replace(/[^\w]/g, "\\$&"), "gi");
export const scrub = (s: string) => s.replace(me, "user");

// Cut the middle of a long string. The end gets most of the room: test counts and errors are there.
const clip = (s: string, max: number) => {
  if (s.length <= max) return s;
  const head = Math.floor(max / 4), tail = max - head;
  return `${s.slice(0, head)}\n[... ${s.length - max} characters cut by pi-xray ...]\n${s.slice(-tail)}`;
};

// Always valid JSON: shortens the strings inside, never the JSON text itself.
export const json = (v: unknown) => {
  for (let max = MAX_STR; ; max = Math.floor(max / 2)) {
    const s = JSON.stringify(v, (_, x) => (typeof x === "string" ? clip(scrub(x), max) : x)) ?? "null";
    if (s.length <= MAX || max < 100) return s;
  }
};

// pi's message content in OpenTelemetry's gen_ai format. Sentry shows nothing for pi's own "thinking" and "toolCall" types.
// Signatures are left out: thinkingSignature repeats the reasoning.
export const parts = (content: any[]) => content.map((c) =>
  c.type === "thinking" ? { type: "reasoning", content: c.thinking }
  : c.type === "toolCall" ? { type: "tool_call", id: c.id, name: c.name, arguments: c.arguments }
  : c.type === "text" ? { type: "text", content: c.text } : c);

// Over budget: keep the task (first user message) and the newest messages, drop the oldest in between.
export const recent = (msgs: any[]) => {
  const task = msgs.findIndex((m) => m.role === "user");
  let from = msgs.length, room = MAX - 2 - (task < 0 ? 0 : json(msgs[task]).length + 1);
  while (from > 0) {
    if (from - 1 !== task) room -= json(msgs[from - 1]).length + 1;
    if (room < 0 && from < msgs.length) break; // the newest message always stays
    from--;
  }
  return msgs.filter((_, i) => i === task || i >= from);
};

// --- Edit hint: say where a rejected edit really differs, instead of only "must match exactly" ---
// Same idea as pi PR #6520, pi-edit-fuzzy, edit-o-matic and Aider; own code. It only explains, it never applies a guess.

// pi already tolerates these differences when matching, so they are never the cause.
const norm = (line: string) => line.normalize("NFKC").trimEnd()
  .replace(/[\u2018-\u201B]/g, "'").replace(/[\u201C-\u201F]/g, '"').replace(/[\u2010-\u2015\u2212]/g, "-");
const toLines = (text: string) => text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").split("\n").map(norm);

// 0..1, by shared letter pairs.
const similar = (a: string, b: string) => {
  if (a === b) return 1;
  const pairs = new Map<string, number>();
  for (let i = 0; i < a.length - 1; i++) pairs.set(a.slice(i, i + 2), (pairs.get(a.slice(i, i + 2)) ?? 0) + 1);
  let shared = 0;
  for (let i = 0; i < b.length - 1; i++) {
    const n = pairs.get(b.slice(i, i + 2)) ?? 0;
    if (n > 0) shared++, pairs.set(b.slice(i, i + 2), n - 1);
  }
  return (2 * shared) / Math.max(1, a.length + b.length - 2);
};

export const editHint = (content: string, oldText: string): string | undefined => {
  const file = toLines(content), sent = toLines(oldText);
  if (file.join("\n").includes(sent.join("\n"))) return; // pi can find this one, the problem is elsewhere
  // oldText may start and end in the middle of a line, so its first and last line only have to match partly.
  const last = sent.length - 1;
  const inFile = (at: number, i: number) => {
    const line = file[at + i];
    if (line === undefined) return;
    if (i === 0 && line.endsWith(sent[0])) return sent[0];
    if (i === last && line.startsWith(sent[last])) return sent[last];
    return line;
  };
  const matching = (at: number) => { let i = 0; while (i <= last && inFile(at, i) === sent[i]) i++; return i; };

  // ponytail: compares every position, fine for source files; prefilter by a rare line if files get huge.
  const size = sent.reduce((n, l) => n + l.trim().length, 0) || 1;
  let at = 0, best = -1;
  for (let i = 0; i < file.length; i++) {
    const score = sent.reduce((n, l, k) => n + l.trim().length * similar(l.trim(), inFile(i, k)?.trim() ?? ""), 0) / size;
    if (score > best) best = score, at = i;
  }
  const bare = (s: string) => s.replace(/\s+/g, "");
  let left = bare(file.join("")).indexOf(bare(sent.join("")));
  const spacing = left >= 0;
  // Close enough? Compare with the lines around the match, so that a missing or extra line doesn't count against it.
  const around = file.slice(Math.max(0, at - last), at + 2 * last + 1).map((l) => l.trim());
  const close = sent.reduce((n, l) => n + l.trim().length * Math.max(...around.map((f) => similar(l.trim(), f))), 0) / size;
  if (close < 0.6 && !spacing) return "This text is not in the file, and nothing close to it was found. Read the file again before editing.";
  if (spacing) {
    // Same text, other indentation or line breaks: go to where it starts.
    for (at = 0; bare(file[at]).length <= left; at++) left -= bare(file[at]).length;
  } else {
    // A missing or extra line shifts everything after it: prefer a nearby start where the first lines match.
    for (let i = Math.max(0, at - last), end = Math.min(file.length - 1, at + last); i <= end; i++) if (matching(i) > matching(at)) at = i;
  }
  const i = matching(at), there = inFile(at, i);
  const from = Math.max(0, [...sent[i]].findIndex((c, k) => c !== there?.[k]) - 150); // long lines: show the part around the difference
  const show = (s: string) => { if (!s) return "(blank line)"; const t = (from ? "…" : "") + s.slice(from, from + 300) + (s.length > from + 300 ? "…" : ""); return spacing ? t.replace(/ /g, "·").replace(/\t/g, "→") : t; };
  const cause = spacing ? "Only whitespace or line breaks differ (shown as · and →)."
    : there !== undefined && bare(sent[i]) === bare(there) ? "This line differs only in whitespace, but a later one differs in visible characters."
    : "The difference is in visible characters, not whitespace.";
  return [
    `Closest match starts at line ${at + 1}. First line that differs is line ${at + i + 1}:`,
    `sent: ${show(sent[i])}`, // labels of equal length, so the indentation can be compared
    `file: ${there === undefined ? "(end of file)" : show(there)}`,
    cause,
  ].join("\n");
};

// --- Accepted limits: paragraphs of pi's reasoning where it accepts a known problem ("inherent", "acceptable") ---
// A plain text rule, no model call. It shows a person where to look: it also flags harmless paragraphs and can miss real ones.
const ACCEPTS = /\b(inherent|acceptable|good enough|(?:a |known )limitation|over-?engineer|(?:not|n't|never) (?:be )?(?:required|require|worry|covered|cover|mention)|edge case not|out of scope|assume (?:the )?tests?|tests? (?:will|likely|probably)|only (?:covers?|handles?|applies))\b/i;
const LIMIT = /\b(precision|exact|overflow|lossy|lose|loss|incorrect|wrong|inconsisten\w*|incomplete|bypass\w*|would(?:n't| not| still)|won't|0-based|zero-based|fails?|break\w*|limit\w*|uneasy|concern\w*)\b/i;
export const acceptedLimits = (reasoning: string) =>
  reasoning.split(/\n\s*\n/).filter((p) => ACCEPTS.test(p) && LIMIT.test(p)).map((p) => p.replace(/\s+/g, " ").trim());

// FINAL_QUESTION=1 asks this once, when pi would stop. Fixed before any test, so don't tune it to the results.
export const QUESTION = "Before you finish: is there anything about this change that you know is incomplete, inconsistent or untested and haven't told me? If so, list it briefly. If not, say so. Don't change any files.";

export default function (pi: ExtensionAPI) {
  const hint = process.env.EDIT_HINT === "1"; // off by default
  if (hint) pi.on("tool_result", async (e, ctx) => {
    const text = e.content.map((c) => (c.type === "text" ? c.text : "")).join("");
    if (e.toolName !== "edit" || !e.isError || !text.includes("must match exactly")) return;
    const { path, edits } = e.input as any, failed = edits?.[+(text.match(/edits\[(\d+)\]/)?.[1] ?? 0)];
    const file = await readFile(resolve(ctx.cwd, path), "utf8").catch(() => undefined);
    const more = file !== undefined && failed && editHint(file, failed.oldText);
    if (more) return { content: [...e.content, { type: "text" as const, text: more }] }; // error text and flag stay as they are
  });

  const ask = process.env.FINAL_QUESTION === "1"; // off by default
  let asked = false, answering = false, stop = "";
  if (ask) {
    pi.on("message_end", (e) => { if (e.message.role === "assistant") stop = e.message.stopReason; });
    pi.on("agent_before_settle", (e) => {
      if (asked || stop !== "stop") return; // once per session; not after an error, an abort or a cut-off reply
      asked = answering = true;
      return { entries: [...e.entries, { type: "custom_message" as const, customType: "final-question", content: QUESTION, display: true }], continue: true };
    });
  }

  // Works without Sentry too. Calls are counted per session, like the chat spans.
  let calls = 0, limits: string[] = [], found: [number, string][] = [];
  pi.on("before_agent_start", () => { found = []; answering = false; }); // what pi thinks about our own question doesn't count
  pi.on("message_end", (e) => {
    if (e.message.role !== "assistant") return;
    calls++;
    limits = answering ? [] : (e.message.content ?? []).flatMap((c) => (c.type === "thinking" ? acceptedLimits(c.thinking) : []));
    found.push(...limits.map((p): [number, string] => [calls, p]));
  });
  pi.on("agent_settled", (_, ctx) => {
    if (!found.length) return;
    const text = `pi-xray: pi accepted a possible limit in its reasoning (${found.length}). Check these before you trust the result:\n`
      + found.map(([call, p]) => `  [call ${call}] ${p}`).join("\n");
    if (ctx.hasUI) ctx.ui.notify(text, "warning"); else console.error(text);
    found = [];
  });

  if (!process.env.SENTRY_DSN) return;
  const capture = process.env.TRACE_CONTENT === "1";
  let prices: Record<string, any> = {};
  let agent: Sentry.Span | undefined, chat: Sentry.Span | undefined;
  const tools = new Map<string, Sentry.Span>();
  const base = (ctx: any) => ({ "gen_ai.agent.name": "pi", "gen_ai.conversation.id": ctx.sessionManager.getSessionId(), "pi_xray.edit_hint": hint ? "on" : "off",
    "pi_xray.pipefail": process.env.SHELL_PIPEFAIL === "1" ? "on" : "off", "pi_xray.final_question": ask ? "on" : "off",
    ...(process.env.TRACE_LABEL ? { "pi_xray.task": process.env.TRACE_LABEL } : {}) });

  pi.on("session_start", async () => {
    if (!Sentry.isInitialized())
      // ponytail: no default integrations, so Sentry can't hook pi's uncaught-exception/exit handling. Traces only.
      Sentry.init({ dsn: process.env.SENTRY_DSN, tracesSampleRate: 1, sendDefaultPii: capture, defaultIntegrations: false });
    // Shadow prices: what the paid twin of a ":free" model costs on OpenRouter (USD per token).
    const res = await fetch("https://openrouter.ai/api/v1/models").catch(() => undefined);
    if (res?.ok) prices = Object.fromEntries((await res.json()).data.map((m: any) => [m.id, m.pricing]));
  });

  pi.on("before_agent_start", (e, ctx) => {
    agent = Sentry.startInactiveSpan({
      name: "invoke_agent pi", op: "gen_ai.invoke_agent", forceTransaction: true,
      attributes: { ...base(ctx), "gen_ai.operation.name": "invoke_agent",
        ...(capture && e.prompt ? { "gen_ai.input.messages": json([{ role: "user", content: e.prompt }]) } : {}) },
    });
  });

  pi.on("before_provider_request", (e, ctx) => {
    const model = ctx.model?.id ?? "unknown";
    // system prompt dropped: identical every call, and Conversations would show it as the user's turn
    const msgs = ((e.payload as any)?.messages ?? []).filter((m: any) => m.role !== "system"), kept = recent(msgs);
    chat = Sentry.startInactiveSpan({
      name: `chat ${model}`, op: "gen_ai.chat", parentSpan: agent,
      attributes: { ...base(ctx), "gen_ai.operation.name": "chat", "gen_ai.request.model": model, "gen_ai.provider.name": ctx.model?.provider,
        ...(capture ? { "gen_ai.input.messages": json(kept), "pi_xray.input.dropped_messages": msgs.length - kept.length } : {}) },
    });
  });

  pi.on("message_end", (e) => {
    const m = e.message as any;
    if (m.role !== "assistant" || !chat) return;
    const u = m.usage, p = prices[m.model.replace(/:free$/, "")] ?? {};
    const shadow = u.input * +(p.prompt ?? 0) + u.cacheRead * +(p.input_cache_read ?? p.prompt ?? 0)
      + u.cacheWrite * +(p.input_cache_write ?? p.prompt ?? 0) + u.output * +(p.completion ?? 0);
    chat.setAttributes({
      "gen_ai.response.model": m.responseModel ?? m.model,
      "gen_ai.response.finish_reasons": json([m.stopReason]),
      "gen_ai.usage.input_tokens": u.input + u.cacheRead + u.cacheWrite, // Sentry: input includes cached
      "gen_ai.usage.cache_read.input_tokens": u.cacheRead,
      "gen_ai.usage.cache_creation.input_tokens": u.cacheWrite,
      "gen_ai.usage.output_tokens": u.output,
      "gen_ai.usage.reasoning.output_tokens": u.reasoning,
      "gen_ai.usage.total_tokens": u.totalTokens,
      "gen_ai.cost.total_tokens": u.cost?.total || shadow, // real cost if pi has one, else shadow cost
      ...(capture ? { "gen_ai.output.messages": json([{ role: "assistant", parts: parts(m.content) }]) } : {}),
      ...(limits.length ? { "pi_xray.accepted_limit": true, "pi_xray.accepted_limit.count": limits.length, ...(capture ? { "pi_xray.accepted_limit.text": json(limits) } : {}) } : {}),
    });
    if (m.stopReason === "error") chat.setStatus({ code: 2, message: scrub(String(m.errorMessage)).slice(0, 200) });
    chat.end();
    chat = undefined;
  });

  pi.on("tool_execution_start", (e, ctx) => {
    tools.set(e.toolCallId, Sentry.startInactiveSpan({
      name: `execute_tool ${e.toolName}`, op: "gen_ai.execute_tool", parentSpan: agent,
      attributes: { ...base(ctx), "gen_ai.operation.name": "execute_tool", "gen_ai.tool.name": e.toolName, "gen_ai.tool.call.arguments": json(e.args) },
    }));
  });

  pi.on("tool_execution_end", (e) => {
    const span = tools.get(e.toolCallId);
    if (!span) return;
    if (capture) span.setAttribute("gen_ai.tool.call.result", json(e.result));
    if (e.isError) span.setAttributes({ "error.type": "tool_error" }), span.setStatus({ code: 2, message: "tool_error" });
    span.end();
    tools.delete(e.toolCallId);
  });

  pi.on("agent_settled", async () => {
    agent?.end();
    agent = undefined;
    await Sentry.flush(5000);
  });
  pi.on("session_shutdown", async () => { agent?.end(); await Sentry.flush(5000); }); // agent still open = stopped mid-task
}
