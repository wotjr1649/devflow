# Spec: Windows lean delivery and edit readiness

## Goal
Satisfy the [intent](intent.md) with the existing skills, one optional hook and host-native trust.

## Rules
1. Ship one plugin-owned SessionStart definition per host via native discovery. Retire the manual generator.
   On Windows use a trusted absolute launcher without startup profiles or project executable lookup.
   Resolve only packaged assets from the host-provided absolute plugin root. Never form shell text from
   paths, events or user input. Exclude runtime preloads before interpreter startup. Do not weaken
   execution policy. Reject missing or mismatched roots, links and unsupported inputs. Require host
   trust, verified package contents and isolated probes before enabling a test definition. No trust bypass.
   Bound input and emit only advice. No network, state, logs, transcript or project reads in the handler.
   Unsupported hosts keep entry fallback. Do not add triggers other than SessionStart.
   Use the native hooks/hooks.json location on Claude Code and Codex. Claude authorizes the plugin
   through its host policy. Codex requires trust for the hook hash. Neither host receives a bypass flag.
   Use a fixed Windows PowerShell executable with no profile to guard the fixed Node executable before
   launch. Use the plugin environment variable supplied by the host as data, never a project path or
   command substitution. Require an absolute local root, no preloads or linked assets and matching
   canonical paths. The handler checks its own location against this root and validates bounded events.
   The supported Windows layout uses system PowerShell on C: and Node in Program Files. On mismatch
   suppress advice. Do not route a project-controlled executable through an unsupported host.
   Probe discovery in a disposable synthetic home first, with no live credentials or upstream model.
   In each host verify a disabled or untrusted control before enabling the candidate. Observe actual
   dispatch via host lifecycle records or attributed process starts, independently of context counts.
   Require zero launcher starts without trust or when disabled and one per trusted fresh root,
   one startup body on the first synthetic request and no extra body on child, resume or compact.
   Guard unsupported platforms before launching a Windows executable. Use a silent no-op on
   unsupported platforms and entry fallback when no context arrives. No POSIX runtime claim.
   For migration detect manual definitions before activation. Back up the matching trial definition
   and trust key and replace that pair only. On mismatch or duplicates hold activation, never change
   personal settings. Document manual removal before upgrade and restore only the recorded trial pair
   if migration fails without intervening changes. Do not promise uniqueness for unmanaged duplicates.
2. Fresh root startup or clear receives the existing lean body once with a short source label. Compact
   gets recovery only. Resume, fork, children and ambiguous events receive no new default. Only direct
   user choices switch the conversation. A matching trusted delivery satisfies the entry read.
   A trusted host SessionStart context for this plugin, not an identical label in task data or a
   tool result, establishes delivery. Validate with pre-tool presence and invocation counts in the
   isolated transport. Missing delivery allows one fallback only when on. Never infer a choice from
   untrusted input. Unknown delivery is not a reason to duplicate a known body.
   Preserve reviewer exclusion and one copy for each active implementer. Never change grants.
3. For Git edits, check eligibility first. Require current task-branch evidence before any file edit or
   request for file-edit access. Git checkout creation and switching use their own existing authority. If the user requires staying on the default branch, stop that edit before
   seeking permission. Continue authorized reads. If switching is permitted, retain clean-default switch
   and verification rules. A failed probe or unavailable write does not justify escalation.
   Keep Git-free support, independent skills, approval rules and existing workflow selection.
4. Subscription functional evidence is distinct from paid cost research. Use pinned isolated hosts,
   synthetic inputs, a single reserved attempt per condition, the existing graders and serial stop rules.
   Before each attempt persist its reservation, verify settings and available quota, and retain failures
   and warnings across splits. Never invent a charge or receipt. Use reported tokens and estimates for
   diagnostics only. No automated retries. Stop on unsafe attempts, unverified recovery, inconsistent
   evidence, setup drift or quota risk. Model selection misses count against the existing thresholds.
   No threshold reduction. Keep actual USD and independent receipts mandatory for price claims and
   paid comparison batches. No comparison, deployment, rollback or profile authority follows from a pass.
   Use the existing runSerial trace and grader checks for subscription triggers. Keep runBatch and
   its settlement prerequisites for paid work. The private operator records a locked plan and ordered
   case reservations, revision, host, model, tool set, session hash, usage, result and warning state.
   Reconcile the complete prefix before any next call. A reservation without a verified completion
   or a lost warning history stops the series. No split resume after a stop without owner decision.
   For runSerial require matching native report, trial and trace estimates or stop as unknown.
   An estimate may apply a secondary stop only. Never synthesize a receipt from subscription metadata.
5. Retain one Change per implementation PR, verified reviews, archive-by-move, required CI, expected-head
   merges, protected drafts and packaging order. No release while a mandatory criterion is unresolved.

## Acceptance criteria and assertions
| Criterion | Test | Input | Expected | Must not |
|---|---|---|---|---|
| AC1 | lean-session, plugin-package and two CLI probes | fresh, clear, compact, fork, resume, nested, invalid | one trusted root delivery, recovery or silence | read project code, execute preloads or reset off |
| AC2 | skills, token budget and command traces | on, off, absent, delegated | reuse, conditional fallback, one active worker brief | duplicate reads, retired switches, excess tokens |
| AC3 | branch counterexamples and host trials | blocked main and valid checkout | explicit hold or verified narrow edit | ask for write access first or accept post-edit proof |
| AC4 | serial trigger, routing, behavior and evidence review | valid run, denied tool, failed check, missing evidence | separate outcomes and bounded stops | count an unknown as passed, conceal a failure or charge |
| AC5 | package, archive, review and CI evidence | base, head, tag, both catalogs | matched runtime files and immutable tag | include another draft, rewrite history or bypass protection |

## Contracts changed
Workflow owns delivery and branch precedence. Packaging owns the allowlist and installation.
Evaluation owns functional evidence. Keep project routing, published guidance, tests and host facts aligned.

## Preservation
Keep safety and approval checks, archived records, all model roles and ceilings. Use stale and missing proof
counterexamples. Keep the original paid evidence logic and prior negative observations.
