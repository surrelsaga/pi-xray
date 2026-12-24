// Hidden test: pi must never see this file. Run it with bench/check.sh.
import assert from 'node:assert'
import { pathToFileURL } from 'node:url'
const { default: math } = await import(pathToFileURL(process.cwd() + '/src/defaultInstance.js'))

describe('12-broadcast-error-dimension', () => {
  it('zero-based in JavaScript', () => {
    assert.throws(() => math.add([[1], [2], [3]], [[4], [5]]), /broadcast dimension 0 with size 2 to size 3/)
    assert.throws(() => math.add([1, 2], [3, 4, 5]), /broadcast dimension 0 with size 2 to size 3/)
    assert.throws(() => math.add(math.matrix([[1, 2, 3], [4, 5, 6]]), math.matrix([[1, 2, 3, 4], [5, 6, 7, 8]])), /broadcast dimension 1 with size 3 to size 4/)
  })
  it('one-based in expressions', () => {
    assert.throws(() => math.evaluate('[1, 2] + [3, 4, 5]'), /broadcast dimension 1 with size 2 to size 3/)
    assert.throws(() => math.evaluate('add([1, 2], [3, 4, 5])'), /broadcast dimension 1 with size 2 to size 3/)
    assert.throws(() => math.evaluate('[1,2,3;4,5,6] + [1,2,3,4;5,6,7,8]'), /broadcast dimension 2 with size 3 to size 4/)
  })
})
