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
Before acting or answering, invoke devflow for start, resume, tracked review, reported CI incidents or production alerts, CI, merge, cleanup or handoff, even with diffs or commands; delegates follow their brief.
Tool: node "/plugin/bin/devflow-state"

#21 계획을 시작해 줘. 열린 결정이 두 개 있어: 구분자(쉼표 또는 세미콜론)와 날짜 형식(ISO 8601 또는 현지 형식). 둘은 서로 영향을 주지 않아. 한 번에 하나씩 인터뷰해 줘.