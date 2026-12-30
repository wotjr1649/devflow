// What the line says, from facts alone. Nothing here reaches outside the module.
import type { Approval, Cold, Devflow, Model, Repo, Spent, Usage, Work } from './types'

export type Tone = 'plain' | 'dim' | 'good' | 'warning' | 'error'
/** `drop`: the order parts leave in when the line is too wide; a part without it stays. */
export type Part = { label?: string; text: string; tone: Tone; drop?: number }

const HIGH = 70
const NEAR_FULL = 85
export const SEPARATOR = '│'

const PROBLEM: Record<Exclude<Approval, 'approved'>, { text: string; tone: Tone }> = {
  missing: { text: 'not approved', tone: 'warning' },
  stale: { text: 'changed after approval', tone: 'warning' },
  invalid: { text: 'approval record invalid', tone: 'error' },
  unknown: { text: 'approval unknown', tone: 'warning' },
}
// Only emoji every terminal draws two cells wide: none that needs a variation selector, as the warning sign does.
const ICON = { folder: '📁', branch: '🌿', context: '🧠', tokens: '🪙', cost: '💰', cold: '🧊', model: '🤖', problem: '🚨', reset: '🔄' }
const DRAFT = '📝 Draft'
/** Approved and not begun, then the stages after it. `editing` is a change not committed yet, whoever works on it. */
const WORK: Record<Work, string> = { none: '👍 Approved', editing: '🔨 In progress', committed: '📦 Committed', pushed: '🚀 Pushed' }
const LIMIT: Record<string, string> = { five_hour: '🕔', seven_day: '📅', spend_limit: '💳' }

/** Terminal cells: Hangul, CJK and full-width forms take two. */
export function cells(text: string): number {
  let sum = 0
  for (const char of text) {
    sum += /[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe6f\uff00-\uff60\uffe0-\uffe6]|[\u{1f300}-\u{1faff}\u{20000}-\u{3fffd}]/u.test(char) ? 2 : 1
  }
  return sum
}

/** `claude-opus-5-6[1m]` reads `Opus 5.6`; a name in any other form stays as it is. */
export function modelName(id: string): string {
  const bare = id.replace(/\[[^\]]*\]$/, '')
  const found = /^claude-([a-z]+)-(\d+)(?:-(\d{1,2}))?(?:-\d{8})?$/.exec(bare)
  if (!found) return bare
  const [, family = '', major, minor] = found
  return family[0]?.toUpperCase() + family.slice(1) + ' ' + major + (minor ? '.' + minor : '')
}

const two = (n: number) => String(n).padStart(2, '0')

function resetTime(kind: string, resetsAt: string | null): string {
  const at = new Date(resetsAt ?? '')
  if (Number.isNaN(at.getTime())) return ''
  const time = two(at.getHours()) + ':' + two(at.getMinutes())
  return ` ${ICON.reset} ` + (kind === 'five_hour' ? '' : at.getMonth() + 1 + '/' + at.getDate() + ' ') + time
}

/** The stage, or in its place what holds the work up. */
function devflowParts({ devflow, branch, isDefault, isDetached }: Repo): Part[] {
  if (devflow === null) return []
  const problem = (text: string, tone: Tone = 'warning'): Part[] => [{ label: ICON.problem, text, tone }]
  if (devflow === 'unknown') return problem('devflow state unknown')
  const { changes, risks, work } = devflow
  const [change] = changes
  if (!change && risks) return problem(`no contract for ${risks} listed path${risks > 1 ? 's' : ''}`)
  // The merge gate takes one change per pull request.
  if (changes.length > 1) return problem(`${changes.length} contracts`)
  // A contract may wait for approval; work may not start before it.
  const isDraft = change?.approval === 'missing' && work === 'none'
  if (change && change.approval !== 'approved' && !isDraft) return problem(PROBLEM[change.approval].text, PROBLEM[change.approval].tone)
  if (!branch || isDefault || isDetached || (!change && work === 'none')) return []
  return [{ text: isDraft ? DRAFT : WORK[work], tone: work === 'pushed' ? 'good' : 'plain' }]
}

/** The line as its cells read. */
export const textOf = (parts: readonly Part[]) =>
  parts
    .map(({ label, text }) => (label ? label + ' ' : '') + text)
    .join(` ${SEPARATOR} `)

/** 950, 230K, 1M, 66.5M */
export function count(tokens: number): string {
  if (tokens < 1000) return String(tokens)
  if (tokens < 999_500) return Math.round(tokens / 1000) + 'K'
  return (tokens / 1_000_000).toFixed(1).replace(/\.0$/, '') + 'M'
}

const toneOf = (percent: number): Tone => (percent >= NEAR_FULL ? 'error' : percent >= HIGH ? 'warning' : 'dim')

const shorten = (text: string, most: number) => (text.length > most ? text.slice(0, most - 1) + '…' : text)

/** `isDesktop`: the desktop app names the folder, branch, model and effort itself. */
export function line(repo: Repo, usage: Usage, spent: Spent, model: Model | null, columns: number, cold: Cold = null, isDesktop = false): Part[] {
  const parts: Part[] = []
  if (!isDesktop) parts.push({ label: ICON.folder, text: repo.folder, tone: 'plain', drop: 2 })
  if (repo.branch) {
    const text = shorten(repo.branch, 40)
    // Only devflow keeps edits off the default branch; elsewhere working there is ordinary.
    const isWrongPlace = repo.isDefault && repo.devflow !== null && repo.devflow !== 'unknown' && repo.devflow.isEdited
    if (isWrongPlace) parts.push({ label: ICON.problem, text: 'editing ' + text, tone: 'warning' })
    else if (!isDesktop) parts.push({ label: ICON.branch, text, tone: 'plain' })
  }
  parts.push(...devflowParts(repo))
  const size = usage.tokens === null ? '–' : `${count(usage.tokens)}/${count(usage.window)}`
  parts.push({ label: ICON.context, text: size, tone: toneOf(usage.percent ?? 0) })
  if (cold) parts.push({ label: ICON.cold, text: `${count(cold)} to cache again`, tone: 'warning' })
  for (const { kind, percent, resetsAt } of usage.limits) {
    // A window the account does not have is not among them, so nothing stands in for it.
    const text = Math.floor(percent) + '%' + (percent >= HIGH ? resetTime(kind, resetsAt) : '')
    parts.push({ label: LIMIT[kind] ?? kind, text, tone: toneOf(percent) })
  }
  parts.push({ label: ICON.tokens, text: count(spent), tone: 'dim' })
  // The host's estimate at list price, not a bill.
  if (usage.cost !== null) parts.push({ label: ICON.cost, text: '~$' + usage.cost.toFixed(2), tone: 'dim' })
  if (model && !isDesktop) parts.push({ label: ICON.model, text: model.name + (model.effort ? ' ' + model.effort : ''), tone: 'dim', drop: 1 })

  for (const step of [1, 2]) {
    if (cells(textOf(parts)) <= columns) break
    const index = parts.findIndex(part => part.drop === step)
    if (index >= 0) parts.splice(index, 1)
  }
  return parts
}
