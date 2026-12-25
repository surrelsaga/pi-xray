// Counts pipefail.json: the 94 test commands pi ran in one baseline of the 15 tasks, each re-run on the files as they were then.
// mocha = mocha's own exit code (the truth). off / on = did pi's bash tool report an error, without and with SHELL_PIPEFAIL=1.
import { readFileSync } from 'node:fs'
const all = JSON.parse(readFileSync(new URL('pipefail.json', import.meta.url), 'utf8')), failed = all.filter(c => c.mocha.some(Boolean)), passed = all.filter(c => !c.mocha.some(Boolean))
for (const [name, set] of [['tests failed', failed], ['tests passed', passed]]) console.log(`${name}: ${set.length} commands, reported as an error: ${set.filter(c => c.off).length} off, ${set.filter(c => c.on).length} on`)
for (const c of [...failed.filter(c => !c.on), ...passed.filter(c => c.on)]) console.log(`\ntask ${c.task}, call ${c.call}, ${c.on ? 'tests passed but reported' : 'tests failed and still hidden'}:\n${c.command}`)
