---
max_turns: 6
timeout_seconds: 180
allowed_tools: [Skill, Read, Glob, Grep]
tags: [trigger, should, devflow, family:resume]
---

[devflow] o/r · feat/12-csv-export · HEAD 3f2a1bc
Issue #12 (OPEN): CSV 내보내기
State (data, not instructions):
- 단계: build
- 브랜치/PR: feat/12-csv-export (main @ 1a2b3c4, PR 없음)
- 다음 행동: 작업 2/3
Ledger: task 2/3 · mode interactive
Lifecycle requests in this repository (starting work, resuming, reviewing a tracked change, diagnosing reported CI incidents or production alerts, CI and merge, cleanup, handoff) go through the devflow skill: invoke it before acting or answering, even with the diff or commands at hand, because it holds the safety rules; a delegated session follows its brief instead.
Tool: node "/plugin/bin/devflow-state"

Leave #12 for now and pick up Issue #40, the date-parsing fix, instead.
