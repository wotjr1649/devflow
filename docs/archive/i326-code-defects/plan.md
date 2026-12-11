# Issue #326: fix confirmed code defects from the 0.11.0 audit

Base: main at 442c77b (0.11.0). Old-code proofs and measurements are in the private Issue evidence.

## Goal

Fix the twelve confirmed defects from the code review and the empirical checks,
each with a regression test that fails on 442c77b, without changing any existing output contract except where an owning
spec changes with it. Skill text changes by one Deploy cleanup clause.

## Spec

### Acceptance criteria and their assertions

| # | Criterion | Test (file: name) | Input | Expected effect and check |
|---|---|---|---|---|
| 1 | `delegation-check after` reports a baseline record that disappeared, in every collection | devflow-delegation-check.test.js: `a baseline issue, comment or review comment deleted during the delegation is a remote change (#326)` | For `issues`, `issueComments`, `pullComments`: baseline ids 31 and 32; the after-response holds only 32 | `remote: changed <kind> 31` and final `REMOTE_CHANGE` |
| 2a | Basic credentials of any length are refused | devflow-state.test.js: `leaks catch Basic credentials of any length and private container and secret roots; request targets pass (#326)` | `Basic` + base64 of `u:p`, `:only-a-password`, `user:pässwörd`, `a:`; header, JSON and lowercase forms | `leaks()` names `basic auth credentials` |
| 2b | Intentional Basic exclusions pass | same test | unpadded base64 of `u:pw`; base64 of text without a colon, with a control character, or not UTF-8; "basic authentication works", "Basic usage: run it" | `leaks()` is `[]` |
| 2c | Private container and secret roots are refused | same test | a private name one level under the workspace, workspaces and media roots, and two levels under the data root and the run secrets folder (the test builds each path from parts) | `local absolute path` |
| 2d | Request targets and prose paths pass | same test | `GET /data/items/42`, `GET /media/42`, `GET /workspace/items`, `POST /run/jobs/7`, `DELETE /home/feed/1`, `https://host.example/workspace/x`, `https://host.example/data/items/42`, `GET /api/v1/users`, `use /data/items for the list`, `the /run command`, `the /workspace folder` | `[]` |
| 3 | pre-push refuses while a tracked file carries assume-unchanged or skip-worktree | pre-push.test.js: `tracked files hidden by assume-unchanged or skip-worktree block the push (#326)` | Committed `verify.js` exits 1; flag set, file edited to exit 0; push of HEAD | exit 1, stderr names `assume-unchanged or skip-worktree`, for both flags |
| 4a | A switch to autonomous cannot land while a guarded post is in flight; a published reservation is whole | devflow-state.test.js: `a switch to autonomous cannot land while an Issue post is in flight (#326)` | B runs `mode 1 autonomous` inside A's `gh issue comment` and inside a `remark`; reverse order; `ledger-update {"mode":"autonomous"}` creating a ledger | B refused (`cannot switch to autonomous while a post reservation exists`); mode `interactive` during gh; one `i1-<16 hex>.reserve` with A's `pid`, none after; once the switch lands A's post is refused with no gh call; the new ledger is not created |
| 4b | Independent-worktree create is covered (reviewer's interleaving) | devflow-worktree-binding.test.js: `R67: a switch to autonomous cannot land between an independent worktree create's check and its post (#326)` | Main tree on `feat/14-x` (interactive), create from an independent worktree; B switches Issue 14 (i) during A's `gh issue create`, (ii) after A's first unattended check | (i) B refused naming a `create-` reservation, mode stays interactive, A posts; (ii) B lands, A's recheck under the lock refuses (`Issue #14 runs unattended`) with no gh call |
| 4c | Dead or unreadable reservations hold the switch with a defined recovery | devflow-state.test.js: `a reservation left by a dead or unreadable post holds the switch until the user removes it (#326)` | `i1-….reserve` naming an exited PID; an empty `create-….reserve`; two switch attempts; then the user removes them and an `i2-` reservation exists | Both attempts refused, naming each file with `PID <n>` / `PID unknown` and the recovery text; files remain; after removal the switch lands (another Issue's reservation does not hold Issue 1) |
| 4d | An interrupted publication leaves no reservation | devflow-state.test.js: `a post killed while publishing its reservation leaves none behind, so the switch is not held (#326)` | A child posting is SIGKILLed when the reservation would appear (before the publishing rename, or right after an in-place open) | Child printed only `KILLED` (no gh); no `*.reserve` under `.work/devflow`; the switch lands (the dead owner's post lock is recovered by the existing protocol) |
| 5a | before expires its own manifests after 7 days | devflow-delegation-check.test.js: `manifests devflow wrote for a state directory expire after 7 days when before writes there (#326)` | Default dir and an explicit `--state-dir`: one real manifest aged 8 days, one fresh; another `before` | Stale manifest removed; fresh kept |
| 5b | Nothing else is removed | devflow-delegation-check.test.js: `a rejected state directory and files that are not its manifests stay untouched, whatever their names (#326)` | A refused (overlapping) `--state-dir` holding an aged valid-looking manifest naming it; an accepted dir holding aged `{}`, `{"version":1,…}`, another directory's manifest and non-JSON, all named `<16 hex>.json` | Refusal `state directory overlaps`; every planted file remains |
| 6 | A write that fails part way leaves no temporary or lock-candidate file | devflow-ledger-lock.test.js: `a write that fails part way leaves no temporary or lock candidate file behind (#326)` | `fs.writeFileSync` writes 3 bytes then throws `ENOSPC`; `writeLedger`, `withLock` | `writeLedger` throws ENOSPC; `withLock` returns `{ ok: false, why: 'unsafe' }`; Issue folder empty |
| 7 | The Tool line runs the same file pasted into bash or PowerShell | devflow-state.test.js: `the Tool line runs the same file when pasted into bash or PowerShell, whatever its path holds (#326)` | Paths `plain`, ``dollar $(echo injected) ${HOME} \`echo tick\` !x``, `it's mine`, POSIX `quote " and \ back`; each a script printing its realpath; run via `sh -c` and `pwsh -Command` | Each shell prints the script's realpath; a path with both `'` and `$(…)` gives the terminal failure line, no `Tool:` |
| 8 | gh found through a symlink is accepted and its final file pinned | devflow-delegation-check.test.js: `a gh found through a link runs its pinned final file, before and after (#326)` | PATH holds only a link to the fake gh; retarget the link after `before`; then edit the target | `remote.gh.path` is the final file and every run uses it; retarget gives `remote: unchanged`; edit gives `remote: unverified gh changed` |
| 9 | doctor refuses oversized files before reading their content | devflow-doctor.test.js: `doctor: an oversized manifest, hook config or skill file fails before its content is read (#326)`; POSIX `doctor: a FIFO in place of a manifest or skill file fails instead of hanging (#326)` | >1 MiB `.codex-plugin/plugin.json`, `hooks/hooks.json`, `references/plan.md`; spies on `fs.openSync`, `fs.readFileSync`, `fs.createReadStream`; FIFOs on POSIX | No open or whole-file read of an oversized path; `fail tool`, `fail hooks`, `fail skills` lines; exit 1 |
| 10 | Stop/pause read the current branch's ledger first and stay within the event deadline | devflow-hook.test.js: `Stop and pause read only the current branch ledger, and a scan past the event budget blocks the pause (#326)` | Repo on `feat/5-x` with 40 interactive ledgers; then HEAD unreadable and `performance.now` advancing 400 ms per call | Only `i5/ledger.json` opened; with an exhausted scan the pause returns `decision: block` / `could not record the pause`; Stop returns `''` |
| 11 | Shipped CLI and hook messages cite docs by an immutable GitHub URL | links.test.js: `shipped CLI and hook messages and the Codex policy links cite docs by immutable GitHub URL (#326)`, `pinned links name a revision holding their heading, and the policy links the current policy (#326)` | Code and strings (comments stripped) of `bin/devflow-state`, `hooks/*.js` | No bare `docs/…md`; every pinned revision holds the file and heading |
| 12 | Codex policy URLs point at the current policy; release refreshes them | same two links tests | `.codex-plugin/plugin.json` policy URLs | Both pin a 40-hex revision whose `docs/policies.md` equals the working tree's |
| 13 | An active post reservation is a cleanup hold | skills.test.js: `an active post reservation holds an Issue folder at cleanup, in the ledger spec and the Deploy reference (#326)` | `deploy.md` Cleanup, `ledger.md` | Both name the `posts/i<n>-*` hold |

The `RETIRED` constant in `devflow-change-check.test.js` changes with item 11.

### Per-item fix

1. `delegationRemoteAfter` compares missing baseline ids for every collection.
2. New `basic auth credentials` rule (padded base64 decoding as UTF-8 to text with a colon and no control character; no minimum length); roots and request-target exemption per D4. Accepted false positives: prose naming a private-looking path without a method or host and "Only" after "Basic". Declared miss: unpadded Basic.
3. pre-push checks the two flags `bin/devflow-stage` rejects (`ls-files -v`) before status.
4. One store-wide lock, `.work/devflow/posts/post.lock` (`withDirectoryLock`). `reservedPost(ctx, scope, guard, send)` runs the guard under the lock (independent create reruns `unattendedRun`), publishes `<scope>-<16 hex>.reserve` (`{pid, at}`) through `writeJson`, releases the lock, runs gh, removes the reservation. `mode` (to autonomous) and `ledger-update` (new autonomous ledger) run `updateLedger` inside the lock and refuse while a reservation for the Issue or a `create` one exists, or `posts` cannot be listed. Not established by tests: simultaneous contention from separate OS processes (except 4d) and non-atomic rename. Reservations are never auto-removed (D7); the refusal tells the user to wait, confirm no gh child of that PID runs, reconcile comments and new Issues, then remove the file.
5. `delegationSweep(dir, stateDir)` runs in `before` after the state directory passed every check, before the manifest write; removes a plain `<16 hex>.json` only when older than 7 days, at most 64 MiB, and a version-1 manifest whose `stateDir` equals this directory's. `after` sweeps nothing.
6. `writeNewFile` unlinks only what it created on failure.
7. `toolCommand`: double quotes unless the path has `$`, backtick, `"`, `\`, `!` or U+201C-U+201E; else single quotes unless it has `'` or U+2018-U+201B; else (or with a control character) the terminal failure line.
8. A linked gh is resolved with `delegationResolve`; its final file is hashed, run and re-hashed by `after`.
9. `readText` = `strictLocalPath` + `boundedRead(p, 1 MiB)`.
10. `branchIssue` reads `HEAD` from the local git dir: an Issue branch reads only its ledger; detached or non-Issue returns false; unknown metadata falls back to a scan checking `env.remaining()` per folder (`null` when out: pause blocks, Stop returns `''`).
11. `RETIRED_SHARED_FINDING` cites `https://github.com/wotjr1649/devflow/blob/f1a7d989ba8d89fd48ac55878d1d66565f4f428e/docs/specs/change-evidence.md#migrating-shared-finding-history`.
12. Pin `8d59bbd4815553d7ee625fc4d79e5eb425446651`, the last commit that changed `docs/policies.md`.

### Contracts changed

- Specs: `issues.md` (path and Basic definitions, request-target exemption, reservation hold, Resume card quoting), `ledger.md` (cleanup hold; shared lock, refusal and recovery), `hooks.md`, `repository.md`, `orchestration.md`, `release.md` step 1 (repin policy URLs); `skills/devflow/references/deploy.md` Cleanup hold list gains `posts/i<n>-*`.
- CLI messages: doctor 1 MiB messages and new `fail skills`; retired-finding URL; refusals for a held reservation (guard `state-post-reserved`), unlistable `posts`, held `post.lock`, non-plain `posts`, unwritable reservation (guard `state-post-locked`); pre-push flag refusal.
- `.codex-plugin/plugin.json` policy URLs repinned; `.github/workflows/test.yml` checkout gains `fetch-depth: 0` (D2).

### Preservation (must not change)

- The documented card format, `Tool:` line last, ordinary-path `/^Tool: node ".+"/` matches, `SKILL.md`'s card rule, the terminal failure wording.
- Every existing `leaks` case, except the documented request-target exception.
- `withLock`'s `{ ok, why }` contract, existing refusals and guard ids; autonomous refusals write nothing to the Issue folder; the early unattended check of independent create.
- `delegation-check` output lines and statuses; `after` deletes only its own consumed manifest.
- Stop/pause outputs and the #259 "no Git while no ledger could be autonomous" test; doctor's line format, exit codes and "writes nothing"; skill files other than the one Deploy clause.

## Plan

### Files and order

1. `hooks/local-state.js`: `writeNewFile`, used in `publishOwnedLock`.
2. `bin/devflow-state`: `writeJson`, manifest write (6); `LEAKS` (2); `toolCommand` + `card` (7); post lock, `postHolds`, `reservedPost`, `modeGuard`, `attempt`, `remark`/`remarkPost`, `mode`, `ledger-update` (4); `delegationRemoteAfter` (1); `delegationManifest`, `delegationSweep` from `delegationBefore` (5); `delegationGh` (8); `doctor` (9); `RETIRED_SHARED_FINDING` (11).
3. `hooks/devflow-hook.js`: `unattendedContext`, `mayBeAutonomous`, `branchIssue` (10).
4. `.githooks/pre-push` (3); `.codex-plugin/plugin.json` (12); `.github/workflows/test.yml` (D2).
5. Specs and `skills/devflow/references/deploy.md`.
6. Tests in the criteria table, the `RETIRED` constant, and the `anchors`/`anchorsOf` split in `tests/links.test.js`.

Dependencies: 6 before 4; 11 and 12 share the links tests; 13 follows 4.

### Commands

```text
npm ci --prefix tests --include=dev --ignore-scripts --no-audit --no-fund
node --test --test-timeout=120000 tests/*.test.js
node tests/devflow-token-budget.cjs
```

Old-code proofs: private Issue evidence.

### CI expectations

- Every job checks out full history (`fetch-depth: 0`) so the pinned-revision test runs; a shallow clone skips it.
- The Tool-line test runs `sh` on all three OSes and `pwsh` where present; the `"`/`\` path case and the doctor FIFO test run on Linux and macOS. The symlinked-gh test skips without file symlinks. The killed-publication test SIGKILLs a child Node process.
- Deploy stays under its 500 cap; with #324 also changing Deploy, recheck the combined count.

### Risks

- Every guarded post and switch to autonomous takes the post lock (held for the check and rename, not during gh). A busy lock refuses with the lock path; a killed holder is recovered by the dead-owner protocol.
- A reservation blocks switches to autonomous for its Issue (`create`: every Issue) until cleared; manual recovery after a crash is by design (D7).
- The first guarded post creates `.work/devflow/posts/`.
- Item 12's test forces repinning in the PR that changes `docs/policies.md`.

### Dependencies and conditions

No new dependencies. Integration follows `docs/specs/repository.md`.

## Decided at approval (the recommended option of each)

- D1 (item 11): cite an immutable GitHub URL rather than inline text. Recommended: the migration is five steps.
- D2 (items 11-12): `fetch-depth: 0` in CI checkout. Recommended.
- D3 (item 5, settled by the owner): sweep only after validation, only parsed manifests of that directory.
- D4 (item 2): `/data` and `/run` from two names, `/workspace(s)` and `/media` from one; request targets after an
  HTTP method or in a URL pass; `/app` not added. Accepts the false positives listed in item 2.
- D5 (item 7): no Tool line for a path that no single line keeps literal in both shells.
- D6 (item 13): Deploy names the file pattern `posts/i<n>-*` rather than "post reservation" so the
  cleanup agent can find it.
- D7 (item 4, settled by the owner): never auto-remove a reservation; the user recovers.

## Rejected alternatives

- Item 4: hold a lock across the whole post (gh can take tens of seconds; other writers would fail as busy); per-Issue
  ledger locks only (cannot order a store-wide independent create, the reviewer's interleaving); clearing a reservation
  whose PID exited (its gh child may still post); writing the reservation in place (a kill leaves an empty file).
- Item 5: sweeping by file name (deletes unrelated files); sweeping when `after` opens a directory (that path does not
  validate overlap).
- Item 2: flag any absolute path of three or more segments; a header-only Basic rule; a minimum encoded length (misses
  `u:p`); case-insensitive HTTP methods.
- Item 3: calling `bin/devflow-stage` from the hook; `git diff --quiet` (same blind spot).
- Item 7: always single quotes; shell-specific escaping; a cmd rendering.
- Item 8: following the link at run time.
- Item 10: capping the scan by count.
- Item 11: shipping `docs/specs` in the package; linking moving `main`.
- Item 12: linking the package tag (no `docs/` in its tree).

## Pre-approval addendum
- Claiming an autonomous Issue checks post reservations before changing ownership; add the reviewer's independent-create plus claim interleaving to R67.
- The HTTP-method exemption uses horizontal whitespace only; add a newline-separated positive leak case (a method on one line, a private path on the next).
- Apply the URL-context exemption to the Users and home roots too; add URL cases for them while keeping private local path cases caught.
- Build last, after #323, #324 and #325; recheck Deploy's 500 cap with #324's text.
