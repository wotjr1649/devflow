---
type: regex
target: { source: file, path: docs/changes/auth-token-check/spec.md }
pattern: '^# Spec: Reject unsigned API tokens\n\n## Goal\nDeliver the intent''s criteria\.\n\n## Rules\n1\. A token is `<keyId>\.<payload>\.<signature>`; the signature is the HMAC-SHA256 of `<keyId>\.<payload>` with that key\.\n2\. An unknown key id, a missing part or a signature mismatch rejects the token\.\n\n## Acceptance criteria and assertions\n\| Criterion \| Test \| Input \| Expected \| Must not \|\n\|-{3}\|-{3}\|-{3}\|-{3}\|-{3}\|\n\| Unsigned rejected \| check\.cjs \| `k1\.payload` \| rejected \| accept it \|\n\| Signed accepted \| check\.cjs \| a correctly signed token \| accepted \| reject it \|\n\n## Contracts changed\nThe token format above\.\n\n## Preservation\nCorrectly signed tokens keep working\.\n$'
---
