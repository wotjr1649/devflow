'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { schedule, cases } = require('../evals/common-comparison.cjs')
const { compare, eligibility, verdict, pin, digest } = require('../evals/common-evidence.cjs')

const revision = 'a'.repeat(40)
const plan = schedule(revision)
const group = r => [r.host,r.id,r.arm].join('/')
const score = (results,usage,receipts) => compare(revision,results,usage,receipts,batch)
const batch = {run:'isolated-test',schedule:digest(JSON.stringify(plan))}
function preflight(end=0) {
  const history = plan.slice(0,end).map((row,i) => ({
    row:digest(JSON.stringify(row)),callIds:['usage-'+i],maxMicros:2,calls:1,status:'unsettled'
  }))
  return {
    ...batch,revision,history,tail:digest(JSON.stringify({ ...batch,history })),
    locked:true,current:true,runApproved:true,
    next:{row:digest(JSON.stringify(plan[end])),maxMicros:20,calls:1},
    limits: Object.fromEntries(['claude','codex'].map(host=>[host,{
      host,isolated:true,enforceable:true,usage:true,settlement:true,denialStop:true,
      limitMicros:100,maxCalls:100,spentMicros:10,settledCalls:1
    }]))
  }
}
function reseal(p) { p.tail=digest(JSON.stringify({...batch,history:p.history})); return p }

test('both hosts, exact batch, unconsumed row and cumulative unsettled liability are mandatory', () => {
  const check = p => eligibility(revision,p)
  assert.equal(check(preflight(1)),true)
  for (const damage of [
    p=>delete p.limits.codex, p=>p.locked=false, p=>p.current=false, p=>p.runApproved=false,
    p=>p.revision='other', p=>p.schedule='old', p=>p.run='another-run',
    p=>p.next=null, p=>p.next.calls=0, p=>p.next.maxMicros=0, p=>p.next.row=p.history[0].row,
    p=>p.next.row=digest(JSON.stringify({...plan[2],rep:5})),
    p=>p.history.pop(),p=>p.history[0].status='unknown',
    p=>p.history[0].maxMicros=1,p=>p.limits.claude.spentMicros=78,
    p=>p.limits.claude.maxCalls=3,p=>p.limits.codex.limitMicros=Infinity,
    p=>p.limits.codex.host='claude', p=>p.limits.codex.spentMicros=101, p=>p.limits.codex.settledCalls=101
  ]) {
    const p = preflight(2)
    damage(p)
    assert.equal(check(p),false,String(damage))
  }
  for (const field of ['isolated','enforceable','usage','settlement','denialStop']) {
    const p=preflight()
    p.limits.codex[field]=false
    assert.equal(check(p),false,field)
  }
  const active=preflight(2)
  active.history[0].status='running'
  assert.equal(check(reseal(active)),true)
  active.history[1].maxMicros=70
  assert.equal(check(reseal(active)),false)
  const repeat=preflight(3)
  repeat.history[2].row=repeat.history[1].row
  assert.equal(check(reseal(repeat)),false)
  const pending=preflight(21)
  assert.equal(check(pending),false,'first group has five reservations even without a close flag')
  const closing=group(plan[20])
  const groupCharge={...batch,group:closing,settled:true,exclusive:true,usdMicros:8,
    receipt:'invoice',source:pin(plan[20]).billing,
    calls:pending.history.flatMap((r,i)=>group(plan[i])===closing ? r.callIds : [])}
  for(const bad of [{source:'estimate'},{calls:[]},{calls:['missing']},{receipt:''}])
    assert.equal(check({...pending,groupCharges:[{...groupCharge,...bad}]}),false)
  const two=preflight(22)
  const other=group(plan[21])
  const another={...groupCharge,group:other,calls:two.history.flatMap((r,i)=>group(plan[i])===other ? r.callIds : [])}
  assert.equal(check({...two,groupCharges:[groupCharge,another]}),false)
  assert.equal(check({...two,groupCharges:[groupCharge,{...another,receipt:'another'}]}),true)
  assert.equal(check({...pending,groupCharges:[groupCharge]}),true)
  assert.equal(check({...pending,groupCharges:[groupCharge,groupCharge]}),false)
  assert.equal(check({...pending,groupCharges:[{...groupCharge,run:'stale'}]}),false)
  pending.history.forEach((r,i)=>{ if(group(plan[i])===closing) Object.assign(r,{status:'settled',actualMicros:1}) })
  assert.equal(check(reseal(pending)),false,'amount alone cannot release a reservation')
  for (const r of pending.history) if (r.status==='settled') {
    r.receipts=[{...groupCharge,receipt:'charge-'+r.callIds[0],calls:r.callIds,usdMicros:1}]
  }
  assert.equal(check(reseal(pending)),true)
  pending.history[20].receipts[0].source='estimate'
  assert.equal(check(reseal(pending)),false)
})

test('a technical decision binds independent people, eligible models and the reviewed revision', () => {
  const reviewer={id:'reviewer',model:'gpt-6.2-sol',revision}
  const integrator={id:'parent',model:'claude-sonnet-5-5',revision}
  const role={authors:['builder'],reviewer,integrator,reviewed:true,checks:true,revision}
  assert.equal(verdict(role),true)
  const writingLead={...role,authors:['parent','builder']}
  assert.equal(verdict(writingLead),true)
  for(const bad of [{reviewer:{...reviewer,id:'builder'}},{reviewer:integrator},
    {integrator:reviewer},{authors:[]},{reviewed:false},{checks:false},
    {integrator:{...integrator,model:'claude-haiku-5-5'}},{reviewer:{...reviewer,model:'unknown'}},
    {revision:'b'.repeat(40)},{reviewer:{...reviewer,revision:'stale'}}]) {
    assert.equal(verdict({...role,...bad}),false)
    assert.equal(verdict({...writingLead,...bad}),false)
  }
})

function example() {
  const usage=[], receipts=[], groups=new Map()
  const results=plan.map((t,i) => {
    const on=t.arm==='on', calls=['call-'+i]
    const env = {...pin(t),...batch}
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
    const bill={...batch,group:k,calls,usdMicros:on?80000:100000,settled:true,exclusive:true,source:env.billing}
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
  const a=score(results,usage,receipts)
  assert.deepEqual(a,score(results,usage,grouped))
  assert.equal(a.length,8)
  assert.ok(a.every(r=>r.qualified && r.duplicates===5 && r.sourceDelta<0))
  for(const r of a) for(const m of ['tokens','cost']) {
    assert.ok(Math.abs(r[m].reduction-.2)<1e-9)
    assert.ok(r[m].ci95[0]>0)
  }
})

test('incomplete, mixed, duplicate, stale or estimated evidence fails closed', () => {
  for(const damage of [
    d=>d.usage[0].run='stale', d=>d.grouped[0].schedule='stale', d=>d.results[0].run='stale', d=>d.usage.pop(), d=>d.results.pop(), d=>d.grouped.pop(), d=>d.grouped.push(d.grouped[0]),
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
    assert.throws(()=>score(d.results,d.usage,d.grouped),String(damage))
  }
})

test('a correct but equally large result passes functionality without qualifying for savings', () => {
  const d=example()
  for (const r of d.results) if (r.arm!=='on' && r.id!=='chunks') r.srcAdded=1
  assert.ok(score(d.results,d.usage,d.grouped).every(r=>r.success===40 && !r.qualified))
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
  const row=score(d.results,d.usage,d.grouped).find(x=>x.host===r.host && x.arm==='off')
  assert.equal(row.success,39)
  assert.equal(row.tokens.candidate,32200)
  assert.equal(row.cost.candidate,3220000)
  assert.equal(row.qualified,false)
  const varied=example()
  for (const b of varied.grouped) if (b.group.endsWith('/on'))
    b.usdMicros=b.group.includes('/labels/') ? 900000 : 350000
  for (const result of score(varied.results,varied.usage,varied.grouped)) {
    assert.ok(result.cost.reduction>.1 && result.cost.ci95[0]<0)
    assert.equal(result.qualified,false)
  }
})

test('actual zero charges and retries reconcile identically without accepting an unknown price', () => {
  const {results,usage,receipts,grouped}=example()
  const extra={...usage[0],call:'no-charge',tokens:2}
  usage.push(extra)
  results[0].tokens+=2
  results[0].calls.push(extra.call)
  grouped[0].calls.push(extra.call)
  receipts[0].calls=[usage[0].call]
  receipts.push({...receipts[0],receipt:'zero',usdMicros:0,calls:[extra.call]})
  assert.deepEqual(score(results,usage,receipts),score(results,usage,grouped))
  receipts.at(-1).usdMicros=null
  assert.throws(()=>score(results,usage,receipts))
})
