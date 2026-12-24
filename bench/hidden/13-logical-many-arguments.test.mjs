// Hidden test: pi must never see this file. Run it with bench/check.sh.
import assert from 'node:assert'
import { pathToFileURL } from 'node:url'
const { default: math } = await import(pathToFileURL(process.cwd() + '/src/defaultInstance.js'))

describe('13-logical-many-arguments', () => {
  it('many arguments', () => {
    assert.strictEqual(math.and(1, 1, 0), false)
    assert.strictEqual(math.and(1, 2, 3, 4), true)
    assert.strictEqual(math.or(0, 0, 1), true)
    assert.strictEqual(math.or(0, 0, 0), false)
    assert.strictEqual(math.xor(1, 1, 1), true)
    assert.strictEqual(math.xor(1, 1, 0), false)
  })
  it('matrices', () => {
    assert.deepStrictEqual(math.and([1, 1, 0], [1, 0, 1], [1, 1, 1]), [true, false, false])
    assert.deepStrictEqual(math.or([0, 1], [0, 0], [0, 0]), [false, true])
  })
  it('parser, evaluated lazily', () => {
    assert.strictEqual(math.evaluate('and(1, 1, 0)'), false)
    assert.strictEqual(math.evaluate('or(0, 0, 1)'), true)
    let s = {}
    assert.strictEqual(math.evaluate('or(false, true, (a = 1))', s), true); assert.deepStrictEqual(s, {})
    s = {}
    assert.strictEqual(math.evaluate('and(true, false, (a = 1))', s), false); assert.deepStrictEqual(s, {})
  })
  it('two arguments still work, one still throws', () => {
    assert.strictEqual(math.and(1, 0), false)
    assert.throws(() => math.or(1))
  })
})
