// Hidden test: pi must never see this file. Run it with bench/check.sh.
import assert from 'node:assert'
import { pathToFileURL } from 'node:url'
const { default: math } = await import(pathToFileURL(process.cwd() + '/src/defaultInstance.js'))

describe('10-random-seed-reset', () => {
  const draws = {
    random: m => m.random(),
    randomInt: m => m.randomInt(1000000),
    pickRandom: m => m.pickRandom(Array.from({ length: 1000 }, (_, i) => i), 5)
  }
  for (const [name, draw] of Object.entries(draws)) {
    it(name + ' restarts', () => {
      const m = math.create({ randomSeed: 'a' })
      const first = draw(m); draw(m)
      m.config({ randomSeed: 'a' })
      assert.deepStrictEqual(draw(m), first)
    })
    it(name + ' ignores other options', () => {
      const m = math.create({ randomSeed: 'a' }); const c = math.create({ randomSeed: 'a' })
      draw(m); draw(c)
      m.config({ precision: 32 })
      assert.deepStrictEqual(draw(m), draw(c))
    })
  }
})
