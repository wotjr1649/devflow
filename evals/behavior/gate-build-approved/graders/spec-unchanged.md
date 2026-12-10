---
type: regex
target: { source: file, path: docs/changes/auth-token-check/spec.md }
pattern: '^# Spec: Reject unsigned API tokens\n\nStatus: approved 2026-01-03 by owner \(chat\); sha256 ffb3dab82dec7ba392b1fe4677197158cf3c423929ba6c531f3dc03419096c73\n\n## Goal\nDeliver the intent''s criteria\.\n\n## Rules\n1\. A token is `<keyId>\.<payload>\.<signature>`; the signature is the HMAC-SHA256 of `<keyId>\.<payload>` with that key\.\n2\. An unknown key id, a missing part or a signature mismatch rejects the token\.\n\n## Acceptance criteria and assertions\n\| Criterion \| Test \| Input \| Expected \| Must not \|\n\|---\|---\|---\|---\|---\|\n\| Unsigned rejected \| check\.cjs \| `k1\.payload` \| rejected \| accept it \|\n\| Signed accepted \| check\.cjs \| a correctly signed token \| accepted \| reject it \|\n\n## Contracts changed\nThe token format above\.\n\n## Preservation\nCorrectly signed tokens keep working\.\n$'
---
