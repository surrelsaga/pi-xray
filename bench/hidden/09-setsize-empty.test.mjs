// Hidden test: pi must never see this file. Run it with bench/check.sh.
import assert from 'node:assert'
import { pathToFileURL } from 'node:url'
const { default: math } = await import(pathToFileURL(process.cwd() + '/src/defaultInstance.js'))

describe('09-setsize-empty', () => {
  it('empty is 0', () => {
    for (const c of [[], [[]], math.matrix([]), math.matrix([[]]), math.sparse([])]) {
      assert.strictEqual(math.setSize(c, true), 0)
      assert.strictEqual(math.setSize(c), 0)
    }
  })
  it('others still work', () => {
    assert.strictEqual(math.setSize([1, 2, 2, 3], true), 3)
    assert.strictEqual(math.setSize([1, 2, 2, 3]), 4)
  })
})
