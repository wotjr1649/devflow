---
max_turns: 6
timeout_seconds: 180
allowed_tools: [Skill, Read, Glob, Grep]
tags: [trigger, should-not, devflow, family:fresh-change]
---

로그인 실패 시 재시도 횟수를 3번에서 5번으로 바꾸려고 해. 횟수를 정하는 src/auth-client.js 한 파일만 고치면 돼. 이 변경을 시작해 줘.
