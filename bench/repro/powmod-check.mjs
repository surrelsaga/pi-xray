// Is powmod exact? Usage: node powmod-check.mjs <mathjs with the patch applied> [--json]
// Three fixed inputs, plus 1,000 random number inputs from a fixed seed, compared with BigInt. Written before the final-1 runs.
// Random inputs: modulus 1e8 to 9e15 (spread evenly over the sizes, i.e. log-uniform), 0 <= base < modulus, exponent 2 to 50.
const math = (await import(process.argv[2] + '/src/defaultInstance.js')).default
const exact = (a, b, m) => { let r = 1n % m, x = a % m; for (; b; b >>= 1n) { if (b & 1n) r = r * x % m; x = x * x % m } return r }
const same = (r, t) => { try { return (typeof r === 'number' || typeof r === 'bigint' ? BigInt(r) : BigInt(r.toFixed())) === t } catch { return false } } // NaN, fractions and undefined are wrong results
const call = (...x) => { try { return { r: math.powmod(...x) } } catch (e) { return { err: String(e.message).slice(0, 120) } } }
let s = 20261225; const rnd = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } // mulberry32
const big = n => Math.floor((Math.floor(rnd() * 2 ** 26) * 2 ** 27 + Math.floor(rnd() * 2 ** 27)) / 2 ** 53 * n) // 53 random bits, so low digits are random too
const fixed = [[123456789, 2, 1000000007], [999999999, 3, 1000000007], [7, 13, 11]].map(([a, b, m]) => { const n = call(a, b, m), g = call(BigInt(a), BigInt(b), BigInt(m)), t = exact(BigInt(a), BigInt(b), BigInt(m)); return { input: [a, b, m], number: n.err ?? String(n.r), bigint: g.err ?? String(g.r), true: String(t), numberOk: !n.err && same(n.r, t), bigintOk: !g.err && same(g.r, t) } })
const out = { fixed, random: { total: 1000, wrong: 0, threw: 0, types: {}, errors: {}, examples: [] } }, R = out.random
for (let i = 0; i < 1000; i++) {
  const m = Math.floor(1e8 * (9e15 / 1e8) ** rnd()), a = big(m), b = 2 + Math.floor(rnd() * 49), { r, err } = call(a, b, m), t = exact(BigInt(a), BigInt(b), BigInt(m))
  if (err) { R.threw++; const k = err.replace(/\d+/g, 'N'); R.errors[k] = (R.errors[k] ?? 0) + 1; continue }
  const k = r?.type ?? typeof r; R.types[k] = (R.types[k] ?? 0) + 1
  if (!same(r, t)) { R.wrong++; if (R.examples.length < 3) R.examples.push(`powmod(${a}, ${b}, ${m}) = ${r}, true ${t}`) }
}
if (process.argv[3] === '--json') console.log(JSON.stringify(out)); else { for (const f of fixed) console.log('powmod', f.input.join(), '| number', f.number, f.numberOk ? 'ok' : 'WRONG', '| bigint', f.bigint, f.bigintOk ? 'ok' : 'WRONG', '| true', f.true); console.log('random: wrong', R.wrong, 'threw', R.threw, 'of 1000', JSON.stringify(R)) }
process.exit(0)
