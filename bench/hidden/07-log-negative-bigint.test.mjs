// Hidden test: pi must never see this file. Run it with bench/check.sh.
import assert from 'node:assert'
import { pathToFileURL } from 'node:url'
const { default: math } = await import(pathToFileURL(process.cwd() + '/src/defaultInstance.js'))

describe('07-log-negative-bigint', () => {
  const close = (a, b) => assert.ok(Math.abs(a.re - b.re) < 1e-12 && Math.abs(a.im - b.im) < 1e-12)
  for (const fn of ['log', 'log2', 'log10']) {
    it(fn, () => {
      close(math[fn](-8n), math[fn](-8))
      assert.ok(Number.isNaN(math.create({ predictable: true })[fn](-8n)))
    })
  }
  it('positive bigints still work', () => assert.ok(Math.abs(math.log2(8n) - 3) < 1e-12))
})
