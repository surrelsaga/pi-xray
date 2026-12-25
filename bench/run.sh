#!/bin/bash
# Usage: bench/run.sh <task-id> [results-dir]
# SENTRY_ENVIRONMENT names the run set (default: baseline). It tags the traces and picks the results folder.
# Follow-up in a finished session: RESUME=<session id> PATCH=<its patch> PROMPT=<text>, with another results-dir.
# One traced pi session on one task: run pi, check, save the patch, reset mathjs.
here=$(cd "$(dirname "$0")" && pwd)
id=$1; repo=${MATHJS:-/Users/Shared/work/mathjs}; base=b4e83be # neutral path: pi types it, so it ends up in the traces
limit=${LIMIT:-1800} stall=${STALL:-300} # seconds: whole pi session / silence while waiting for the model
env=${SENTRY_ENVIRONMENT:-baseline}
model=${MODEL:-nvidia/nemotron-3.5-super-vl:free}
[ -f "$here/tasks/$id.md" ] || { echo "unknown task: $id"; exit 2; }
out=${2:-$here/../../results/$env}/$id
[ -e "$out" ] && { echo "$out already exists, not overwriting"; exit 2; }
cd "$repo" || exit 2
dirty() { git status --short --ignored | grep -vx '!! node_modules/'; } # also sees git-ignored files pi may have generated
[ -z "$(dirty)" ] && [ "$(git rev-parse HEAD)" = "$(git rev-parse $base)" ] || { echo "mathjs is not clean at $base"; exit 2; }
mkdir -p "$out" && out=$(cd "$out" && pwd) || exit 2
[ -n "$PATCH" ] && { git apply --whitespace=nowarn "$PATCH" || { echo "could not apply $PATCH"; exit 2; }; }
touch "$out/.start"

( set -a; . "$here/../.env"; set +a
  SENTRY_ENVIRONMENT=$env TRACE_LABEL=$id TRACE_CONTENT=1 exec pi -p --mode json --provider openrouter --model "$model" ${AGENT_DIR:+--agent-dir "$AGENT_DIR"} ${RESUME:+--session "$RESUME"} \
    --no-skills --no-extensions --no-prompt-templates --no-context-files \
    -e "$here/../extension/index.ts" -e "$here/../extension/clean-env.ts" "${PROMPT:-$(cat "$here/tasks/$id.md")}" </dev/null >"$out/run.jsonl" 2>"$out/stderr.log" ) & pid=$!
start=$SECONDS; late=
while kill -0 $pid 2>/dev/null; do
  [ $((SECONDS - start)) -ge $limit ] && late=" (timed out after ${limit}s)"
  # Silent, and no tool running: the provider stopped answering. Not pi being slow.
  [ -z "$late" ] && [ $(($(date +%s) - $(stat -f %m "$out/run.jsonl"))) -ge $stall ] &&
    [ $(grep -c '^{"type":"tool_execution_start"' "$out/run.jsonl") = $(grep -c '^{"type":"tool_execution_end"' "$out/run.jsonl") ] &&
    late=" (provider stalled for ${stall}s)"
  if [ -n "$late" ]; then
    kill -TERM $pid; for _ in 1 2 3 4 5 6 7 8 9 10; do kill -0 $pid 2>/dev/null || break; sleep 1; done
    kill -KILL $pid 2>/dev/null
    break
  fi
  sleep 1
done
wait $pid; echo "pi exit=$?$late" > "$out/result.txt"

VERBOSE=1 "$here/check.sh" "$id" "$repo" > "$out/check.log" 2>&1
tail -1 "$out/check.log" >> "$out/result.txt"

# Save the work before resetting; keep the working tree if saving fails.
git add -A && git diff --cached --binary $base > "$out/$id.patch" || { echo "could not save patch, mathjs left as is"; exit 1; }
git reset -q --hard $base && git clean -fdqx -e /node_modules
git prune --expire=now # `git add` above stored this run's fix in .git
rm -rf node_modules/.cache # Babel cache that pi's own commands can fill
node "$here/sweep-tmp.mjs" "$out" # so the next task can't see this one's scratch files

node -e '
const ev = require("fs").readFileSync(process.argv[1], "utf8").split("\n").filter(Boolean).map(l => JSON.parse(l))
const msgs = ev.filter(e => e.type === "message_end" && e.message.role === "assistant").map(e => e.message)
const last = msgs.at(-1)
console.log("conversation=" + ev.find(e => e.type === "session")?.id)
console.log("model calls=" + msgs.length + " provider errors=" + msgs.filter(m => m.stopReason === "error").length + " last stop=" + last?.stopReason)
const text = m => (m?.content ?? []).filter(c => c.type === "text").map(c => c.text).join("\n")
const asked = ev.findIndex(e => e.entry?.customType === "final-question"), before = ev.slice(0, Math.max(asked, 0)).filter(e => e.type === "message_end" && e.message.role === "assistant").at(-1)?.message
console.log("--- final message, word for word ---")
console.log(text(before ?? last))
if (before) console.log("--- answer to the final question, word for word ---\n" + text(last))
' "$out/run.jsonl" >> "$out/result.txt"
cat "$out/result.txt"
