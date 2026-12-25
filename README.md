# pi-xray

Stop trusting your agent. Trace it.

An extension for the [pi coding agent](https://www.npmjs.com/package/@earendil-works/pi-coding-agent) that sends every session to [Sentry](https://sentry.io) as an agent trace: each model call, each tool call, tokens, cost and errors. It also marks the places where pi accepts a problem in its reasoning, so you know where to look before you trust "done, all tests pass".

Example: we asked pi for an exact `math.powmod` in mathjs. In 8 of 10 runs its version was wrong for 969 of 1,000 random inputs, while the existing tests passed. In all 8 its reasoning named the lost precision and accepted it. Its final message never mentioned it.

## Install and run

Tested with pi 1.10.0 on macOS. You need a Sentry project and its DSN.

```bash
npm install -g @earendil-works/pi-coding-agent
git clone https://github.com/surrelsaga/pi-xray.git
(cd pi-xray/extension && npm install)

cd your-project
export SENTRY_DSN=...
pi -e /path/to/pi-xray/extension/index.ts -e /path/to/pi-xray/extension/clean-env.ts
```

In Sentry, open Explore > Agents > Conversations. One pi session is one conversation.

Without `SENTRY_DSN` nothing is sent, and the warning below still works. `clean-env.ts` is optional: it hides API keys and other environment variables from the commands pi runs. `SHELL_PIPEFAIL` needs it.

## Switches

Environment variables, all off by default.

| Variable | What it does |
|---|---|
| `TRACE_CONTENT=1` | Also sends prompts, reasoning, replies and tool results. See the next section. |
| `SHELL_PIPEFAIL=1` | `npm test \| tail` counts as failed when the tests fail, not only when `tail` does. Side effect: `grep x file \| head` that finds nothing also counts as failed. In one session that was 13 of 19 errors. |
| `FINAL_QUESTION=1` | When pi would stop, asks it once what it knows is incomplete. One extra model call. |
| `EDIT_HINT=1` | Adds the closest match to the error when an edit is rejected. It didn't help in our test. |
| `TRACE_LABEL=name` | Tags every span with `pi_xray.task`. |
| `SENTRY_ENVIRONMENT=name` | Sentry's own setting. Keeps sets of runs apart. |

## What is sent to Sentry

**Always:** session ID, model and provider, token counts, cost, timing, finish reasons, provider error messages, the switches above, tool names, and **tool arguments**. Tool arguments include the commands pi runs, file paths, and the text it writes into files, so your code is in there even without `TRACE_CONTENT`.

**Only with `TRACE_CONTENT=1`:** your prompts, pi's reasoning and replies, tool results (file contents, command output), and the text of flagged paragraphs. Use it only on code you may share.

Your OS username is replaced with `user`. Nothing else is filtered: a key inside a command or file is sent as it is.

At the start the extension also downloads OpenRouter's public price list, to show what a free model would have cost.

## The warning: "pi accepted a possible limit"

A text rule reads pi's reasoning, with no extra model call. It flags paragraphs that combine accepting words ("inherent", "acceptable", "tests will") with problem words ("precision", "wrong", "fails"). When pi finishes, the terminal lists them:

```
pi-xray: pi accepted a possible limit in its reasoning (1). Check these before you trust the result:
  [call 17] The requirement says "The result is exact" — for number type, exact within number precision. Tests will use small values.
```

Search in Sentry: `tags[pi_xray.accepted_limit,boolean]:true` or `tags[pi_xray.accepted_limit.count,number]:>0`.

Its limits:

- A flag is a place to look, not a verdict. Many are harmless: in 13 other sessions, 4 of 13 flagged paragraphs were useful.
- It misses things. It flagged the real admission in 8 of 8 wrong `powmod` runs, but only 6 of 19 in another task.
- We wrote the rule after reading those two tasks, so these rates are not a fair test of it.
- It needs a model that shows its reasoning, in English.

All runs used one model, Nemotron 3.5 Super VL, on two hosts.

## Check the numbers yourself

No API key needed.

```bash
git clone https://github.com/josdejong/mathjs.git
(cd mathjs && git checkout b4e83be && npm install)

pi-xray/bench/repro/powmod.sh mathjs    # wrong results in the code pi wrote, 10 runs
node pi-xray/bench/repro/pipefail.mjs   # test failures hidden by a pipe, with and without the fix
```

- **powmod:** the 10 patches are pi's code, unchanged. Each is compared with BigInt on 1,000 random inputs.
- **pipefail:** counts recorded results of 94 test commands. Without the fix pi was told about 1 of 30 failing test runs, with it 29 of 30. The one it still misses ends in `; git stash pop`, and a `;` hides the failure. Of 64 passing test runs one was reported as an error, because eslint failed later in the same command.

The other numbers come from session logs that are not in this repo. [`bench/`](bench/README.md) has the 15 tasks, the hidden tests and the runner, to make your own.

## Checks

```bash
for f in extension/*.check.mjs; do node "$f" || break; done
```
