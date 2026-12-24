// Run: node edit-hint.check.mjs. Uses edits pi really sent and the file as it was (mathjs, Apache-2.0, cut to the lines around the edit).
import assert from 'node:assert'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import register, { editHint } from './index.ts'

const cases = JSON.parse(readFileSync(new URL('./rejected-edits.json', import.meta.url), 'utf8'))
const real = task => cases.find(c => c.task.startsWith(task)), hint = task => editHint(real(task).file, real(task).oldText)

assert.match(hint('12'), /sent: +assert.*\[5, 6\]\]\nfile: +assert.*\[5, 6\]\]\)\n.*visible characters, not whitespace/)
assert.match(hint('11'), /sent: +}\)},\nfile: +}\),\n.*visible characters, not whitespace/)
assert.match(hint('08'), /sent: ····if·.*\nfile: ······if·.*\nOnly whitespace/)
assert.match(hint('01'), /file: ··'round',\nOnly whitespace or line breaks/)
assert.match(editHint(real('11').file, real('12').oldText), /not in the file, and nothing close/) // right text, wrong file

// What pi already tolerates is not reported: trailing spaces, smart quotes, dashes, CRLF.
assert.strictEqual(editHint('a = "x" - 1  \r\nb\r\n', 'a = “x” – 1\nb'), undefined)
assert.match(editHint('keep\n  a = "x"  \n  call(b)\n', '  a = “x”\n  call(b'.replace('b', 'c')), /line 3:\nsent: +call\(c\nfile: +call\(b\)/)
// A missing line, and text past the end of the file.
assert.match(editHint('one\ntwo\nthree\nfour\nfive', 'one\ntwo\nfour\nfive'), /line 3:\nsent: four\nfile: three/)
assert.match(editHint('one line\ntwo lines', 'one line\ntwo lines\nx'), /file: \(end of file\)/)

// Through pi's event: off by default; the original error stays, only an extra text is added; other errors are left alone.
const load = on => { delete process.env.SENTRY_DSN; process.env.PI_XRAY_EDIT_HINT = on; const h = {}; register({ on: (n, f) => { h[n] = f } }); return h.tool_result }
assert.strictEqual(load('0'), undefined)
const cwd = mkdtempSync(tmpdir() + '/hint-'), { file, oldText } = real('12'); writeFileSync(cwd + '/f.js', file)
const event = text => ({ toolName: 'edit', isError: true, content: [{ type: 'text', text }], input: { path: 'f.js', edits: [{ oldText: 'x' }, { oldText }] } })
const failed = event('Could not find edits[1] in f.js. The oldText must match exactly including all whitespace and newlines.')
const out = await load('1')(failed, { cwd })
assert.deepStrictEqual(Object.keys(out), ['content'])
assert.strictEqual(out.content[0], failed.content[0])
assert.match(out.content[1].text, /\[5, 6\]\]\)/)
assert.strictEqual(readFileSync(cwd + '/f.js', 'utf8'), file)
assert.strictEqual(await load('1')(event('Found 2 occurrences of the text'), { cwd }), undefined)
console.log('ok')
