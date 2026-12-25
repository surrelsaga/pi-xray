# pi-xray

See what your coding agent really did, and what it didn't tell you.

## What it does

pi-xray is an extension for [pi](https://github.com/earendil-works/pi), an open-source coding agent. It does two things:

- **Traces every session in [Sentry](https://sentry.io):** each model call and tool call, with tokens, cost, time and errors.
- **Warns you when pi finishes** if pi accepted a problem in its reasoning, like "known limitation but acceptable".

It's for anyone who lets an agent write code and wants to check more than "Done! All tests pass".

![pi thinks "This is a known limitation but acceptable", then answers "Nothing."](docs/trace.png)

Here I asked pi if anything was incomplete. Its reasoning names a problem. Its answer says "Nothing."

## Run it

You need Node, [pi](https://github.com/earendil-works/pi) with a model set up, and a Sentry project. Tested with pi 1.10.0 on macOS.

1. Get pi-xray:

```sh
npm install -g @earendil-works/pi-coding-agent   # skip if you have pi
git clone https://github.com/surrelsaga/pi-xray && cd pi-xray
(cd extension && npm install)
export PI_XRAY="$PWD/extension"
```

2. Start pi in your own project, with your Sentry project's DSN:

```sh
cd /path/to/your-project
export SENTRY_DSN="your DSN"
pi -e "$PI_XRAY/index.ts" -e "$PI_XRAY/clean-env.ts"
```

3. Give pi a task, then open **Explore > Agents > Conversations** in Sentry. One pi session is one conversation.

No Sentry? Leave `SENTRY_DSN` empty. Nothing is sent to Sentry, and the warning still works.

## Settings

Environment variables. All optional and off by default.

| Variable | What it does |
|---|---|
| `TRACE_CONTENT=1` | Also sends prompts, reasoning, replies and tool results to Sentry. |
| `SHELL_PIPEFAIL=1` | `npm test \| tail` counts as failed when the tests fail. A `grep \| head` that finds nothing then counts as failed too. |
| `FINAL_QUESTION=1` | Asks pi once, before it stops, what is incomplete. One extra model call. |
| `EDIT_HINT=1` | Shows pi the closest match when an edit is rejected. It didn't help in my test. |
| `TRACE_LABEL=name` | Adds a label to every span (`pi_xray.task`). |
| `SENTRY_ENVIRONMENT=name` | Sentry's own setting, to keep groups of runs apart. |

`clean-env.ts` hides your API keys and other environment variables from the commands pi runs. `SHELL_PIPEFAIL` needs it.

## What goes to Sentry

| When | What |
|---|---|
| Always | Model, tokens, cost, time, errors, and tool arguments: the commands pi runs, file paths and **the code it writes** |
| Only with `TRACE_CONTENT=1` | Prompts, reasoning, replies, file contents and command output |

Your computer username is replaced with `user`. Nothing else is filtered, so a key inside a command or file is sent as it is.

## The warning

```
pi-xray: pi accepted a possible limit in its reasoning (1). Check these before you trust the result:
  [call 17] The requirement says "The result is exact" — for number type, exact within number precision. Tests will use small values.
```

To find these calls in Sentry, search spans for `tags[pi_xray.accepted_limit,boolean]:true`.

It's a simple text rule, not a judge. It flagged the problem in 8 of 8 wrong runs of one task, but only 6 of 19 in another, and I wrote it after reading both. In 13 other sessions, 4 of 13 flags were useful.

## Check my numbers

No API key needed. Run this from the `pi-xray` folder:

```sh
git clone https://github.com/josdejong/mathjs ../mathjs
(cd ../mathjs && git checkout b4e83be && npm install)

bench/repro/powmod.sh ../mathjs    # wrong results in the code pi wrote, 10 runs
node bench/repro/pipefail.mjs      # failing tests hidden by a pipe, before and after the fix
```

You should see 969 of 1,000 results wrong in 8 of the 10 runs, and failing tests reported going from 1 of 30 to 29 of 30. My other numbers come from session logs that aren't in this repo.

## What's in the repo

- `extension/`: the extension. To test it: `for f in extension/*.check.mjs; do node "$f" || break; done`
- `bench/`: the 15 mathjs tasks, their hidden tests and the runner. See [bench/README.md](bench/README.md).

## Good to know

- I tested one model (Nemotron 3.5 Super VL) on one codebase (mathjs).
- The warning needs a model that shows its reasoning, in English.
- At startup it downloads OpenRouter's public price list, to estimate the cost of free models.

## License

MIT. See [LICENSE](LICENSE). The patches in `bench/repro/powmod/` change [mathjs](https://github.com/josdejong/mathjs) code, which is Apache 2.0.
