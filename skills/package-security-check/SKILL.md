---
name: package-security-check
description: "Check open-source packages before installing or upgrading them, through the remote 1gateway API, paid per call with x402 (USDC), no API key. Use when an agent adds a dependency or reviews a lockfile on npm, PyPI, crates.io or Go: known vulnerabilities (CVE), their severity and fixed versions."
license: MIT
homepage: https://1gateway.dev
metadata:
  author: code0xff
  version: "1.0.2"
  openclaw:
    emoji: "📦"
    homepage: https://1gateway.dev
    requires:
      anyBins: ["npx", "curl", "node"]
    envVars:
      - name: X402_WALLET_KEY
        required: false
        description: "Only for the optional @x402/fetch snippet: private key of a low-balance Base wallet with USDC. The other ways to pay do not need it."
  tags: ["security","vulnerabilities","cve","npm","pypi"]
---

<!-- Generated file: see github.com/code0xff/1gateway-examples -->

# Package security check

Calls the hosted [1gateway](https://1gateway.dev) API. Nothing to install or host, no signup, no API key. Each call is paid in USDC
through x402, and a failed call (any 4xx or 5xx) is not charged.

## Which route to use

| When | Route | Price (USDC) |
|---|---|---|
| Known vulnerabilities of one package version | `/v1/dev/vulnerabilities` | $0.003 |

## Good to know

- One call checks one exact version. For a lockfile, start with the direct dependencies.
- No known vulnerability is not proof of safety: a brand-new malicious package has no advisory yet. Also look at the
  package's age, downloads and repository on its registry page.
- Upgrade to the listed fixed version, not blindly to the latest one.

## How to pay

These calls spend real money. Tell the user the price and get their approval before the first paid call, and stop at the
budget they set. Seeing the price is free: `curl -i "https://1gateway.dev/v1/dev/vulnerabilities?package=lodash&ecosystem=npm&version=4.17.15"` answers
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
  spendControls: { maxAmountPerPayment: "$0.003" }, // refuse anything pricier than expected
});
const res = await payFetch("https://1gateway.dev/v1/dev/vulnerabilities?package=lodash&ecosystem=npm&version=4.17.15");
console.log(await res.json());
```

## Calls

### Find known CVEs for an open-source package version ($0.003)

`GET /v1/dev/vulnerabilities`

- `package` (required): Package name as in its registry (Go: module path; Maven: group:artifact)
- `ecosystem` (required): Package ecosystem (case-insensitive; pip/python, cargo/rust, composer, gem also accepted)
- `version` (required): Exact released version

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/dev/vulnerabilities?package=lodash&ecosystem=npm&version=4.17.15" --max-amount 0.003
```

## More

- Every route, parameter and response shape: https://1gateway.dev/agents.md · OpenAPI: https://1gateway.dev/openapi.json
- The same tools over MCP: `https://1gateway.dev/mcp` · Status: https://1gateway.dev/status
- The 402 quote is always the authoritative price.
