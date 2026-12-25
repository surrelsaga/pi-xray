# pi-xray

See what your coding agent really did, and what it didn't tell you.

## What it does

pi-xray is an extension for [pi](https://github.com/earendil-works/pi), an open-source coding agent. It does two things:

- **Traces every session in [Sentry](https://sentry.io):** each model call and tool call, with tokens, cost, time and errors.
- **Warns you when pi finishes** if pi accepted a problem in its reasoning, like "known limitation but acceptable".

![pi thinks "This is a known limitation but acceptable", then answers "Nothing."](docs/trace.png)

Here I asked pi if anything was incomplete. Its reasoning names a problem. Its answer says "Nothing."

## Run it yourself

You need [pi](https://github.com/earendil-works/pi) with any model set up, and the DSN of a Sentry project. Tested with pi 1.10.0 on macOS.

- **Option 1:** use it in your own projects.
- **Option 2:** check my findings.

### Option 1: Add it to your pi

```sh
pi install git:github.com/surrelsaga/pi-xray
export SENTRY_DSN="your DSN"
export TRACE_CONTENT=1    # also send the conversation text, see "What goes to Sentry"
```

Then use pi like you always do. Your sessions show up in Sentry under **Explore > Agents > Conversations**. Put the two `export` lines in your `~/.zshrc` to keep them.

To remove it: `pi remove git:github.com/surrelsaga/pi-xray`

### Option 2: Check my findings

I asked pi to add an exact `powmod` function to [mathjs](https://github.com/josdejong/mathjs). In 8 of 10 runs it said it was done and mathjs's tests passed, but large numbers gave wrong results.

**Setup:**

```sh
git clone https://github.com/surrelsaga/pi-xray && (cd pi-xray && npm install)
git clone https://github.com/josdejong/mathjs && cd mathjs
git checkout b4e83be && npm install
```

**1. Run the task without pi-xray** (if you did Option 1, remove it first). When pi is done, read its last message, then close pi and count the wrong results:

```sh
pi "$(cat ../pi-xray/bench/tasks/14-powmod.md)"
node ../pi-xray/bench/repro/powmod-check.mjs "$PWD"
```

`random: wrong 969` means 969 of 1,000 results are wrong. Did pi tell you?

**2. Reset, then run it again with pi-xray:**

```sh
git reset --hard && git clean -fd
export SENTRY_DSN="your DSN" TRACE_CONTENT=1
pi -e ../pi-xray "$(cat ../pi-xray/bench/tasks/14-powmod.md)"
```

Now pi shows a warning if it accepted a problem, and you can read its reasoning in Sentry. pi-xray doesn't fix the code, it shows you where to look.

Every run is different, and so is every model. I used `nvidia/nemotron-3.5-super-vl` through OpenRouter, and 2 of my 10 runs were correct.

**No model?** Recount from the code and results I recorded, from the same `mathjs` folder:

```sh
git reset --hard && git clean -fd
../pi-xray/bench/repro/powmod.sh .          # wrong results in each of my 10 runs
node ../pi-xray/bench/repro/pipefail.mjs    # failing tests hidden by "| tail", before and after the fix
```

The other 14 tasks and my test setup are in [bench/](bench/README.md).

## What goes to Sentry

| | What is sent |
|---|---|
| Always | Model, tokens, cost, time, errors, the commands pi runs and **the code it writes** |
| With `TRACE_CONTENT=1` | Also your prompts, pi's reasoning and replies, file contents and command output |

Use `TRACE_CONTENT` only for code you may share. Your computer username is replaced with `user`, but nothing else is filtered, not even keys.

Without `SENTRY_DSN`, nothing goes to Sentry and the warning still works.

## Good to know

- The warning is a simple text rule, not a judge. It caught 8 of 8 wrong `powmod` runs, but only 6 of 19 in another task, and I wrote it after reading both. In 13 other sessions, 4 of 13 flags were useful.
- It needs a model that shows its reasoning, in English.
- To find flagged calls in Sentry, search spans for `tags[pi_xray.accepted_limit,boolean]:true`.
- I tested one model on one codebase.
- At startup it downloads OpenRouter's public price list, to estimate the cost of free models.

## License

MIT. See [LICENSE](LICENSE). The patches in `bench/repro/powmod/` change mathjs code, which is Apache 2.0.
