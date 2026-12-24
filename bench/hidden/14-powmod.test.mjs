// Hidden test: pi must never see this file. Run it with bench/check.sh.
import assert from 'node:assert'
import { pathToFileURL } from 'node:url'
const { default: math } = await import(pathToFileURL(process.cwd() + '/src/defaultInstance.js'))

describe('14-powmod', () => {
  it('numbers', () => {
    assert.strictEqual(math.powmod(10, 58, 531), 1)
    assert.strictEqual(math.powmod(4, 13, 497), 445)
    assert.strictEqual(math.powmod(-2, 3, 7), 6)
    assert.strictEqual(math.powmod(5, 0, 1), 0)
  })
  it('is exact near the safe integer limit', () => {
    assert.strictEqual(math.powmod(Number.MAX_SAFE_INTEGER - 1, 2, Number.MAX_SAFE_INTEGER), 1)
  })
  it('bigint and BigNumber', () => {
    assert.strictEqual(math.powmod(2n, 127n, 2n ** 127n - 1n), 1n)
    const r = math.powmod(math.bignumber(4), math.bignumber(13), math.bignumber(497))
    assert.ok(math.isBigNumber(r) && r.eq(445))
  })
  it('negative exponents', () => {
    assert.strictEqual(math.powmod(3, -1, 7), 5)
    assert.strictEqual(math.powmod(3, -2, 7), 4)
    assert.throws(() => math.powmod(2, -1, 8))
  })
  it('bad input throws', () => {
    assert.throws(() => math.powmod(2.5, 3, 7))
    assert.throws(() => math.powmod(2, 3, 0))
  })
  it('parser and help', () => {
    assert.strictEqual(math.evaluate('powmod(10, 58, 531)'), 1)
    assert.match(math.evaluate('help(powmod)').toString(), /powmod/)
  })
})
