#!/bin/bash
# Usage: bench/all.sh <task-id>...
# Runs tasks one at a time. A session that ends in a provider error goes to results/trial and is retried once at the end.
here=$(cd "$(dirname "$0")" && pwd); res=$here/../../results; set_=${SENTRY_ENVIRONMENT:-baseline}
repo=${MATHJS:-/Users/Shared/pi-bench/mathjs}
queue=("$@"); retried=" "; streak=0
while [ ${#queue[@]} -gt 0 ]; do
  id=${queue[0]}; queue=("${queue[@]:1}"); out=$res/$set_/$id
  "$here/run.sh" "$id" > /dev/null || { echo "STOP: run.sh failed on $id"; exit 1; }
  [ -z "$(git -C "$repo" status --short --ignored | grep -vx '!! node_modules/')" ] || { echo "STOP: mathjs not clean after $id"; exit 1; }
  if ! grep -q "timed out" "$out/result.txt" && ! grep -qE "^model calls=.* last stop=(stop|length)$" "$out/result.txt"; then
    mkdir -p "$res/trial"; mv "$out" "$res/trial/$id-provider-error-$(date +%H%M%S)"
    streak=$((streak + 1)); echo "$id PROVIDER ERROR, set aside"
    [ $streak -ge 2 ] && { echo "STOP: two provider errors in a row"; exit 1; }
    case $retried in *" $id "*) echo "STOP: $id failed twice"; exit 1;; esac
    retried="$retried$id "; queue+=("$id"); continue
  fi
  streak=0; sed -n 1,4p "$out/result.txt" | paste -sd' ' -
done
echo "ALL DONE"
