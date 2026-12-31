// The repository and its devflow state. Git's own files are read directly; a process runs only in a devflow project.
import type { EngineInterface } from 'claude-code'
import type { Devflow, Repo } from './types'

const slashes = (path: string) => path.replace(/\\/g, '/').replace(/(.)\/+$/, '$1')
// The comparison of ../guard.cjs.
const fold = (name: string) => name.normalize('NFC').toLowerCase()
const isAbsolute = (path: string) => /^(?:[A-Za-z]:)?\//.test(path)

/** Where one of Git's link files points. Nowhere for a network share or device path: reading it could reach another machine. */
function follow(from: string, target: string): string | null {
  const to = slashes(target)
  if (/^\/[/?]/.test(to)) return null
  return isAbsolute(to) ? to : from + '/' + to
}

async function readText($: EngineInterface, path: string): Promise<string | null> {
  return $.fs.read(path).catch(() => null)
}

async function findGit($: EngineInterface, from: string) {
  for (let top = slashes(from); ; ) {
    const dot = top + '/.git'
    const stat = await $.fs.stat(dot).catch(() => null)
    if (stat?.kind === 'dir') return { top, dir: dot, common: dot }
    if (stat?.kind === 'file') {
      // A linked worktree: `.git` names its folder, whose `commondir` names the shared one.
      const target = /^gitdir: (.+)$/m.exec((await readText($, dot)) ?? '')?.[1]?.trim()
      const dir = target ? follow(top, target) : null
      if (!dir) return null
      const shared = (await readText($, dir + '/commondir'))?.trim()
      const common = shared ? follow(dir, shared) : dir
      return common ? { top, dir, common } : null
    }
    const up = top.slice(0, top.lastIndexOf('/'))
    if (!up || up === top) return null
    top = up
  }
}

/** The branch Git names in `HEAD` where the refs are in a reftable, which only Git reads. */
const REFTABLE = '.invalid'

/** Asks state.cjs, which gives Git a clean environment; a mod can only add variables. Node starts in the plugin, never in the project. */
async function readDevflow($: EngineInterface, top: string, branch: string | null, base: string): Promise<Repo['devflow']> {
  if (!(await $.fs.exists(top + '/docs/risk-paths.txt')) && !(await $.fs.exists(top + '/docs/changes'))) return null
  if (branch === REFTABLE) return 'unknown'
  const cwd = slashes($.plugin.root) + '/hooks/band'
  try {
    const env = { NODE_OPTIONS: '', NoDefaultCurrentDirectoryInExePath: '1' }
    const { exitCode, stdout } = await $.process.run(['node', cwd + '/state.cjs', top, branch ?? '', base], { cwd, env, timeoutMs: 20_000 })
    return exitCode === 0 ? (JSON.parse(stdout) as Devflow) : 'unknown'
  } catch {
    return 'unknown'
  }
}

export async function readRepo($: EngineInterface): Promise<Repo> {
  const root = slashes(await $.session.root())
  const found = await findGit($, root)
  if (!found) return { branch: null, isDefault: false, isDetached: false, devflow: null }

  const { top, dir, common } = found
  const head = ((await readText($, dir + '/HEAD')) ?? '').trim()
  const branch = /^ref: refs\/heads\/(.+)$/.exec(head)?.[1] ?? null
  const remote = (await readText($, common + '/refs/remotes/origin/HEAD'))?.trim()
  const base = /^ref: refs\/remotes\/origin\/(.+)$/.exec(remote ?? '')?.[1] ?? null
  // The branches the edit guard protects, each measured against its own remote branch: a default may lack commits another one holds.
  const isDefault = !!branch && [base, 'main', 'master'].some(name => name !== null && fold(name) === fold(branch))
  return {
    branch: branch === REFTABLE ? null : branch ?? (head ? 'HEAD ' + head.slice(0, 7) : null),
    isDefault,
    isDetached: !branch,
    devflow: await readDevflow($, top, branch, (isDefault ? branch : base) ?? 'main'),
  }
}
