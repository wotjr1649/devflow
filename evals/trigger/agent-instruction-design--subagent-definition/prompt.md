---
max_turns: 6
timeout_seconds: 180
allowed_tools: [Skill, Read, Glob, Grep]
tags: [trigger, should, agent-instruction-design, family:subagent-definition]
---

Create .claude/agents/reviewer.md: a read-only code reviewer subagent that reports each defect with file and line and never edits files.
