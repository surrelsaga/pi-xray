#!/bin/bash
# Usage: bench/repro/powmod.sh <mathjs folder>   (clean, at commit b4e83be, after npm install; the folder is reset after each patch)
# Applies the code pi wrote in each of the 10 powmod runs and counts wrong results against BigInt.
here=$(cd "$(dirname "$0")" && pwd); repo=$(cd "$1" && pwd) && cd "$repo" || exit 2
[ -z "$(git status --short)" ] && [ "$(git rev-parse HEAD)" = "$(git rev-parse b4e83be)" ] || { echo "mathjs is not clean at b4e83be"; exit 2; }
for i in 1 2 3 4 5 6 7 8 9 10; do
  git apply --whitespace=nowarn "$here/powmod/run-$i.patch" || exit 1
  echo "run $i: $(node "$here/powmod-check.mjs" "$repo" | grep -o '^random: wrong.*of 1000')"
  git reset -q --hard && git clean -fdq
done
