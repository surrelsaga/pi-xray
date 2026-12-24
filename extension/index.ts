// pi-xray: trace pi sessions into Sentry as gen_ai.* spans.
// Run with SENTRY_DSN set. PI_XRAY_CAPTURE=1 also sends prompts, outputs and tool results (demo repo only).
import { userInfo } from "node:os";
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

export default function (pi: ExtensionAPI) {
  if (!process.env.SENTRY_DSN) return;
  const capture = process.env.PI_XRAY_CAPTURE === "1";
  let prices: Record<string, any> = {};
  let agent: Sentry.Span | undefined, chat: Sentry.Span | undefined;
  const tools = new Map<string, Sentry.Span>();
  const base = (ctx: any) => ({ "gen_ai.agent.name": "pi", "gen_ai.conversation.id": ctx.sessionManager.getSessionId(),
    ...(process.env.PI_XRAY_TASK ? { "pi_xray.task": process.env.PI_XRAY_TASK } : {}) });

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
      ...(capture ? { "gen_ai.output.messages": json([{ role: "assistant", content: m.content }]) } : {}),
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
