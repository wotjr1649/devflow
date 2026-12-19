# Intent: Deliver one always-on devflow core at session start

## Problem
Users expect an enabled devflow plugin to load its working rules at the start of every session. Today only the lean advice arrives through `SessionStart`; the entry routing, the restraint rules and the common rules load only when a skill is selected. Selection is unreliable on both hosts: Codex CLI 0.176 and later list skills by name and path without descriptions, and real-model trials on 0.22.2 showed missed or partial entry. The current contract tells users to invoke the skill explicitly, which the owner rejects. Three separate always-relevant texts (entry, lean, restraint) also repeat each other and keep a conversation switch with its own state rules.

## Outcome
- One file, `skills/devflow/SKILL.md`, is the single source of the always-on core: entry routing and gates, the essential common rules, the lean coding rules and a four-line restraint core (over-design, over-judgment, over-verification, over-implementation).
- A plugin `SessionStart` hook injects that file's body verbatim on startup, clear and compact on Claude Code and Codex. Explicit `/devflow:devflow` or `$devflow:devflow` shows the same body, so it remains the fallback when a host skips the hook.
- `devflow-lean` and `devflow-restraint` are retired; their rules live once in the core or, for stage-only detail, in the Plan, Design and Test skills.
- The `devflow lean on/off` switch and its conversation-mode rules are removed.

## Affected users and systems
Plugin users on Claude Code and Codex; `skills/`, `hooks/`, `scripts/build-plugin-package.cjs`, `tests/`, `evals/` fixtures that name lean or restraint, `docs/specs/` (workflow, skills, packaging, eval, safety as affected), `docs/design/`, `docs/development.md` and both READMEs.

## Constraints
- No gate, approval, branch hold, secret rule or required check is removed or weakened. Every rule atom of the current entry, `references/common.md`, `devflow-lean` and `devflow-restraint` maps to a core line, a stage skill line or a recorded deletion that only the retired switch needed.
- The hook keeps the current trust hardening: plugin-root check, no `NODE_OPTIONS`, bounded stdin, no logging of event input, no delivery to subagents, fail-silent on bad input. It reads only the shipped core file.
- Subagents get no `SessionStart` context; delegation passes the core verbatim to implementers where it passed lean before.
- The skill name stays `devflow`. No alias skill.
- Deterministic checks only before merge; no paid or subscription model runs unless the owner approves them separately.

## Decisions
- Unify the three texts into the `devflow` entry rather than a new skill, because skills never load by themselves and an alias would duplicate the source or add a hop. Owner decision.
- Name stays `devflow`; "core" appears only in wording. Owner decision.
- Build the core within 400 tokens (o200k_base, whole file with frontmatter, LF), then try a candidate within 350. Adopt 350 only with no functional loss; otherwise keep the 400 version. Owner decision.
- Retire the lean on/off switch. Owner decision.
- Restraint: four core lines always on; Plan sizing, Design option comparison and Test check selection stay in their stage skills. Owner decision.
- Rename `hooks/lean.cjs` and `hooks/lean.json` to core-named files and keep one `SessionStart` registration. Proposed.
- Startup and compact injections carry the same body with a short header and hash; the compact header no longer mentions a switch. Proposed.
- Codex re-trust after the update is documented in both READMEs and release notes, not automated. Proposed.

## Open questions
1. Delivery outside Windows: the current hook command runs only under MSYS/MINGW and Windows, so macOS and Linux get no startup context. Include a POSIX launcher in this change, or keep Windows-only delivery with the explicit-invocation fallback and record it?
2. Functional-loss check for the 350 candidate: deterministic only (rule-atom map, full tests, budget script, routing fixture, independent review), or also a bounded set of real-model trials on both hosts with a case cap you set?

## Acceptance criteria
- AC1: `skills/devflow/SKILL.md` is at most 400 tokens; if the 350 candidate is adopted, at most 350. The budget script reports it.
- AC2: A rule-atom map in the change folder links every atom of the four current sources to its new location or a switch-only deletion; the reviewer confirms none is lost.
- AC3: `skills/devflow-lean/` and `skills/devflow-restraint/` are gone; Plan, Design and Test link no removed file; the package builds without them.
- AC4: The `SessionStart` hook outputs `hookSpecificOutput.additionalContext` equal to a header plus the core body for startup, clear and compact events, and nothing for subagent, resume, fork, malformed or oversize input. Tests cover each case.
- AC5: The built injection stays within the core cap plus a header cap recorded in `docs/specs/skills.md`, under Claude's 10,000-character and Codex's 2,500-token default context limits.
- AC6: Specs, design notes, delegation reference, retired-terms list and READMEs describe the core delivery, name no lean switch and keep explicit invocation as fallback only.
- AC7: `node --test tests/*.test.js` and `node tests/devflow-token-budget.cjs` pass; route totals stay within 1,300.

## Scope, exclusions, dependencies and permissions
In scope: the files above on branch `change/always-on-core`. Out of scope: a `PreToolUse` edit guard, the parked `change/skill-entry` work and its README explicit-invocation advice, `change/routing-evidence`, independent skills, manifests other than package lists, and host configuration. Hooks execute code, so an independent read-only design audit with a READY verdict naming the design digest precedes the joint intent and design approval. Implementation is delegated to the Claude Sonnet implementer pane and review to the Codex reviewer pane after approval. Issue creation, push, PR, release, installation and real-model trials each need separate owner authority.
