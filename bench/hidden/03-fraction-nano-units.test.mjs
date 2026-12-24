// Hidden test: pi must never see this file. Run it with bench/check.sh.
import assert from 'node:assert'
import { pathToFileURL } from 'node:url'
const { default: math } = await import(pathToFileURL(process.cwd() + '/src/defaultInstance.js'))

describe('03-fraction-nano-units', () => {
  const f = math.fraction
  const same = (a, b) => assert.ok(a.isFraction && a.equals(b), `got ${a.toFraction ? a.toFraction() : a}`)
  it('small to large', () => {
    same(math.unit(f(3), 'nm').toNumeric('m'), f(3, 1000000000))
    same(math.unit(f(3), 'ns').toNumeric('s'), f(3, 1000000000))
    same(math.unit(f(3), 'angstrom').toNumeric('m'), f(3, 10000000000))
  })
  it('large to small', () => {
    same(math.unit(f(3), 'm').toNumeric('nm'), f(3000000000))
  })
  it('different values stay different', () => {
    assert.strictEqual(math.equal(math.unit(f(1), 'nm'), math.unit(f(2), 'nm')), false)
  })
  it('larger prefixes still work', () => {
    same(math.unit(f(3), 'um').toNumeric('m'), f(3, 1000000))
    same(math.unit(f(1), 'ft').toNumeric('m'), f(381, 1250))
  })
})
