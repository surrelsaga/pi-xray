// Hidden test: pi must never see this file. Run it with bench/check.sh.
import assert from 'node:assert'
import { pathToFileURL } from 'node:url'
const { default: math } = await import(pathToFileURL(process.cwd() + '/src/defaultInstance.js'))

describe('15-transform-many-callbacks', () => {
  const to = (name, expr) => n => n.isSymbolNode && n.name === name ? math.parse(expr) : n
  it('applies them in order', () => {
    const e = math.parse('x + y'); const f = to('x', 'a + 1'); const g = to('a', '2')
    const want = e.transform(f).transform(g).toString()
    assert.strictEqual(want, '2 + 1 + y')
    assert.strictEqual(e.transform(f, g).toString(), want)
    assert.strictEqual(e.transform([f, g]).toString(), want)
    assert.strictEqual(e.toString(), 'x + y')
  })
  it('one callback still works', () => assert.strictEqual(math.parse('x + 1').transform(to('x', '3')).toString(), '3 + 1'))
  it('rejects non-functions', () => {
    assert.throws(() => math.parse('x').transform(n => n, 42), TypeError)
    assert.throws(() => math.parse('x').transform([n => n, null]), TypeError)
  })
})
