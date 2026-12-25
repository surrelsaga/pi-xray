// Runs the real pi CLI against a fake model and a fake Sentry on localhost, with fake secrets set. No real keys, no model calls.
// The model asks for one bash command that lists its environment. Checks what that command saw, what pi sent, and the trace.
import assert from 'node:assert/strict'
import http from 'node:http'
import { spawn } from 'node:child_process'
import { gunzipSync } from 'node:zlib'
import { mkdtempSync, realpathSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'

const SECRETS = { OPENROUTER_API_KEY: 'fake-key-1', SENTRY_ENVIRONMENT: 'fake-env-1', TRACE_LABEL: 'fake-label-1', TRACE_CONTENT: '1', EDIT_HINT: '1',
  CLAUDECODE: 'fake-claude-1', ORCA_PAIRING_CODE: 'fake-orca-1', OLDPWD: '/fake-oldpwd-1' }
const COMMAND = 'env; echo "ident=$(git var GIT_AUTHOR_IDENT)"; echo "name=[$(git config user.name)$(git config user.email)]"'

async function run(extensions) {
  const requests = [], spans = []
  const server = http.createServer((req, res) => {
    const chunks = []; req.on('data', c => chunks.push(c)); req.on('end', () => {
      let body = Buffer.concat(chunks); if (req.headers['content-encoding'] === 'gzip') body = gunzipSync(body)
      if (req.url.includes('/envelope')) { for (const l of body.toString().split('\n')) { try { spans.push(...(JSON.parse(l).items ?? [])) } catch {} } return res.end('{}') }
      requests.push(JSON.parse(body)); res.writeHead(200, { 'content-type': 'text/event-stream' })
      const send = (delta, finish_reason = null, usage) => res.write('data: ' + JSON.stringify({ id: 'x', model: 'm', choices: [{ index: 0, delta, finish_reason }], usage }) + '\n\n')
      const usage = { prompt_tokens: 10, completion_tokens: 2, total_tokens: 12 }
      if (requests.length === 1) { send({ role: 'assistant', reasoning: 'I will list it.' }); send({ tool_calls: [{ index: 0, id: 'c1', type: 'function', function: { name: 'bash', arguments: JSON.stringify({ command: COMMAND }) } }] }); send({}, 'tool_calls', usage) }
      else { send({ role: 'assistant', content: 'done' }); send({}, 'stop', usage) }
      res.end('data: [DONE]\n\n')
    })
  })
  await new Promise(r => server.listen(0, '127.0.0.1', r))
  const url = '127.0.0.1:' + server.address().port, agentDir = mkdtempSync(tmpdir() + '/agent-')
  writeFileSync(agentDir + '/models.json', JSON.stringify({ providers: { openrouter: { baseUrl: `http://${url}/v1` } } }))
  const p = spawn('pi', ['-p', '--mode', 'json', '--agent-dir', agentDir, '--provider', 'openrouter', '--model', 'nvidia/nemotron-3.5-super-vl:free',
    '--no-skills', '--no-extensions', '--no-prompt-templates', '--no-context-files', ...extensions.flatMap(e => ['-e', import.meta.dirname + '/' + e]), 'go'],
    { cwd, env: { ...process.env, ...SECRETS, SENTRY_DSN: `http://fakedsn1@${url}/1` }, stdio: ['ignore', 'pipe', 'pipe'] })
  let out = '', err = ''; p.stdout.on('data', d => out += d); p.stderr.on('data', d => err += d)
  const timer = setTimeout(() => p.kill('SIGKILL'), 40_000)
  const code = await new Promise(r => p.on('close', r)); clearTimeout(timer); server.closeAllConnections(); server.close()
  assert.equal(code, 0, err || out.slice(-500)); assert.equal(requests.length, 2, out.slice(-500))
  const seen = requests[1].messages.findLast(m => m.role === 'tool').content
  return { first: requests[0], spans, seen: typeof seen === 'string' ? seen : seen.map(c => c.text).join('') }
}
const cwd = realpathSync(mkdtempSync(tmpdir() + '/work-'))
const [before, after] = await Promise.all([run(['index.ts']), run(['index.ts', 'clean-env.ts'])])

// The check itself works: without the filter the command sees the fake secrets.
for (const v of [...Object.values(SECRETS).filter(v => v.startsWith('fake')), 'fakedsn1']) {
  assert.ok(before.seen.includes(v), 'expected in the unfiltered run: ' + v)
  assert.ok(!after.seen.includes(v), 'still visible: ' + v)
}
const names = after.seen.split('\n').map(l => l.match(/^(\w+)=/)?.[1]).filter(Boolean).sort()
assert.deepEqual(names.filter(n => /XRAY|SENTRY|TRACE|HINT|OPENROUTER|CLAUDE|ORCA|AGENT|OLDPWD/.test(n)), [])
assert.match(after.seen, /ident=dev <dev@localhost>/)
assert.match(after.seen, /name=\[\]/)
assert.match(after.seen, /^PI_MODEL=/m) // pi's own variables stay

// The model gets the same request: system message, tool descriptions and their order.
assert.deepEqual(after.first.tools, before.first.tools)
assert.deepEqual(after.first.messages, before.first.messages)
assert.ok(after.first.messages.some(m => m.role === 'system' || m.role === 'developer') && after.first.tools.length === 4)

// The tracer still sends, and Sentry can read the reasoning and the tool call.
const at = (s, k) => s.attributes?.[k]?.value
const chats = after.spans.filter(s => at(s, 'gen_ai.operation.name') === 'chat'), tool = after.spans.find(s => at(s, 'gen_ai.operation.name') === 'execute_tool')
assert.equal(chats.length, 2); assert.ok(tool); assert.equal(at(tool, 'pi_xray.task'), 'fake-label-1')
const output = chats.map(s => at(s, 'gen_ai.output.messages')).find(o => o.includes('reasoning'))
assert.deepEqual(JSON.parse(output), [{ role: 'assistant', parts: [{ type: 'reasoning', content: 'I will list it.' }, { type: 'tool_call', id: 'c1', name: 'bash', arguments: { command: COMMAND } }] }])
console.log('ok, the command saw:', names.join(' '))
