# Verify 1gateway webhooks

1gateway can call your URL when something happens: a watch fires, a timer is due, a person answers an approval, an
email recipient gives consent, an Agent Run finishes, or a scheduled job pauses. Every such request is signed, so your
receiver can tell that it came from 1gateway and was not changed on the way.

```
x-1gateway-signature: t=<unix seconds>,v1=<hex HMAC-SHA256 of "<t>.<raw body>">
x-1gateway-event:     the event name (for example watch.price_below)
```

- **Key:** the lowercase hex string of SHA-256(secret), used as text. `secret` is the one-time secret the create call
  returned (for example the `secret` field of `POST /v1/agent/watch`). It is shown once; keep it on your server.
- **Message:** the timestamp, a dot, and the request body exactly as received. Verify before you parse the JSON.
- **Replays:** reject a `t` more than 5 minutes away from your clock.
- **Retries:** answer 2xx quickly. A failed delivery is retried after 1, 5 and 30 minutes, so handle an event twice
  without harm.

This is a shared-secret signature (HMAC), the same idea as Stripe or GitHub webhooks. No public key is needed: only you
and 1gateway know the secret.

## Files

| File | What it is |
|---|---|
| [verify.ts](verify.ts) | `verify1gateway(secret, header, rawBody)` for Node.js (TypeScript), no dependencies |
| [server.ts](server.ts) | A minimal receiver: `WEBHOOK_SECRET=<secret> npx tsx examples/webhook-verify/server.ts` |
| [verify.py](verify.py) | `verify_1gateway(secret, header, raw_body)` for Python 3.10+, standard library only |
| [vectors.json](vectors.json) | A request signed the way the 1gateway server signs, used by the tests |

## Test

```bash
npm run webhook-verify-test            # from the repo root (TypeScript, via tsx)
python3 -m unittest test_verify
```

Node.js 20 or later; `npm install` at the repo root first.
