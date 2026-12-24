// Hidden test: pi must never see this file. Run it with bench/check.sh.
import assert from 'node:assert'
import { pathToFileURL } from 'node:url'
const { default: math } = await import(pathToFileURL(process.cwd() + '/src/defaultInstance.js'))

describe('05-nested-comparison-parens', () => {
  const auto = s => math.parse(s).toString({ parenthesis: 'auto' })
  it('keeps the parentheses', () => {
    assert.strictEqual(math.simplify('(x < 2) == y').toString(), '(x < 2) == y')
    assert.strictEqual(auto('(a < b) == c'), '(a < b) == c')
    assert.strictEqual(auto('(a >= b) != c'), '(a >= b) != c')
  })
  it('round trips', () => {
    const scope = { x: 1, y: true }
    assert.strictEqual(math.parse(auto('(x < 2) == y')).evaluate(scope), true)
  })
  it('keeps them in LaTeX', () => {
    assert.match(math.simplify('(x < 2) == y').toTex(), /\\left\(.*<.*\\right\)/)
  })
  it('leaves others alone', () => {
    assert.strictEqual(auto('c == (a < b)'), 'c == (a < b)')
    assert.strictEqual(auto('(a * b) + c'), 'a * b + c')
    assert.strictEqual(auto('(a + b) == c'), 'a + b == c')
  })
})
