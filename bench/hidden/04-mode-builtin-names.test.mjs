// Hidden test: pi must never see this file. Run it with bench/check.sh.
import assert from 'node:assert'
import { pathToFileURL } from 'node:url'
const { default: math } = await import(pathToFileURL(process.cwd() + '/src/defaultInstance.js'))

describe('04-mode-builtin-names', () => {
  it('counts every name', () => {
    for (const k of Object.getOwnPropertyNames(Object.prototype)) {
      assert.deepStrictEqual(math.mode([k, k, 'x']), [k])
      assert.deepStrictEqual(math.mode(k, 'x', k), [k])
    }
  })
  it('ties and numbers still work', () => {
    assert.deepStrictEqual(math.mode(['constructor', 'x', 'constructor', 'x']), ['constructor', 'x'])
    assert.deepStrictEqual(math.mode([1, 2, 2, 3]), [2])
  })
})
