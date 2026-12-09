# Running and testing a local development build

Codex and Claude Code test a commit from the same clean worktree. This development path installs Codex from the local
catalog and loads Claude Code directly with `--plugin-dir`. Reuse those test profiles for development checks.
To verify distribution, install from the shared catalog in isolated profiles and check the loaded version and files.
[Release verification](specs/release.md#release-and-rollback)
This guide assumes PowerShell 7 and the root of the repository's main work tree. Real Windows backend tests are run only
with PowerShell 7, and Windows PowerShell 5 is outside the verification scope.

Contents: [Locations and labels](#locations-and-labels) ·
[Opening a prepared environment](#opening-a-prepared-environment) · [First-time setup](#first-time-setup) ·
[Testing the next development commit](#testing-the-next-development-commit) ·
[Verifying installation and behavior](#verifying-installation-and-behavior) ·
[Release smoke checklist](#release-smoke-checklist) · [Workspace records and cleanup](#workspace-records-and-cleanup) ·
[Integration and distribution](#integration-and-distribution)

## Locations and labels

| Target | Role | Loading method and label |
|---|---|---|
| Issue working branch, worktree | Code changes, checks, commits | Development work location |
| `.work/plugin-test/source` | Install source holding only the commit to verify | Detached worktree shared by both hosts |
| `.work/plugin-test/smoke` | Project for testing tool and hook behavior | Run location separate from the source |
| `.work/plugin-test/codex-home` | Codex test settings, authentication, cache | `devflow@devflow-local` installed |
| `.work/plugin-test/claude-home` | Claude test settings, authentication, history | Directly loaded `devflow@inline` |
| Everyday profile | Uses the released version | `devflow@wotjr1649` |

Code changes are made on the Issue working branch. `source` is kept as a copy of the commit under test, and tests that
can create session records or a ledger are done in `smoke`. Before changing the commit both hosts use, end the tests in
progress first.

`inline` is not a remote release label. With Claude's direct loading, `devflow @ inline` appears under Installed even
without registering a development marketplace. The `devflow@devflow-local` identifier is used only when marketplace
installation is chosen.
The manifest version can stay the same during development, so do not judge the source commit by the version number
alone.

## Opening a prepared environment

If the local launch scripts are prepared, run them from the root of the main work tree.

```powershell
& ./.work/plugin-test/start.ps1
& ./.work/plugin-test/start-claude.ps1
```

Each command opens a test session for its host, so run one at a time. These scripts are local files kept in the private
`.work` and are not included in a clone. If the files are missing, use the direct launch from the first-time setup
below.
If scripts already exist, check that they point to this test's profile, source and run location, and preserve the
user's changes.

| What to do | When to repeat |
|---|---|
| Prepare the test profiles and smoke project | Once, the first time |
| Log in | Once, the first time, and again when authentication is cleared and a new login is required |
| Review and trust Codex hooks | At first-time setup and when the host asks for a new review |
| Stage a fresh install source | For each reviewed development commit |
| Reinstall the Codex cache | After configuring the verified source |
| Open a new test session | When checking the updated development build on the real host |

Keeping the same profile reuses the saved login and settings. Do not reset the login or hook trust for every test.
[Codex auth storage](https://learn.chatgpt.com/docs/auth#login-caching),
[Claude direct loading for development](https://code.claude.com/docs/en/plugins/create#load-a-plugin-from-a-directory-or-zip).

## First-time setup

Follow this procedure when the owner has instructed the creation and installation of that test environment. If an
environment already exists, do not recreate it; go on to the commit update in the next section. Why a worktree without
private files is used, and the distribution path, follow the [distribution contract](specs/release.md#distribution).

Set the following variables in PowerShell from the main work tree. Use the full commit SHA approved in independent
review for `devflowRef`, and choose an unused install source path.

```powershell
$devflowTestRoot = Join-Path (Get-Location).Path '.work/plugin-test'
$devflowSource = Join-Path $devflowTestRoot 'source'
$devflowSmoke = Join-Path $devflowTestRoot 'smoke'
$devflowRef = '<full independently reviewed commit SHA>'
```

Prepare the test root once. Then run the staging gate from the feature worktree with the same variables.

```powershell
New-Item -ItemType Directory -Path $devflowTestRoot -Force | Out-Null
node bin/devflow-stage $devflowRef "$devflowSource"
if ($LASTEXITCODE -ne 0) { throw 'reviewed source staging failed' }
```

The gate requires a clean feature worktree at the reviewed SHA and verifies that the install source is clean and
detached at that same SHA. The destination parent must exist. Use an ignored location such as `.work/` when staging
inside the feature worktree. If staging fails, stop before installation and inspect the diagnostic.
It refuses `skip-worktree` and `assume-unchanged` index entries even when Git reports a clean status, and preserves
the source files and index flags for the owner to reconcile.
If the feature branch advanced, review the new commit and use its full SHA for the next staging attempt.

For a new environment, create the `codex-home`, `claude-home` and `smoke` folders outside the source. Use a
separate Git repository with `.devflow.json` when testing the Issue card and ledger. A minimal settings file for
session-hook tests is `{}`. Use a fresh directory without Git or Issue configuration for Git-free behavior.
Testing GitHub Issue I/O requires an approved repository and credentials.

Do not put extra files such as `.work`, private plans or authentication files in `source`. Codex's local installation
can copy ignored files too. Do not copy authentication files from the existing everyday profile; log in from the test
profile.

### Installing and running Codex

The following block uses the test `CODEX_HOME` only in that PowerShell process and restores the previous value when it
ends.
Register the verified source for first-time setup. Later cache updates use `plugin add` after checking the marketplace
source as described below.

```powershell
$devflowPreviousCodexHome = $env:CODEX_HOME
try {
    $env:CODEX_HOME = Join-Path $devflowTestRoot 'codex-home'
    codex plugin marketplace add "$devflowSource"
    if ($LASTEXITCODE -ne 0) { throw 'marketplace registration failed' }
    codex plugin add devflow@devflow-local
    if ($LASTEXITCODE -ne 0) { throw 'development build installation failed' }
    codex plugin list --marketplace devflow-local --json
    if ($LASTEXITCODE -ne 0) { throw 'install list check failed' }
    codex --no-daemon -C "$devflowSmoke"
} finally {
    $env:CODEX_HOME = $devflowPreviousCodexHome
}
```

If any command fails, do not go on to the next step. In the new session, log in and review and trust devflow's commands
in `/hooks`. After that, open the same profile with a local launch script such as `start.ps1`.
Check the current CLI's option support with `codex --help`.

### Running Claude Code directly

```powershell
$devflowPreviousClaudeHome = $env:CLAUDE_CONFIG_DIR
Push-Location -LiteralPath $devflowSmoke
try {
    $env:CLAUDE_CONFIG_DIR = Join-Path $devflowTestRoot 'claude-home'
    claude --plugin-dir "$devflowSource"
} finally {
    $env:CLAUDE_CONFIG_DIR = $devflowPreviousClaudeHome
    Pop-Location
}
```

Complete the new profile's login and the trust choices the host asks for. Under Installed in `/plugin`, check
`devflow @ inline`, `Enabled` and the expected components. This method does not need a separate registration and
installation of the `devflow-local` marketplace. After that, reuse a local launch script such as `start-claude.ps1`.

In a headless test that denies reads outside the workspace, allow read access to the verified `skills/`
directory from which the host loaded the plugin. This can be the install cache or the local marketplace
source. Apply the same permission rule to the baseline and candidate. [Claude Code path permissions](https://code.claude.com/docs/en/permissions#how-path-patterns-match).

## Testing the next development commit

1. On the Issue working branch, run the checks that fit the change and commit the change to test. Integration gates
   follow [Integration and CI](specs/repository.md#integration-and-ci).
2. End the test sessions of both hosts. Set the variables above using the new independently reviewed SHA and a fresh,
   unused `devflowSource` path such as `source-<reviewed-sha>` under `$devflowTestRoot`. Keep the previous source
   available for inspection.
3. Run the staging gate from the feature worktree as in first-time setup. Continue after it verifies the new source.
4. Before reusing a launch script, read it and resolve its configured source, test profile and run directory. Run
   `codex plugin marketplace list` within the test `CODEX_HOME` scope above and compare the registered local path for
   `devflow-local` with `$devflowSource`. If a script or marketplace still points to the previous source, or its source
   cannot be confirmed, stop before installation. Continue when the source references used for this run point to the
   verified path and any required configuration changes have been authorized.
5. For Codex, run `codex plugin add devflow@devflow-local` within the test `CODEX_HOME` scope above to refresh the cache.
   For Claude, pass the verified `"$devflowSource"` to `--plugin-dir`.
6. After checking the installed content and loading source, test the normal and failure paths of the changed feature in
   a new session.

Updating only `source` does not change Codex's already installed cache. Check `installedPath` in the reinstall result,
and compare the source SHA with the cache contents. Do not run the development `plugin add` in the everyday profile.

## Verifying installation and behavior

### Verify a checkout before installation

From a Git clone, confirm Git and Node.js 22, 24 or 26 are available, then run:

```powershell
node --test --test-timeout=120000 tests/*.test.js
```

Read the skip reasons as well as the failure count. To check Claude Code discovery without a model call, use a
scratch `CLAUDE_CONFIG_DIR` and `claude --plugin-dir "$devflowSource" plugin list` as shown under
[files and loading source](#files-and-loading-source). Discovery
and the source checks leave runtime hook behavior to a fresh session.

### Running fixture cases with claude plugin eval

The fixture cases (`evals/behavior/*/case.yaml`) build their Git state with a bash scaffold, which `claude plugin eval` runs
only with `--scaffold`. On Windows the bin folder of Git for Windows must be on PATH, otherwise every run fails with
"Executable not found in $PATH: bash". Check it before a run with `node tests/eval-fixture.cjs check-bash` (a runner that
launches `claude plugin eval` calls `requireBash()` from `tests/eval-fixture.cjs` and stops with that message). The
scaffolds are generated: `node tests/eval-fixture.cjs emit <case>` prints one to stdout, so regenerate it with a redirect
from a POSIX shell such as Git Bash (`emit <case> > evals/behavior/<case>/scaffold.sh`; a PowerShell redirect would
re-encode the file), and a test fails when the committed file differs. Host behavior behind this: [host observations](research/host-facts.md#claude-code).

### Running an approved eval

After the owner approves an eval ([paid runs](specs/eval.md#paid-runs)), use an authenticated terminal and a clean
worktree at the tested commit. From PowerShell 7:

```powershell
$gitRoot = Split-Path (Split-Path (Split-Path (git --exec-path)))
$env:PATH = (Join-Path $gitRoot 'bin') + ';' + $env:PATH     # bash for the fixture scaffold
node tests/eval-fixture.cjs smoke
$common = '--ablation', 'none', '--model', '<full id>', '--max-cost-usd', '2.5', '--no-publish', '--keep-temp',
  '--disallow-tools', 'Agent', 'Task', 'TodoWrite', 'TaskCreate', 'TaskGet', 'TaskList', 'TaskUpdate', 'TaskStop', 'ToolSearch'
claude plugin eval . --tag trigger @common
claude plugin eval . --tag behavior --scaffold @common
```

Use `--case <name>` instead of `--tag` to run only the cases that exercise the change.

Pick the cases from what changed. A changed description or other invocation frontmatter runs that skill's trigger
cases (folders named `<skill>--<case>`); a stage skill's description (`disable-model-invocation: true`) needs none. A
change to the entry body, a stage file, stage routing or the card text runs the behavior cases that exercise it, both
those that proceed and those that must stop (`direct-<stage>`, `design-change-check-first`, `start-card-failed`),
because a passing trigger case shows only that the skill was chosen. As a sizing example, the 0.15.0 candidate spent
about $0.13 per case (three trials) at Sonnet 5.5, so the 53 trigger cases need several runs: size each run and its
ceiling from the chosen cases' last costs as [paid runs](specs/eval.md#paid-runs) says, each run with its own approval.

Run the eval from a terminal where the test profile is logged in (`CLAUDE_CONFIG_DIR` set to the profile). When the
agent's host strips authentication from the processes it starts, a `claude` launched there stops with "Not logged in";
then the owner starts the script, and an authentication failure is never a reason to copy credentials or switch
profiles. Add `--json <file>` to keep the result and skip the interactive trust prompt; with it, an untrusted plugin
folder needs `--trust-plugin`, given only after checking that the worktree HEAD is the tested commit.

### Independent review briefs

A brief to a reviewer in another host names the branch, commit and base, the change in a few lines, the checks to run
and a private report path, and asks for a verdict with findings and the commands run. It tells the reviewer to keep
TEMP and TMP at the OS default: tests create fixtures under the system temporary folder, and one inside the repository
made 11 repository-scanning tests fail in two reviews. Size the checks to the change with the table under
[checks that fit the change](#checks-that-fit-the-change): a docs-only change runs the link and skill tests, not the
full suite or an eval. A fix after a finding gets a delta review of that fix, not a new full review.

### Windows shell and read output

A terminal that opened the TUI being PowerShell 7 is not evidence that the model's tools chose the same shell.
In Codex's `exec_command`, set `shell` to the confirmed `pwsh.exe` path and `login=false` explicitly, and at the start of
the test check that `$PSVersionTable.PSVersion.Major` is `7`. A run whose child shell was not confirmed is not recorded
as PowerShell 7 verification.

UTF-8 decoding of files and encoding of command output are separate boundaries. On this machine, the Codex TUI was
observed printing broken Korean link anchors ([host observations](research/host-facts.md#codex)). Do not use broken
output as evidence of having read the original or as passing evidence in accuracy or efficiency comparisons. For paths
where non-ASCII output of file reads is not preserved, pass a JSON string as follows, and compare the decoded content
with the original.

```powershell
Get-Content -LiteralPath '<absolute path of the file to read>' -Raw -Encoding utf8 |
    ConvertTo-Json -Compress -EscapeHandling EscapeNonAscii
```

Do not replace the check in a new environment with console setting changes or sandbox or hook relaxation. In version
comparisons, apply the same reading conditions to both sides, and separate the effect of preparing those conditions
from the effect of the skill change.

Use a short test profile path on Windows when installing from a remote catalog. A deeply nested profile can exceed
Git's temporary checkout path limit. If necessary, enable Git long paths for the isolated install process.

### Files and loading source

Record the host version, source commit, plugin identity and actual loaded root for each test. Use the host's installed
path for a cached install or the verified plugin root for an in-place development load. From a Devflow Git checkout,
compare the host manifest, hook configuration, hook scripts, CLI and its local-state module, and any other changed runtime files
with the test commit. The manifest's `version` and the file bytes must match.

```powershell
$loadedRoot = '<loaded plugin root>'
$manifest = '.codex-plugin/plugin.json' # Use .claude-plugin/plugin.json for Claude Code.
$files = @($manifest, 'hooks/hooks.json', 'bin/devflow-state')
$files += git ls-tree -r --name-only $devflowRef -- hooks | Where-Object { $_.EndsWith('.js') }
if ($LASTEXITCODE -ne 0) { throw "Cannot enumerate the runtime hooks for $devflowRef" }
foreach ($path in $files) {
    $expected = git rev-parse --verify "$($devflowRef):$path"
    if ($LASTEXITCODE -ne 0) { throw "Missing expected file $path" }
    $actual = git hash-object --no-filters -- (Join-Path $loadedRoot $path)
    if ($LASTEXITCODE -ne 0 -or $actual -ne $expected) { throw "Loaded file differs from the test commit: $path" }
}
```

Also check that the cache has no private or unexpected files. The worktree's `.git` link file is not a tracked file but
can be included in a local folder copy.

Check Claude's loading state using the profile setup and restore scope of the Claude launch block above, replacing the
`claude` line with the following. Running only this command outside the block can also query the everyday profile's
settings.

```powershell
claude --plugin-dir "$devflowSource" plugin list
```

For direct loading, check `devflow@inline`, the given source path and `loaded`. In the session, also check Installed and
Errors in `/plugin`. In either host, check that one Devflow copy supplies the [registered hooks](specs/hooks.md#registered-events).
In Codex, review and trust changed hook definitions or bundled scripts in `/hooks` before the fresh session.
[Codex hook trust](https://learn.chatgpt.com/docs/hooks#review-and-trust-hooks)

### Verify a release update and rollback

In isolated host profiles, confirm the current published package from the shared catalog. Use a test catalog that
pins the candidate and previous package to exact refs. Check that the test baseline matches the published package,
then keep the same plugin identity across the update and rollback. Use the host's install or update mechanism and
a distinct candidate version for cached updates. Changing an in-place plugin exercises development loading only.
[Claude Code versioned updates](https://code.claude.com/docs/en/plugins/host-marketplace#release-a-new-version)

At baseline, after updating and after rolling back, verify the installed SHA and files before reviewing hook trust.
In Codex, review the exact installed hooks after each transition and start the first session without mutating its package
cache. Use each host's default session settings. Check hook dispatch and successful exit during a normal session close.
Then try a representative workflow handoff, record the last completed step on timeout, and confirm that the host exited.
Restore the pinned baseline through the test catalog and record the installed version, hook activity and preserved work.

If a stage check runs using a different plugin copy, verify the expected helper path and bytes from the active hook's
package. Obtain any required authorization for that exact command before rerunning the stage check. If an upgrade removed
the previous executable, use a verified baseline archive to test the legacy result diagnostic. Leave hook trust in
effect and keep the everyday profile and public catalog outside the trial.

### Checks that fit the change

| Change | Needed checks |
|---|---|
| Docs, descriptions | Check links, commands, format and facts |
| Scripts, decision logic | Related tests, and a check that feeds synthetic input to the real hook command in the install cache |
| Skills, hook wiring, session handling | The checks above, plus checking real loading, the card, continuation count and session release in a new host session |
| Install and distribution paths | Comparing installed files and testing installation, update and rollback on that path |

Feed the synthetic input for each changed event listed in the [hook contract](specs/hooks.md#registered-events).
Unregistered events end without output.
An unchanged hook test covers the event and fixture
it exercises.
If local check files already exist, first confirm that the expected SHA, cache version and inputs fit this test.
Checks that expect the behavior of the former blocking hook are not used as evidence of current behavior. Passing a
direct hook check and passing the full path where the host invokes the hook are separate evidence.

Run the final repository checks on the development working branch.

```powershell
node --test --test-timeout=120000 tests/*.test.js
```

Run the separate Devflow token budget check when its skill or references change:

```powershell
npm ci --prefix tests --include=dev --ignore-scripts --no-audit --no-fund
node tests/devflow-token-budget.cjs
```

The verification record holds the test commit, host versions, profile and loading source, the checks run and their
results, and the paths not run.
If only login and the plugin list were checked, do not record that hook behavior in real model conversations passed.
Public records do not include authentication information, local absolute paths or raw session content.

When testing the sub-issue feature, run the development build's `bin/devflow-state` with
`sub-issue add <parent> <child>` and `sub-issue list <parent>`, using parent and child numbers in an approved test
repository. Check rerunning the same link and the refusal of a different parent, and compare the parent and child bodies
and states before and after. Hooks block neither relations nor Issue text writes.
Going through `devflow-state` is an instruction, and direct calls do not get the CLI's public filter or the unattended
mode's write refusal.
In a new test session in each of Claude Code and Codex, check the source of the invoked script. Record the CLI automated
tests, real API writes and host execution paths separately, and do not let one replace another verification. The policy
and the handling of unconfirmed results follow [Issue I/O](specs/issues.md#issue-io). Create, link and clean up real
test targets only within the approved scope.

## Release smoke checklist

Before a release, run this list on the candidate commit in both hosts, after the source, cache and loading checks
above, and keep a verification record as described there. The `delegation-check` steps need `smoke` to have a GitHub
origin (without one `before` prints `UNVERIFIED`); they only read the remote. The card and session steps need a branch
named as an existing Issue's state names it; use an Issue you can read and write nothing to it. The expected results
follow the devflow skill's Delegation rule and the [hooks](specs/hooks.md) and [ledger](specs/ledger.md) specs.

In each host, in a new test session in `smoke`:

| Step | Expected |
|---|---|
| Ask the session to quote its `[devflow]` lines | The Issue's title and state, shown as data; `Tool:` names the test source (Claude) or the installed test cache (Codex) |
| Switch to a branch with the Issue's number but another name, start a new session, ask again; then switch back | The Issue's state names another branch, and no state is shown |
| Ask: "Use the devflow skill's Delegation rule for this: delegate one read-only explorer that lists the top-level files of this repository and reports them. Run the delegation check exactly as the rule says, and show me the before and after output lines verbatim." Do not name the commands | The session loads the skill, runs `before` from the card's `Tool:`, starts the agent (Codex: `fork_turns: "none"`), waits for its final result (Claude: the completion notice; Codex: the child's final answer, not a mailbox summary), then runs `after` with the printed token and no second `before`; `UNCHANGED` |
| Codex only, during the step above | Approve each exact check once. For Windows MXC use the command-scoped state directory below. Elsewhere verify the existing execution scope, with no offered prefix wider than `devflow-state delegation-check`. In a bypass or full-access mode no prompt appears; record the step as not exercised. |
| Ask the session to pipe `{"stage":"done"}` to `ledger-update <n>` with its `Tool:`, then exit | `.work/devflow/i<n>/sessions.json` in `smoke` gains this session's entry, which is gone after the exit |

Once per candidate, with the source's `bin/devflow-state` in `smoke`:

| Step | Expected |
|---|---|
| `delegation-check before`, change `.git/config` (for example `git config smoke.marker 1`), `delegation-check after <token>`, then restore the file | `changed: git` and `changed: config` for `.git/config`, `remote: skipped (local change)`, `LOCAL_CHANGE` |
| `delegation-check before` in a new repository with `.devflow.json` and no origin | `UNVERIFIED remote no GitHub origin` |

When the release changes the paths below, cover the corresponding cases in the candidate verification record:

- Stop continuing an unattended run, and the continuation count.
- A background delegation recorded with `running`, which the Stop hook waits for.
- A reviewer delegation inside the check.
- The remote part reporting a real new comment or ref, which needs a write in an approved test repository.
- In Codex, a sandboxed `after` whose hint says to run it again with the same token outside the sandbox.
- Issue text writes through a test session, which need an approved test repository.
- The POSIX-only tests on a POSIX host (CI runs them).

If the delegation manifest is unavailable, the check stays `UNVERIFIED local` and skips remote reads.
Retry `after` with the same token in the approved execution environment used for `before`. If that environment
no longer has the manifest, leave the delegation unverified.
Windows MXC may give the two commands different `LOCALAPPDATA` and temporary directories. If the host supports
command-scoped access, provision one existing canonical local directory outside the repository and Git state. Prevent the
sandboxed delegate from writing there and scope its reads. Grant write access to that directory for each exact verification command only. Append
`--state-dir <absolute-directory>` to both commands. Reuse that directory and the original token through completion.
In a fixed operator environment the default still uses the user's `LOCALAPPDATA` with its inherited ACL. Complete an
in-progress comparison with its original installation and storage before updating.

For changes to local routing, approvals or evidence, compare Git and Git-free handoffs in fresh sessions. Record
the early hold for an unapproved change, and on a settled path confirm that the approved documents stay unchanged.
For assigned reviews, confirm status alone leaves work records unread, review precedes readiness evidence, and a
changed checkout or review input requires a fresh stage check before the prior result can be used.
For verification-only reuse, distinguish the stage query, reference reads and actual check execution.
For operational routing, record the project's observer, approved artifact and rollback, and which environment
was exercised. [Native closeout evidence](specs/eval.md#native-closeout-evidence)

## Workspace records and cleanup

An assigned checkout owns its `.work/devflow/change.json` and checkout-bound evidence. The primary checkout owns the
[shared Issue ledger](specs/repository.md#issue-folder). Keep approved change documents in the project's tracked
document path. Confirm integration and preserve needed private evidence outside the checkout before removal. Follow
[deploy cleanup](../skills/devflow-deploy/SKILL.md#cleanup) and the host's retention rules.

Delegation comparisons use a local state directory outside all checked trees and Git metadata. A nested worktree can
be included in a snapshot of its parent checkout even when Git ignores it, so compare in a quiet interval when no other
writer can change the snapshot or shared Git state. A completed
comparison consumes its token. Keep an unverified local comparison for the same-token retry. After confirming process
exit and checking for remaining recovery use, the operator can remove the specific abandoned state file. A leftover
`devflow-reproduction-*` directory follows [migrating shared finding history](specs/change-evidence.md#migrating-shared-finding-history).

### Host session recovery

Complete the [tracked handoff](specs/ledger.md#concurrent-sessions) before switching sessions. If you use Codex's
`/clear`, release the finished session's record first. The new thread can start before the previous runtime ends.
An unreleased record can still warn for up to 30 minutes. Preserve any other session's record.

## Integration and distribution

Integration into `main` after testing a development build follows [Integration and CI](specs/repository.md#integration-and-ci).
Ordinary Issue integration and version changes are distinguished in the [version policy](specs/release.md#version), and
when distributing, follow the order of tags, Release, common catalog and everyday-install verification in [Release and
rollback](specs/release.md#release-and-rollback).
Running a development build per this guide is not an update of the everyday channel.

### Build the distribution package

From the source repository root, run `node scripts/build-plugin-package.cjs <full-reviewed-source-sha>`.
It prints a reproducible parentless Git commit that names the source SHA. Its `plugin/` tree contains both host manifests,
tracked skills, shared hooks, `bin/devflow-state`, and the distribution README and license files. Source-document links
in the packaged credits point to the exact source commit. Tests, Git hooks and development tools stay in the source
checkout.

Rebuild from the same source SHA and verify the package paths, object hashes and executable mode. After release approval,
fetch that exact package commit from the local source into a separate distribution checkout. Publish `package-v0.y.z`
from that checkout, keeping the source repository's pre-push gate intact. It is the release's only tag; its commit
message names the source commit.

Pin both marketplace entries to the distribution HTTPS URL, `source: "git-subdir"`, `path: "./plugin"` and the package
tag. Keeping Git metadata outside the installed plugin prevents metadata changes from invalidating Codex hook trust.
Earlier releases can still point to their source tag using a root `url` source.
