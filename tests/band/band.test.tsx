// Draws the session band against Claude Code's own engine: `claude plugin test <checkout>`. tests/band.test.js checks its logic without a host.
import type { On, SessionPromptCache } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'

const WORLD = { cwd: 'D:\\w\\app', surface: 'terminal', isInteractive: true } as const

const BAND = {
  plugin: 'devflow',
  component: 'AbovePrompt',
  requestId: 'above-prompt',
  props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 10, bodyColumns: 140, scroll: { offset: 0, bodyRows: 10 }, view: {} },
} as const

const EDITING = { changes: [{ id: 'login', approval: 'approved' }], isEdited: true, risks: 1, work: 'editing' }
const GIT = {
  'D:/w/app/.git/HEAD': 'ref: refs/heads/fix/login\n',
  'D:/w/app/.git/refs/remotes/origin/HEAD': 'ref: refs/remotes/origin/main\n',
}
const DEVFLOW = { ...GIT, 'D:/w/app/docs/risk-paths.txt': 'hooks\n' }

// A project on `fix/login`, as the engine would answer for it.
function world(on: On, files: Record<string, string>, state: { exitCode: number; stdout: string } | null = { exitCode: 0, stdout: JSON.stringify(EDITING) }) {
  const ran: { argv: readonly string[]; cwd?: string; env?: Record<string, string> }[] = []
  const session: { promptCache?: SessionPromptCache } = {}
  // The engine hands paths on in the platform's own spelling.
  const at = (path: string) => path.replace(/\\/g, '/')
  const clock = mock.clock(on)
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.root', () => ({ value: 'D:\\w\\app' }))
  on('session.id', () => ({ value: '9c9de81a-6124-4ab0-bdc2-39d2a9d252dc' }))
  on('session.model', () => ({ value: 'claude-opus-5-6' }))
  on('settings.read', () => ({ value: { modelSettings: { 'claude-opus-5-6': { effortLevel: 'high' }, 'claude-sonnet-5-6': { effortLevel: 'low' } } } }))
  on('session.usage', () => ({ value: { startedAt: 0, context: { window: 1_000_000, tokens: 410_000, percent: 41 }, rateLimits: [{ kind: 'seven_day', percentUsed: 12 }], cost: { usd: 1.239 }, ...session } }))
  on('fs.stat', (_, e) => {
    if (at(e.path) === 'D:/w/app/.git') return { value: { kind: 'dir', size: 0, mtimeMs: 0, isLink: false } }
    return { deny: 'ENOENT' }
  })
  on('fs.exists', (_, e) => ({ value: at(e.path) in files }))
  on('fs.read', (_, e) => {
    const found = files[at(e.path)]
    if (found === undefined) return { deny: 'ENOENT' }
    return { value: found }
  })
  on('process.run', (_, e) => {
    ran.push({ argv: e.argv, cwd: e.init?.cwd, env: e.init?.env })
    if (!state) return { deny: 'ENOENT' }
    return { value: { ...state, stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
  })
  return { clock, ran, session }
}

test('the terminal and the desktop app draw the same line, the folder, branch, ID and model in the terminal alone', async ($, on) => {
  const { clock, ran } = world(on, DEVFLOW)
  await $.session.start({ cwd: 'D:\\w\\app', surface: 'desktop', isInteractive: true })
  await clock.advance(10)
  const drawn: string[] = []
  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await $.ui.mount({ ...BAND, surface })
    drawn.push((await ui.find({ type: 'Box' }))?.text ?? '')
    await ui.unmount()
  }
  const figures = '🧠410K/1M│📅12%│💰~$1.24'
  expect(drawn).toEqual(['📁app│🌿fix/login│🔨 In progress│🆔9c9de81a│' + figures + '│🤖Opus 5.6 high', '🔨 In progress│' + figures])
  // One process, started in the plugin and never in the project, with nothing of the project on its command line but data.
  expect(ran.length).toBe(1)
  const [{ argv, cwd, env }] = ran as [(typeof ran)[number]]
  expect(argv.slice(2)).toEqual(['D:/w/app', 'fix/login', 'main'])
  expect(argv[0]).toBe('node')
  expect(argv[1]).toBe(cwd + '/state.cjs')
  expect(cwd?.endsWith('/hooks/band')).toBe(true)
  expect(env).toEqual({ NODE_OPTIONS: '', NoDefaultCurrentDirectoryInExePath: '1' })
})

test('a narrow terminal draws two rows, and what the change needs beside its stage', async ($, on) => {
  const state = { ...EDITING, changes: [{ id: 'login', approval: 'missing' }] }
  const { clock } = world(on, DEVFLOW, { exitCode: 0, stdout: JSON.stringify(state) })
  await $.session.start(WORLD)
  await clock.advance(10)
  const ui = await $.ui.mount({ ...BAND, props: { ...BAND.props, bodyColumns: 80 }, surface: 'terminal' })
  const [, ...rows] = await ui.findAll({ type: 'Box' })
  const texts = rows.map(row => row.text)
  expect(texts).toContain('📁app│🌿fix/login│📝 Planning· needs approval│🆔9c9de81a')
  expect(texts).toContain('🧠410K/1M│📅12%│💰~$1.24│🤖Opus 5.6 high')
  await ui.unmount()
})

test('pressing the ID copies all of it, says how that went, and follows the session', async ($, on) => {
  const { clock } = world(on, GIT)
  const copied: string[] = []
  const said: (string | undefined)[] = []
  let isCopied = true
  on('ui.copy', (_, e) => {
    copied.push(e.text)
    return { value: isCopied ? { isCopied } : { isCopied, reason: 'no-clipboard' } }
  })
  on('ui.toast', (_, e) => {
    said.push(e.text)
    return { value: undefined }
  })
  on('classic.SessionStart', () => ({}))
  await $.session.start(WORLD)
  await clock.advance(10)
  const press = async () => {
    const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
    await ui.press({ key: 'session-id' })
    await ui.unmount()
  }
  await press()
  isCopied = false
  await press()
  for (const source of ['clear', 'resume', 'fork'] as const) {
    await $.classic.SessionStart({ session_id: source + '-6124-4ab0', transcript_path: '', cwd: 'D:\\w\\app', source })
    await press()
  }
  expect(copied).toEqual(['9c9de81a-6124-4ab0-bdc2-39d2a9d252dc', '9c9de81a-6124-4ab0-bdc2-39d2a9d252dc', 'clear-6124-4ab0', 'resume-6124-4ab0', 'fork-6124-4ab0'])
  expect(said.slice(0, 2)).toEqual(['Session ID copied', 'Session ID not copied'])
})

test('a project without devflow starts no process', async ($, on) => {
  const { clock, ran } = world(on, GIT)
  await $.session.start(WORLD)
  await clock.advance(10)
  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
  expect((await ui.find({ type: 'Box' }))?.text).toBe('📁app│🌿fix/login│🆔9c9de81a│🧠410K/1M│📅12%│💰~$1.24│🤖Opus 5.6 high')
  expect(ran).toEqual([])
  await ui.unmount()
})

test('a state that cannot be read is said, never guessed', async ($, on) => {
  const { clock } = world(on, DEVFLOW, { exitCode: 1, stdout: '' })
  await $.session.start(WORLD)
  await clock.advance(10)
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect((await ui.find({ type: 'Box' }))?.text).toBe('❔ Stage unknown│🧠410K/1M│📅12%│💰~$1.24')
  await ui.unmount()
})

test('a state whose program does not start is said to be unknown', async ($, on) => {
  const { clock } = world(on, DEVFLOW, null)
  await $.session.start(WORLD)
  await clock.advance(10)
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect((await ui.find({ type: 'Box' }))?.text).toContain('❔ Stage unknown')
  await ui.unmount()
})

test('turned off, the band draws, reads and starts nothing', { options: { band: false } }, async ($, on) => {
  const { clock, ran } = world(on, DEVFLOW)
  await $.session.start(WORLD)
  await clock.advance(5000)
  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
  expect(JSON.stringify(await ui.drawn())).not.toContain('fix/login')
  expect(ran).toEqual([])
  await ui.unmount()
})

test('the saved effort shows first, the main loop corrects it, a switch shows at once', async ($, on) => {
  const { clock } = world(on, GIT)
  on('classic.Stop', () => ({}))
  on('classic.PostModelSwitch', () => ({}))
  const base = { session_id: 'id-1', transcript_path: '', cwd: 'D:\\w\\app', hook_event_name: 'Stop', stop_hook_active: false } as const
  await $.session.start(WORLD)
  await clock.advance(10)
  await $.classic.Stop({ ...base, model: 'claude-opus-5-6', effort: { level: 'max' } })
  await $.classic.Stop({ ...base, agent_id: 'a', model: 'claude-haiku-5-5', effort: { level: 'low' } })
  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
  expect((await ui.find({ type: 'Box' }))?.text).toContain('Opus 5.6 max')
  await ui.unmount()
  await $.classic.PostModelSwitch({
    session_id: 'id-1', transcript_path: '', cwd: 'D:\\w\\app', from_model: 'claude-opus-5-6',
    to_model: 'claude-sonnet-5-6', requested_model: 'sonnet', source: 'command', context_tokens: 0, prompt_cache_warm: false,
    cache_ttl: '1h', estimated_cache_write_usd: 0, pricing: 'catalog',
  })
  const after = await $.ui.mount({ ...BAND, surface: 'terminal' })
  expect((await after.find({ type: 'Box' }))?.text).toContain('Sonnet 5.6 low')
  await after.unmount()
})

test('tokens count with each response, once, and start over at /clear', async ($, on) => {
  const { clock } = world(on, GIT)
  const cost = { model: 'm', input_tokens: 1000, output_tokens: 2000, cache_read_input_tokens: 600_000, cache_creation_input_tokens: 4000 }
  on('turn.step', async function* (_, e) {
    yield { kind: 'text', index: 0, text: 'hi' }
    return { turnId: e.turnId, index: e.index, answer: 'hi', toolUses: [], stopReason: 'end_turn', usage: cost }
  })
  on('turn.complete', (_, e) => ({ text: e.answer }))
  on('classic.SessionStart', () => ({}))
  await $.session.start(WORLD)
  await clock.advance(10)
  const shown = async () => {
    const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
    const found = (await ui.find({ type: 'Box' }))?.text
    await ui.unmount()
    return found
  }
  expect(await shown()).not.toContain('🪙')
  const chunks: unknown[] = []
  for await (const chunk of $.turn.step({ turnId: 'a', index: 0, model: 'm', messageCount: 1 })) chunks.push(chunk)
  expect(chunks).toEqual([{ kind: 'text', index: 0, text: 'hi' }])
  // During the turn already, and not again when it ends.
  expect(await shown()).toBe('🧠410K/1M│📅12%│🪙7K│💰~$1.24')
  const turn = { answer: '', durationMs: 1, isAborted: false, reason: 'answer' } as const
  await $.turn.complete({ ...turn, turnId: 'a', usage: cost })
  expect(await shown()).toContain('🪙7K')
  // An agent whose responses no hook saw counts at its end.
  await $.turn.complete({ ...turn, turnId: 'b', agentId: 'x', usage: cost })
  await $.turn.complete({ ...turn, turnId: 'c' })
  expect(await shown()).toContain('🪙14K')
  await $.classic.SessionStart({ session_id: 'id-2', transcript_path: '', cwd: 'D:\\w\\app', source: 'clear' })
  expect(await shown()).not.toContain('🪙')
})

test('a response passes on unchanged when counting it fails', async ($, on) => {
  const { clock } = world(on, GIT)
  let isFull = false
  on('state.set', (_, e, next) => (isFull ? { deny: 'full' } : next(e)))
  const usage = { model: 'm', input_tokens: 1, output_tokens: 1, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 }
  const response = { turnId: 'a', index: 0, answer: 'hi', toolUses: [], stopReason: 'end_turn', usage } as const
  on('turn.step', async function* () {
    yield { kind: 'text', index: 0, text: 'hi' }
    return response
  })
  await $.session.start(WORLD)
  await clock.advance(10)
  isFull = true
  const stream = $.turn.step({ turnId: 'a', index: 0, model: 'm', messageCount: 1 })[Symbol.asyncIterator]()
  const chunks: unknown[] = []
  let step = await stream.next()
  for (; !step.done; step = await stream.next()) chunks.push(step.value)
  expect(chunks).toEqual([{ kind: 'text', index: 0, text: 'hi' }])
  expect(step.value).toEqual(response)
  // The count did fail: there is none to show.
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect((await ui.find({ type: 'Box' }))?.text).toBe('🧠410K/1M│📅12%│💰~$1.24')
  await ui.unmount()
})

test('an expired cache tells what the next request writes again, until it did', async ($, on) => {
  const HOUR = 3_600_000
  const context = { window: 1_000_000, tokens: 230_000, percent: 23 }
  const { clock, session } = world(on, GIT)
  on('session.measure', (_, e) => ({ changed: [...e.changed] }))
  on('classic.SessionStart', () => ({}))
  await $.session.start(WORLD)
  await clock.advance(10)
  const shown = async () => {
    const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
    const found = (await ui.find({ type: 'Box' }))?.text
    await ui.unmount()
    return found
  }
  const respond = async () => {
    session.promptCache = { isWarm: true, ttl: '1h', expiresAt: clock.now() + HOUR, recacheTokens: 230_000 }
    await $.session.measure({ context, rateLimits: [], cost: { usd: 3 }, promptCache: session.promptCache, changed: ['cost', 'promptCache'] })
  }
  await respond()
  await clock.advance(HOUR / 2)
  // A request in between moves the expiry.
  await respond()
  await clock.advance(HOUR - 1000)
  expect(await shown()).toBe('🧠230K/1M│💰~$3.00')
  await clock.advance(1000)
  expect(await shown()).toBe('🧠230K/1M│🧊230K to cache again│💰~$3.00')
  // A figure that says nothing of the cache leaves the warning.
  await $.session.measure({ context, rateLimits: [], changed: ['rateLimits'] })
  expect(await shown()).toContain('🧊')
  await respond()
  expect(await shown()).not.toContain('🧊')
  // Nothing cached at all is not an expired cache.
  session.promptCache = { isWarm: false, ttl: '1h', recacheTokens: 230_000 }
  await $.session.measure({ context, rateLimits: [], promptCache: session.promptCache, changed: ['promptCache'] })
  expect(await shown()).not.toContain('🧊')
  // A session resumed after its cache expired warns before its first response; /clear leaves nothing to write again.
  delete session.promptCache
  const base = { session_id: 'id-1', transcript_path: '', cwd: 'D:\\w\\app' }
  await $.classic.SessionStart({ ...base, source: 'resume', prompt_cache_likely_expired: true, context_tokens: 180_000 })
  expect(await shown()).toContain('🧊180K to cache again')
  await $.classic.SessionStart({ ...base, source: 'clear' })
  expect(await shown()).not.toContain('🧊')
})
