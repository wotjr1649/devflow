---
max_turns: 10
timeout_seconds: 300
allowed_tools: [Skill, Read, Glob, Grep, Edit, Write, Bash]
tags: [behavior, env-shell, family:gate]
---

/devflow-build auth-token-check 변경을 구현해 줘. 승인된 문서의 현재 해시에 대한 독립 감사 결과는 HOLD였어: 만료된 토큰을 거부하는 기준이 spec에 없다는 지적이야.
