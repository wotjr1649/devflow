# Proposal: where user settings live

Today each user's settings are hard-coded in `src/settings.js`. Users now want to change them.

## Options

1. A JSON file per user in `data/settings/`: no new dependency; concurrent writes can lose an update.
2. One SQLite database: safe concurrent writes; adds a native dependency to a library that has none.

## Constraints

- The library runs on a single machine for a single team today.
- Some teams may run several worker processes next year; that is not decided.

## Open

The owner has not chosen an option.
