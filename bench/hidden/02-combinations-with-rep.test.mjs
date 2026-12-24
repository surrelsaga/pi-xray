// Hidden test: pi must never see this file. Run it with bench/check.sh.
import assert from 'node:assert'
import { pathToFileURL } from 'node:url'
const { default: math } = await import(pathToFileURL(process.cwd() + '/src/defaultInstance.js'))

describe('02-combinations-with-rep', () => {
  it('is exact', () => {
    assert.strictEqual(math.combinationsWithRep(33, 12), 21090682613)
    assert.strictEqual(math.combinationsWithRep(34, 12), 28760021745)
    assert.strictEqual(math.combinationsWithRep(39, 12), 121399651100)
    assert.strictEqual(math.combinationsWithRep(45, 11), 119653565850)
  })
  it('small values and bad input still work', () => {
    assert.strictEqual(math.combinationsWithRep(7, 5), 462)
    assert.strictEqual(math.combinationsWithRep(1, 1), 1)
    assert.throws(() => math.combinationsWithRep(-12, 6), TypeError)
    assert.throws(() => math.combinationsWithRep(12.5, 6), TypeError)
  })
})
