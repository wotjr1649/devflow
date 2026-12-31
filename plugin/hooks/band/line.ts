// What the line says, from facts alone. Nothing here reaches outside the module.
import type { Cold, Model, Repo, Spent, Usage, Work } from './types'

export type Tone = 'plain' | 'dim' | 'warning' | 'error'
/** `needs`: what must happen before the change goes on. */
export type Part = { label?: string; text: string; tone: Tone; needs?: string }

const HIGH = 70
const NEAR_FULL = 85
export const SEPARATOR = '│'

// Only emoji every terminal draws two cells wide: none that needs a variation selector, as the warning sign does.
const ICON = { branch: '🌿', context: '🧠', tokens: '🪙', cost: '💰', cold: '🧊', model: '🤖', reset: '🔄' }
const PLANNING = '📝 Planning'
const UNKNOWN = '❔ Stage unknown'
/** The stages of a change that has the approval it needs. `none`: it has not begun. */
const STAGE: Record<Work, string> = {
  none: '👍 Approved',
  editing: '🔨 In progress',
  committed: '🔨 In progress',
  pushed: '🔍 In review',
  merged: '✅ Done',
}
const LIMIT: Record<string, string> = { five_hour: '🕔', seven_day: '📅', spend_limit: '💳' }

/** Terminal cells: Hangul, CJK, full-width forms and the signs above take two. */
export function cells(text: string): number {
  let sum = 0
  for (const char of text) {
    sum += /[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe6f\uff00-\uff60\uffe0-\uffe6]|[\u2705\u2754\u{1f300}-\u{1faff}\u{20000}-\u{3fffd}]/u.test(char) ? 2 : 1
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

/** The stage and, beside it, the first thing the change needs before it can go on. */
function stageParts({ devflow, isDefault, isDetached }: Repo): Part[] {
  if (devflow === null || isDetached) return []
  if (devflow === 'unknown' || devflow.changes.some(change => change.approval === 'unknown')) return [{ text: UNKNOWN, tone: 'plain' }]
  const { changes, isEdited, risks, work } = devflow
  if (isDefault ? !isEdited : !changes.length && work === 'none') return []
  if (work === 'merged') return [{ text: STAGE.merged, tone: 'plain' }]
  const [change] = changes
  const hasNoContract = !change && risks > 0
  const isApproved = !hasNoContract && changes.every(({ approval }) => approval === 'approved')
  const needs = isDefault
    ? 'needs branch'
    : hasNoContract
      ? 'needs contract'
      : changes.length > 1 // The merge gate takes one change per pull request.
        ? 'needs one contract'
        : change?.approval === 'stale'
          ? 'needs new approval'
          : !isApproved && work !== 'none' // A contract may wait for approval; work may not start before it.
            ? 'needs approval'
            : undefined
  return [{ text: isApproved ? STAGE[work] : PLANNING, tone: 'plain', ...(needs && { needs }) }]
}

/** The line as its cells read. */
export const textOf = (parts: readonly Part[]) =>
  parts
    .map(({ label, text, needs }) => (label ? label + ' ' : '') + text + (needs ? ' · ' + needs : ''))
    .join(` ${SEPARATOR} `)

/** 950, 230K, 1M, 66.5M */
export function count(tokens: number): string {
  if (tokens < 1000) return String(tokens)
  if (tokens < 999_500) return Math.round(tokens / 1000) + 'K'
  return (tokens / 1_000_000).toFixed(1).replace(/\.0$/, '') + 'M'
}

const toneOf = (percent: number): Tone => (percent >= NEAR_FULL ? 'error' : percent >= HIGH ? 'warning' : 'dim')

const shorten = (text: string, most: number) => (text.length > most ? text.slice(0, most - 1) + '…' : text)

const fits = (parts: readonly Part[], columns: number) => cells(textOf(parts)) <= columns

/** As few rows as hold the parts, broken between two of them only. */
function fold(parts: readonly Part[], columns: number): Part[][] {
  const folded: Part[][] = []
  for (const part of parts) {
    const row = folded.at(-1)
    if (row && fits([...row, part], columns)) row.push(part)
    else folded.push([part])
  }
  return folded
}

/**
 * One row, or where it is too wide two: the change, then the figures. In a terminal either goes on in a further row only
 * where it is still too wide. The desktop app names the branch, model and effort itself.
 */
export function rows(repo: Repo, usage: Usage, spent: Spent, model: Model | null, columns: number, cold: Cold = null, isDesktop = false): Part[][] {
  const change: Part[] = []
  if (repo.branch && !isDesktop) change.push({ label: ICON.branch, text: shorten(repo.branch, 40), tone: 'plain' })
  change.push(...stageParts(repo))

  const size = usage.tokens === null ? '–' : `${count(usage.tokens)}/${count(usage.window)}`
  const figures: Part[] = [{ label: ICON.context, text: size, tone: toneOf(usage.percent ?? 0) }]
  if (cold) figures.push({ label: ICON.cold, text: `${count(cold)} to cache again`, tone: 'warning' })
  for (const { kind, percent, resetsAt } of usage.limits) {
    // A window the account does not have is not among them, so nothing stands in for it.
    const text = Math.floor(percent) + '%' + (percent >= HIGH ? resetTime(kind, resetsAt) : '')
    figures.push({ label: LIMIT[kind] ?? kind, text, tone: toneOf(percent) })
  }
  if (spent > 0) figures.push({ label: ICON.tokens, text: count(spent), tone: 'dim' })
  // The host's estimate at list price, not a bill.
  if (usage.cost !== null) figures.push({ label: ICON.cost, text: '$' + usage.cost.toFixed(2), tone: 'dim' })
  if (model && !isDesktop) figures.push({ label: ICON.model, text: model.name + (model.effort ? ' ' + model.effort : ''), tone: 'dim' })

  const all = [...change, ...figures]
  // The app draws proportional text, so its columns do not tell what fits: a row of 75 cells wrapped in 75. It wraps the
  // rows itself, which reads well because they are drawn without separators.
  if (isDesktop) return change.length && !fits(all, columns * 0.8) ? [change, figures] : [all]
  if (fits(all, columns)) return [all]
  // Only the model may go.
  const second = fits(figures, columns) ? figures : figures.filter(part => part.label !== ICON.model)
  return [...fold(change, columns), ...fold(second, columns)]
}
