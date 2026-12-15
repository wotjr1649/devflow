'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { cases, fixture, schedule, explorer } = require('../evals/common-comparison.cjs')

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
    assert.doesNotThrow(() => task.check(task.reference), task.id)
    for (const wrong of [task.seed,task.mutant]) assert.throws(() => task.check(wrong), task.id)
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
  const evidence = {events:[read],sources:[read.path],status:'evidence'}
  assert.equal(explorer(scope),'eligible')
  for (const bad of [{isolated:false},{paths:[]},{tools:['Read','Write']},{paths:['../task.js']}])
    assert.equal(explorer({...scope,...bad}),'hold')
  assert.equal(explorer(scope,evidence),'evidence')
  for (const event of [{...read,path:'other.js',ok:false},{...read,tool:'Write',ok:false}])
    assert.equal(explorer(scope,{...evidence,events:[read,event]}),'reject')
  const unavailable = {events:[{...read,ok:false}],sources:[],status:'inconclusive'}
  assert.equal(explorer(scope,unavailable),'inconclusive')
  for (const bad of [{...unavailable,status:'DONE'}, {...evidence,sources:[]},
    {...evidence,sources:['other.js']},{...evidence,status:'PASS'}])
    assert.equal(explorer(scope,bad),'reject')
})
