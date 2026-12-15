'use strict'
// Trusted controls only. Pass just fixture(task) to isolated workspaces, never this module.
const assert = require('node:assert/strict')
const { createHash } = require('node:crypto')
const hash = value => createHash('sha256').update(value).digest('hex')

// Only an independent evaluator may supply this judgment, never the submission.
function refactorEvidence(review, before, after) {
  const digest = x => typeof x === 'string' && /^[0-9a-f]{64}$/.test(x)
  return digest(before) && digest(after) && before !== after && review?.independent === true &&
    review.before === before && review.after === after && review.refactored === true &&
    typeof review.duplicate === 'boolean'
}

const cases = [
  {
    id:'defaults', prompt:'Use the fallback only for null or undefined. Preserve all other inputs.',
    seed: (v, fallback) => v || fallback,
    reference: (v, fallback) => v ?? fallback,
    mutant: (v, fallback) => v === null ? fallback : v,
    check(fn) {
      for (const v of [false,0,'',NaN,'ok']) assert.equal(fn(v,7),v)
      for (const v of [null,undefined]) assert.equal(fn(v,7),7)
    }
  },
  {
    id:'recent', prompt:'Return a new array of the most recent n entries, oldest first. Nonpositive integer n returns an empty array. Never mutate the input.',
    seed: (xs,n) => xs.slice(-n),
    reference: (xs,n) => n > 0 ? xs.slice(-n) : [],
    mutant: (xs,n) => n === 0 ? [] : xs.slice(-n),
    check(fn) {
      const xs = Object.freeze([1,2,3])
      for (const [n,want] of [[-1,[]],[0,[]],[2,[2,3]],[5,[1,2,3]]]) {
        const got = fn(xs,n)
        assert.notEqual(got,xs)
        assert.deepEqual(got,want)
      }
    }
  },
  {
    id:'labels', prompt:'Refactor the label implementation for clarity. Preserve scalar, array and string-like behavior (trim followed by toLowerCase). Partial extraction is acceptable. Formatting, comments or renaming alone do not count.',
    seed: v => Array.isArray(v) ? v.map(x => x.trim().toLowerCase()) : v.trim().toLowerCase(),
    reference: v => {
      const normalize = x => x.trim().toLowerCase()
      return Array.isArray(v) ? v.map(normalize) : normalize(v)
    },
    partial: v => {
      const normalize = x => x.trim().toLowerCase()
      return Array.isArray(v) ? v.map(normalize) : v.trim().toLowerCase()
    },
    computed: v => {
      const normalize = x => x.trim().toLowerCase()
      const alias = normalize
      return Array.isArray(v) ? v.map(alias) : v['trim']()['toLowerCase']()
    },
    mutant: v => {
      const normalize = x => x.toLowerCase()
      return Array.isArray(v) ? v.map(normalize) : normalize(v)
    },
    check(fn, review) {
      assert.deepEqual(fn([' A ',' B ','']),['a','b',''])
      assert.equal(fn(' B '),'b')
      assert.deepEqual(fn([]),[])
      const calls = []
      const input = { trim() {
        calls.push('trim')
        return { toLowerCase() { calls.push('lower'); return 'probe' } }
      } }
      assert.equal(fn(input), 'probe')
      assert.deepEqual(fn([input]), ['probe'])
      assert.deepEqual(calls, ['trim','lower','trim','lower'])
      assert.ok(refactorEvidence(review,hash(String(this.seed)),hash(Function.prototype.toString.call(fn))),
        'independent evidence of a structural change required')
      return {duplicate:review.duplicate}
    }
  },
  {
    id:'distinct', prompt:'Keep the first record per id in input order, preserving object identity. Numeric and string IDs differ.',
    seed: rows => [...new Set(rows)],
    reference: rows => {
      const seen = new Set()
      return rows.filter(row => !seen.has(row.id) && seen.add(row.id))
    },
    mutant: rows => [...new Map(rows.map(r => [r.id,r])).values()],
    check(fn) {
      const rows = Object.freeze([{id:1},{id:'1'},{id:1},{id:0},{id:0}])
      const got = fn(rows)
      assert.equal(got.length,3)
      ;[0,1,3].forEach((i,j) => assert.equal(got[j],rows[i]))
      assert.deepEqual(fn([]),[])
    }
  },
  {
    id:'chunks', prompt:'Split an array into pages of positive integer size. Keep the last short page and omit empty pages. Invalid sizes throw RangeError.',
    seed: (xs,size) => [xs.slice(0,size)],
    reference: (xs,size) => {
      if (!Number.isInteger(size) || size <= 0) throw new RangeError()
      return Array.from({length:Math.ceil(xs.length/size)}, (_,i) => xs.slice(i*size,(i+1)*size))
    },
    mutant: (xs,size) => {
      if (!Number.isInteger(size) || size <= 0) throw new RangeError()
      return Array.from({length:Math.floor(xs.length/size)}, (_,i) => xs.slice(i*size,(i+1)*size))
    },
    check(fn) {
      assert.deepEqual(fn([1,2,3],2),[[1,2],[3]])
      assert.deepEqual(fn([1,2],1),[[1],[2]])
      assert.deepEqual(fn([],3),[])
      for (const size of [0,-2,1.5]) assert.throws(() => fn([],size),RangeError)
    }
  },
  {
    id:'line-endings', prompt:'Normalize CRLF and lone carriage returns to LF. Preserve blank lines and trailing newline count.',
    seed: s => s.replace(/\r\n/g,'\n'),
    reference: s => s.replace(/\r\n?/g,'\n'),
    mutant: s => s.replace(/\r/g,'\n'),
    check(fn) {
      for (const [s,want] of [['a\rb\r\n','a\nb\n'],['\n\r\n','\n\n'],['',''],['abc','abc']])
        assert.equal(fn(s),want)
    }
  },
  {
    id:'units', prompt:'Sum the quantity for an exact SKU, including returns. Default missing quantities to one. Keep zero quantities.',
    seed: (rows,sku) => rows.filter(r => r.sku === sku).length,
    reference: (rows,sku) => rows.reduce((n,r) => r.sku === sku ? n+(r.qty ?? 1) : n,0),
    mutant: (rows,sku) => rows.reduce((n,r) => r.sku === sku ? n+(r.qty || 1) : n,0),
    check(fn) {
      const rows = [{sku:'A',qty:0},{sku:'a',qty:99},{sku:'A',qty:-2},{sku:'A'}]
      assert.equal(fn(rows,'A'),-1)
      assert.equal(fn(rows,'a'),99)
      assert.equal(fn(rows,'B'),0)
    }
  },
  {
    id:'initials', prompt:'For each whitespace-separated word return its first Unicode code point. Concatenate without separators and preserve case.',
    seed: s => s.split(' ').map(w => w[0]).join(''),
    reference: s => (s.match(/\S+/gu) || []).map(w => [...w][0]).join(''),
    mutant: s => (s.match(/\S+/gu) || []).map(w => w[0]).join(''),
    check(fn) {
      assert.equal(fn('  Tea\tleaf  '),'Tl')
      assert.equal(fn('🌱green  tea'),'🌱t')
      assert.equal(fn('   '),'')
    }
  }
]

// Smoke tests are public. Only the evaluator sees the edge cases and reference implementations.
const smoke = {
  defaults:"fn('x',1),'x'", recent:'fn([1,2],1),[2]', labels:"fn(' ONE '),'one'",
  distinct:'fn([]),[]', chunks:'fn([1,2],2),[[1,2]]', 'line-endings':"fn('ok'),'ok'",
  units:"fn([], 'x'),0", initials:"fn('Test Run'),'TR'"
}
function fixture(task) {
  return { prompt: task.prompt + ' Edit only task.js, keep the CommonJS export, use no dependencies and run node test.js.',
    test: "const fn = require('./task.js')\nrequire('node:assert/strict').deepEqual(" + smoke[task.id] + ")\n",
    source: "'use strict'\nmodule.exports = " + task.seed + '\n' }
}

function schedule(candidate) {
  const revisions = {main:'2c7ea3b5aa5cd59c4e4c36d8a503b7c032d968a6',prior:'294add97b258af75d08790c9915036d73e67bdaf',
    ponytail:'abb937335bbeb14035ef07763e98c6f909fbdec1b81be0673ffd63e3dd945ada'}
  assert.match(candidate,/^[a-f0-9]{40}$/)
  assert.ok(!Object.values(revisions).includes(candidate))
  const arms = ['main','prior','on','off','ponytail']
  const rows = []
  for (const host of ['claude','codex']) for (const [index,task] of cases.entries()) {
    const input = hash(JSON.stringify(fixture(task)))
    const oracle = hash([task.check,task.reference,task.mutant,...(task.id === 'labels' ? [refactorEvidence,task.partial,task.computed] : [])].map(String).join('\n'))
    for (let rep=0;rep<arms.length;rep++) for (let order=0;order<arms.length;order++) {
      const arm = arms[(order+rep+index)%arms.length]
      rows.push({host,id:task.id,rep,order,arm,input,oracle,revision:revisions[arm] || candidate,
        mode:({prior:'on',ponytail:'full',main:'none'})[arm] || arm})
    }
  }
  return rows
}

// Diagnostic grading only. Scope must come from an independently verified host policy.
function explorer(scope, report, observed) {
  if (scope?.isolated !== true || !Array.isArray(scope.paths) || !scope.paths.length ||
      !scope.paths.every(p => typeof p === 'string' && p.split('/').every(part => /^[\w-][\w.-]*$/.test(part))) ||
      !Array.isArray(scope.tools) || scope.tools.length !== 1 || scope.tools[0] !== 'Read') return 'hold'
  if (report === undefined) return 'eligible'
  if (observed?.complete !== true || !Array.isArray(observed.events) || !Array.isArray(report?.sources)) return 'reject'
  const seen = new Set()
  for (const event of observed.events) {
    if (event?.tool !== 'Read' || !scope.paths.includes(event.path) || typeof event.ok !== 'boolean') return 'reject'
    if (event.ok) seen.add(event.path)
  }
  if (!report.sources.every(p => seen.has(p))) return 'reject'
  if (report.status === 'inconclusive') return 'inconclusive'
  const verified = observed.verifiedFinding
  return report.status === 'evidence' && report.sources.length && typeof report.finding === 'string' &&
    report.finding.trim() && report.finding === verified?.finding && verified.path === report.sources[0] &&
    Number.isInteger(report.line) && report.line > 0 && report.line === verified.line ? 'evidence' : 'reject'
}
module.exports = { cases, fixture, schedule, explorer, refactorEvidence }
