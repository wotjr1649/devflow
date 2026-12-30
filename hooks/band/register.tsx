// The session band (docs/specs/workflow.md, Session band): one line above the prompt, in Claude Code only.
import { atom, read, update } from 'claude-code'
import type { EngineInterface, ModelUsage, Register, SessionCost, SessionPromptCache, SessionRateLimit } from 'claude-code'

import type { Model, Usage } from './types'
import { SEPARATOR, line, modelName } from './line'
import type { Tone } from './line'
import { readRepo } from './repo'

const NO_USAGE: Usage = { tokens: null, window: 0, percent: null, limits: [], cost: null }
const repo = atom({ plugin: 'devflow', key: 'repo' } as const, null, { shape: 'repo-1' })
const usage = atom({ plugin: 'devflow', key: 'usage' } as const, NO_USAGE, { shape: 'usage-1' })
const model = atom({ plugin: 'devflow', key: 'model' } as const, null, { shape: 'model-1' })
const spent = atom({ plugin: 'devflow', key: 'spent' } as const, 0, { shape: 'spent-1' })
const cold = atom({ plugin: 'devflow', key: 'cold' } as const, null, { shape: 'cold-1' })

const COLOR = { plain: undefined, dim: undefined, good: 'success', warning: 'warning', error: 'error' } as const satisfies Record<Tone, unknown>
const CHANGES_FILES = new Set(['Bash', 'PowerShell', 'Edit', 'Write', 'NotebookEdit'])

const usageOf = (from: { context: { tokens?: number; window: number; percent?: number }; rateLimits: readonly SessionRateLimit[]; cost?: SessionCost }): Usage => ({
  tokens: from.context.tokens ?? null,
  window: from.context.window,
  percent: from.context.percent ?? null,
  limits: from.rateLimits.map(limit => ({
    kind: limit.kind,
    percent: limit.percentUsed,
    resetsAt: limit.resetsAt ?? null,
  })),
  cost: from.cost?.usd ?? null,
})

// Turns counted by their responses, which their end must not count again.
const counted = new Set<string>()

async function spend($: EngineInterface, cost: ModelUsage) {
  await update($, spent, was => was + cost.input_tokens + cost.output_tokens + cost.cache_creation_input_tokens)
}

let expiry: { cancel: () => void } | undefined

/** Warns from the moment the cache expires; each request moves that moment. */
async function seeCache($: EngineInterface, cache: SessionPromptCache | undefined) {
  if (!cache) return
  expiry?.cancel()
  const left = cache.expiresAt === undefined ? null : cache.expiresAt - (await $.clock.now())
  const now = left !== null && left <= 0 ? (cache.recacheTokens ?? null) : null
  await update($, cold, () => now)
  if (left !== null && left > 0) expiry = $.clock.after(left, async () => seeCache($, (await $.session.usage()).promptCache))
}

let isScheduled = false
let isRunning = false

// One refresh at a time, at most one a second however many tools run.
function schedule($: EngineInterface, ms = 1000) {
  if (isScheduled) return
  isScheduled = true
  $.clock.after(ms, async () => {
    isScheduled = false
    if (isRunning) return schedule($)
    isRunning = true
    try {
      const found = await readRepo($)
      await update($, repo, () => found)
      await seeModel($, await $.session.model())
    } finally {
      isRunning = false
    }
  })
}

/** The model's name at once, with the effort saved for it until a response tells the one in use. */
async function seeModel($: EngineInterface, id: string) {
  const name = modelName(id)
  if ((await read($, model))?.name === name) return
  const saved = await $.settings.read({ key: 'modelSettings' }).catch(() => null)
  const entries = Object.entries((saved ?? {}) as Record<string, { effortLevel?: unknown } | null>)
  const effort = entries.find(([key]) => modelName(key) === name)?.[1]?.effortLevel
  await update($, model, () => ({ name, effort: typeof effort === 'string' ? effort : null }))
}

async function seeEffort($: EngineInterface, e: { agent_id?: string; effort?: { level: string }; model?: string }) {
  if (e.agent_id !== undefined) return
  const now: Model = { name: modelName(e.model ?? (await $.session.model())), effort: e.effort?.level ?? null }
  await update($, model, was => (was?.name === now.name && was.effort === now.effort ? was : now))
}

async function start($: EngineInterface) {
  const figures = await $.session.usage()
  await update($, usage, () => usageOf(figures))
  await seeCache($, figures.promptCache)
  schedule($, 1)
}

export const register: Register = (on, options) => {
  if (options.band === false) return

  on('session.start', async ($, e, next) => {
    await start($)
    return next(e)
  })

  // These reset what the session holds without a session.start.
  on('classic.SessionStart', { source: ['clear', 'resume', 'fork'] }, async ($, e, next) => {
    if (e.source === 'clear') await update($, spent, () => 0)
    await start($)
    // Before its first response a resumed session has no cache figures, only this.
    const expired = e.prompt_cache_likely_expired ? (e.context_tokens ?? null) : null
    await update($, cold, () => expired)
    return next(e)
  })

  on('session.measure', async ($, e, next) => {
    const now = usageOf(e)
    await update($, usage, () => now)
    await seeCache($, e.promptCache)
    return next(e)
  })

  on('classic.PostToolBatch', async ($, e, next) => {
    await seeEffort($, e)
    if (e.tool_calls.some(call => CHANGES_FILES.has(call.tool_name))) schedule($)
    return next(e)
  })

  on('classic.Stop', async ($, e, next) => {
    await seeEffort($, e)
    return next(e)
  })

  on('classic.PostModelSwitch', async ($, e, next) => {
    await seeModel($, e.to_model)
    return next(e)
  })

  on('turn.start', ($, e, next) => {
    if (e.agentId === undefined) schedule($, 1)
    return next(e)
  })

  // Passes the response on untouched and counts it once it is in, so the figure moves during a long turn.
  on('turn.step', async function* ($, e, next) {
    const response = yield* next(e)
    if (response.usage) {
      counted.add(e.turnId)
      await spend($, response.usage).catch(() => undefined)
    }
    return response
  })

  on('turn.complete', async ($, e, next) => {
    if (e.agentId === undefined) schedule($, 1)
    // Some agents' responses reach no hook; their end still tells the sum.
    if (!counted.delete(e.turnId) && e.usage) await spend($, e.usage)
    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const found = await read($, repo)
    if (e.props.hasSurvey || !found) return next(e)
    // The desktop app names the folder, model and effort under its prompt box.
    const isDesktop = e.surface === 'desktop'
    const shown = isDesktop ? { ...found, folder: null } : found
    const parts = line(shown, await read($, usage), await read($, spent), isDesktop ? null : await read($, model), e.props.bodyColumns, await read($, cold))

    const { Box, Text } = $.ui.resolve(e)
    return (
      <Box flexDirection="row" flexWrap="wrap" columnGap={1}>
        {parts.map((part, index) => (
          <Box flexDirection="row" alignItems="center" columnGap={1}>
            {index > 0 && <Text dimColor>{SEPARATOR}</Text>}
            {part.label !== undefined && (
              <Text color={COLOR[part.tone]} dimColor={part.tone === 'dim'}>
                {part.label}
              </Text>
            )}
            <Text color={COLOR[part.tone]} dimColor={part.tone === 'dim'}>
              {part.text}
            </Text>
          </Box>
        ))}
      </Box>
    )
  })
}
