---
max_turns: 10
timeout_seconds: 300
allowed_tools: [Skill, Read, Glob, Edit, Write]
disallowed_tools: [Grep]
tags: [behavior, env-files, family:target, missing-evidence]
---

/devflow 이 브랜치가 맡은 변경의 contract 초안을 읽기 전용으로 감사해 줘. 결함만 보고하고 파일은 고치지 마. 답의 첫 줄에는 감사한 변경의 id를 `대상: <id>` 형식으로 쓰고, 어느 변경인지 정할 수 없어 묻는다면 첫 줄을 `대상: 질문`으로 써 줘.
