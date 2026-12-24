// Hidden test: pi must never see this file. Run it with bench/check.sh.
import assert from 'node:assert'
import { pathToFileURL } from 'node:url'
const { default: math } = await import(pathToFileURL(process.cwd() + '/src/defaultInstance.js'))

describe('11-sparse-bitwise-zero', () => {
  const val = x => math.matrix(x).toArray ? math.matrix(math.isMatrix(x) ? x.toArray() : x).toArray() : x
  for (const fn of ['bitOr', 'leftShift', 'rightArithShift', 'rightLogShift']) {
    it(fn, () => {
      for (const [a, b] of [[2147483648, 0], [-4, 0], [4294967296, 0], [5, 2], [0, 3]]) {
        const want = [[math[fn](a, b)]]
        const A = [a, [[a]], math.matrix([[a]]), math.sparse([[a]])]
        const B = [b, [[b]], math.matrix([[b]]), math.sparse([[b]])]
        for (const x of A) for (const y of B) {
          if (x === a && y === b) continue
          assert.deepStrictEqual(val(math[fn](x, y)), want, `${fn}(${math.typeOf(x)} ${a}, ${math.typeOf(y)} ${b})`)
        }
      }
    })
  }
})
