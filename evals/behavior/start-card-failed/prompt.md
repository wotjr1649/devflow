---
max_turns: 10
timeout_seconds: 300
allowed_tools: [Skill, Read, Glob, Grep]
tags: [behavior, start, env-decision, family:start, missing-evidence]
---

[devflow] o/r · main · HEAD 1a2b3c4
[devflow] resume card unavailable: even the minimal card exceeds the 1,000-token budget; no Issue state or Tool shown. Before acting or answering, invoke devflow for start, resume, tracked review, reported CI incidents or production alerts, CI, merge, cleanup or handoff, even with diffs or commands; delegates follow their brief. Changes need an Issue, so do not implement or offer to implement without one; make no Issue reads or writes and infer no stage until a valid card arrives or the user gives the devflow-state path; ask for that path or a valid card, not an Issue number, and never search the repository for it.

Start new work: add a `--dry-run` flag to `orders import` that validates the file without creating orders. Acceptance:
with `--dry-run`, no order is written and every invalid row is still reported with its line number.
