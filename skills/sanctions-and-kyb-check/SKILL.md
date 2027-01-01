---
name: sanctions-and-kyb-check
description: "Screen people, companies, crypto wallets and transactions against sanctions lists through the remote 1gateway API, paid per call with x402 (USDC), no API key. Use before an agent pays, onboards or trades with someone: OFAC, EU and UK name search, OFAC wallet screening, legal-entity (LEI) lookup and EU VAT validation."
license: MIT
homepage: https://1gateway.dev
metadata:
  author: code0xff
  version: "1.0.1"
  openclaw:
    emoji: "✅"
    homepage: https://1gateway.dev
    requires:
      anyBins: ["npx", "curl", "node"]
    envVars:
      - name: X402_WALLET_KEY
        required: false
        description: "Only for the optional @x402/fetch snippet: private key of a low-balance Base wallet with USDC. The other ways to pay do not need it."
  tags: ["sanctions","ofac","kyb","compliance","aml"]
---

<!-- Generated file: see github.com/code0xff/1gateway-examples -->

# Sanctions and business checks

Calls the hosted [1gateway](https://1gateway.dev) API. Nothing to install or host, no signup, no API key. Each call is paid in USDC
through x402, and a failed call (any 4xx or 5xx) is not charged.

## Which route to use

| When | Route | Price (USDC) |
|---|---|---|
| A company: sanctions, legal identity and EU VAT together | `/v1/kyb/check` | $0.02 |
| A name: person, company or vessel | `/v1/compliance/sanctions` | $0.005 |
| One crypto address | `/v1/compliance/sanctions/address` | $0.005 |
| Up to 50 crypto addresses | `/v1/compliance/sanctions/address/batch` | $0.01 |
| Every party of a transaction | `/v1/compliance/sanctions/tx` | $0.01 |
| Whether an issuer froze USDC, USDT or EURC for an address | `/v1/compliance/stablecoin-freezes` | $0.003 to $0.006 |

## Reading the result

- A name match is a lead to review, not proof that it is the same person. Compare country, date of birth or identifiers.
- No match means no match on the lists and date shown in the answer. It is not legal clearance.
- Send only what the check needs: a name and a country are usually enough.

## How to pay

These calls spend real money. Tell the user the price and get their approval before the first paid call, and stop at the
budget they set. Seeing the price is free: `curl -i "https://1gateway.dev/v1/compliance/sanctions?name=Lazarus%20Group"` answers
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
  spendControls: { maxAmountPerPayment: "$0.005" }, // refuse anything pricier than expected
});
const res = await payFetch("https://1gateway.dev/v1/compliance/sanctions?name=Lazarus%20Group");
console.log(await res.json());
```

## Calls

### Run a KYB check: sanctions, LEI identity and EU VAT number ($0.02)

`GET /v1/kyb/check`

- `name` (required): Company or person name in Latin script
- `country`: ISO 3166-1 alpha-2 country of the legal address (narrows the LEI search)
- `lei`: Legal Entity Identifier, if known (exact LEI lookup instead of name search)
- `vat`: EU VAT number with country prefix (Greece = EL), validated in VIES

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/kyb/check?name=Siemens%20AG" --max-amount 0.02
```

### Search the OFAC SDN list for a person, company or vessel ($0.005)

`GET /v1/compliance/sanctions`

- `name` (required): Person, company, vessel or aircraft name in Latin script; fuzzy match over SDN names and aliases
- `type`: Only match this SDN entry type
- `min_score`: Name match threshold 0.6-1 (default 0.85)
- `limit`: Max matches (default 10)
- `lists`: Lists to search: ofac (default), eu, uk, comma-separated, or all

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/compliance/sanctions?name=Lazarus%20Group" --max-amount 0.005
```

### Check a crypto wallet address against the OFAC SDN list ($0.005)

`GET /v1/compliance/sanctions/address`

- `address` (required): Crypto address to check (0x… EVM, BTC, TRX, SOL, …)
- `chain`: Optional chain (ethereum, base, bitcoin, tron, solana, …): checks the address format and marks listings on that network

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/compliance/sanctions/address?address=0x098B716B8Aaf21512996dC57EB0615e2383E2f96" --max-amount 0.005
```

### Check up to 50 crypto wallet addresses against OFAC ($0.01)

`GET /v1/compliance/sanctions/address/batch`, or `POST` with JSON

- `addresses` (required): 1-50 crypto addresses, comma-separated (0x… EVM, BTC, TRX, SOL, LTC, XMR, …)

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/compliance/sanctions/address/batch?addresses=0x098B716B8Aaf21512996dC57EB0615e2383E2f96%2CTNiq9AXBp9EjUqhDhrwrfvAA8U3GUQZH81" --max-amount 0.01
```

### Check every party of a transaction against OFAC wallets ($0.01)

`GET /v1/compliance/sanctions/tx`

- `tx` (required): Transaction hash (0x…, Base) or signature (base58, Solana)
- `chain`: Chain: base (default) or solana, or the CAIP-2 id

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/compliance/sanctions/tx?tx=0xffbdcb7953401111c60d780212c77c6e01f82295cda8670a9e63a2574a01be32" --max-amount 0.01
```

### Monitor USDC, USDT and EURC issuer freezes for an address ($0.003 to $0.006)

`GET /v1/compliance/stablecoin-freezes`

- `address`: Only events for this address, plus its live frozen status on each token
- `days`: Look-back window in days (default 1)
- `chain`: Chain filter (default all)
- `token`: Only this token

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/compliance/stablecoin-freezes" --max-amount 0.003
```

## More

- Every route, parameter and response shape: https://1gateway.dev/agents.md · OpenAPI: https://1gateway.dev/openapi.json
- The same tools over MCP: `https://1gateway.dev/mcp` · Status: https://1gateway.dev/status
- The 402 quote is always the authoritative price.
