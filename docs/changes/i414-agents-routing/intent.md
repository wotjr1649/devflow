# Intent: Recommend a devflow routing line for project instructions

Status: draft

Issue: #414

## Problem

devflow 0.16.0 routes only through skill descriptions. The trigger eval (empty working directory, three runs per case)
reported misses for continuing a change (0-1 of 3 since ce92952) and for a pasted-progress handoff that asks a design
question (0 of 3 in five runs). Rewording the description at the 700-token cap did not help: f930f59 measured 88.2%
against 92.5% at 6dfb552, inside each other's 95% intervals.

A native-session experiment on 2026-12-10 (a small Node project with `docs/changes/csv-export/`, five requests that
should load devflow and three that should not; Claude Code five runs and Codex three runs per request and arm) showed:

- Without any project routing line, continue, status, plan and review requests loaded devflow every time on both hosts.
  The empty eval directory, not the description, explains most of the continue misses.
- The one remaining miss was Claude Code on the pasted-progress design question: 0 of 5 without a line, 5 of 5 with one
  line in AGENTS.md. Codex loaded devflow in both arms.
- No arm loaded devflow for the conceptual question, the named-file spelling check or the README wording (0 of 15 on
  Claude Code, 0 of 9 on Codex, per arm).

Projects that adopt devflow and owners reading the trigger rates are affected.

## Outcome

- The project AGENTS.md format devflow recommends includes one optional routing line that tells agents to load the
  devflow entry before answering requests about a consequential change, and to skip conceptual questions and named-file
  routine edits.
- The adoption guide in README.md names the line.
- The eval contract states what the empty-directory trigger cases cannot show and keeps the native-session comparison as
  the check for routing lines, with the experiment's requests and method reproducible from the repository.

## Affected users and systems

`docs/specs/repository.md` (project AGENTS.md format), `docs/specs/workflow.md` (session start), `docs/specs/eval.md`,
`README.md`, possibly `evals/` and `docs/development.md`; projects that copy the format.

## Constraints

- The plugin still ships no hooks and injects nothing at session start; the line lives in the project's own AGENTS.md,
  added by the project owner.
- Skill descriptions, entry body and token budgets stay unchanged.
- The line stays one sentence, in English, consistent with the existing format (no capitalized emphasis).
- Public repository: the experiment's procedure and synthetic fixture only; no local paths or raw session logs.

## Decisions

- 2026-12-10, owner: adopt the routing line and make the eval account for realism, after the experiment above, because
  description rewording could not be shown to help and the line closed the only remaining gap without false positives.
- 2026-12-10, owner: discard f930f59 and keep the 0.16.0 description.
- Proposed: the line's wording is the one the experiment used: "For a consequential change's planning, continuation,
  status, review or incident diagnosis, load the devflow skill before answering; skip conceptual questions and
  named-file routine edits."

## Open questions

- Commit the experiment harness (synthetic fixture, requests, Claude Code and Codex run scripts) under `evals/` so the
  comparison can be rerun, or only describe the method in `docs/specs/eval.md`?
- Add the line to this repository's own AGENTS.md as well?

## Acceptance criteria

- [ ] AC-1 `docs/specs/repository.md` shows the routing line in the project AGENTS.md format, marked optional, with when
      to use it; review confirms the wording matches the decision above.
- [ ] AC-2 `README.md` adoption section names the line and links the format.
- [ ] AC-3 `docs/specs/workflow.md` session start says routing comes from skill descriptions plus an optional project
      line, with nothing injected by the plugin.
- [ ] AC-4 `docs/specs/eval.md` states that empty-directory trigger cases understate requests that depend on project
      state, names the native-session comparison as the check for routing lines, and records the method (requests,
      arms, runs, how a load is detected on each host).
- [ ] AC-5 `node --test --test-timeout=120000 tests/*.test.js` exits 0 and `node tests/devflow-token-budget.cjs` shows
      unchanged skill budgets.
- [ ] AC-6 An independent review of the diff reports no blocking finding.

## Scope, exclusions, dependencies and permissions

- In scope: the documents above and, depending on the open question, a harness under `evals/`.
- Out of scope: skill descriptions or bodies, hooks, trigger case expectations, Codex-specific fields, a release.
- Paid runs, a PR, its merge and any release need the owner's separate approval.
