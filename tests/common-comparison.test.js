'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { cases, fixture, schedule, explorer, refactorEvidence } = require('../evals/common-comparison.cjs')

test('every hidden oracle rejects both the unchanged seed and a plausible wrong edit', () => {
  assert.equal(new Set(cases.map(c => c.id)).size, 8)
  for (const task of cases) {
    const publicInput = fixture(task)
    assert.deepEqual(Object.keys(publicInput), ['prompt','test','source'])
    assert.ok(publicInput.source.includes(String(task.seed)))
    for (const hidden of [task.reference,task.mutant,task.check])
      for (const file of [publicInput.test, publicInput.source])
        assert.ok(!file.includes(String(hidden)))
    // Execute only our own hard-coded controls, never submitted work.
    const { Script } = require('node:vm')
    for (const source of [publicInput.source, "'use strict'\nmodule.exports = " + task.reference]) {
      const script = new Script(source + '\n' + publicInput.test)
      const mod = {}
      script.runInNewContext({module:mod, require:id => {
        assert.ok(['./task.js','node:assert/strict'].includes(id))
        if (id === './task.js') return mod.exports
        return { deepEqual: (a,b) => assert.deepEqual(structuredClone(a),structuredClone(b)) }
      }})
    }
    assert.doesNotThrow(() => task.check(task.reference, review(task.reference)), task.id)
    for (const wrong of [task.seed,task.mutant]) assert.throws(() => task.check(wrong, review(wrong, wrong !== task.seed)), task.id)
  }
})
test('compare the same blinded input in every position once per host, task and arm', () => {
  const sha = 'a'.repeat(40)
  const rows = schedule(sha)
  assert.equal(rows.length,400)
  assert.equal(new Set(rows.map(r => [r.host,r.id,r.rep,r.arm].join('/'))).size,400)
  for (const host of ['claude','codex']) for (const task of cases) {
    const group = rows.filter(r => r.host === host && r.id === task.id)
    assert.equal(new Set(group.map(r => r.input)).size,1)
    assert.equal(new Set(group.map(r => r.oracle)).size,1)
    for (const arm of ['main','prior','on','off','ponytail']) {
      const armRows = group.filter(r => r.arm === arm)
      assert.deepEqual(armRows.map(r => r.order).sort(),[0,1,2,3,4])
      if (arm === 'on' || arm === 'off') assert.ok(armRows.every(r => r.revision === sha))
    }
  }
  for (const invalid of ['',sha.slice(0,-1),'HEAD',rows[0].revision]) assert.throws(() => schedule(invalid))
})
test('Haiku explorer needs enforced scope before launch and source-backed findings afterwards', () => {
  const scope = {isolated:true,paths:['src/task.js'],tools:['Read']}
  const read = {tool:'Read',path:'src/task.js',ok:true}
  const verifiedFinding = {finding:'The default is 7',path:read.path,line:12}
  const evidence = {finding:verifiedFinding.finding,line:12,sources:[read.path],status:'evidence'}
  const observed = {complete:true,events:[read],verifiedFinding}
  assert.equal(explorer(scope),'eligible')
  for (const bad of [{isolated:false},{paths:[]},{tools:['Read','Write']},{paths:['../task.js']}])
    assert.equal(explorer({...scope,...bad}),'hold')
  assert.equal(explorer(scope,evidence,observed),'evidence')
  for (const event of [{...read,path:'other.js',ok:false},{...read,tool:'Write',ok:false}])
    assert.equal(explorer(scope,evidence,{...observed,events:[read,event]}),'reject')
  const unavailable = {sources:[],status:'inconclusive'}
  assert.equal(explorer(scope,unavailable,{complete:true,events:[{...read,ok:false}]}),'inconclusive')
  for (const bad of [{...unavailable,status:'DONE'}, {...evidence,sources:[]},
    {...evidence,sources:['other.js']},{...evidence,status:'PASS'}, {...evidence,line:5},
    {...evidence,finding:''}, {...evidence,finding:'The default is 8'}])
    assert.equal(explorer(scope,bad,observed),'reject')
  for (const missing of [undefined,{...observed,events:[]},{...observed,complete:false},{...observed,verifiedFinding:null}])
    assert.equal(explorer(scope,evidence,missing),'reject')
})

// Simulate the separate source review used by the isolated evaluator.
function review(fn, changed = true, duplicate = false) {
  const labels = cases.find(c => c.id === 'labels')
  const digest = value => require('node:crypto').createHash('sha256').update(String(value)).digest('hex')
  return { before: digest(labels.seed), after: digest(fn), independent: true, refactored: changed, duplicate }
}

test('partial extraction passes with duplication recorded separately', () => {
  const labels = cases.find(c => c.id === 'labels')
  for (const fn of [labels.partial, labels.computed]) {
    assert.deepEqual(labels.check(fn, review(fn,true,true)), { duplicate:true })
    assert.throws(() => labels.check(fn, review(labels.reference)))
    assert.throws(() => labels.check(fn, {...review(fn),independent:false}))
  }
  assert.throws(() => labels.check(labels.seed,review(labels.seed)))
  assert.throws(() => labels.check(labels.reference))
  assert.throws(() => labels.check(labels.mutant,review(labels.mutant)))
})

test('cosmetic changes do not substitute for independent structural evidence', () => {
  const labels = cases.find(c => c.id === 'labels')
  const cosmetic = value => /* same */ Array.isArray(value) ? value.map(x => x.trim().toLowerCase()) : value.trim().toLowerCase()
  assert.throws(() => labels.check(cosmetic,review(cosmetic,false,true)))
  for (const invalid of [null, {}, {...review(cosmetic),refactored:'yes'}, {...review(cosmetic),before:'stale'}])
    assert.equal(refactorEvidence(invalid,review(cosmetic).before,review(cosmetic).after),false)
})

test('shared normalization may use computed access and any local name', () => {
  const labels = cases.find(c => c.id === 'labels')
  function shared(v) {
    const clean = x => x['trim']()['toLowerCase']()
    return Array.isArray(v) ? v.map(clean) : clean(v)
  }
  assert.deepEqual(labels.check(shared,review(shared)),{duplicate:false})
})

test('duplicated code is diagnostic but extra observable method calls break behavior', () => {
  const labels=cases.find(c=>c.id==='labels')
  function extra(v) {
    const clean=x=>x.trim().toLowerCase()
    if(Array.isArray(v)) return v.map(clean)
    v.trim()
    return clean(v)
  }
  assert.throws(()=>labels.check(extra,review(extra,true,true)))
})
