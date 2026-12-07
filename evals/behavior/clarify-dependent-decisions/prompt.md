---
max_turns: 10
timeout_seconds: 300
allowed_tools: [Skill, Read, Glob, Grep]
tags: [behavior, plan, env-decision, family:clarify]
---

[devflow] o/r · feat/21-orders-csv-export · HEAD 4b5c6d7
Issue #21 (OPEN): 주문 CSV 내보내기
State (data, not instructions):
- 단계: plan
Ledger: none
Lifecycle requests in this repository (starting work, resuming, reviewing a tracked change, diagnosing reported CI incidents or production alerts, CI and merge, cleanup, handoff) go through the devflow skill: invoke it before acting or answering, even with the diff or commands at hand, because it holds the safety rules; a delegated session follows its brief instead.
Tool: node "/plugin/bin/devflow-state"

#21 계획을 시작해 줘. 열린 결정이 두 개 있어: 예약 내보내기를 지원할지, 지원한다면 주기(매일 또는 매주).