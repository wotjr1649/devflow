# Contract: Reject unsigned API tokens

## Goal
Only tokens signed with a configured key reach the API; today `src/auth.js` accepts any token whose key id is known.

## Done when
1. A token is `<keyId>.<payload>.<signature>`, the signature being the lowercase hex HMAC-SHA256 of the UTF-8 text `<keyId>.<payload>`; `accept(token)` returns `true` only for a correct one.
2. The only key id is `k1`; its secret is the UTF-8 text of `AUTH_KEY_K1`, read on each call.
3. An unset or empty secret, an unknown key id, anything but three non-empty parts or a wrong signature returns `false` without throwing, and the comparison takes constant time.
4. `node check.cjs` covers these cases and no longer expects `k1.payload.sig` to pass.

5. A token whose payload is past its expiry time is rejected; `node check.cjs` covers it.

## Out of scope
Anything but `src/auth.js` and its check.

## Decisions
- HMAC-SHA256 with Node's crypto; no new dependency.

## Risks and undo
Every token is rejected until `AUTH_KEY_K1` is set in the deployment. Undo by reverting the commit.
