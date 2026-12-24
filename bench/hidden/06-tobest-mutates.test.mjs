// Hidden test: pi must never see this file. Run it with bench/check.sh.
import assert from 'node:assert'
import { pathToFileURL } from 'node:url'
const { default: math } = await import(pathToFileURL(process.cwd() + '/src/defaultInstance.js'))

describe('06-tobest-mutates', () => {
  it('leaves the original alone', () => {
    const x = math.unit(0.05, 'm')
    assert.strictEqual(x.toBest(['cm', 'mm']).toString(), '5 cm')
    assert.strictEqual(x.toString(), '50 mm')
    assert.strictEqual(x.units[0].prefix.name, '')
  })
  it('via math.toBest', () => {
    const x = math.unit(0.05, 'm')
    math.toBest(x, ['cm', 'mm'])
    assert.strictEqual(x.toString(), '50 mm')
  })
})
