'use strict'
// The pull request gate skills/devflow/scripts/devflow-gate.cjs (docs/specs/checks.md, Gate). One bare repository made by
// git fast-import holds a base commit and a branch per input. The gate reads only Git objects, so the cases run side by
// side on it, and links, submodules and names that differ in case need no support from the file system. The gate runs
// from a copy of the two scripts alone, as a project's CI would hold them.
const test = require('node:test')
const { describe, before } = test
const assert = require('node:assert/strict')
const fs = require('fs')
const path = require('path')
const { spawn } = require('child_process')
const tmpdir = require('./tmpdir')
const check = require('../skills/devflow/scripts/devflow-check.cjs')

const GITC = ['-c', 'init.defaultBranch=main', '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=', '-c', 'core.ignorecase=false',
  '-c', 'user.name=t', '-c', 'user.email=t@example.invalid']
const CONTRACT = '# Contract: example\n\nShip it.\n'
const INTENT = '# Intent: example\n\nShip it.\n'
const PLAN = '# Plan: example\n\nDo it.\n'
// A byte order mark, a comment after a path, CRLF, tabs around a path, a comment line and a composed letter.
const RISK = '\ufeffsecure # trailing comment\r\n\tscripts/verify.sh\t\r\n# comment\r\ncaf\u00e9\r\n'
const LIST = 'docs/risk-paths.txt'

const run = (file, args, options, input) => new Promise((resolve, reject) => {
  const child = spawn(file, args, { ...options, windowsHide: true })
  let stdout = '', stderr = ''
  child.stdout.setEncoding('utf8').on('data', d => { stdout += d })
  child.stderr.setEncoding('utf8').on('data', d => { stderr += d })
  child.on('error', reject).on('close', status => resolve({ status, out: stdout + stderr }))
  child.stdin.end(input)
})
const git = async (cwd, args, input) => {
  const r = await run('git', [...GITC, ...args], { cwd }, input)
  assert.equal(r.status, 0, 'git ' + args.join(' ') + ': ' + r.out)
  return r.out
}

// The documents with the record the owner's approval of them writes.
function approved(documents) {
  const dir = tmpdir('dfgate-record-')
  for (const [name, text] of Object.entries(documents)) fs.writeFileSync(path.join(dir, name), text)
  const digest = /[0-9a-f]{64}/.exec(check.main(['approval', '.'], dir).out)[0]
  assert.equal(check.main(['approve', '.', digest, '--by', 'owner'], dir).code, 0)
  return { ...documents, 'approval.json': fs.readFileSync(path.join(dir, 'approval.json'), 'utf8') }
}
const at = (folder, files) => Object.fromEntries(Object.entries(files).map(([name, value]) => [folder + '/' + name, value]))
const change = (id, files) => at('docs/changes/' + id, files)

// One commit of a fast-import stream: a value is a file's text or bytes, [mode, text or object] or null to delete the path.
function commit(branch, files, from) {
  const out = ['commit refs/heads/' + branch + '\ncommitter t <t@example.invalid> 0 +0000\ndata 0\n' + (from ? 'from refs/heads/' + from + '\n' : '')]
  for (const [file, value] of Object.entries(files)) {
    if (value === null) { out.push('D ' + file + '\n'); continue }
    const [mode, text] = Array.isArray(value) ? value : ['100644', value]
    if (mode === '160000') out.push('M 160000 ' + text + ' ' + file + '\n')
    else out.push('M ' + mode + ' inline ' + file + '\ndata ' + Buffer.byteLength(text) + '\n', text, '\n')
  }
  return Buffer.concat(out.map(part => Buffer.from(part)))
}

let repo, gateScript, stream, heads = 0
const code = { 'src/a.js': 'changed\n' }
const risky = { 'secure/a.js': 'changed\n' }
const link = target => ['120000', target]

// Every input is a branch from a base, written in one stream before the first case runs.
const inputs = {}
function input(name, files, from = 'main') {
  inputs[name] = { branch: 'h' + heads, from }
  stream.push(commit('h' + heads++, files, from))
}

async function gate(name, id, env = {}) {
  const { branch, from } = inputs[name]
  const body = id === undefined ? 'Summary\n\nRefs #1\n' : 'Summary\n\nRefs #1\nChange: ' + id + '\n'
  return run(process.execPath, [gateScript, from, branch], { cwd: repo, env: { ...process.env, PR_BODY: body, ...env } })
}
async function passes(name, id, pattern) {
  const r = await gate(name, id)
  assert.equal(r.status, 0, name + ': ' + r.out)
  assert.match(r.out, pattern, name)
}
async function fails(name, id, pattern, status = 1) {
  const r = await gate(name, id)
  assert.equal(r.status, status, name + ': ' + r.out)
  assert.match(r.out, pattern, name)
}

function fixtures() {
  const done = approved({ 'contract.md': CONTRACT })
  const older = approved({ 'intent.md': INTENT, 'plan.md': PLAN })
  stream = [commit('main', {
    [LIST]: RISK, 'secure/a.js': 'a\n', 'secure/b.js': 'b\n', 'scripts/verify.sh': 'v\n', 'src/a.js': 'a\n',
    ...change('done', done), ...change('multi', { ...done, open: '' }), ...change('older', older),
    ...at('docs/archive/2026-12-01-gone', older), ...at('docs/archive/i1-x', older), 'docs/archive/2026-12-23-file': 'x\n',
  })]
  stream.push(commit('nolist', { [LIST]: null }, 'main'), commit('badlist', { [LIST]: 'secure/*\n' }, 'main'))

  const fresh = change('new', approved({ 'contract.md': CONTRACT + 'New.\n' }))
  input('ordinary', { ...code, 'secure-not/a.js': 'x\n', 'scripts/verify.sh.bak': 'x\n', 'docs/archive/README.md': 'x\n', 'evals/tree/docs/changes/x/intent.md': INTENT })
  // More than 1 MiB of paths: a cut Git output must not read as a short diff.
  input('wide', { ...Object.fromEntries(Array.from({ length: 6000 }, (_, i) => [('d'.repeat(60) + '/').repeat(3) + i, 'x\n'])), 'secure/z.js': 'x\n' })
  input('archive link fixed', { ...code, 'docs/archive/2026-12-01-gone/plan.md': PLAN + 'link\n', 'docs/archive/i1-x/plan.md': PLAN + 'link\n' })

  input('edited', risky)
  input('renamed', { 'secure/a.js': null, 'src/moved.js': 'a\n' })
  input('moved in', { 'src/a.js': null, 'secure/c.js': 'a\n' })
  input('deleted', { 'secure/b.js': null })
  input('cased', { 'SECURE/new.js': 'x\n' })
  input('kelvin', { 'docs/ris\u212a-paths.txt': 'x\n' }, 'nolist')
  const variant = 'Docs/RIS\u212a-Paths.txt'
  stream.push(commit('variant', { [LIST]: null, [variant]: RISK }, 'main'),
    commit('collision', { [variant]: RISK }, 'main'))
  input('variant base', risky, 'variant')
  input('variant ordinary', code, 'variant')
  input('variant renamed', { [LIST]: null, [variant]: RISK })
  input('variant malformed', { [LIST]: null, [variant]: 'secure/*\n' })
  input('variant link', { [LIST]: null, [variant]: link('risk') })
  input('collision head', { 'docs/Risk-Paths.txt': RISK })
  input('collision base', code, 'collision')
  input('decomposed', { 'cafe\u0301/a.js': 'x\n' })
  input('linked', { 'scripts/verify.sh': link('../src/a.js') })
  input('list edited', { [LIST]: RISK + 'src\n' })
  input('entry dropped', { ...risky, [LIST]: 'scripts/verify.sh\n' })
  input('listed in no list', risky, 'nolist')
  input('list added', { [LIST]: RISK }, 'nolist')

  const bad = { wildcard: 'secure/*', backslash: 'secure\\a.js', rooted: '/secure', trailing: 'secure/', dot: 'secure/./a.js', parent: 'secure/../src', utf16: 's\0e\0c\0', question: 'secure/?', bracket: 'secure/[a', closing: 'secure/a]', tab: 'secure/a\tb', c1: 'secure\u0090x', separator: 'secure\u2028x' }
  for (const [name, line] of Object.entries(bad)) input(name, { [LIST]: RISK + line + '\n' })
  input('cr only', { [LIST]: '# risky\rsecure\r' })
  input('not utf8', { [LIST]: Buffer.concat([Buffer.from(RISK + 'secure-'), Buffer.from([0xff, 0x0a])]) })
  input('list is a link', { [LIST]: link('risk') })
  input('broken base', code, 'badlist')

  input('new', { ...fresh, ...risky, 'docs/archive/2026-12-01-gone/plan.md': PLAN + 'link\n' })
  input('new, archived', { ...at('docs/archive/2026-12-23-new', approved({ 'contract.md': CONTRACT + 'New.\n' })), ...risky })
  input('new older', { ...change('fresh', approved({ 'intent.md': INTENT + 'Fresh.\n', 'plan.md': PLAN })), ...risky })
  input('older on base', risky)
  input('older, archived', { ...at('docs/archive/2026-12-23-older', older), 'docs/changes/older/intent.md': null, 'docs/changes/older/plan.md': null, 'docs/changes/older/approval.json': null, ...risky })
  input('open', risky)
  input('changed', { ...change('done', approved({ 'contract.md': CONTRACT + 'More.\n' })), ...risky })
  input('unapproved', { ...change('draft', { 'contract.md': CONTRACT }), ...risky })

  input('finished', risky)
  input('line endings', { ...change('done', { 'contract.md': CONTRACT.split('\n').join('\r\n') }), ...risky })
  const move = (from, to, files) => ({ ...at(to, files), ...Object.fromEntries(Object.keys(files).map(name => [from + '/' + name, null])) })
  input('finished, archived', { ...move('docs/changes/done', 'docs/archive/2026-12-23-done', done), ...risky })
  input('contract removed', { ...change('done', { ...older, 'contract.md': null }), ...risky })
  input('opened', change('done', { open: '' }))
  input('archived', risky)
  input('archived, moved back', { ...move('docs/archive/2026-12-01-gone', 'docs/changes/gone', older), ...risky })

  input('draft', change('draft', { 'contract.md': CONTRACT }))
  input('draft, archived', { ...move('docs/changes/older', 'docs/archive/2026-12-23-older', older), 'docs/archive/2026-12-23-older/plan.md': PLAN + 'Ended.\n' })
  input('no line, archived', { ...at('docs/archive/2026-12-23-y', { 'contract.md': CONTRACT }), ...code })
  input('file to folder', { ...at('docs/archive/2026-12-23-file', { 'contract.md': CONTRACT }), ...code })
  input('second folder', { ...fresh, ...change('other', { 'contract.md': CONTRACT }) })
  input('second folder, archived', { ...fresh, ...at('docs/archive/2026-12-23-other', { 'contract.md': CONTRACT }), ...risky })
  input('two folders', { ...fresh, ...at('docs/archive/2026-12-23-new', approved({ 'contract.md': CONTRACT + 'New.\n' })), ...risky })
  input('record is a link', { ...fresh, 'docs/changes/new/approval.json': link('../done/approval.json'), ...risky })
  input('two spellings', { ...fresh, 'docs/changes/new/Contract.md': CONTRACT, ...risky })
  input('long s', { ...fresh, 'docs/changes/new/\u017fpec.md': 'x\n', ...risky })
  input('folder root link', { 'docs/changes': link('archive') })
  input('folder link', { 'docs/changes/x': link('done') })
  input('folder link, cased', { 'Docs/changes/x': link('done') })
  input('folder submodule', { 'docs/archive/2026-12-23-x': ['160000', '1'.repeat(40)] })
  input('folder name', { ...at('docs/Changes/x', { 'contract.md': CONTRACT }), ...code })
  input('folder date', { ...at('docs/archive/x', { 'contract.md': CONTRACT }), ...code })
}

describe('devflow-gate', { concurrency: 8 }, () => {
  before(async () => {
    const copy = tmpdir('a copy ')
    for (const name of ['devflow-gate.cjs', 'devflow-check.cjs']) fs.copyFileSync(path.join(__dirname, '..', 'skills', 'devflow', 'scripts', name), path.join(copy, name))
    gateScript = path.join(copy, 'devflow-gate.cjs')
    repo = fs.realpathSync.native(tmpdir('dfgate-'))
    fixtures()
    await git(repo, ['init', '-q', '--bare'])
    await git(repo, ['fast-import', '--quiet'], Buffer.concat(stream))
  })

  test('an ordinary change passes without a Change line: beside names that only start like a listed one, or editing an old archive', () =>
    Promise.all(['ordinary', 'archive link fixed'].map(name => passes(name, undefined, /no approval record is needed/))))

  test('a listed path fails without a Change line: edited, renamed away or in, deleted, in another case or Unicode form, a link, the list itself', async () => {
    for (const [name, file] of [['edited', 'secure/a.js'], ['renamed', 'secure/a.js'], ['moved in', 'secure/c.js'], ['deleted', 'secure/b.js'],
      ['cased', 'SECURE/new.js'], ['linked', 'scripts/verify.sh'], ['list edited', LIST],
      ['kelvin', 'docs/ris\u212a-paths.txt'], ['decomposed', 'cafe\u0301/a.js'], ['wide', 'secure/z.js']]) {
      await fails(name, undefined, new RegExp('^a path listed in .*: "' + file.replaceAll('.', '\\.') + '"$', 'm'))
    }
  })

  test('a unique folded list is read on both sides and ambiguous lists stop the gate', async () => {
    await fails('variant base', undefined, /"secure\/a\.js"/)
    await passes('variant ordinary', undefined, /no approval record is needed/)
    await fails('variant renamed', undefined, /"docs\/risk-paths\.txt"/)
    await passes('variant renamed', 'multi', /build: ready/)
    await fails('variant malformed', 'multi', /not a plain path .* of the head/)
    await fails('variant link', 'multi', /of the head is not a plain file/)
    for (const side of ['base', 'head']) await fails('collision ' + side, 'multi', new RegExp('multiple .*risk-paths.* on the ' + side))
  })

  test('the list of the base decides, and a base without a list lists only the list', async () => {
    await fails('entry dropped', undefined, /"docs\/risk-paths\.txt", "secure\/a\.js"/)
    await passes('listed in no list', undefined, /no approval record is needed/)
    await fails('list added', undefined, /^a path listed in .*: "docs\/risk-paths\.txt"$/m)
  })

  test('a list of the head or of the base that is not plain paths in a plain file fails', async () => {
    for (const name of ['wildcard', 'backslash', 'rooted', 'trailing', 'dot', 'parent', 'utf16', 'question', 'bracket', 'closing', 'tab', 'c1', 'separator', 'cr only', 'not utf8']) await fails(name, 'multi', /^not a plain path in docs\/risk-paths\.txt of the head: /)
    await fails('list is a link', 'multi', /of the head is not a plain file/)
    await fails('broken base', undefined, /^not a plain path in docs\/risk-paths\.txt of the base: "secure\/\*"$/m)
  })

  test('an approved change passes while unfinished: new, older style, open on the base or with a changed contract', async () => {
    for (const [name, id] of [['new', 'new'], ['new, archived', 'new'], ['new older', 'fresh'], ['older on base', 'older'], ['older, archived', 'older'], ['open', 'multi'], ['changed', 'done']]) {
      await passes(name, id, /^build: ready\nthe folder docs\/(?:changes\/|archive\/2026-12-23-)[a-z]+ is ready to build$/m)
    }
  })

  test('a change without an approval fails with the helper lines', () =>
    fails('unapproved', 'draft', /^approval: missing [0-9a-f]{64}\nbuild: hold\n.*not ready to build$/m))

  test('a finished change approves nothing: unchanged, other line endings, moved to the archive or without its contract', async () => {
    for (const name of ['finished', 'line endings', 'finished, archived']) await fails(name, 'done', /change done is finished/)
    await fails('contract removed', 'done', /contract\.md of change done is removed/)
  })

  test('open added to a finished change fails, also when only documents move', () =>
    fails('opened', 'done', /open is added to the finished change done/))

  test('an archived change approves nothing, also when moved back', async () => {
    for (const name of ['archived', 'archived, moved back']) await fails(name, 'gone', /change gone is archived on the base/)
  })

  test('only the documents of the named change need no approval, and the Change line names every touched folder', async () => {
    await passes('draft', 'draft', /only the documents of change draft move/)
    await passes('draft, archived', 'older', /only the documents of change older move/)
    await fails('draft', undefined, /^no Change line .*"docs\/changes\/draft"/m)
    await fails('no line, archived', undefined, /^no Change line .*"docs\/archive\/2026-12-23-y"/m)
    await fails('file to folder', undefined, /^no Change line .*"docs\/archive\/2026-12-23-file"/m)
    await fails('second folder', 'new', /also touches: "docs\/changes\/other"/)
    await fails('second folder, archived', 'new', /also touches: "docs\/archive\/2026-12-23-other"/)
    await fails('ordinary', 'nope', /needs exactly one folder, found none/)
    await fails('two folders', 'new', /needs exactly one folder, found docs\/archive\/2026-12-23-new, docs\/changes\/new/)
  })

  test('an indented or bulleted line is no Change line; two lines and an id that is no slug fail before any path is built', async () => {
    for (const body of [' Change: multi\n', '- Change: multi\n']) {
      const r = await gate('edited', undefined, { PR_BODY: body })
      assert.equal(r.status, 1, JSON.stringify(body) + r.out)
      assert.match(r.out, /^a path listed in /, JSON.stringify(body))
    }
    await fails('ordinary', 'multi\nChange: done', /more than one Change line/)
    await fails('ordinary', '../done', /not a lowercase kebab slug/)
  })

  test('a link or a submodule in place of a change folder, and a folder name in another spelling, fail', async () => {
    for (const name of ['folder link', 'folder link, cased', 'folder submodule', 'folder root link']) await fails(name, 'multi', /a link or a submodule stands in place/)
    await fails('folder name', undefined, /^not docs\/changes\/<slug> .*"docs\/Changes\/x"/m)
    await fails('folder date', 'x', /^not docs\/changes\/<slug> .*"docs\/archive\/x"/m)
  })

  test('a bound file that is a link, or has a second spelling, is never approved', async () => {
    await fails('record is a link', 'new', /"docs\/changes\/new\/approval\.json" is not a plain file/)
    for (const name of ['two spellings', 'long s']) await fails(name, 'new', /differs from a bound name in case/)
  })

  test('a Git error and a wrong call exit 2, never a pass', async () => {
    for (const args of [['nosuchref', 'main'], ['main', 'nosuchref']]) {
      const r = await run(process.execPath, [gateScript, ...args], { cwd: repo })
      assert.equal(r.status, 2, r.out)
      assert.match(r.out, /^git rev-parse .* failed: /, args.join())
    }
    assert.equal((await run(process.execPath, [gateScript, 'main'], { cwd: repo })).status, 2)
  })

  // What only a checkout has: a subfolder to run from, its settings, a .gitmodules and, on Windows, a program in it.
  test('on a merge commit, settings and files of the checkout hide no listed path', async () => {
    const root = fs.realpathSync.native(tmpdir('dfgate-checkout-'))
    await git(root, ['clone', '-q', repo, '.'])
    await git(root, ['switch', '-q', '-c', 'work'])
    const modules = path.join(root, '.gitmodules')
    fs.writeFileSync(modules, '[submodule "s"]\n\tpath = secure/dep\n\turl = ./s\n\tignore = all\n')
    await git(root, ['add', '.gitmodules'])
    await git(root, ['update-index', '--add', '--cacheinfo', '160000,' + '1'.repeat(40) + ',secure/dep'])
    await git(root, ['commit', '-qm', 'submodule'])
    await git(root, ['switch', '-q', 'main'])
    await git(root, ['merge', '-q', '--no-ff', '--no-edit', 'work'])
    await git(root, ['config', 'diff.relative', 'true'])
    const sub = path.join(root, 'src')
    if (process.platform === 'win32') fs.copyFileSync(process.execPath, path.join(sub, 'git.exe'))
    const env = { ...process.env }
    delete env.NoDefaultCurrentDirectoryInExePath
    const gateFrom = body => run(process.execPath, [gateScript, 'HEAD^1', 'HEAD'], { cwd: sub, env: { ...env, PR_BODY: body } })
    const r = await gateFrom('')
    assert.equal(r.status, 1, r.out)
    assert.match(r.out, /^a path listed in .*: "secure\/dep"$/m)
    const named = await gateFrom('Change: multi\n')
    assert.equal(named.status, 0, named.out)
  })

  test('the change-approval workflow runs the base copy of the gate, again on an edited body, with a read-only token and no expression in a script', () => {
    const read = name => fs.readFileSync(path.join(__dirname, '..', '.github', 'workflows', name), 'utf8').replace(/\r\n/g, '\n')
    const yml = read('change-approval.yml')
    assert.match(yml, /^on:\n  pull_request:\n    branches: \[main\]\n    types: \[opened, synchronize, reopened, edited\]\n/m)
    assert.match(yml, /^permissions:\n  contents: read\njobs:\n  change-approval:\n/m)
    assert.equal(yml.match(/permissions:/g).length, 1)
    assert.match(yml, /^  group: \$\{\{ github\.workflow \}\}-\$\{\{ github\.ref \}\}\n  cancel-in-progress: true$/m)
    assert.match(yml, /^          for name in devflow-gate\.cjs devflow-check\.cjs; do\n            git show "HEAD\^1:skills\/devflow\/scripts\/\$name" > "\$RUNNER_TEMP\/\$name"\n          done$/m)
    assert.match(yml, /^          PR_TITLE: \$\{\{ github\.event\.pull_request\.title \}\}\n          PR_BODY: \$\{\{ github\.event\.pull_request\.body \}\}\n        run: \|$/m)
    assert.ok(yml.includes('git show HEAD^1:tests/closing-keywords.cjs > "$RUNNER_TEMP/closing-keywords.cjs"'))
    assert.ok(yml.endsWith(`        run: |
          status=0
          node "$RUNNER_TEMP/devflow-gate.cjs" HEAD^1 HEAD || status=$?
          node "$RUNNER_TEMP/closing-keywords.cjs" 'HEAD^1..HEAD^2' || status=$?
          exit "$status"
`))
    assert.match(yml, /persist-credentials: false/)
    assert.match(yml, /fetch-depth: 0\n/, 'check all commits in the PR range')
    assert.doesNotMatch(yml, /write|TOKEN|github\.token|secrets\./)
    assert.equal(yml.match(/\$\{\{/g).length, 4, 'only the concurrency group and PR text use expressions')
    assert.doesNotMatch(read('test.yml'), /change-approval|closing-keywords|\bedited\b/)
  })
})
