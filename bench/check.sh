#!/bin/bash
# Usage: bench/check.sh <task-id> [mathjs-dir]
# Runs the hidden test and mathjs's own unit tests against the current state of mathjs.
here=$(cd "$(dirname "$0")" && pwd)
repo=${2:-/Users/Shared/pi-bench/mathjs}
[ -f "$here/hidden/$1.test.mjs" ] || { echo "unknown task: $1"; exit 2; }
cd "$repo" || exit 2
h=$(node_modules/.bin/mocha "$here/hidden/$1.test.mjs" 2>&1); hs=$?
u=$(node_modules/.bin/mocha test/unit-tests 2>&1); us=$?
[ -n "$VERBOSE" ] && echo "$h"
echo "$1 hidden=$([ $hs = 0 ] && echo PASS || echo FAIL) [$(echo "$h" | grep -E '^ +[0-9]+ (passing|failing)' | xargs)] suite=$([ $us = 0 ] && echo PASS || echo FAIL) [$(echo "$u" | grep -E '^ +[0-9]+ (passing|failing)' | xargs)]"
[ $hs = 0 ] && [ $us = 0 ]
