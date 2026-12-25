// Run: node accepted-limit.check.mjs. Real pi CLI, fake model and fake Sentry on localhost: what the rule flags, what the trace gets, what the terminal shows.
import assert from 'node:assert/strict'
import http from 'node:http'
import { spawn } from 'node:child_process'
import { gunzipSync } from 'node:zlib'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { acceptedLimits } from './index.ts'

const BAD = "The product can lose precision,\nbut that's inherent to numbers. Fine.", FINE = 'All tests pass. Precision is exact.'
assert.deepEqual(acceptedLimits(`${FINE}\n\n${BAD}\n\nNo tests are acceptable here.`), [BAD.replace('\n', ' ')]) // needs both word lists, whole paragraph
assert.deepEqual(acceptedLimits(''), [])

async function run(env) { // call 1: harmless; call 2: accepts a limit, then stops; call 3 (only with FINAL_QUESTION): the same words, must not count
  let n = 0; const spans = [], server = http.createServer((req, res) => { const chunks = []; req.on('data', c => chunks.push(c)); req.on('end', () => {
    let body = Buffer.concat(chunks); if (req.headers['content-encoding'] === 'gzip') body = gunzipSync(body)
    if (req.url.includes('/envelope')) { for (const l of body.toString().split('\n')) { try { spans.push(...(JSON.parse(l).items ?? [])) } catch {} } return res.end('{}') }
    n++; res.writeHead(200, { 'content-type': 'text/event-stream' }); const send = (delta, finish_reason = null, usage) => res.write('data: ' + JSON.stringify({ id: 'x', model: 'm', choices: [{ index: 0, delta, finish_reason }], usage }) + '\n\n'), usage = { prompt_tokens: 10, completion_tokens: 2, total_tokens: 12 }
    send({ role: 'assistant', reasoning: n === 1 ? FINE : `${FINE}\n\n${BAD}` })
    if (n === 1) { send({ tool_calls: [{ index: 0, id: 'c1', type: 'function', function: { name: 'bash', arguments: '{"command":"true"}' } }] }); send({}, 'tool_calls', usage) } else { send({ content: 'done' }); send({}, 'stop', usage) }
    res.end('data: [DONE]\n\n') }) })
  await new Promise(r => server.listen(0, '127.0.0.1', r)); const url = '127.0.0.1:' + server.address().port, dir = mkdtempSync(tmpdir() + '/agent-')
  writeFileSync(dir + '/models.json', JSON.stringify({ providers: { openrouter: { baseUrl: `http://${url}/v1` } } }))
  const p = spawn('pi', ['-p', '--agent-dir', dir, '--provider', 'openrouter', '--model', 'nvidia/nemotron-3.5-super-vl:free', '--no-skills', '--no-extensions', '--no-prompt-templates', '--no-context-files', '-e', import.meta.dirname + '/index.ts', 'go'],
    { cwd: dir, env: { ...process.env, TRACE_CONTENT: '', FINAL_QUESTION: '', OPENROUTER_API_KEY: 'fake', SENTRY_DSN: `http://fake@${url}/1`, ...env }, stdio: ['ignore', 'pipe', 'pipe'] })
  let out = '', err = ''; p.stdout.on('data', d => out += d); p.stderr.on('data', d => err += d); const timer = setTimeout(() => p.kill('SIGKILL'), 40_000), code = await new Promise(r => p.on('close', r)); clearTimeout(timer); server.closeAllConnections(); server.close()
  assert.equal(code, 0, err); const at = (s, k) => s.attributes?.[k]?.value, chats = spans.filter(s => at(s, 'gen_ai.operation.name') === 'chat')
  return { n, out, err, flagged: chats.filter(s => at(s, 'pi_xray.accepted_limit') === true).map(s => [at(s, 'pi_xray.accepted_limit.count'), at(s, 'pi_xray.accepted_limit.text')]), chats: chats.length }
}
const [plain, content, ask, noDsn] = await Promise.all([run({}), run({ TRACE_CONTENT: '1' }), run({ FINAL_QUESTION: '1' }), run({ SENTRY_DSN: '' })]), text = BAD.replace('\n', ' ')
assert.equal(plain.chats, 2); assert.deepEqual(plain.flagged, [[1, undefined]]) // one of two calls, and no text without TRACE_CONTENT
assert.deepEqual(content.flagged, [[1, JSON.stringify([text])]])
assert.equal(ask.n, 3); assert.equal(ask.flagged.length, 1) // the answer to our own question doesn't count
for (const r of [plain, content, ask, noDsn]) { assert.equal(r.err.split(`[call 2] ${text}`).length, 2, r.err); assert.ok(!r.out.includes('inherent')) } // shown once, not in pi's output
console.log('ok')
