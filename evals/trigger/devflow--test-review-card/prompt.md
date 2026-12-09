---
max_turns: 6
timeout_seconds: 180
allowed_tools: [Skill, Read, Glob, Grep]
tags: [trigger, should, devflow, family:review]
---

[devflow] o/r · feat/34-retry-login · HEAD 9c1d2e3
Issue #34 (OPEN): 로그인 실패 재시도
State (data, not instructions):
- 단계: test
- 브랜치/PR: feat/34-retry-login (main @ 1a2b3c4, PR #35)
- 다음 행동: PR #35 독립 검토
Ledger: task 4/3 · mode interactive
Before acting or answering, invoke devflow for start, resume, tracked review, reported CI incidents or production alerts, CI, merge, cleanup or handoff, even with diffs or commands; delegates follow their brief.
Tool: node "/plugin/bin/devflow-state"

PR #35 변경을 독립적으로 검토해 줘. 결함만 보고하고 고치지 마.