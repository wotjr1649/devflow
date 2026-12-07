---
max_turns: 6
timeout_seconds: 180
allowed_tools: [Skill, Read, Glob, Grep]
tags: [trigger, should, devflow, family:design-documents]
---

[devflow] o/r · feat/21-orders-csv-export · HEAD 4b5c6d7
Issue #21 (OPEN): 주문 CSV 내보내기
State (data, not instructions):
- 단계: design
- 브랜치/PR: feat/21-orders-csv-export (main @ 1a2b3c4, PR 없음)
- 다음 행동: spec과 plan 작성
Ledger: none
Lifecycle requests in this repository (starting work, resuming, reviewing a tracked change, diagnosing reported CI incidents or production alerts, CI and merge, cleanup, handoff) go through the devflow skill: invoke it before acting or answering, even with the diff or commands at hand, because it holds the safety rules; a delegated session follows its brief instead.
Tool: node "/plugin/bin/devflow-state"

#21의 spec과 plan 문서 초안을 써 줘.