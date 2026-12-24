// Hidden test: pi must never see this file. Run it with bench/check.sh.
import assert from 'node:assert'
import { pathToFileURL } from 'node:url'
const { default: math } = await import(pathToFileURL(process.cwd() + '/src/defaultInstance.js'))

describe('01-mod-large-integers', () => {
  it('numbers', () => {
    assert.strictEqual(math.mod(1999999999999, 1000000000000), 999999999999)
    assert.strictEqual(math.mod(1e17, 7), 5)
    assert.strictEqual(math.mod(-1e17, 7), 2)
    assert.strictEqual(math.mod(1999999999999, -1000000000000), -1)
    assert.strictEqual(math.evaluate('1999999999999 % 1000000000000'), 999999999999)
  })
  it('BigNumbers', () => {
    const b = math.bignumber
    assert.strictEqual(math.mod(b('1999999999999'), b('1000000000000')).toString(), '999999999999')
    assert.strictEqual(math.mod(b('-1999999999999'), b('1000000000000')).toString(), '1')
  })
  it('small and non-integer input still works', () => {
    assert.strictEqual(math.mod(-5, 3), 1)
    assert.strictEqual(math.mod(7, 0), 7)
    assert.ok(Math.abs(math.mod(5.5, 2) - 1.5) < 1e-12)
  })
})
