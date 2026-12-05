'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const tmpdir = require('./tmpdir')
const state = require('../bin/devflow-state')

const branch = 'feat/7-example'
const layoutQuery = 'rev-parse --path-format=absolute --git-dir --git-common-dir'
const block = '- 단계: verify\n- 브랜치/PR: feat/7-example'
const replacement = `## 현재 상태\n${block}`
const ok = stdout => ({ code: 0, stdout, stderr: '' })
const ledgerPath = (root, n = 7) => path.join(root, '.work', 'devflow', `i${n}`, 'ledger.json')
const seed = (root, bytes, n) => {
  const file = ledgerPath(root, n)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, bytes)
  return file
}

function fixture({ body = '', linked = false } = {}) {
  const base = tmpdir('devflow-correctness-')
  const main = path.join(base, 'main')
  const root = linked ? path.join(base, 'linked') : main
  const common = path.join(main, '.git')
  const own = linked ? path.join(common, 'worktrees', 'linked') : common
  fs.mkdirSync(root, { recursive: true })
  fs.writeFileSync(path.join(root, '.devflow.json'), '{}')
  fs.mkdirSync(own, { recursive: true })
  if (linked) {
    fs.writeFileSync(path.join(root, '.git'), `gitdir: ${own}\n`)
    fs.writeFileSync(path.join(own, 'gitdir'), `${path.join(root, '.git')}\n`)
  }
  const issue = { number: 7, title: 'Example', state: 'OPEN', url: 'https://github.com/o/r/issues/7', body, authorAssociation: 'OWNER' }
  const calls = []
  const env = {
    calls, vars: { DEVFLOW_SESSION_ID: 'example' }, layout: ok(`${own}\n${common}\n`),
    run(cmd, args, opts = {}) {
      calls.push({ cmd, args, input: opts.input })
      if (cmd === 'git') {
        const query = args.join(' ')
        if (query === layoutQuery) return this.layout
        if (query === `rev-parse --show-toplevel ${layoutQuery.slice('rev-parse '.length)}`) {
          return this.layout.code === 0 ? ok(`${root}\n${this.layout.stdout}`) : this.layout
        }
        const values = {
          'rev-parse --show-toplevel': root,
          'branch --show-current': branch,
          'rev-parse --short HEAD': 'abc1234',
          'remote get-url origin': 'https://github.com/o/r.git',
        }
        assert.ok(Object.hasOwn(values, query), `unexpected Git query ${query}`)
        return ok(values[query])
      }
      assert.equal(cmd, 'gh')
      if (args[0] === 'api') return ok(JSON.stringify({ data: { repository: { issue } } }))
      assert.deepEqual(args.slice(0, 3), ['issue', 'edit', '7'])
      issue.body = opts.input
      return ok('')
    },
  }
  return { root, main, env, run: (argv, input = '') => state.main(argv, () => input, env, root) }
}

test('state edits the visible state section and preserves the body on both sides', () => {
  const before = '## 문제\r\n```md\r\n## 현재 상태\r\n- fenced example\r\n```\r\n\r\n' +
    '<!--\r\n## 현재 상태\r\n- hidden example\r\n-->\r\n\r\n'
  const after = '## 부록\r\n본문  \r\n\r\n'
  const existing = '## 현재 상태\r\n- old state\r\n\r\n~~~md\r\n## Example heading\r\n~~~\r\n' +
    '<!--\r\n## Hidden heading\r\n-->\r\n\r\n- still old state\r\n\r\n'
  const { env, run } = fixture({ body: before + existing + after })
  assert.equal(run(['state', '7'], replacement).code, 0)
  const service = env.calls.filter(call => call.cmd === 'gh')
  assert.deepEqual(service.map(call => call.args[0]), ['api', 'api', 'issue', 'api'])
  assert.equal(service[2].input, before + replacement + '\n\n' + after)
})

test('state appends a new section when the only matching headings are examples', () => {
  const body = '## 문제\n~~~\n## 현재 상태\n~~~\n<!--\n## 현재 상태\n-->  \r\n'
  const { env, run } = fixture({ body })
  assert.equal(run(['state', '7'], replacement).code, 0)
  assert.equal(env.calls.find(call => call.args[0] === 'issue').input, `${body}\n${replacement}\n`)
})

for (const [name, before, title, footer] of [
  ['an indented fence', ' ```md\n## 현재 상태\n- fenced example\n ```\n\n', '## 현재 상태', '  ## Footer'],
  ['an indented comment', '   <!--\n## 현재 상태\n- hidden example\n   -->\n\n', '  ##\t현재 상태 ##', '##\tFooter'],
  ['a Unicode separator in prose', 'Prose\u2028## 현재 상태\n\n', '## 현재 상태', '##'],
  ['an H1 section boundary', '## Intent\n\n', '## 현재 상태', '# Appendix'],
]) {
  test(`state preserves ${name} and the following heading`, () => {
    const after = `${footer}\nFooter content.  \n`
    const { env, run } = fixture({ body: `${before}${title}\n- old state\n\n${after}` })
    assert.equal(run(['state', '7'], replacement).code, 0)
    assert.equal(env.calls.find(call => call.args[0] === 'issue').input, `${before}${replacement}\n\n${after}`)
  })
}

test('state refuses to edit a body with an unclosed fence or comment', () => {
  for (const body of ['~~~\n## 현재 상태\n- fenced example\n', '  <!--\n## 현재 상태\n',
    `${replacement}\n\n## Appendix\n   \x60\x60\x60md\nexample\n`]) {
    const { env, run } = fixture({ body })
    const result = run(['state', '7'], replacement)
    assert.equal(result.code, 1)
    assert.match(result.out, /unclosed code fence or HTML comment/)
    assert.deepEqual(env.calls.filter(call => call.cmd === 'gh').map(call => call.args[0]), ['api'])
  }
  const { env, run } = fixture({ body: replacement })
  const result = run(['state', '7'], `${replacement}\n   \x60\x60\x60md\nexample\n`)
  assert.equal(result.code, 1)
  assert.match(result.out, /supplied state block has an unclosed code fence/)
  assert.equal(env.calls.some(call => call.cmd === 'gh'), false)
})

test('state refuses an ambiguous Setext boundary without editing the Issue', () => {
  for (const underline of ['--------', '========']) {
    const body = `${replacement}\r\n\r\nAppendix\r\n${underline}\r\n- preserve this appendix\r\n`
    const { env, run } = fixture({ body })
    const result = run(['state', '7'], replacement)
    assert.equal(result.code, 1)
    assert.match(result.out, /ambiguous Setext boundary/)
    assert.deepEqual(env.calls.filter(call => call.cmd === 'gh').map(call => call.args[0]), ['api'])
  }
})

test('the card finds the state heading before removing comments from its display', () => {
  const example = `<!-- hidden -->## 현재 상태\n- 단계: example\n- 브랜치/PR: ${branch}\n`
  const { run } = fixture({ body: `${example}\n${replacement}\n` })
  const result = run(['card'])
  assert.match(result.out, /- 단계: verify/)
  assert.doesNotMatch(result.out, /- 단계: example/)
})

test('Git layout errors stop writes before they can use a linked worktree as a separate store', () => {
  const { root, main, env, run } = fixture({ linked: true })
  const original = seed(main, '{"stage":"plan"}\n')
  assert.equal(run(['ledger-update', '7'], '{"stage":"build"}').code, 0)
  const verified = fs.readFileSync(original, 'utf8')
  assert.equal(JSON.parse(verified).stage, 'build')
  assert.equal(fs.existsSync(path.join(root, '.work')), false)
  for (const failed of [{ code: 'EIO', stdout: env.layout.stdout, stderr: 'private detail' }, ok(main)]) {
    env.layout = failed
    env.calls.length = 0
    for (const [argv, input] of [
      [['ledger-update', '7'], '{"stage":"verify"}'],
      [['note', '7'], 'example'],
      [['mode', '7', 'autonomous'], 'example'],
      [['running', '7', 'add', 'example'], ''],
      [['release', '7'], ''],
      [['state', '7'], replacement],
      [['remark', '7'], 'Example remark'],
      [['create', '--title', 'Example'], 'Example'],
      [['sub-issue', 'add', '7', '8'], ''],
    ]) {
      const result = run(argv, input)
      assert.equal(result.code, 1, argv[0])
      assert.match(result.out, /Git metadata lookup failed/)
      assert.doesNotMatch(result.out, /private detail/)
    }
    assert.equal(env.calls.some(call => call.cmd === 'gh'), false)
    assert.equal(fs.existsSync(path.join(root, '.work')), false)
    assert.equal(fs.readFileSync(original, 'utf8'), verified)
  }
})

test('a present non-object ledger is rejected by reads and preserved by writes', () => {
  const { root, env, run } = fixture()
  assert.equal(run(['ledger']).out, 'null')
  for (const content of ['null', 'true', '4', '"example"', '[]', '[1]']) {
    const bytes = `${content}\r\n`
    const ledger = seed(root, bytes)
    assert.throws(() => run(['ledger', '7']), /ledger is not a JSON object/)
    assert.throws(() => run(['ledger-update', '7'], '{"stage":"build"}'), /ledger is not a JSON object/)
    assert.match(run(['state', '7'], replacement).out, /ledger cannot be read/)
    assert.equal(env.calls.some(call => call.cmd === 'gh'), false)
    assert.equal(fs.readFileSync(ledger, 'utf8'), bytes)
    assert.deepEqual(fs.readdirSync(path.dirname(ledger)), ['ledger.json'])
  }
  fs.rmSync(path.dirname(ledgerPath(root)), { recursive: true })
  fs.writeFileSync(path.dirname(ledgerPath(root)), 'not an Issue folder')
  assert.throws(() => state.readLedger(root, 7), /ENOTDIR|ledger folder is not a plain folder/)
})

test('ledger refuses an Issue folder linked to an existing ledger', () => {
  const { root, run } = fixture({ body: replacement })
  const outside = tmpdir('devflow-ledger-outside-')
  const ledger = seed(outside, '{"stage":"plan"}\r\n')
  const bytes = fs.readFileSync(ledger)
  const issue = path.dirname(ledgerPath(root))
  fs.mkdirSync(path.dirname(issue), { recursive: true })
  fs.symlinkSync(path.dirname(ledger), issue, process.platform === 'win32' ? 'junction' : 'dir')
  assert.throws(() => run(['ledger', '7']), /ledger folder is not a plain folder/)
  assert.match(run(['card']).out, /Ledger: not read/)
  assert.equal(run(['ledger-update', '7'], '{"stage":"build"}').code, 1)
  assert.deepEqual(fs.readFileSync(ledger), bytes)
  assert.deepEqual(fs.readdirSync(path.dirname(ledger)), ['ledger.json'])
})

test('ledger commands validate supplied Issue arguments before consulting a repository or stdin', () => {
  const { root, env, run } = fixture()
  const bytes = '{"stage":"plan"}\n'
  const original = seed(root, bytes)
  for (const cmd of ['ledger', 'ledger-update']) {
    for (const args of [['nonsense'], [''], ['0'], ['-7'], ['+7'], ['07'], ['7.0'], [' 7'], ['7e0'],
      ['9007199254740992'], ['7', '8']]) {
      const result = state.main([cmd, ...args], () => assert.fail('input was read'), env, root)
      assert.equal(result.code, 2, `${cmd} ${JSON.stringify(args)}`)
      assert.match(result.out, /^usage:/)
    }
  }
  assert.equal(env.calls.length, 0)
  assert.equal(fs.readFileSync(original, 'utf8'), bytes)
  assert.deepEqual(fs.readdirSync(path.dirname(original)), ['ledger.json'])
  assert.equal(run(['ledger-update'], '{"stage":"build"}').code, 0)
  assert.equal(JSON.parse(run(['ledger', '7']).out).stage, 'build')
  seed(root, '{"stage":"verify"}', Number.MAX_SAFE_INTEGER)
  assert.equal(JSON.parse(run(['ledger', String(Number.MAX_SAFE_INTEGER)]).out).stage, 'verify')
})

test('every Issue command refuses a non-canonical number before reading stdin or calling out (#293)', () => {
  const { root, env } = fixture()
  const bad = ['007', '0', '+7', '7.0', ' 7', '7e0', '9007199254740992']
  const shapes = [n => ['read', n], n => ['state', n], n => ['comment', n], n => ['remark', n], n => ['check', n, '1'], n => ['check', '7', n],
    n => ['intent', n], n => ['close', n], n => ['reopen', n], n => ['note', n], n => ['running', n, 'add', 'x'], n => ['mode', n, 'interactive'],
    n => ['release', n]]
  for (const shape of shapes) for (const n of bad) {
    const args = shape(n)
    const result = state.main(args, () => assert.fail('input was read'), env, root)
    assert.equal(result.code, 2, JSON.stringify(args))
    assert.match(result.out, /^usage:/)
  }
  assert.equal(state.main(['read', '7', '8'], () => assert.fail('input was read'), env, root).code, 2)
  assert.equal(env.calls.length, 0)
})
