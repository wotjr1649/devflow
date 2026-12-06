'use strict'
// The fixed train and validation split of trigger families (docs/specs/eval-method.md, S1), stratified by skill and by
// should and should-not, seeded and committed as evals/split.json. Families whose failures were inspected stay in train.
// Development only: node tests/eval-split.cjs prints the split; --write stores it.
const fs = require('fs')
const path = require('path')
const { root, loadCases, familyOf } = require('./eval-cases.cjs')

const SEED = 341
const TRAIN_SHARE = 0.6

function mulberry32(a) {
  return () => {
    a = (a + 0x6D2B79F5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// cases: trigger cases; pinned: family slugs that must be train. A family's stratum is its first case's skill and tag.
function makeSplit(cases, pinned = [], seed = SEED) {
  const fam = new Map()
  for (const c of cases) {
    const f = familyOf(c)
    if (!f) throw new Error(c.name + ' has no family tag')
    if (!fam.has(f)) fam.set(f, c)
  }
  for (const p of pinned) if (!fam.has(p)) throw new Error('pinned family ' + p + ' does not exist')
  const strata = new Map()
  for (const f of [...fam.keys()].sort()) {
    if (pinned.includes(f)) continue
    const c = fam.get(f)
    const key = c.name.split('--')[0] + '|' + (c.tags.includes('should-not') ? 'should-not' : 'should')
    if (!strata.has(key)) strata.set(key, [])
    strata.get(key).push(f)
  }
  const rand = mulberry32(seed)
  const target = Math.round(fam.size * TRAIN_SHARE)
  const train = [...pinned].sort()
  const validation = []
  let carry = 0
  // Per-stratum quota with a running remainder keeps the total near 60/40 even for one-family strata.
  const left = [...strata.keys()].sort().reduce((n, k) => n + strata.get(k).length, 0)
  const wanted = target - train.length
  for (const key of [...strata.keys()].sort()) {
    const list = strata.get(key)
    for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [list[i], list[j]] = [list[j], list[i]] }
    const t = wanted * list.length / left + carry
    const k = Math.max(0, Math.min(list.length, Math.round(t)))
    carry = t - k
    train.push(...list.slice(0, k))
    validation.push(...list.slice(k))
  }
  return { seed, trainShare: TRAIN_SHARE, pinnedTrain: [...pinned].sort(), train: train.sort(), validation: validation.sort() }
}

const SPLIT_FILE = path.join(root, 'evals', 'split.json')

if (require.main === module) {
  const old = fs.existsSync(SPLIT_FILE) ? JSON.parse(fs.readFileSync(SPLIT_FILE, 'utf8')) : {}
  const split = makeSplit(loadCases('trigger'), old.pinnedTrain || [])
  const text = JSON.stringify(split, null, 2) + '\n'
  if (process.argv.includes('--write')) fs.writeFileSync(SPLIT_FILE, text)
  else process.stdout.write(text)
}

module.exports = { makeSplit, mulberry32, SEED, SPLIT_FILE }
