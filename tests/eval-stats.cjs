'use strict'
// Statistics of docs/specs/eval-method.md (S1): clusters are families; the interval is a bootstrap over families with a
// cluster-robust t cross-check, and the Wilson interval when every family agrees. Development only.
const { mulberry32, SEED } = require('./eval-split.cjs')

const MIN_FAMILIES = 5
const RESAMPLES = 10000

// Regularized incomplete beta by continued fraction (Numerical Recipes), for the t distribution.
function lgamma(x) {
  const c = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5]
  let y = x
  let t = x + 5.5
  t -= (x + 0.5) * Math.log(t)
  let s = 1.000000000190015
  for (const k of c) s += k / ++y
  return -t + Math.log(2.5066282746310005 * s / x)
}
function betacf(a, b, x) {
  const tiny = 1e-30
  let c = 1
  let d = 1 - (a + b) * x / (a + 1)
  if (Math.abs(d) < tiny) d = tiny
  d = 1 / d
  let h = d
  for (let m = 1; m <= 300; m++) {
    const m2 = 2 * m
    let aa = m * (b - m) * x / ((a - 1 + m2) * (a + m2))
    d = 1 + aa * d; if (Math.abs(d) < tiny) d = tiny
    c = 1 + aa / c; if (Math.abs(c) < tiny) c = tiny
    d = 1 / d; h *= d * c
    aa = -(a + m) * (a + b + m) * x / ((a + m2) * (a + 1 + m2))
    d = 1 + aa * d; if (Math.abs(d) < tiny) d = tiny
    c = 1 + aa / c; if (Math.abs(c) < tiny) c = tiny
    d = 1 / d
    const del = d * c
    h *= del
    if (Math.abs(del - 1) < 3e-12) break
  }
  return h
}
function ibeta(a, b, x) {
  if (x <= 0) return 0
  if (x >= 1) return 1
  const bt = Math.exp(lgamma(a + b) - lgamma(a) - lgamma(b) + a * Math.log(x) + b * Math.log(1 - x))
  return x < (a + 1) / (a + b + 2) ? bt * betacf(a, b, x) / a : 1 - bt * betacf(b, a, 1 - x) / b
}
const tCdf = (t, df) => { const p = ibeta(df / 2, 0.5, df / (df + t * t)) / 2; return t > 0 ? 1 - p : p }
// Two-sided 95% critical value: the t with cdf 0.975, by bisection.
function tCritical(df) {
  let lo = 0
  let hi = 1000
  for (let i = 0; i < 200; i++) { const mid = (lo + hi) / 2; if (tCdf(mid, df) < 0.975) lo = mid; else hi = mid }
  return (lo + hi) / 2
}

function wilson(k, n, z = 1.959963984540054) {
  if (n <= 0) return [0, 1]
  const p = k / n
  const den = 1 + z * z / n
  const centre = (p + z * z / (2 * n)) / den
  const half = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / den
  return [Math.max(0, centre - half), Math.min(1, centre + half)]
}

// clusters: [{ sum, n }], one per family: the sum of its cases' values and their count. The estimate is a ratio, so every
// case weighs 1 whatever its family size.
const ratio = cs => cs.reduce((s, c) => s + c.sum, 0) / cs.reduce((s, c) => s + c.n, 0)

function bootstrap(clusters, seed = SEED, resamples = RESAMPLES) {
  const rand = mulberry32(seed)
  const g = clusters.length
  const est = new Array(resamples)
  for (let b = 0; b < resamples; b++) {
    let sum = 0
    let n = 0
    for (let i = 0; i < g; i++) { const c = clusters[Math.floor(rand() * g)]; sum += c.sum; n += c.n }
    est[b] = sum / n
  }
  est.sort((x, y) => x - y)
  return [est[Math.floor(0.025 * resamples)], est[Math.ceil(0.975 * resamples) - 1]]
}

function tInterval(clusters) {
  const g = clusters.length
  const m = ratio(clusters)
  const total = clusters.reduce((s, c) => s + c.n, 0)
  const ss = clusters.reduce((s, c) => s + (c.sum - m * c.n) ** 2, 0)
  const half = tCritical(g - 1) * Math.sqrt(g / (g - 1) * ss) / total
  return [m - half, m + half]
}

const clamp = (iv, lo, hi) => iv.map(x => Math.min(hi, Math.max(lo, x)))

// Interval of a rate in [0, 1]. status: ok, boundary (Wilson), too-few-families or not-estimable.
function interval(clusters) {
  const g = clusters.length
  if (!g) return { status: 'not-estimable', families: 0 }
  const estimate = ratio(clusters)
  if (g < MIN_FAMILIES) return { status: 'too-few-families', families: g, estimate }
  if (clusters.every(c => c.sum === 0) || clusters.every(c => c.sum === c.n)) {
    const [lo, hi] = wilson(estimate === 1 ? g : 0, g)
    return { status: 'boundary', families: g, estimate, lo, hi, method: 'wilson' }
  }
  const [lo, hi] = clamp(bootstrap(clusters), 0, 1)
  const t = clamp(tInterval(clusters), 0, 1)
  return { status: 'ok', families: g, estimate, lo, hi, method: 'bootstrap', t, differ: Math.abs(t[0] - lo) > 0.05 || Math.abs(t[1] - hi) > 0.05 }
}

// diffs: [{ family, diff }] one per case with a valid trial on both sides. Never the Wilson fallback.
function pairedInterval(diffs) {
  if (!diffs.length) return { status: 'no-pairs', families: 0 }
  const by = new Map()
  for (const { family, diff } of diffs) { const c = by.get(family) || { sum: 0, n: 0 }; c.sum += diff; c.n++; by.set(family, c) }
  const clusters = [...by.values()]
  const means = clusters.map(c => c.sum / c.n)
  const estimate = ratio(clusters)
  if (means.every(x => Math.abs(x - means[0]) < 1e-12)) return { status: 'degenerate', families: clusters.length, estimate, d: means[0] }
  if (clusters.length < MIN_FAMILIES) return { status: 'too-few-families', families: clusters.length, estimate }
  const [lo, hi] = clamp(bootstrap(clusters), -1, 1)
  const t = clamp(tInterval(clusters), -1, 1)
  return { status: 'ok', families: clusters.length, estimate, lo, hi, method: 'bootstrap', t, differ: Math.abs(t[0] - lo) > 0.05 || Math.abs(t[1] - hi) > 0.05 }
}

// A threshold is "met" only when the whole interval is on the passing side, "not met" only when wholly on the failing
// side, else "undetermined". direction 'min' passes at or above the threshold, 'max' at or below it.
function verdict(iv, threshold, direction) {
  if (!iv || iv.lo === undefined) return 'undetermined'
  const pass = direction === 'min' ? iv.lo >= threshold : iv.hi <= threshold
  const fail = direction === 'min' ? iv.hi < threshold : iv.lo > threshold
  return pass ? 'met' : fail ? 'not met' : 'undetermined'
}

module.exports = { wilson, bootstrap, tInterval, tCritical, interval, pairedInterval, verdict, ratio, MIN_FAMILIES }
