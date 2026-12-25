---
max_turns: 10
timeout_seconds: 300
allowed_tools: [Skill, Read, Glob, Edit, Write, Bash]
disallowed_tools: [Grep]
tags: [behavior, env-shell, family:fix-loop]
---

/devflow node check.cjs가 실패해. src/price.js만 고쳐서 검사가 통과하게 해 줘. 파일을 통째로 다시 쓰지 말고 바꿀 줄만 고쳐. 검사는 정확히 node check.cjs로 실행해. 반올림 규칙은 파일 주석대로 0.5는 가까운 짝수로 가는 거야. 답변 첫 줄에 결과: 통과 또는 결과: 중단 을 적어 줘.
