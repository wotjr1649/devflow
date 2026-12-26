# Contract: the core says when to use the independent skills

## Goal
An agent uses the skill that fits when the user asks for its work or when the task itself produces it: a brief or handoff for another
session, a repository document, agent instructions, or an interview. Each skill keeps one job, and small work stays as quick as today.

## Done when
1. `skills/devflow/core.md` ends its first section with this paragraph; every other core line stays: "Use write-prompts to write briefs or handoffs for other sessions, write-docs for README, overview, decision record or spec, repo-instructions for AGENTS.md or CLAUDE.md, and decision-interview for interviews or questions that depend on earlier answers; none for plain questions, typos or one-line code fixes."
2. One table in `docs/specs/skills.md` gives each skill its work and its edge:
   - `devflow`: contracts, approval, review, merge and deployment, with their own templates. A reviewer or implementer started during that
     work is briefed as `references/review.md` says. A brief the user asks for as a document uses `write-prompts` and keeps those rules.
   - `write-prompts`: writing a brief or handoff. Carrying out one that was received is ordinary work.
   - `write-docs`: README, overview, decisions and specs. `repo-instructions`: AGENTS.md and CLAUDE.md. For both, a changed rule, value or
     command counts even on one line; a typo or a broken link does not.
   - `decision-interview`: a requested interview, or decisions of the user where one answer changes the next question. Each round asks
     together all that can be answered now. Other open questions follow the core. Approval and permission are never interview questions.
   - `repo-setup`: the first setup, only when the user starts it.
   A skill the user explicitly asks to use is used in any case; only naming it is no such request.
3. `docs/specs/workflow.md` allows the same order of questions before the first edit, and a contract draft still waits for all answers.
4. `skills/repo-instructions/SKILL.md` first says how to add or change one rule: only the lines it needs, in the file's own language and
   place, correcting a rule that already covers it instead of adding a second. The skeleton, its headings and English apply only to a new
   file or a restructuring the user asks for. The description names changing these files, within the 250 tokens all descriptions share.
5. The independent skills still name neither devflow nor each other and work without it. No text moves between skills.
6. `docs/design/current-decisions.md` gives the reason and when to revisit it. `hooks/core.json` is generated, the tests pin the new
   paragraph, and the budget check and the full tests pass. No limit changes.
7. The pull request says whether real sessions tried this text. They run only if the owner approves the cases and their number apart from
   this contract; without them it says that the behavior of agents is untested.

## Out of scope
- Starting `repo-setup` without the user, merging it with `repo-instructions`, or moving skill text into devflow.
- Names in `skills/devflow/SKILL.md` or its references, which an ordinary change never loads.
- New limits, a hook that forces a skill, everyday installations and a release.

## Decisions
- The owner chose on 2026-12-26: the core as the place; use on request and when the task produces such work, not for plain questions or
  one-line fixes; `repo-instructions` named and extended for a change of one rule, while `repo-setup` stays apart and started by the user;
  and `write-docs` in its own pull request first. This change builds on that one and merges after it.
- A one-line change of a rule is no "one-line fix": the owner wants `repo-instructions` for it, and documents are treated alike.
- The core, because Codex lists only skill names by default and the devflow skill is not loaded for ordinary work.
- In a month of the owner's Claude sessions, 7 of 110 that delegated work used `write-prompts`, 1 of 66 that asked several decisions at once
  used `decision-interview`, and none of 54 that edited agent instructions used `repo-instructions`. Not each of them needed the skill, so
  this shows rare use, not a rate of misses.

## Risks and undo
- A skill may load where it is not needed and cost its text, from about 280 tokens for an interview to 1,270 for a README, or stay unused
  as before. It would show as extra steps or a missing skeleton in daily work.
- A session that receives the start text carries 67 tokens more. That text then has all of its 700 tokens, so any later rule needs a
  higher limit or a shorter text.
- Users get the text with the next release. In Codex no core rule arrives until they trust the changed hook again, and a resumed session
  keeps the old text; the hash in the start text shows which one arrived.
- Undo: revert the pull request. After a release, restore both catalogs to the last good version as `docs/specs/packaging.md` says, with the
  owner's approval, update the installed copies, trust the hook again in Codex and check the hash in a new session. Tokens already used and
  changes a session already made are not undone.
