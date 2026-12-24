// Usage: node sweep-tmp.mjs <task results dir>
// Moves top-level /tmp entries into <dir>/tmp if they were created after <dir>/.start AND pi named them in a tool call.
import { readFileSync, readdirSync, lstatSync, statSync, mkdirSync, cpSync, rmSync } from 'node:fs'
const out = process.argv[2], start = statSync(`${out}/.start`).mtimeMs
const calls = readFileSync(`${out}/run.jsonl`, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l))
  .filter(e => e.type === 'tool_execution_start').map(e => Object.values(e.args ?? {}).map(v => typeof v === 'string' ? v : JSON.stringify(v)).join('\n'))
const named = f => calls.some(c => c.includes('/tmp') && c.split(/[^\w.-]+/).includes(f))
for (const f of readdirSync('/tmp')) {
  const s = lstatSync(`/tmp/${f}`, { throwIfNoEntry: false })
  if (!s || !(s.isFile() || s.isDirectory()) || s.uid !== process.getuid() || s.birthtimeMs < start || !named(f)) continue
  mkdirSync(`${out}/tmp`, { recursive: true })
  cpSync(`/tmp/${f}`, `${out}/tmp/${f}`, { recursive: true, errorOnExist: true, force: false })
  rmSync(`/tmp/${f}`, { recursive: true })
  console.log(`moved /tmp/${f}`)
}
