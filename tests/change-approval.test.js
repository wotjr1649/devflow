'use strict'
// The change-approval merge gate (docs/specs/repository.md, #541): tests/change-approval.cjs runs on a pull request's
// merge commit, compares the change folders it touches with its Change line and checks the folder that line names. Each case builds a temporary repository whose task branch is
// merged into main with --no-ff, as GitHub does, so HEAD^1 is the base. No test uses the network or a token.
const test = require('node:test')
const { describe } = test
const assert = require('node:assert/strict')
const fs = require('fs')
const path = require('path')
const { spawn } = require('child_process')
const tmpdir = require('./tmpdir')
const check = require('../skills/devflow/scripts/devflow-check.cjs')

const script = path.join(__dirname, 'change-approval.cjs')
const INTENT = '# Intent: example\n\nShip it.\n'
const PLAN = '# Plan: example\n\nDo it.\n'
const GITC = ['-c', 'init.defaultBranch=main', '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=', '-c', 'user.name=t',
  '-c', 'user.email=t@example.com']
// The cases share nothing, and each mostly waits for Git and the gate, so they run side by side; a result reads as spawnSync's.
const run = (file, args, options, input) => new Promise((resolve, reject) => {
  const child = spawn(file, args, { ...options, windowsHide: true })
  let stdout = '', stderr = ''
  child.stdout.setEncoding('utf8').on('data', d => { stdout += d })
  child.stderr.setEncoding('utf8').on('data', d => { stderr += d })
  child.on('error', reject).on('close', status => resolve({ status, stdout, stderr }))
  child.stdin.end(input)
})
const git = async (cwd, ...args) => {
  const r = await run('git', [...GITC, ...args], { cwd })
  assert.equal(r.status, 0, `git ${args.join(' ')}: ${r.stderr}`)
}
const put = (root, rel, text) => {
  fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true })
  fs.writeFileSync(path.join(root, rel), text)
}
const commit = async (root, message) => { await git(root, 'add', '-A'); await git(root, 'commit', '-qm', message) }
async function repository() {
  const root = fs.realpathSync.native(tmpdir('dfapproval-'))
  await git(root, 'init', '-q')
  put(root, 'README', 'base\n')
  put(root, 'src/a.js', 'a\n')
  return root
}

// A repository on a task branch with the change documents of `id`, one outside file and, when approve is set, the record
// committed with them. The caller edits the branch and then merges it.
async function scenario({ id = 'x', approve = true } = {}) {
  const root = await repository()
  await commit(root, 'base')
  await git(root, 'switch', '-q', '-c', 'change/' + id)
  const rel = 'docs/changes/' + id
  put(root, rel + '/intent.md', INTENT)
  put(root, rel + '/plan.md', PLAN)
  put(root, 'src/a.js', 'changed\n')
  if (approve) {
    const digest = /[0-9a-f]{64}/.exec(check.main(['approval', rel], root).out)[0]
    assert.equal(check.main(['approve', rel, digest, '--by', 'owner'], root).code, 0)
  }
  await commit(root, 'documents and code')
  return { root }
}
// Merges the task branch into main once with a merge commit and runs the gate on it, as CI does.
async function gate(f, body, { id = 'x' } = {}) {
  if (!f.merged) {
    await git(f.root, 'switch', '-q', 'main')
    await git(f.root, 'merge', '-q', '--no-ff', '--no-edit', 'change/' + id)
    f.merged = true
  }
  const env = { ...process.env }
  delete env.PR_BODY
  delete env.GH_TOKEN
  delete env.GITHUB_TOKEN
  if (body !== undefined) env.PR_BODY = body
  const r = await run(process.execPath, [script, 'HEAD^1', 'HEAD'], { cwd: f.root, env })
  return { status: r.status, out: r.stdout + r.stderr }
}
const line = id => 'Summary\n\nRefs #1\nChange: ' + id + '\n'

describe('change-approval gate', { concurrency: 8 }, () => {
  test('an approved active folder passes with the helper output, an approved archived folder passes too', async () => {
    const r = await gate(await scenario(), line('x'))
    assert.equal(r.status, 0, r.out)
    assert.match(r.out, /^build: ready$/m)

    const f = await scenario()
    fs.mkdirSync(path.join(f.root, 'docs', 'archive'))
    await git(f.root, 'mv', 'docs/changes/x', 'docs/archive/2026-12-22-x')
    await commit(f.root, 'archive')
    const archived = await gate(f, line('x'))
    assert.equal(archived.status, 0, archived.out)
    assert.match(archived.out, /docs\/archive\/\d{4}-\d{2}-\d{2}-x is ready/)
  })

  test('a stale design, a missing record, a missing folder and both folders at once fail and say why', async () => {
    const stale = await scenario()
    put(stale.root, 'docs/changes/x/plan.md', PLAN + 'edited after approval\n')
    await commit(stale.root, 'edit')
    const s = await gate(stale, line('x'))
    assert.equal(s.status, 1, s.out)
    assert.match(s.out, /^approval: stale /m)
    assert.match(s.out, /^build: hold$/m)

    const none = await gate(await scenario({ approve: false }), line('x'))
    assert.equal(none.status, 1, none.out)
    assert.match(none.out, /^approval: missing [0-9a-f]{64}$/m)
    assert.doesNotMatch(none.out, /build: ready/)

    const absent = await gate(await branch(() => {}, code), line('nope'), { id: 'work' })
    assert.equal(absent.status, 1, absent.out)
    assert.match(absent.out, /needs exactly one folder, found none/)

    const both = await scenario()
    put(both.root, 'docs/archive/2026-12-01-x/intent.md', INTENT)
    await commit(both.root, 'archived copy')
    const b = await gate(both, line('x'))
    assert.equal(b.status, 1, b.out)
    assert.match(b.out, /needs exactly one folder, found docs\/changes\/x, docs\/archive\/2026-12-01-x/)
  })

  test('two lines and a malformed id fail before any path is built', async () => {
    const two = await gate(await scenario(), line('x') + 'Change: y\n')
    assert.equal(two.status, 1, two.out)
    assert.match(two.out, /more than one Change line/)

    const sluggy = await scenario()
    for (const bad of ['', 'X', 'a_b', 'a b', '-a', 'a-', 'a--b', '../x', 'docs/changes/x', 'x/', 'x;rm', 'x ($(id))']) {
      const r = await gate(sluggy, 'Change: ' + bad + '\n')
      assert.equal(r.status, 1, JSON.stringify(bad) + ': ' + r.out)
      assert.match(r.out, /not a lowercase kebab slug/, JSON.stringify(bad))
    }
  })

  // A repository whose main already holds `x` unapproved, then a branch that edits it with the callback.
  async function onMain(edit) {
    const root = await repository()
    put(root, 'docs/changes/x/intent.md', INTENT)
    await commit(root, 'base')
    await git(root, 'switch', '-q', '-c', 'change/work')
    await edit(root)
    await commit(root, 'work')
    return { root }
  }

  // A repository whose main holds what base() writes, then a branch with what work() does.
  async function branch(base, work) {
    const root = await repository()
    await base(root)
    await commit(root, 'base')
    await git(root, 'switch', '-q', '-c', 'change/work')
    await work(root)
    await commit(root, 'work')
    return { root }
  }
  const draft = (root, rel) => { put(root, rel + '/intent.md', INTENT); put(root, rel + '/plan.md', PLAN) }
  const code = root => put(root, 'src/a.js', 'changed\n')
  const move = async (root, from, to) => { fs.mkdirSync(path.dirname(path.join(root, to)), { recursive: true }); await git(root, 'mv', from, to) }
  const NO_LINE = 'Summary\n\nRefs #1\n'
  async function unnamed(f, body, folder, message) {
    const r = await gate(f, body, { id: 'work' })
    assert.equal(r.status, 1, message + ': ' + r.out)
    assert.ok(r.out.includes(JSON.stringify(folder)), message + ' names ' + folder + ': ' + r.out)
    assert.doesNotMatch(r.out, /build: ready/, message)
  }

  test('a change folder without a valid Change line fails and is named, also when it is archived in the same pull request', async () => {
    const active = await branch(() => {}, root => { draft(root, 'docs/changes/x'); code(root) })
    for (const body of [undefined, NO_LINE, ' Change: x\n', '- Change: x\n', '**Change:** x\n', 'change: x\n', 'Change：x\n']) {
      await unnamed(active, body, 'docs/changes/x', JSON.stringify(body))
    }
    await unnamed(await branch(() => {}, root => { draft(root, 'docs/archive/2026-12-22-x'); code(root) }), NO_LINE, 'docs/archive/2026-12-22-x', 'created and archived')
    await unnamed(await branch(() => {}, root => draft(root, 'docs/changes/x')), NO_LINE, 'docs/changes/x', 'a draft')
    await unnamed(await branch(root => draft(root, 'docs/changes/x'), root => move(root, 'docs/changes/x', 'docs/archive/2026-12-22-x')), NO_LINE,
      'docs/archive/2026-12-22-x', 'an abandoned change')
    await unnamed(await branch(root => draft(root, 'docs/changes/x'), root => git(root, 'rm', '-rq', 'docs/changes/x')), NO_LINE, 'docs/changes/x', 'a deletion')
    await unnamed(await branch(root => draft(root, 'docs/archive/2026-12-01-x'), root => move(root, 'docs/archive/2026-12-01-x', 'docs/archive/2026-12-22-x')),
      NO_LINE, 'docs/archive/2026-12-22-x', 'a new archive date')
    // A file of the base does not make a folder of the same name archived.
    await unnamed(await branch(root => put(root, 'docs/archive/2026-12-22-x', 'file\n'), async root => { await git(root, 'rm', '-q', 'docs/archive/2026-12-22-x'); draft(root, 'docs/archive/2026-12-22-x') }),
      NO_LINE, 'docs/archive/2026-12-22-x', 'a file replaced by a folder')
  })

  test('a touched folder with a malformed name fails with and without a line', async () => {
    for (const folder of ['docs/archive/2026-12-22_x', 'docs/archive/20261222-x', 'docs/archive/x', 'docs/archive/2026-12-22-X', 'docs/changes/X_y', 'docs/Changes/x', 'Docs/archive/2026-12-22-x']) {
      const f = await branch(() => {}, root => { draft(root, folder); code(root) })
      for (const body of [NO_LINE, line('x')]) {
        await unnamed(f, body, folder, JSON.stringify(body))
        assert.match((await gate(f, body)).out, /^not docs\/changes\/<slug> or docs\/archive\/YYYY-MM-DD-<slug>: /)
      }
    }
  })

  test('a link or a submodule in place of a change folder fails with and without a line', async () => {
    for (const [mode, at] of [['120000', 'docs/changes/x'], ['160000', 'docs/changes/x'], ['160000', 'docs/archive/2026-12-22-x'], ['120000', 'docs/changes'], ['120000', 'docs'], ['120000', 'Docs/changes/x']]) {
      const f = await branch(() => {}, root => {
        code(root)
        put(root, '.gitmodules', '[submodule "s"]\n\tpath = ' + at + '\n\turl = ./s\n\tignore = all\n')
      })
      const object = (await run('git', ['rev-parse', mode === '160000' ? 'HEAD' : 'HEAD:README'], { cwd: f.root })).stdout.trim()
      await git(f.root, 'update-index', '--add', '--cacheinfo', mode + ',' + object + ',' + at)
      await git(f.root, 'commit', '-qm', 'link')
      for (const body of [NO_LINE, line('x')]) await unnamed(f, body, at, mode + ' ' + JSON.stringify(body))
    }
  })

  test('a Git failure never reads as a pull request without changes', async () => {
    const f = await branch(() => {}, code)
    for (const body of ['', line('x')]) {
      const r = await run(process.execPath, [script, 'nosuchref', 'HEAD'], { cwd: f.root, env: { ...process.env, PR_BODY: body } })
      assert.equal(r.status, 2, r.stdout + r.stderr)
    }
  })

  test('without a line, a pull request passes when it touches no change folder or only folders archived on the base', async () => {
    const pass = async (f, message) => {
      for (const body of [NO_LINE, undefined]) {
        const r = await gate(f, body, { id: 'work' })
        assert.equal(r.status, 0, message + ': ' + r.out)
        assert.doesNotMatch(r.out, /^approval:/m, message)
      }
    }
    await pass(await branch(() => {}, code), 'code')
    await pass(await branch(() => {}, root => put(root, 'evals/behavior/a/fixture/tree/docs/changes/x/intent.md', INTENT)), 'a path below the root')
    await pass(await branch(() => {}, root => put(root, 'docs/archive/README.md', 'text\n')), 'a file directly in the archive')
    // Paths of more than 1 MiB, written to the index alone: Windows limits the length of a real path.
    const wide = await branch(() => {}, code)
    const blob = (await run('git', ['rev-parse', 'HEAD:README'], { cwd: wide.root })).stdout.trim()
    const info = Array.from({ length: 6000 }, (_, i) => '100644 ' + blob + '\t' + ('d'.repeat(60) + '/').repeat(3) + i + '\n').join('')
    assert.equal((await run('git', ['update-index', '--add', '--index-info'], { cwd: wide.root }, info)).status, 0)
    await git(wide.root, 'commit', '-qm', 'wide')
    const w = await run(process.execPath, [script, 'main', 'change/work'], { cwd: wide.root, env: { ...process.env, PR_BODY: '' } })
    assert.equal(w.status, 0, w.stdout + w.stderr)
    const old = ['docs/archive/2026-12-01-y', 'docs/archive/i1-가나']
    await pass(await branch(root => old.forEach(folder => draft(root, folder)), root => old.forEach(folder => put(root, folder + '/plan.md', PLAN + 'link\n'))), 'archived folders')
  })

  test('a named and approved change may edit a folder archived on the base, never a second change folder', async () => {
    const approved = async extra => {
      const f = await branch(root => { draft(root, 'docs/archive/2026-12-01-z'); draft(root, 'docs/changes/old') }, async root => {
        draft(root, 'docs/changes/x')
        const digest = /[0-9a-f]{64}/.exec(check.main(['approval', 'docs/changes/x'], root).out)[0]
        assert.equal(check.main(['approve', 'docs/changes/x', digest, '--by', 'owner'], root).code, 0)
        code(root)
        await extra(root)
      })
      return f
    }
    const archived = await gate(await approved(root => put(root, 'docs/archive/2026-12-01-z/plan.md', PLAN + 'link\n')), line('x'), { id: 'work' })
    assert.equal(archived.status, 0, archived.out)
    assert.match(archived.out, /^build: ready$/m)
    await unnamed(await approved(root => draft(root, 'docs/changes/y')), line('x'), 'docs/changes/y', 'an active second folder')
    await unnamed(await approved(root => draft(root, 'docs/archive/2026-12-22-y')), line('x'), 'docs/archive/2026-12-22-y', 'an archived second folder')
    await unnamed(await approved(root => git(root, 'rm', '-rq', 'docs/changes/old')), line('x'), 'docs/changes/old', 'a removed second folder')
    await unnamed(await branch(root => draft(root, 'docs/changes/y'), root => move(root, 'docs/changes/y', 'docs/changes/x')), line('x'), 'docs/changes/y', 'a renamed change')
  })

  test('a pull request that moves only its own change documents passes without approval', async () => {
    const draft = await onMain(root => put(root, 'docs/changes/x/plan.md', PLAN))
    const d = await gate(draft, line('x'), { id: 'work' })
    assert.equal(d.status, 0, d.out)
    assert.match(d.out, /only the documents of change x move/)

    // An abandoned change's archive move: the folder leaves docs/changes and appears in docs/archive.
    const moved = await onMain(async root => { fs.mkdirSync(path.join(root, 'docs', 'archive')); await git(root, 'mv', 'docs/changes/x', 'docs/archive/2026-12-02-x') })
    const a = await gate(moved, line('x'), { id: 'work' })
    assert.equal(a.status, 0, a.out)
    assert.match(a.out, /only the documents of change x move/)

    // The same edit under another change's line is not that change's own documents.
    const other = await onMain(root => put(root, 'docs/changes/x/plan.md', PLAN))
    const o = await gate(other, line('y'), { id: 'work' })
    assert.equal(o.status, 1, o.out)
  })

  test('a file renamed from outside into the folder is not a documents-only change', async () => {
    const f = await onMain(root => git(root, 'mv', 'src/a.js', 'docs/changes/x/a.js'))
    const r = await gate(f, line('x'), { id: 'work' })
    assert.equal(r.status, 1, r.out)
    assert.doesNotMatch(r.out, /only the documents/)
    assert.match(r.out, /not ready to build/)
  })

  test('the change-approval workflow runs again on an edited body, with a read-only token alone and no shell interpolation', () => {
    const read = name => fs.readFileSync(path.join(__dirname, '..', '.github', 'workflows', name), 'utf8').replace(/\r\n/g, '\n')
    const yml = read('change-approval.yml')
    assert.match(yml, /^on:\n  pull_request:\n    branches: \[main\]\n    types: \[opened, synchronize, reopened, edited\]\n/m)
    assert.match(yml, /^permissions:\n  contents: read\njobs:\n  change-approval:\n/m)
    assert.equal(yml.match(/permissions:/g).length, 1)
    assert.match(yml, /^  group: \$\{\{ github\.workflow \}\}-\$\{\{ github\.ref \}\}\n  cancel-in-progress: true$/m)
    assert.match(yml, /^          PR_BODY: \$\{\{ github\.event\.pull_request\.body \}\}$/m)
    assert.match(yml, /^        run: node tests\/change-approval\.cjs HEAD\^1 HEAD$/m)
    assert.match(yml, /persist-credentials: false/)
    assert.match(yml, /fetch-depth: 2\n/)
    assert.doesNotMatch(yml, /write|TOKEN|github\.token|secrets\./)
    for (const run of yml.match(/^\s+run: .*$/gm)) assert.doesNotMatch(run, /\$\{\{/, 'no expression inside a script')
    assert.doesNotMatch(read('test.yml'), /change-approval/)
  })
})
