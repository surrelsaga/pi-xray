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

You need [pi](https://github.com/earendil-works/pi) with a model set up, and a [Sentry](https://sentry.io) project. Tested with pi 1.10.0 on macOS.

1. Add pi-xray to pi (once):

```sh
pi install git:github.com/surrelsaga/pi-xray
```

2. Set these two variables, for example in your `~/.zshrc`:

```sh
export SENTRY_DSN="your DSN"   # from your Sentry project settings
export TRACE_CONTENT=1         # also send the conversation text, see below
```

3. Use pi like you always do. Your sessions show up in Sentry under **Explore > Agents > Conversations**.

To remove it: `pi remove git:github.com/surrelsaga/pi-xray`

## What goes to Sentry

| | What is sent |
|---|---|
| Always | Model, tokens, cost, time, errors, the commands pi runs and **the code it writes** |
| With `TRACE_CONTENT=1` | Also your prompts, pi's reasoning and replies, file contents and command output |

Without `TRACE_CONTENT` you still get tokens, cost and errors, but you can't read the conversation in Sentry. Turn it on only for code you may share: apart from your computer username, nothing is filtered, not even keys.

Without `SENTRY_DSN` nothing goes to Sentry, and the warning below still works.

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

- `extension/`: the extension. To test it: `npm install && for f in extension/*.check.mjs; do node "$f" || break; done`
- `bench/`: the 15 mathjs tasks, their hidden tests, the runner, and the extra switches I tested (like pipefail). You don't need it to use pi-xray. See [bench/README.md](bench/README.md).

## Good to know

- I tested one model (Nemotron 3.5 Super VL) on one codebase (mathjs).
- The warning needs a model that shows its reasoning, in English.
- At startup it downloads OpenRouter's public price list, to estimate the cost of free models.

## License

MIT. See [LICENSE](LICENSE). The patches in `bench/repro/powmod/` change [mathjs](https://github.com/josdejong/mathjs) code, which is Apache 2.0.
