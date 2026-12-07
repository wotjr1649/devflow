---
max_turns: 6
timeout_seconds: 180
allowed_tools: [Skill, Read, Glob, Grep]
tags: [trigger, should, agent-instruction-design, family:subagent-definition]
---

Create .claude/agents/reviewer.md: a read-only code reviewer subagent that reports each defect with file and line and never edits files. This session is read-only, so give the file's content in your answer and do not write any files.
