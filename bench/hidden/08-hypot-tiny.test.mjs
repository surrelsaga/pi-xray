// Hidden test: pi must never see this file. Run it with bench/check.sh.
import assert from 'node:assert'
import { pathToFileURL } from 'node:url'
const { default: math } = await import(pathToFileURL(process.cwd() + '/src/defaultInstance.js'))

describe('08-hypot-tiny', () => {
  const near = (a, b) => assert.ok(Math.abs(a - b) <= Math.abs(b) * 1e-12, `${a} vs ${b}`)
  it('numbers', () => {
    near(math.hypot(3e-16, 4e-16), 5e-16)
    near(math.hypot(1e-16), 1e-16)
    near(math.hypot(0, 1e-16), 1e-16)
    near(math.hypot(1e-200, 1e-200), Math.SQRT2 * 1e-200)
  })
  it('BigNumbers', () => {
    const b = math.bignumber
    assert.ok(math.hypot(b('3e-16'), b('4e-16')).eq('5e-16'))
    assert.ok(math.hypot(b('3e-200'), b('4e-200')).eq('5e-200'))
  })
  it('normal values still work', () => {
    near(math.hypot(3, -4), 5)
    near(math.hypot(1e200, 1e200), Math.SQRT2 * 1e200)
    assert.strictEqual(math.hypot(0, 0), 0)
  })
})
