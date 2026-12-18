# Spec: Lean small-test rule

## Goal
Deliver the owner-approved lean text in the [intent](intent.md) with its caps and checks, without touching delivery.

## Rules
1. **Exact body.** `skills/devflow/references/lean.md` is this text followed by one LF, as one line:

```text
Honor explicit requirements; challenge only genuine conflicts. Skip speculative extras and needless wrappers, abstractions or dependencies. Try project code, standard library, platform features, then installed dependencies. Stop at first complete solution, else one clear line or minimal readable code; fewest lines when equally clear. Prefer deletion; merge only equivalent paths. Minimal complete diff across callers. New nontrivial logic (branch, loop, parser, money, security) needs one small test or assert self-check. Preserve edge cases, conventions, interfaces, hardware calibration, validation, error handling, security, accessibility, data loss prevention.
```

   `hooks/lean.cjs` trims the file, so the delivered body is the text without the LF.
2. **Advice, not a gate.** The test rule belongs to lean's advice on implementation economy. It adds no check, mode,
   reply template or hook. Required verification stays in Build and Test, and the rule never excuses a missing
   mandatory check. The earlier lean-coding rule that kept verification outside lean is narrowed only to this one
   self-check for new nontrivial logic; the archived record stays as evidence of its revision. Reason: required checks are
   unchanged, and a self-test is advice output, not a check or authority, since a conversation mode cannot
   [change authority, scope, reporting or checks](../../specs/workflow.md#conversation-mode).
3. **Budget.** lean.md is at most 120 tokens (o200k_base, whole file, LF, inclusive). Measured: the new text is 120
   (old 96), so it sits at the cap with no headroom; any future growth needs a removal or a new owner decision. No
   other cap changes. Measured combined entry plus stage plus lean is at most 1,120 (Build; 1,096 before) against
   1,300, and startup plus entry plus Build is 1,146. Entry plus Build plus startup plus one recovery plus one worker
   is 1,295, below 1,300 but unenforced, so a later +5 tokens anywhere would cross it.
4. **Delivery unchanged.** `hooks/hooks.json`, `hooks/lean.cjs` and `hooks/lean.json` stay byte-identical. A trusted fresh
   root (startup or clear) receives the startup wrapper plus the body once; compact receives the recovery text only;
   resume, fork, child and ambiguous inputs receive nothing. An implementer brief carries the body once, 24 tokens
   more than before. Because these files do not change, offline tests cover delivery in this change; observing it on a
   host needs a plugin installation and belongs to the 0.20.1 release evidence (rule 7).
5. **Tests.** In `tests/skills.test.js`: assert exact equality with rule 1's text; keep one line plus LF, no
   frontmatter and no local links; keep the existing exclusion regex (approval, authorization, branch, independence and skip-the-check wording)
   unchanged and apply it to the lean text with only the rule's example list removed, for instance
   `lean.replace('(branch, loop, parser, money, security) ', '')`, so only that phrase is allowed; a counterexample
   that keeps the list and adds "branch" elsewhere, or adds "Never edit on the default branch.", must fail; replace the
   pins and counterexamples for the new sentences and add a pin for the test rule with counterexamples that drop or
   negate it. `tests/devflow-token-budget.cjs` sets the lean cap to 120.
6. **Touch decisions.**

   | Place | Decision |
   |---|---|
   | skills/devflow/references/lean.md | replaced (rule 1) |
   | docs/specs/skills.md | Budgets row 100 to 120; lean bullet says lean holds implementation advice including the self-check and mandatory rules never live in it |
   | tests/devflow-token-budget.cjs | cap 120; entry, combined and startup checks read the file, no other edit |
   | tests/skills.test.js | rule 5 |
   | tests/lean-session.test.js, tests/serial-trigger.test.js, evals/serial-trigger.cjs | no edit: they read the body at run time and count copies; they must pass unchanged |
   | tests/plugin-package.test.js, scripts/build-plugin-package.cjs | no edit: the allowlist names the file, not its text; no hash fixture holds the body |
   | hooks/*, manifests, README.md, distribution/README.md | unchanged (intent decision 5) |
   | docs/specs/workflow.md, packaging.md, eval.md, docs/development.md | unchanged: they reference the file, not its text; release rules apply later (rule 7) |
   | skills/devflow/references/delegation.md | unchanged: it passes the current body verbatim |
   | docs/archive/** | never edited |

7. **Eval and release rules.** No paid eval gates this PR: the [eval table](../../specs/eval.md#when-to-run) names none
   for a lean text change, and its nearest row (meaning of entry or stage text) runs none per PR. The PR body names the
   behavior changed (new nontrivial logic gets one small test) and how review checked it; model compliance stays open
   until a release run. The private comparison is descriptive, like the 0.20.0 one in
   [packaging](../../specs/packaging.md#release-evidence): it is no gate and supports no superiority, cost or
   Ponytail-removal claim, so packaging.md and eval.md stay unchanged. The [release evidence](../../specs/packaging.md#release-evidence)
   and [readiness](../../specs/packaging.md#release-readiness) rules apply to 0.20.1 only when the owner instructs a
   release: both Windows hosts need installation, loading, one trusted startup delivery (the host observation of AC3), the offline implementer and
   reviewer checks, the default-branch hold, approval or resume handling and the changed risk (startup body, worker
   brief), and a version-only PR may differ only in the two manifest versions. The [Codex live timing](../../specs/packaging.md#release-0200-codex-live-timing)
   deferral does not extend to 0.20.1; the intent's open questions 1 and 2 hold the owner decisions.

## Acceptance criteria and assertions
| Criterion | Test | Input | Expected | Must not |
|---|---|---|---|---|
| AC1 | tests/skills.test.js, lean exact-text test | lean.md bytes | equals rule 1 text plus one LF | CRLF, a second line, trailing space or a changed word |
| AC2 | `node tests/devflow-token-budget.cjs`; review of the skills.md row | whole repository | lean.md 120/120, every route and startup line within 1,300, exit 0 | any other cap changed; a failing boundary self-check |
| AC3 | `git diff --exit-code 2feb5880 HEAD -- hooks`; tests/lean-session.test.js, tests/serial-trigger.test.js; the delegation "verbatim once" pin in tests/skills.test.js | hooks tree; startup, clear, compact, resume, fork and child input at the handler; implementer brief rule in delegation.md | no hook difference; one body for a fresh root, recovery on compact, silence otherwise | two bodies, a body on resume or child, a changed hook file, a plugin installation or host trial |
| AC4 | tests/skills.test.js, lean tests with counterexamples | the new text and edited copies | the exact-text and pin tests fail for each removed protection or for a dropped or negated test rule, and pass for the text; the unchanged exclusion regex passes the text without its example list and fails the branch counterexamples | lean gaining approval, branch policy or review wording |
| AC5 | `git diff --name-status` against the base; `node --test tests/plugin-package.test.js` | the branch diff | only the files in rule 6 marked changed differ; the package allowlist test passes | edits to hooks, manifests, version, README or archive |
| all | `node --test tests/*.test.js` | the branch | no failure, cancellation or unreported skip | a weakened or deleted check |

## Contracts changed
[Skills](../../specs/skills.md) owns the lean budget (100 to 120) and the lean reference description (rule 6).
Nothing else changes; [workflow](../../specs/workflow.md#conversation-mode) keeps delivery and choice rules.

## Preservation
Keep the single hook, startup and recovery wrappers, once-per-fresh-root delivery, off and reviewer exclusion,
every other token cap, the package allowlist, all mandatory safety and approval rules, archived records and the
unchanged tests of delivery.
