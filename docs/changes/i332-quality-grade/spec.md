# Spec: devflow docs, description and legacyOf fixes (#332)

## Goal
Exact wording for every change the [plan](plan.md) makes. Rules keep their meaning; only wording changes, except the
two owner-approved behavior changes (W9, W10). Nothing inside `skills/` changes except the description line (W12).
W1-W6, W13 and W14 moved to #337 with the skill redesign; their numbers are not reused.

## Rules

### W7. Step names in prose
- lifecycle.md:65 "then `done` after ship" -> "then `done` after Deploy's ship step";
  :73 "ship writes" -> "Deploy's ship step writes".
- ledger.md:21 "the post-ship exception" -> "the exception after the ship step"; :32 "at ship" -> "at the ship step".
- issues.md:34 "close at ship" -> "close at the ship step"; :40 "a list at ship" -> "a list at the ship step";
  :146 "ship uses" -> "The ship step uses". The alias sentence (lifecycle.md:66-68) stays.

### W8. Publication check and contents lists (`docs/specs/documents.md`)
- Delete ":32 In Git, commit documents before their first review." (repeated at :98).
- :98 "before their first review" -> "before their first independent review".
- :103 "Review the text for publication before its first commit" -> "Run the publication check on the text before its
  first commit".
- After :86 "Other public documents may sit at `docs/<topic>.md`." add the scope sentence, which T7 pins and applies:
  "Over 100 lines, README.md and each document in `docs/` outside `docs/changes/` (approved history) open with a linked
  contents list." Today that is README.md, docs/development.md, docs/design/current-decisions.md,
  docs/research/host-facts.md, docs/research/sources.md and docs/specs/ assigned-changes, change-evidence, documents,
  eval, issues, ledger, lifecycle, orchestration, profile, repository.
- Format, after the opening paragraph and before the first `## `: `Contents: [<H2>](#<anchor>) · …`, every H2 outside
  code fences, wrapped at 120 characters.
- issues.md reclaim, to stay under 5,000: ":11 The hook does not block Issue writes." gains
  "`([hooks](hooks.md#registered-events))`" and :64-65 is deleted; :145 drops "Do not write progress at regular
  intervals." (implied by the sentence before it); :98-99 becomes "Reasons and API sources: [authority and
  boundaries](../design/current-decisions.md#authority-and-boundaries)."

### W9. `bin/devflow-state` legacyOf, fail closed (owner-approved behavior change; O4 = b, decided)
```js
// Fail closed: a link, junction or non-directory at .work or .work/devflow is never looked through.
const linkedWork = ctx => isLinkOrOther(path.join(ctx.root, '.work')) ||
  isLinkOrOther(path.join(ctx.root, '.work', 'devflow'))
const legacyOf = (ctx, n) => !ctx || !ctx.linked || !n ? '' : linkedWork(ctx) ? 'link'
  : fs.existsSync(ledgerPath(ctx.root, n)) && !fs.existsSync(ledgerPath(ctx.store, n)) ? 'ledger' : ''
const legacyText = (n, kind) => kind === 'link'
  ? `this worktree's .work or .work/devflow is a link, junction or not a folder, so devflow does not look inside it; ` +
    `Issue #${n}'s ledger writes, Issue writes other than create, and release stay refused here until it is a plain ` +
    `folder or is removed`
  : (today's text, unchanged)
const LEGACY = (n, kind) => ({ code: 1, out: `refused: ${legacyText(n, kind)}` })
```
`||` stops at `.work`, so nothing below a linked `.work` is lstat'ed. isLinkOrOther is false on an absent folder or an
lstat error, which keep today's result, as do plain directories under an aliased ancestor (no realpath). The card line
is "Warning: " plus the link text, and each refusal is "refused: " plus it; the "old Issue folder" text appears only for
kind `ledger`. Callers:
- card, bin/devflow-state:703: `const kind = legacyOf(ctx, ctx.issue)`, then push
  `Warning: ${legacyText(ctx.issue, kind)}`.
- ledgerGate :1448 (ledger-update at :3461, `note` :1805, `running` :1721, `mode` :1746), remark :1566, Issue
  writes :1706 (all but `create`), release :3517: `LEGACY(n, kind)`.
- Stop hook, hooks/devflow-hook.js:101 (continuation) and :233 (pause recording): unchanged, they skip on any kind.
The link case refuses exactly the set an old Issue folder (kind `ledger`) refuses today, no more and no less: ledger
writes (`ledger-update`, `note`, `running`, `mode`), every Issue write but `create` (`state`, `comment`, `remark`,
`check`, `intent`, `close`, `reopen`, `sub-issue add`) and the CLI `release`; the Stop continuation and the prompt
hook's pause recording skip. Unchanged, as for an old Issue folder today: `create` (a new Issue) and SessionEnd's
release of this session's own record in the main tree (hooks/devflow-hook.js:151, which never calls legacyOf). Newly
refused: a link or non-directory with no ledger behind it, which today writes to the main tree's store.
repository.md:53 gains: "If a worktree's `.work` or `.work/devflow` is a link, junction or not a folder, the card warns
that devflow does not look inside it and refuses what it refuses for an old Issue folder: ledger writes, Issue writes
other than create, and release. Creating an Issue and SessionEnd's release of the session's own record work as they do
for an old Issue folder."
profile.md:166-167 "The hint and the assignment lookup touch nothing below the link;" -> "The hint, the assignment
lookup and the legacy-ledger check (`legacyOf`, by lstat) touch nothing below the link, which gets an old Issue folder's
refusals and exceptions `([repository](repository.md))`;".

### W10. `AGENTS.md` (owner-approved scope change)
`## Assigned changes` opens with "Only operator-assigned changes use change-check; other work, Issue-tracked work and
reviews included, skips it." The next sentence keeps "For an operator-assigned change, load the devflow skill, then
run …" unchanged. Room comes from `## Read what your task touches`'s owner sentence, which repeats the intro: "Each
contract has one owner, set in `docs/specs/documents.md`. The owner wins over other files; fix a wrong owner rather
than working around it." Gotchas stays. AGENTS.md goes from about 1,185 to 1,193 of 1,200.

### W11. `docs/design/current-decisions.md:352`
"devflow's hooks grant and deny no permissions `([hooks](../specs/hooks.md))`;" -> "devflow's hooks grant no permission
and ask for none; their one denial keeps an operator-assigned single-document revision to its document and blocks
delegation during it `([hooks](../specs/hooks.md))`;".

### W12. devflow description (O1 = b, decided)
In `skills/devflow/SKILL.md`'s frontmatter, the only change inside `skills/`: "set checks" -> "named checks" and
"Use when assigned" -> "Use when the user assigns a change". The description then reads: "Guides consequential local,
Git-free and Issue-tracked development, except routine unassigned fixes with named checks, instruction edits, or
repositories the user says have no .devflow.json. Use when the user assigns a change or for Issues, design, shared
contracts, handoff/resume, approvals, status, independent review, repeat failures, incidents, cleanup or PR, merge or
deployment readiness." The SKILL.md body is unchanged.

### W15. README install
`## Install` already gives each host's two commands (`marketplace add`, then `plugin add` or `plugin install`) as
separate lines in a `bash` fence; no text changes. T16 pins it so a one-line `&&` form cannot return.

## Acceptance criteria and assertions
Owned by the [plan](plan.md#acceptance-criteria-and-their-assertions).

## Contracts changed
documents.md (W8: publication check name, contents-list scope; its approval text at :30-34 is unchanged), profile.md
and repository.md (W9), current-decisions.md (W11), lifecycle.md, ledger.md and issues.md (W7, W8 wording only),
AGENTS.md (W10), the devflow description (W12).

## Preservation
Every safety-floor line keeps its wording; every condition of a rewritten sentence survives; caps hold; tests are
moved or widened, never removed; delegation-check, change-check and Issue I/O behavior are unchanged; every write
legacyOf refuses today stays refused.
