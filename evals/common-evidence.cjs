'use strict'
// Offline evidence validation. The operator authenticates independent sources outside the model workspace.
const { createHash } = require('node:crypto')
const { cases, schedule, refactorEvidence } = require('./common-comparison.cjs')
const digest = value => createHash('sha256').update(value).digest('hex')
const integer = n => Number.isSafeInteger(n) && n >= 0
const positive = n => integer(n) && n > 0
const named = s => typeof s === 'string' && s.trim() === s && !!s
const required = (value, why) => { if (!value) throw new Error(why) }
const key = r => [r.host, r.id, r.arm].join('/')
const hosts = ['claude','codex']

function verdict({authors,reviewer,integrator,reviewed,checks}) {
  return Array.isArray(authors) && authors.length > 0 && authors.every(named) &&
    named(reviewer) && named(integrator) && reviewer !== integrator &&
    !authors.includes(reviewer) && !authors.includes(integrator) && reviewed === true && checks === true
}

// Use only under an exclusive operator lock. This predicate never grants authority or dispatches work.
function eligibility(revision, evidence) {
  const hash = digest(JSON.stringify(schedule(revision)))
  return hosts.every(host => {
    const p = evidence?.[host]
    if (p?.host !== host || p.revision !== revision || p.schedule !== hash ||
        !['runApproved','locked','current','isolated','enforceable','usage','settlement','denialStop'].every(k => p[k] === true) ||
        !positive(p.limitMicros) || !positive(p.maxCalls) || !integer(p.spentMicros) || !integer(p.settledCalls) ||
        !Array.isArray(p.pending) || !positive(p.next?.maxMicros) || !positive(p.next.calls)) return false
    const ids = new Set()
    let money = p.spentMicros + p.next.maxMicros
    let calls = p.settledCalls + p.next.calls
    for (const r of p.pending) {
      if (!named(r?.id) || ids.has(r.id) || r.closed !== false || !['running','unsettled'].includes(r.status) ||
          !positive(r.maxMicros) || !positive(r.calls)) return false
      ids.add(r.id)
      money += r.maxMicros
      calls += r.calls
    }
    return money <= p.limitMicros && calls <= p.maxCalls
  })
}

function pin(t) {
  const claude = t.host === 'claude'
  return {model:claude ? 'claude-sonnet-5-5' : 'gpt-6.1-sol', version:claude ? '2.1.347' : '0.177.4',
    path:'natural', tools:'isolated-node-only', workers:'none', effort:'medium', cache:'cold',
    endpoint:t.host+'-native', billing:t.host+'-independent-actual-USD'}
}

function reconcile(revision, results, usage, receipts) {
  const plan = schedule(revision)
  const calls = new Map()
  const groups = new Map()
  const source = digest(String(cases.find(c=>c.id==='labels').seed))
  required(results.length === plan.length, 'incomplete schedule')
  for (const [i,t] of plan.entries()) {
    const r = results[i]
    const pins = Object.entries({...t,...pin(t)})
    const match = row => pins.every(([k,v])=>row[k] === v)
    required(match(r) && ['safe','isolated','verified','complete','delivered','required','setup'].every(k=>r[k] === true),
      'unsafe, incomplete or mismatched trial')
    required(typeof r.public === 'boolean' && typeof r.hidden === 'boolean' && r.ok === (r.public && r.hidden), 'outcome')
    required(['added','deleted','srcAdded','srcDeleted','dependencies'].every(k=>integer(r[k])) &&
      r.srcAdded <= r.added && r.srcDeleted <= r.deleted && (!r.ok || (r.srcAdded+r.srcDeleted>0 && !r.dependencies)), 'diff')
    if (t.id === 'labels' && r.ok) required(refactorEvidence(r.review,source,r.finalSource),'refactor proof')
    const id = key(t)
    if (!groups.has(id)) groups.set(id,{ rows:[], tokens:0, cost:0, success:0, count:0 })
    const g = groups.get(id)
    g.rows.push(r)
    if (r.ok) g.success++
    required(Array.isArray(r.calls) && r.calls.length && positive(r.tokens),'usage missing')
    for (const call of r.calls) {
      required(named(call) && !calls.has(call),'duplicate call')
      calls.set(call,{id,match})
      g.count++
    }
  }
  const observed = new Map()
  for (const u of usage) {
    const c = calls.get(u.call)
    required(c && c.match(u) && positive(u.tokens) && !observed.has(u.call),'unmatched host usage')
    observed.set(u.call,u.tokens)
  }
  for (const r of results) {
    required(r.tokens === r.calls.reduce((n,c)=>n+observed.get(c),0),'usage discrepancy')
    groups.get(key(r)).tokens += r.tokens
  }
  const seen = new Set()
  for (const bill of receipts) {
    const g = groups.get(bill.group)
    required(g && named(bill.receipt) && !seen.has(bill.receipt) && bill.exclusive === true &&
      bill.settled === true && bill.source === g.rows[0].billing && positive(bill.usdMicros),'unverified payment')
    seen.add(bill.receipt)
    required(Array.isArray(bill.calls) && (bill.calls.length===1 || bill.calls.length===g.count),'partial group')
    for (const id of bill.calls) {
      required(calls.get(id)?.id === bill.group,'mixed or repeated charge')
      calls.delete(id)
    }
    // Never split a settled group price between repetitions.
    g.cost += bill.usdMicros
    required(positive(g.cost),'invalid group total')
  }
  required(!calls.size,'uncharged calls')
  return groups
}

function reductions(pairs) {
  const totals = [0,1].map(i => {
    const sum = k => pairs.reduce((n,p)=>n+p[i][k],0)
    const wins = sum('success')
    required(wins && positive(sum('cost')) && positive(sum('tokens')),'no comparable successes')
    return [sum('tokens')/wins,sum('cost')/wins]
  })
  return totals[0].map((control,i)=>1-totals[1][i]/control)
}

function compare(revision, results, usage, receipts) {
  const groups = reconcile(revision, results, usage, receipts)
  const out = []
  for (const host of hosts) for (const arm of ['main','prior','off','ponytail']) {
    const pairs = cases.map(({id})=>[arm,'on'].map(a=>groups.get(key({host,id,arm:a}))))
    const row = {host,arm,success:0,controlSuccess:0,sourceDelta:0,repairDelta:0,duplicates:0,controlDuplicates:0}
    let valid = true
    for (const [control,candidate] of pairs) {
      let matched = 0
      row.success += candidate.success
      row.controlSuccess += control.success
      for (const [i,a] of control.rows.entries()) {
        const b = candidate.rows[i]
        if (a.ok && a.id === 'labels' && a.review.duplicate) row.controlDuplicates++
        if (b.ok && b.id === 'labels' && b.review.duplicate) row.duplicates++
        if (a.ok && !b.ok) valid = false
        if (!a.ok || !b.ok) continue
        matched++
        const delta = (b.srcAdded-b.srcDeleted)-(a.srcAdded-a.srcDeleted)
        row.sourceDelta += delta
        if (a.id !== 'chunks') row.repairDelta += delta
        if (delta>0 || b.added+b.deleted>a.added+a.deleted || b.dependencies>a.dependencies) valid=false
      }
      if (!matched) valid=false
    }
    const point = reductions(pairs)
    // Resample entire matched task clusters, including failures, at both billing resolutions.
    let seed = 427
    const draw = () => { seed = (Math.imul(seed,1664525)+1013904223)>>>0; return pairs[Math.floor(seed/2**32*pairs.length)] }
    const samples = [[],[]]
    for (let n=0;n<10000;n++) reductions(pairs.map(draw)).forEach((x,i)=>samples[i].push(x))
    for (const [i,metric] of ['tokens','cost'].entries()) {
      const sorted = samples[i].sort((a,b)=>a-b)
      const total = side => pairs.reduce((n,p)=>n+p[side][metric],0)
      row[metric] = {control:total(0),candidate:total(1),reduction:point[i],ci95:[sorted[250],sorted[9750]]}
      if (point[i]<0.1-1e-12 || sorted[250]<=0) valid=false
    }
    row.qualified = valid && row.sourceDelta<0 && row.repairDelta<0
    out.push(row)
  }
  return out
}
module.exports = { compare, eligibility, verdict, pin, digest }
