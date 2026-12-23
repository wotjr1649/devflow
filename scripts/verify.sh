#!/bin/sh
# The one gate command (docs/specs/repository.md): .githooks/pre-push and CI both run it, so they cannot drift apart.
cd "$(dirname "$0")/.." || exit 1
# The evaluation tools' tests also run when what they check changed, and whenever git cannot tell that it did not.
tools='evals skills/devflow/scripts/devflow-check.cjs tests/tmpdir.js'
why=
if [ "$GITHUB_REF" = refs/heads/main ]; then
  why='a run on main'
elif ! base=$(git merge-base HEAD origin/main 2>/dev/null); then
  why='no merge base with origin/main'
elif [ "$(git rev-parse HEAD)" = "$(git rev-parse origin/main)" ]; then
  why='HEAD is origin/main'
elif ! changed=$(git diff --name-only "$base" HEAD -- $tools && git status --porcelain --untracked-files=all -- $tools); then
  why='git cannot list the changes'
elif [ -n "$changed" ]; then
  why='evals/, the approval helper or tests/tmpdir.js changed'
fi
set -- tests/*.test.js
if [ -n "$why" ]; then
  echo "verify: product and evaluation tool tests, because of this: $why"
  set -- "$@" evals/tests/*.test.js
else
  echo 'verify: product tests only, because evals/, the approval helper and tests/tmpdir.js are as at the merge base with origin/main'
fi
exec node --test "$@"
