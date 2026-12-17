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

function verdict({authors,reviewer,integrator,reviewed,checks,revision}) {
  const eligible = actor => named(actor?.id) && actor.revision === revision &&
    ['claude-sonnet-5-5','claude-opus-5-5','gpt-6.1-sol','gpt-6.2-sol'].includes(actor.model)
  return typeof revision === 'string' && /^[0-9a-f]{40}$/.test(revision) &&
    Array.isArray(authors) && authors.length > 0 && authors.every(named) &&
    eligible(reviewer) && eligible(integrator) && reviewer.id !== integrator.id &&
    !authors.includes(reviewer.id) && !authors.includes(integrator.id) && reviewed === true && checks === true
}

function confirmed(bill, group, source, batch, seen) {
  if (!named(bill?.receipt) || seen.has(bill.receipt) || bill.group !== group ||
      bill.run !== batch.run || bill.schedule !== batch.schedule || bill.source !== source ||
      bill.settled !== true || bill.exclusive !== true || !integer(bill.usdMicros) ||
      !Array.isArray(bill.calls) || !bill.calls.length) return false
  seen.add(bill.receipt)
  return true
}

// The operator supplies the authenticated current tail and holds the exclusive reservation lock.
// History is the entire schedule prefix. Opening a group cannot release earlier reservations.
function eligibility(revision, snapshot) {
  const plan = schedule(revision)
  const {run,schedule:hash,history,next,limits} = snapshot || {}
  if (!named(run) || revision !== snapshot.revision || hash !== digest(JSON.stringify(plan)) ||
      !['runApproved','locked','current'].every(k=>snapshot[k] === true) ||
      !Array.isArray(history) || history.length>=plan.length ||
      snapshot.tail !== digest(JSON.stringify({run,schedule:hash,history})) ||
      !positive(next?.maxMicros) || !positive(next.calls)) return false
  const totals = {}
  for (const host of hosts) {
    const p = limits?.[host]
    if (p?.host !== host || !['isolated','enforceable','usage','settlement','denialStop'].every(k=>p[k] === true) ||
        !positive(p.limitMicros) || !positive(p.maxCalls) || !integer(p.spentMicros) || !integer(p.settledCalls) ||
        p.spentMicros > p.limitMicros || p.settledCalls > p.maxCalls) return false
    // Baseline spend is outside this prefix, including previous phases under the same ceiling.
    totals[host] = {money:p.spentMicros,calls:p.settledCalls}
  }
  const groups = new Map()
  const paid = new Map()
  const seen = new Set()
  const usedCalls = new Set()
  if (!Array.isArray(snapshot.groupCharges ?? [])) return false
  for (const bill of snapshot.groupCharges ?? []) {
    if (!named(bill?.group) || paid.has(bill.group)) return false
    paid.set(bill.group,bill)
  }
  for (const [i,r] of [...history,next].entries()) {
    const t = plan[i]
    if (r?.row !== digest(JSON.stringify(t)) || !positive(r.maxMicros) || !positive(r.calls)) return false
    const total = totals[t.host]
    total.calls += r.calls
    const group = key(t)
    if (!groups.has(group)) groups.set(group,{reserved:0,pending:0,ids:new Set()})
    const g = groups.get(group)
    if (i < history.length) {
      if (!Array.isArray(r.callIds) || r.callIds.length !== r.calls) return false
      for (const id of r.callIds) {
        if (!named(id) || usedCalls.has(id)) return false
        usedCalls.add(id)
      }
    }
    if (i === history.length) {
      total.money += r.maxMicros
    } else if (r.status === 'settled') {
      if (!integer(r.actualMicros) || r.actualMicros > r.maxMicros || !Array.isArray(r.receipts)) return false
      const ids = new Set(r.callIds)
      let amount = 0
      for (const bill of r.receipts) {
        if (!confirmed(bill,group,pin(t).billing,snapshot,seen) ||
            bill.calls.length !== 1 || !ids.delete(bill.calls[0])) return false
        amount += bill.usdMicros
      }
      if (ids.size || amount !== r.actualMicros) return false
      total.money += r.actualMicros
    } else {
      if (!['running','unsettled'].includes(r.status)) return false
      if (paid.has(group) && r.status !== 'unsettled') return false
      total.money += r.maxMicros
      if (r.receipts !== undefined || r.actualMicros !== undefined) return false
      for (const id of r.callIds) g.ids.add(id)
      g.reserved += r.maxMicros
      g.pending++
    }
    if (i < history.length && t.rep === 4 && g.pending) {
      if (total.money > limits[t.host].limitMicros) return false
      const bill = paid.get(group)
      if (g.pending !== 5 || !confirmed(bill,group,pin(t).billing,snapshot,seen) ||
          bill.usdMicros > g.reserved || bill.calls.length !== g.ids.size ||
          !bill.calls.every(id=>g.ids.delete(id))) return false
      total.money += bill.usdMicros-g.reserved
      paid.delete(group)
    }
    if (total.money > limits[t.host].limitMicros || total.calls > limits[t.host].maxCalls) return false
  }
  return paid.size===0
}

function pin(t) {
  const claude = t.host === 'claude'
  return {model:claude ? 'claude-sonnet-5-5' : 'gpt-6.1-sol', version:claude ? '2.1.347' : '0.177.4',
    path:'natural', tools:'isolated-node-only', workers:'none', effort:'medium', cache:'cold',
    endpoint:t.host+'-native', billing:t.host+'-independent-actual-USD'}
}

function reconcile(revision, results, usage, receipts, batch) {
  const plan = schedule(revision)
  required(named(batch?.run) && batch.schedule === digest(JSON.stringify(plan)), 'unpinned execution')
  const calls = new Map()
  const groups = new Map()
  const source = digest(String(cases.find(c=>c.id==='labels').seed))
  required(results.length === plan.length, 'incomplete schedule')
  for (const [i,t] of plan.entries()) {
    const r = results[i]
    const pins = Object.entries({...t,...pin(t),run:batch.run,schedule:batch.schedule})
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
    required(g && confirmed(bill,bill.group,g.rows[0].billing,batch,seen),'unverified payment')
    required(Array.isArray(bill.calls) && (bill.calls.length===1 || bill.calls.length===g.count),'partial group')
    for (const id of bill.calls) {
      required(calls.get(id)?.id === bill.group,'mixed or repeated charge')
      calls.delete(id)
    }
    // Never split a settled group price between repetitions.
    g.cost += bill.usdMicros
    required(integer(g.cost),'invalid group total')
  }
  required(!calls.size,'uncharged calls')
  return groups
}

function reductions(pairs) {
  const totals = [0,1].map(i => {
    const sum = k => pairs.reduce((n,p)=>n+p[i][k],0)
    const wins = sum('success')
    required(wins && integer(sum('cost')) && positive(sum('tokens')),'no comparable successes')
    return [sum('tokens')/wins,sum('cost')/wins]
  })
  required(totals[0][1]>0,'no baseline cost')
  return totals[0].map((control,i)=>1-totals[1][i]/control)
}

function compare(revision, results, usage, receipts, batch) {
  const groups = reconcile(revision, results, usage, receipts, batch)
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
