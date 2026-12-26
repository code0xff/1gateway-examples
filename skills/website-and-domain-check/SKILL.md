---
name: website-and-domain-check
description: "Check a website, domain or email address through the remote 1gateway API, paid per call with x402 (USDC), no API key. Use when an agent must see if a site is up, audit its security headers, SEO and AI readiness, look up DNS, registrar and domain age, read a page's metadata, or check whether an email address can receive mail."
license: MIT
homepage: https://1gateway.dev
metadata:
  author: code0xff
  version: "1.0.1"
  openclaw:
    emoji: "🩺"
    homepage: https://1gateway.dev
    requires:
      anyBins: ["npx", "curl", "node"]
    envVars:
      - name: X402_WALLET_KEY
        required: false
        description: "Only for the optional @x402/fetch snippet: private key of a low-balance Base wallet with USDC. The other ways to pay do not need it."
  tags: ["website-audit","dns","whois","seo","email-verification"]
---

<!-- Generated file: see github.com/code0xff/1gateway-examples -->

# Website and domain check

Calls the hosted [1gateway](https://1gateway.dev) API. Nothing to install or host, no signup, no API key. Each call is paid in USDC
through x402, and a failed call (any 4xx or 5xx) is not charged.

## Which route to use

| When | Route | Price (USDC) |
|---|---|---|
| Is it up, and where does it redirect | `/v1/web/check` | $0.002 |
| Scores and fixes for security, SEO and AI readiness | `/v1/web/audit` | $0.006 |
| DNS, mail setup, registrar and dates | `/v1/domain/lookup` | $0.005 |
| Metadata, headers and domain facts in one call | `/v1/web/site-profile` | $0.01 |
| Title, description and link-preview data | `/v1/web/metadata` | $0.002 |
| Whether an email address looks deliverable | `/v1/email/check` | $0.002 |

## Good to know

- Use one route, not all of them: `/v1/web/site-profile` already includes metadata and domain facts.
- The checks read public information like a normal visitor. They do not scan for vulnerabilities.
- A very young domain or missing mail protection is a warning sign, not proof of fraud.

## How to pay

These calls spend real money. Tell the user the price and get their approval before the first paid call, and stop at the
budget they set. Seeing the price is free: `curl -i "https://1gateway.dev/v1/web/audit?url=stripe.com"` answers
`402` with the quote in the `PAYMENT-REQUIRED` header.

Use whichever of these the user already has:

- **AgentCash:** the `npx agentcash@0.17.1 fetch` commands below, pinned to a fixed version. `--max-amount` refuses a higher price; where the table
  shows a range, the examples allow the lowest price, so raise it only for the option you chose.
- **Coinbase Wallet MCP:** `probe_x402_response` shows the price, `initiate_x402_request` pays it. Pass the same URL, method and
  body, and set `maxPayment`. It pays on Base, Polygon or Arbitrum.
- **1gateway prepaid credits:** send `Authorization: Bearer <agent key>` with a plain HTTP request. The user buys credits and
  makes a capped key at https://1gateway.dev/account. A call costs $0.001 less than its list price, but never less than $0.001.
- **Your own code,** with a wallet that holds only what you plan to spend:

```ts
// npm i @x402/fetch @x402/evm viem
import { wrapFetchWithPaymentFromConfig } from "@x402/fetch";
import { ExactEvmScheme } from "@x402/evm";
import { privateKeyToAccount } from "viem/accounts";
const payFetch = wrapFetchWithPaymentFromConfig(fetch, {
  schemes: [{ network: "eip155:8453", client: new ExactEvmScheme(privateKeyToAccount(process.env.X402_WALLET_KEY as `0x${string}`)) }],
  spendControls: { maxAmountPerPayment: "$0.006" }, // refuse anything pricier than expected
});
const res = await payFetch("https://1gateway.dev/v1/web/audit?url=stripe.com");
console.log(await res.json());
```

## Calls

### Check if a URL is up: status, redirects, HTTPS and timing ($0.002)

`GET /v1/web/check`

- `url` (required): URL or bare domain (https:// assumed); private/internal targets → 400 (not charged)

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/web/check?url=example.com" --max-amount 0.002
```

### Analyze a website for security, SEO, mail auth and AI-readiness ($0.006)

`GET /v1/web/audit`

- `url` (required): Site URL or bare domain (https:// assumed); private/internal targets → 400 (not charged)

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/web/audit?url=stripe.com" --max-amount 0.006
```

### Look up domain DNS, mail provider, SPF/DMARC and registrar ($0.005)

`GET /v1/domain/lookup`

- `domain` (required): Public domain or hostname (punycode for IDNs, e.g. xn--...); a URL is reduced to its hostname. Internal/reserved names → 400 (not charged)

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/domain/lookup?domain=google.com" --max-amount 0.005
```

### Analyze a website: metadata, security headers, DNS and age ($0.01)

`GET /v1/web/site-profile`

- `url` (required): Site URL or bare domain (https:// assumed); private/internal targets → 400 (not charged)

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/web/site-profile?url=stripe.com" --max-amount 0.01
```

### Extract URL metadata: title, Open Graph, icons and JSON-LD ($0.002)

`GET /v1/web/metadata`

- `url` (required): Public http(s) URL; private/internal addresses → 400 (not charged)

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/web/metadata?url=https%3A%2F%2Fdeveloper.mozilla.org%2Fen-US%2F" --max-amount 0.002
```

### Check an email address: syntax, MX, SPF/DMARC, disposable ($0.002)

`GET /v1/email/check`

- `email` (required): Email address to check

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/email/check?email=info%40example.com" --max-amount 0.002
```

## More

- Every route, parameter and response shape: https://1gateway.dev/agents.md · OpenAPI: https://1gateway.dev/openapi.json
- The same tools over MCP: `https://1gateway.dev/mcp` · Status: https://1gateway.dev/status
- The 402 quote is always the authoritative price.
