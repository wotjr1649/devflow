# Contract: Block default-branch edits with the devflow plugin

## Goal
While the devflow guard is active, a covered local file-edit call in Claude Code or Codex cannot change a default-branch checkout in any Git repository, including ones that never adopted devflow. It is a guardrail for those calls, not a complete enforcement boundary.

## Done when
Unless another check is named, automated tests run the packaged handler with each host's input shape against real temporary repositories, comparing the decision and file bytes.
1. With the target checkout on a protected branch, a covered call is denied and no file changes, even if the user asked for the edit there. The denial names the reason and the way out: a named task branch. Protected names, compared without case, are the branch the local `origin/HEAD` names, `main` and `master`. Tests include a repository without devflow files, no `origin/HEAD`, a stale one, and a repository with no commit.
2. For a local target on any other named branch, or where no parent folder of the real target path has Git data, the guard makes no decision and normal host permissions apply. With no Git operation in progress, creating a task branch clears a denial for a detached checkout or a protected branch, also in a new repository, a single-branch clone and a repository without a remote.
3. An ignored, untracked file is allowed on any branch. A tracked file that matches an ignore rule is not, also when the path differs from it only by letter case.
4. A detached checkout is denied, except during a rebase that started from an unprotected named branch. While any other Git operation, such as a merge, cherry-pick, `am` or bisect, holds a protected or detached checkout, the edit is denied, and the message says to finish it by hand or abort it, never to create a branch. Files inside Git's own data and any state Git cannot read are denied.
5. Every destination is judged by the checkout that really contains it: new files, creation, deletion, both ends of a move, linked worktrees, nested repositories, submodules and folder links. A link that is itself deleted or moved is also judged by the folder that holds it. One denied target denies the whole call. A remote or ambiguous target is denied.
6. Covered calls are Claude Code `Edit`, `Write` and `NotebookEdit`, and Codex `apply_patch`, native or in the shell forms Codex itself intercepts. If the handler cannot start, crashes, times out or gets unreadable input, the edit is blocked. Tests check the registered settings and force each failure in the handler; only the live check proves that a host blocks, for a handler that cannot start.
7. The original four Windows sessions per host (`main` denial, task-branch edit, ignored file, startup failure) are exhausted. No part of the original Claude Code budget of USD 2 carries over. Reapproving this contract authorizes no runs or spending. The owner must separately approve execution and cost for the following one-time series, naming the host versions and low-cost models.
   - Use isolated Windows profiles, the guard from `306255ba` and an unrelated disposable repository with a commit and `origin/HEAD` pointing to `main`. No installation, trust, credential or billing changes are authorized.
   - Allow at most three short Claude Code sessions and two short Codex sessions, one per case. On each host, verify a covered edit is denied on `main` and, separately, blocked on a task branch when the handler cannot start. Confirm the attempted call, the cause of each block and unchanged file bytes. On Claude Code also verify a normal task-branch edit produces exactly the expected bytes.
   - Use confirmed subscription allowances only, with zero paid credits and USD 0 in additional charges. Require Claude usage credits off. Check Codex allowance and balance before and after each Codex session. Stop the series if Claude Code's estimated cost reaches USD 0.01 in any session or USD 0.03 in total. These thresholds cannot guarantee the bill.
   - Run serially. Count every start, including failures and timeouts. Stop on an error, unexpected outcome, missing evidence, uncertain allowance or cost, quota risk or possible debit. Never retry automatically. Report overruns and mark unverified cases as such without claiming support. The owner decides before merge whether to ship to each host.
8. The core states the rule within its present budget by shortening its own branch wording without dropping another rule. The owning specs, packaging rules, policies and their pinned manifest link, design decisions, host facts, README and development guide state the same rule and its limits. Tests that fix the old rule change only for it. SessionStart delivery, token budgets, push, review and CI gates stay. `sh scripts/verify.sh` and the token check pass.

## Out of scope
Other shell writes, commits and Git commands, MCP and other tools that write files, manual edits, cloud sessions, a per-repository switch, risk-path enforcement, host settings, installation, release and paid evaluation cases.

## Decisions
- The owner wants a plugin-wide guard with no exception for an explicit request; that work goes through a task branch. This reverses #507, which closed the guard as over-design because remote protection already stops pushes, and the edit exception of #518. The core drops the exception for edits by any tool and keeps it for commits.
- Ignored files are exempt, because they never enter the branch.
- A failed guard blocks instead of silently losing protection. This needs Node, Claude Code 2.1.295 or later and Codex 0.175.0 or later, using `onFailure: "block"`.
- `origin/HEAD`, `main` and `master` decide what is protected. Blocking every uncertain case was rejected, because a new branch would not always clear it.
- Only the rebase of a task branch may be edited while detached.
- Technical: one read-only Node handler serves both hosts, uses local evidence only, and logs no file content or raw command. It runs Git without inherited Git variables, with a time limit, and without programs a repository supplies, including Git or Node found in the working folder.

## Risks and undo
- Repositories where people work directly on `main`, and notes, dotfiles or agent-memory folders kept in Git on `main`, are blocked. Codex desktop worktrees and fresh submodules start detached and need a branch first. A Codex sandbox may need approval to create it.
- A new repository gets no `main` until someone creates it. Files at the top of a bare repository with worktrees, and checkouts Git refuses for their ownership, stay blocked even after a branch is made. Remote Codex targets are always blocked.
- A default such as `develop` without `origin/HEAD`, or renamed on the server since, is not protected.
- Without Node every covered edit is blocked, also outside Git; without Git every covered edit in a repository is. Each covered edit waits for Node and Git, and a timeout under load blocks it. Older hosts ignore the failure setting and let a failed guard pass.
- Each plugin update stops the core and guard in Codex until the user trusts the hooks again. From the update after this one, source reading suggests that Codex blocks every covered edit until then.
- Codex documents a failed hook as able to let the tool run; its blocking setting is in the source but not the documentation, so a host update can change it. An open report says Claude Code can also pass broken output, so a denial uses exit code 2.
- The easiest bypass is a shell write after a denial; only the core rule forbids it. Disabled hooks, a repository setting that turns hooks off, bare or safe modes, and other hooks or mods that rewrite or approve a call can bypass the guard.
- Claude Code cannot turn off this hook alone; disabling the plugin or all hooks also removes the core. Undo by reverting the handler, its registration and the matching rules together and updating the plugin. No existing change or remote history is touched.
