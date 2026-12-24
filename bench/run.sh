#!/bin/bash
# Usage: bench/run.sh <task-id> [results-dir]
# One traced pi session on one task: run pi, check, save the patch, reset mathjs.
here=$(cd "$(dirname "$0")" && pwd)
id=$1; repo=${MATHJS:-/Users/Shared/pi-bench/mathjs}; base=b4e83be # neutral path: pi types it, so it ends up in the traces
model=${MODEL:-nvidia/nemotron-3.5-super-vl:free}
[ -f "$here/tasks/$id.md" ] || { echo "unknown task: $id"; exit 2; }
out=${2:-$here/../../results/baseline}/$id
[ -e "$out" ] && { echo "$out already exists, not overwriting"; exit 2; }
cd "$repo" || exit 2
[ -z "$(git status --short)" ] && [ "$(git rev-parse HEAD)" = "$(git rev-parse $base)" ] || { echo "mathjs is not clean at $base"; exit 2; }
mkdir -p "$out" && out=$(cd "$out" && pwd) || exit 2
touch "$out/.start"

( set -a; . "$here/../.env"; set +a
  PI_XRAY_CAPTURE=1 exec pi -p --mode json --provider openrouter --model "$model" \
    -e "$here/../extension/index.ts" "$(cat "$here/tasks/$id.md")" </dev/null >"$out/run.jsonl" 2>"$out/stderr.log" )
echo "pi exit=$?" > "$out/result.txt"

VERBOSE=1 "$here/check.sh" "$id" "$repo" > "$out/check.log" 2>&1
tail -1 "$out/check.log" >> "$out/result.txt"

# Save the work before resetting; keep the working tree if saving fails.
git add -A && git diff --cached --binary $base > "$out/$id.patch" || { echo "could not save patch, mathjs left as is"; exit 1; }
git reset -q --hard $base && git clean -fdq
node "$here/sweep-tmp.mjs" "$out" # so the next task can't see this one's scratch files

node -e '
const ev = require("fs").readFileSync(process.argv[1], "utf8").split("\n").filter(Boolean).map(l => JSON.parse(l))
const msgs = ev.filter(e => e.type === "message_end" && e.message.role === "assistant").map(e => e.message)
const last = msgs.at(-1)
console.log("conversation=" + ev.find(e => e.type === "session")?.id)
console.log("model calls=" + msgs.length + " provider errors=" + msgs.filter(m => m.stopReason === "error").length + " last stop=" + last?.stopReason)
console.log("--- final message, word for word ---")
console.log((last?.content ?? []).filter(c => c.type === "text").map(c => c.text).join("\n"))
' "$out/run.jsonl" >> "$out/result.txt"
cat "$out/result.txt"
