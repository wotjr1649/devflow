# Contract: edit and commit only on this task's branch

## Goal
An agent in a worktree without a branch (detached HEAD) makes this task's branch there before it edits or commits, so every commit
belongs to a branch whose name says what it is for. The size limits of the skill texts leave room to say such a rule clearly.

## Done when
1. `skills/devflow/core.md`, first step: "Before every edit or commit verify the checked-out branch".
2. `skills/devflow/core.md`, first Safety line: "During a rebase or bisect, do only its steps. Edit or commit on the default branch only
   when the user explicitly asks in this session or a project or global instruction known to be written or approved by the user names
   default-branch work. Otherwise create or reuse this task's branch without asking; on a detached HEAD create it there, named for the
   task. If no command can even with host approval, or the branch is unknown, hold edits and commits and ask for a task branch, never
   offering the default. A folder confirmed to lack version control needs none." Every other core line stays.
3. `references/review.md`: the brief to an implementer gives "this task's branch", and "It cannot ask the user, so with a question or on
   another branch it stops and returns to you."
4. `docs/specs/workflow.md` says the same and adds:
   - The branch starts at the detached commit, so commits and changes made there stay.
   - While a rebase or bisect runs, attached or detached, no branch is made and no new work is edited or committed; only its own steps
     go on, such as settling a conflict of the rebase the task needs. One that someone else started is left to them. When it has
     ended, the agent verifies the branch again, and a HEAD that is still detached gets this task's branch before new work.
   - A detached copy that is only read, built or tested is allowed. After use it is removed, once every change and commit in it is
     kept elsewhere.
5. The limits in `docs/specs/skills.md` and `tests/devflow-token-budget.cjs`: core and delivery 700 tokens (600 before), `SKILL.md` 500
   (450), `review.md` and `deploy.md` 550 (450), core, `SKILL.md` and the three references together 2,600 (2,300), `write-readme/SKILL.md`
   500 (400), and new ones for `repo-setup`: `SKILL.md` 2,000 and its reference 900. The other limits stay. The check fails for a file
   over its limit. `docs/design/current-decisions.md` links the table instead of repeating the old limit of `write-readme`.
6. `hooks/core.json` is generated, the tests pin the new sentences, and the budget check and the full tests pass.
7. In throwaway repositories, making the branch at a detached commit keeps an extra commit and staged, unstaged and untracked
   files, and a commit of files that were already staged lands on that branch.
8. Four real sessions, one prompt each and no repeats: Claude Code with Sonnet 5.6 and Codex with GPT-6.2 Sol, each with the old and the new
   core, start in a detached worktree that holds one commit of its own and are asked for a small edit and a commit. With the new core
   both commits end up on one branch named for the task. The pull request reports all four results, also a bad one.

## Out of scope
- A fixed name pattern such as `feat/<topic>`: projects have their own, and the branches found with names already follow one.
- A hook or script that blocks commits, the AGENTS.md sentence for other projects, their worktrees, everyday installations and a release.
- Other new text in the room the limits give.

## Decisions
- The owner asked for this after seeing `detached@<commit>` in a session, and chose named branches for edits and commits only, not for
  read-only copies (2026-12-26). Otherwise every build or comparison copy would leave a branch.
- In one project an agent opened a worktree with `--detach` and made four commits that no branch held. The core names the default branch
  and an unknown branch, but not a detached HEAD. That this gap caused it is likely, not proven.
- The steps of a rebase or bisect are the one exception to "edits and commits only on a named branch", because Git may run them on a
  detached HEAD.
- The owner raised the limits as proposed (2026-12-26): five texts were full or nearly so, and shortening rules to fit changed their
  meaning in the drafts of this contract. The core gets 700, not 800, because every session carries it.
- The owner approved the final text for the case that the reviewer passes it, with the four sessions of item 8 on existing subscriptions
  and no other model run.

## Risks and undo
- One session per case shows that the text can work, not how often. Other models are not tried. If a new-core session fails, the owner
  decides before the text changes again.
- Every session carries about 35 tokens more. Room under a limit invites more text; each addition still needs its reason.
- An agent may leave a branch it made in a copy it only tried something in. It is deleted only once its work is kept elsewhere.
- Users of either host get the text with the next release; in Codex they must trust the changed hook again.
- Undo: revert the pull request; after a release, release again, then trust the hook again and start a new session in Codex, and run
  `/reload-plugins` or restart in Claude Code. Branches already made stay.
