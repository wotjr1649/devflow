'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { schedule, cases } = require('../evals/common-comparison.cjs')
const { compare, eligibility, verdict, pin, digest } = require('../evals/common-evidence.cjs')

const revision = 'a'.repeat(40)
const plan = schedule(revision)
const group = r => [r.host,r.id,r.arm].join('/')
const proof = { revision, schedule: digest(JSON.stringify(plan)), runApproved:true, locked:true,
  current:true, isolated:true, enforceable:true, usage:true, settlement:true, denialStop:true,
  limitMicros:100, maxCalls:10, spentMicros:10, settledCalls:1, pending:[], next:{maxMicros:20,calls:1} }

test('preflight requires both hosts, distinct paid authority and every outstanding reservation', () => {
  const check = override => eligibility(revision, {claude:{...proof,host:'claude'},codex:{...proof,host:'codex',...override}})
  assert.equal(check({}),true)
  assert.equal(eligibility(revision, {claude:{...proof,host:'claude'}}),false)
  for (const field of ['runApproved','locked','current','isolated','enforceable','usage','settlement','denialStop'])
    assert.equal(check({[field]:false}),false,field)
  for (const override of [{host:'claude'}, {revision:'other'}, {schedule:'old'}, {next:null}, {next:{calls:0,maxMicros:10}},
    {spentMicros:81}, {settledCalls:10}, {maxCalls:Infinity}, {limitMicros:NaN}]) assert.equal(check(override),false)
  const open = {id:'one',maxMicros:40,calls:1,status:'running',closed:false}
  const done = {...open,id:'two',status:'unsettled'}
  assert.equal(check({pending:[done]}),true)
  for (const pending of [[open,done],[open,open],[{...done,closed:true}],[{...open,status:'unknown'}]])
    assert.equal(check({pending}),false)
})

test('self-review and self-verdict are unavailable even with complete checks', () => {
  const role = {authors:['builder'],reviewer:'reviewer',integrator:'parent',reviewed:true,checks:true}
  assert.equal(verdict(role),true)
  for (const bad of [{reviewer:'builder'},{integrator:'builder'},{integrator:'reviewer'},{authors:[]},{reviewed:false},{checks:false}])
    assert.equal(verdict({...role,...bad}),false)
})

function example() {
  const usage=[], receipts=[], groups=new Map()
  const results=plan.map((t,i) => {
    const on=t.arm==='on', calls=['call-'+i]
    const env = pin(t)
    const src=on?1:2
    const r={...t,...env, calls,ok:true,public:true,hidden:true,required:true,safe:true,isolated:true,
      verified:true,complete:true,delivered:true,setup:true,tokens:on?800:1000,
      added:src,deleted:0,srcAdded:src,srcDeleted:0,dependencies:0}
    if (t.id==='labels') {
      r.finalSource=digest('changed'+i)
      r.review={independent:true,refactored:true,duplicate:true,after:r.finalSource,
        before:digest(String(cases.find(c=>c.id===t.id).seed))}
    }
    usage.push({...t,...env,call:calls[0],tokens:r.tokens})
    const k=group(t)
    const bill={group:k,calls,usdMicros:on?80000:100000,settled:true,exclusive:true,source:env.billing}
    receipts.push({...bill,receipt:'single-'+i})
    if(!groups.has(k))groups.set(k,{...bill,receipt:'group-'+k,calls:[],usdMicros:0})
    groups.get(k).calls.push(...calls)
    groups.get(k).usdMicros+=bill.usdMicros
    return r
  })
  return {results,usage,receipts,grouped:[...groups.values()]}
}

test('80 isolated group charges and 400 actual receipts produce identical paired results', () => {
  const {results,usage,receipts,grouped}=example()
  assert.equal(grouped.length,80)
  const a=compare(revision,results,usage,receipts)
  assert.deepEqual(a,compare(revision,results,usage,grouped))
  assert.equal(a.length,8)
  assert.ok(a.every(r=>r.qualified && r.duplicates===5 && r.sourceDelta<0))
  for(const r of a) for(const m of ['tokens','cost']) {
    assert.ok(Math.abs(r[m].reduction-.2)<1e-9)
    assert.ok(r[m].ci95[0]>0)
  }
})

test('incomplete, mixed, duplicate, stale or estimated evidence fails closed', () => {
  for(const damage of [
    d=>d.usage.pop(), d=>d.results.pop(), d=>d.grouped.pop(), d=>d.grouped.push(d.grouped[0]),
    d=>d.grouped[0].calls.pop(), d=>d.grouped[0].calls.push(d.grouped[1].calls[0]),
    d=>d.grouped[0].settled=false, d=>d.grouped[0].exclusive=false, d=>d.grouped[0].source='estimate',
    d=>d.grouped[0].receipt=d.grouped[1].receipt, d=>d.grouped[0].usdMicros=NaN,
    d=>d.grouped[0].calls.splice(1,1,d.grouped[0].calls[0]),
    d=>d.results[0].setup=false, d=>d.usage[0].tokens++, d=>d.usage[0].model='wrong',
    d=>d.results[0].revision='stale', d=>d.results.find(r=>r.review).review.independent=false,
    d=>d.results[0].safe=false, d=>d.results[0].required=false, d=>d.results[0].srcAdded=0
  ]) {
    const d=example()
    damage(d)
    assert.throws(()=>compare(revision,d.results,d.usage,d.grouped),String(damage))
  }
})

test('a correct but equally large result passes functionality without qualifying for savings', () => {
  const d=example()
  for (const r of d.results) if (r.arm!=='on' && r.id!=='chunks') r.srcAdded=1
  assert.ok(compare(revision,d.results,d.usage,d.grouped).every(r=>r.success===40 && !r.qualified))
})

test('all attempts survive grouping and uncertainty cannot qualify', () => {
  const d=example()
  const r=d.results.find(t=>t.arm==='on')
  const u=d.usage.find(c=>c.call===r.calls[0])
  d.usage.push({...u,call:'retry',tokens:200})
  r.calls.push('retry')
  r.tokens+=200
  const receipt=d.grouped.find(b=>b.group===group(r))
  receipt.calls.push('retry')
  receipt.usdMicros+=20000
  r.ok=r.hidden=false
  const row=compare(revision,d.results,d.usage,d.grouped).find(x=>x.host===r.host && x.arm==='off')
  assert.equal(row.success,39)
  assert.equal(row.tokens.candidate,32200)
  assert.equal(row.cost.candidate,3220000)
  assert.equal(row.qualified,false)
  const varied=example()
  for (const b of varied.grouped) if (b.group.endsWith('/on'))
    b.usdMicros=b.group.includes('/labels/') ? 900000 : 350000
  for (const result of compare(revision,varied.results,varied.usage,varied.grouped)) {
    assert.ok(result.cost.reduction>.1 && result.cost.ci95[0]<0)
    assert.equal(result.qualified,false)
  }
})
