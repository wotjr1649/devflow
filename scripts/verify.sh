#!/bin/sh
# The one gate command (docs/specs/repository.md): .githooks/pre-push and CI both run it, so they cannot drift apart.
cd "$(dirname "$0")/.." || exit 1
exec node --test tests/*.test.js
