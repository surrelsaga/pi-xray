// Run: node clip.check.mjs [text file]. With a file (e.g. full mocha output), checks its "passing" count survives.
import assert from 'node:assert'
import { readFileSync } from 'node:fs'
import { userInfo } from 'node:os'
import { json, recent, scrub } from './index.ts'

const suite = '.'.repeat(60000) + '\n  6723 passing (11s)\n'
let s = json({ content: [{ type: 'text', text: suite }] })
assert.match(JSON.parse(s).content[0].text, /^\.+\n\[\.\.\. \d+ characters cut by pi-xray \.\.\.\]\n[^]*6723 passing \(11s\)\n$/)
assert.strictEqual(json({ a: 'short' }), '{"a":"short"}')
s = json(Array(50).fill('"\n'.repeat(9000))) // many long strings full of escapes
assert(s.length <= 100_000 && JSON.parse(s).length === 50)

const msgs = [{ role: 'user', content: 'TASK' }, ...Array.from({ length: 40 }, (_, i) => ({ role: 'tool', content: i + ':' + 'x'.repeat(9000) }))]
const kept = recent(msgs)
assert.strictEqual(kept[0].content, 'TASK')
assert.strictEqual(kept.at(-1), msgs.at(-1))
assert(kept.length < msgs.length && kept.length > 8 && json(kept).length <= 100_000)
assert.deepStrictEqual(kept.slice(1), msgs.slice(-(kept.length - 1))) // no gaps among the newest
assert.deepStrictEqual(recent(msgs.slice(0, 5)), msgs.slice(0, 5)) // under budget: untouched
assert.deepStrictEqual(recent([]), [])

const name = userInfo().username, has = t => t.toLowerCase().includes(name.toLowerCase())
assert.strictEqual(scrub(`-rw ${name} /Users/${name.toUpperCase()}/x`), '-rw user /Users/user/x')
assert(!has(json({ content: [{ text: name.repeat(5000) }], args: `{"path":"/Users/${name}/x"}` }))) // hidden before cutting
assert(!has(json(recent([{ role: 'user', content: name }, { role: 'tool', content: name }]))))

if (process.argv[2]) assert.match(json({ content: [{ type: 'text', text: readFileSync(process.argv[2], 'utf8') }] }), /\d+ passing/)
console.log('ok')
