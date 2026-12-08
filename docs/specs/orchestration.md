# Orchestration contract

Defines why work runs the way it does: who writes code, when to delegate, and which model and effort run it. The
procedure lives in the devflow skill: [SKILL.md](../../skills/devflow/SKILL.md) routes into the
[Design](../../skills/devflow-design/SKILL.md), [Build](../../skills/devflow-build/SKILL.md) and
[Test](../../skills/devflow-test/SKILL.md) stage skills for design, plan, build, verification and review, and into
[Delegation](../../skills/devflow/references/delegation.md) for delegation. This
spec keeps the rationale, policy boundaries and host facts delegation and tests rely on.

Contents: [Stages and paths](#stages-and-paths) · [Plan](#plan) · [Build and verification](#build-and-verification) ·
[Execution modes](#execution-modes) · [What the main session owns](#what-the-main-session-owns) ·
[Delegation brief](#delegation-brief) · [Subagent questions](#subagent-questions) · [Fix loop](#fix-loop) ·
[Review](#review) · [Models and effort](#models-and-effort) · [The two hosts](#the-two-hosts)

## Stages and paths

[lifecycle](lifecycle.md) explains stages, paths, loops and going back; the skill states them. Execution modes follow the
path: a spike only runs a throwaway experiment, bounded work builds in M0 or M1, architectural work in M1 to M3.
Trust boundary and contract changes are outside M0, regardless of patch size.

## Plan

Write the plan so an engineer who has not seen the conversation can build and verify it. Tie criteria to assertion
examples using the [document contract](documents.md#one-source-of-truth-per-artifact). The plan and any spec live in
the [change folder](documents.md#change-folders), committed before review; the stage-boundary checkpoint carries the
plan summary. The procedure is the [Design stage skill](../../skills/devflow-design/SKILL.md#design-and-plan).

## Build and verification

A behavior change needs a check that exercises the changed behavior. For a new regression check, prove that its
assertion detects the original defect and preserve the reproduction. Reuse trusted passing evidence that still
matches the inputs and conditions ([evidence contract](change-evidence.md)). Review checks test changes for weakened
assertions. [Build and verify](../../skills/devflow-build/SKILL.md#build-and-verify)

## Execution modes

The main session owns shared decisions, Issue and ledger writes, and integration. Implementation workers edit only
the files their approved briefs assign. Reviewers inspect and report. The execution modes and their write scopes are
in [Build](../../skills/devflow-build/SKILL.md#execution-modes).

Claude Code Workflows run separately from Devflow's M0–M3 execution modes
([conditions to revisit](../design/current-decisions.md#execution-and-delegation)).

Interactive M2 lets the main session make a one- or two-line edit itself, because one delegation (brief, fresh context,
report) costs more than the edit. Unattended runs use a fresh context per task. For parallel M3 on Claude Code,
pass `isolation: "worktree"` on each Agent call. Use the serial path if that isolation is unavailable.

## What the main session owns

Issue state, the plan, the ledger, every decision outside a brief's scope, integrating results and final verification,
checkpoints, and confirming permissions and targets with the user. Subagents report; the main session acts.

## Delegation brief

A brief gives a subagent one task with its files, check, exclusions and an end status, so the subagent needs no
conversation history and the main session can judge the report without rereading the work. Its shape is in the
[delegation procedure](../../skills/devflow/references/delegation.md). A brief is text agents read, so it is
written in English ([documents](documents.md#text-agents-read) item 9).

## Subagent questions

Subagents do not ask the user directly (Claude Code removes `AskUserQuestion` from subagents), and neither host documents
that a subagent can keep running while it waits for an answer, so it stops with `NEEDS_DECISION` and is resumed. Use the
host's existing follow-up mechanism. Host behavior is recorded in [host facts](../research/host-facts.md).

## Fix loop

Reproduce the same failure before editing. After a failed fix or a recurring material review finding, pause product
edits and trace the cause read-only. Check the failing boundary against a working case, then test one new hypothesis
against the evidence before choosing the next fix. Bring in fresh read-only context if the current session cannot
distinguish the causes.

The main session keeps the finding, reproduction and results, failed attempts, and current hypothesis in ledger `notes`
or in the existing task evidence in Git-free work. Carry that evidence into re-review and handoff. Count failed fixes
against the same finding across reopened tasks and sessions. After two failures, return to Design for a new
approach or hold for a decision. Changing workers does not reset this count. One worker at a time works a finding.
The separate limit of two total fixes per delegation still applies. The Stop hook's `counts` tracks unattended continuations.

Run the same reproduction without weakening it, plus the affected and required checks. Ask an independent reviewer to
recheck the open finding and the fix diff for regressions. Final independent review still applies. See [Build and
verify](../../skills/devflow-build/SKILL.md#build-and-verify) and [Delegation](../../skills/devflow/references/delegation.md).

## Review

The final review runs in a fresh context without the expected verdict, because a reviewer told the answer confirms it,
and reports only defects that affect correctness and requirements. A review in the author's context, the lead's own review in any mode or an agent forked with the author's conversation, is same-context: the [Test stage skill](../../skills/devflow-test/SKILL.md#review) labels it, and it never stands in for the final review. Weakening a test to make it pass, when neither the
requirement nor the expectation changed, is a defect
([rationale](../design/current-decisions.md#instructions-and-protections)). A design that moves a trust boundary is
reviewed before planning by a reviewer trying to break it, and a claimed bypass is confirmed with the real renderer or
command, not by argument. Reviewers only report; no simplification agent edits code during review. Rules another plugin
injects into subagents reach devflow's agents too: they run as `general-purpose`, so no matcher can single them out
([rationale](../design/current-decisions.md#execution-and-delegation)). The procedure is the
[Test stage skill](../../skills/devflow-test/SKILL.md#review) and, for designs, the
[Design stage skill](../../skills/devflow-design/SKILL.md#design-and-plan).

## Models and effort

The host supplies model and effort defaults for the main session and its workers. An explicit user choice can override
those defaults when the runtime supports it. [Delegation](../../skills/devflow/references/delegation.md) routes
work by evidence and permissions and records only confirmed overrides.

In Claude Code, the `model` (aliases only) and `effort` given at call time take precedence over the session's model and
effort, except that `CLAUDE_CODE_EFFORT_LEVEL` overrides the call's `effort` ([host-facts](../research/host-facts.md)).
In Codex, the model and effort given at spawn take precedence over the defaults, but the host's current tool
instructions may limit what can be set. Read-only roles in Codex are kept only by instruction: a custom agent's
`sandbox_mode` cannot narrow the parent sandbox ([host-facts](../research/host-facts.md#codex)).

The [delegation reference](../../skills/devflow/references/delegation.md) specifies scoped implementation and independent read-only review. A brief carries the task permissions and evidence required to decide its result. Apply a focused review perspective when risk warrants it.

The plugin ships no agent definitions. Claude Code runs every role on `general-purpose` with the brief, and Codex on
`spawn_agent`, so each host has one delegation path. Explore and Plan are not
used: they start without the project instructions. Tool lists, `disallowedTools` and `maxTurns` exist only in a Claude
agent definition and no Codex spawn sets a tool or sandbox limit, so the roles' limits (the reviewer reads only, the
explorer changes no files, the implementer spawns no agents) hold by instruction. Interactive M0 work changes no trust boundary or contract and
the owner is present, so its read-only delegates run on the brief alone. In M1 and above and in unattended runs, the
main session's check before and after every explorer and reviewer, `devflow-state delegation-check`, catches the effects it can see: `before` reads the
git layout with git while no agent has run, and `after` runs no git and opens only recorded paths and new entries
beneath recorded folders, through a guard that follows no changed link and refuses network paths, because git run after
the agent could start a program the agent planted. A `gh` found through a link is resolved to its final file, which
`after` hashes again and runs. Before writing to a state directory it has validated,
`before` removes manifests older than 7 days that carry its writer mark and the shape it writes for that directory, so a
token expires then; any other file stays, whatever its name, including manifests from versions without the mark. It is a tripwire, not isolation
([rationale](../design/current-decisions.md#execution-and-delegation)).

### Promotion

The main session can change the execution mode when the task's scope and evidence warrant it. Record the reason in
the ledger. Model and effort still follow the host or a supported user override.

## The two hosts

| Mechanism | Claude Code | Codex |
|---|---|---|
| Delegated agents | `general-purpose` with the brief; role limits by instruction; use host model and effort defaults unless the user requests a supported override | `spawn_agent` with the brief and `fork_turns: "none"`; use host model and effort defaults unless the user requests a supported override. Choose an agent type only when the tool offers it ([host-facts](../research/host-facts.md#codex)). The default `"all"` passes on the parent conversation |
| Resume card, unattended continuation, session release | [hooks](hooks.md#registered-events) | same file |

Codex's SessionEnd does not run in subagents. A session that ended without the hook running expires after 30 minutes
([concurrent sessions](ledger.md#concurrent-sessions)).
