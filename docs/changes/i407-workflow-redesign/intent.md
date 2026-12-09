# Intent: Workflow redesign without work memory

Status: approved 2026-12-10 by owner (chat); sha256 7c411f222934c0653bdf6b2471e2b0db999f75a49c2e55354ea0c8544b047214

Issue: #407

## Problem

devflow was built on "the Issue is the memory": an Issue state block, checkpoint comments, a private ledger and a resume
card injected at every session start. Memory now belongs to separate memory tools and host memory, yet this machinery
(session hooks, a state tool of about 3,500 lines, 15 specs, about 13,700 lines of tests) outweighs the workflow itself
(about 34 KB of skills). It injects a card on every start and again on each Codex resume, blocks local work when the
card fails, parses prompts with regular expressions that misfire, and keeps instructions pinned at their token caps.

## Outcome

devflow guides a change through the six stages of the AI-native SDLC playbook. Each stage leaves a recorded artifact the
next stage reads. devflow stores and injects no work memory: no progress, next action, handoff or session state.

## Affected users and systems

devflow's skills, hooks, scripts, specs, tests, evals, docs, both host manifests and the package; projects that use
devflow (one coupled to `change-check` and the profile file, two using only the document model, one paused).

## Constraints

- Keep the safety rules that do not depend on memory: authority, secrets, other work, stale evidence, independent
  review, effects after a timeout.
- Keep the delegation and merge checks and their regression tests, in a small helper.
- No integration or sync with memory tools; no plugin is required.
- Keep existing Issues, ledgers and checkpoints as they are; no migration tool.

## Decisions

The owner's choices of 2026-12-09:

- Artifact-centred skills plus the two safety checks.
- No session-start injection; a trigger eval verifies routing.
- References: the AI-native SDLC playbook, how Anthropic's engineers turn ideas into AI agents, Skill authoring best
  practices, OpenSpec, superpowers, agent-skills and Anthropic's official plugins.
- Keep the three independent skills and rewrite their text.
- Issues are optional links.
- No status file: one Status line at the top of intent, spec and plan, plus Git; finished changes move to an archive.
- Version 0.16.0; 1.0 is a separate decision.
- Design approval first, then staged pull requests, each independently reviewed.
- The project coupled to `change-check` updates after its open changes finish.

## Open questions

None.

## Acceptance criteria

- [ ] The plugin ships no session hooks, and no devflow card or state lookup happens at start, resume or compaction.
- [ ] Without an Issue, a ledger or a profile file, the skills carry a change from intent through spec, plan, build,
      review and pull request, and the stage follows from the Status lines and the Git and PR state.
- [ ] The state tool's Issue I/O, ledger, card, change-check and session commands are gone; the delegation and merge
      checks remain with their regression tests.
- [ ] The specs are a few topic files, and no shipped or operating text keeps the memory premise (resume card, ledger,
      checkpoint, state block).
- [ ] Package, CI and pre-push pass with the new structure, and a trigger eval result is recorded.
- [ ] Every pull request has an independent review.

## Scope, exclusions, dependencies and permissions

In scope: the devflow repository. Out of scope: other projects' repositories (separate approval), memory tools, the
0.16.0 release, tags, the marketplace and host updates (separate instruction). A paid eval runs only after approval.
