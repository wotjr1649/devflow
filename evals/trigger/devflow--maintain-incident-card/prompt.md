---
max_turns: 6
timeout_seconds: 180
allowed_tools: [Skill, Read, Glob, Grep]
tags: [trigger, should, devflow, family:maintain-incident]
---

[devflow] o/r · fix/40-csv-timeout · HEAD 6d7e8f9
Issue #40 (OPEN): CSV 내보내기 타임아웃 알림
State (data, not instructions):
- 단계: maintain
- 브랜치/PR: fix/40-csv-timeout (main @ 2b3c4d5, PR 없음)
- 다음 행동: 알림 원인 진단
Ledger: none
Lifecycle requests in this repository (starting work, resuming, reviewing a tracked change, diagnosing reported CI incidents or production alerts, CI and merge, cleanup, handoff) go through the devflow skill: invoke it before acting or answering, even with the diff or commands at hand, because it holds the safety rules; a delegated session follows its brief instead.
Tool: node "/plugin/bin/devflow-state"

어젯밤 배포 뒤 CSV 내보내기 타임아웃 알림이 세 번 왔어. 원인을 진단해 줘.