---
name: korea-data
description: "South Korean public data as clean English JSON through the remote 1gateway API, paid per call with x402 (USDC): exports and imports by product code (Korea Customs), Bank of Korea ECOS series, government policy news and official addresses. Remote, no install needed. Use when an agent needs Korean trade, macro, policy or address data without a Korean API key."
license: MIT
homepage: https://1gateway.dev
metadata:
  author: code0xff
  version: "1.3.0"
  openclaw:
    emoji: "🇰🇷"
    homepage: https://1gateway.dev
    requires:
      anyBins: ["npx", "curl", "node"]
    envVars:
      - name: X402_WALLET_KEY
        required: false
        description: "Only for the optional @x402/fetch snippet: private key of a low-balance Base wallet with USDC. The other ways to pay do not need it."
  tags: ["korea","trade","bank-of-korea","policy","address"]
---

<!-- Generated file: see github.com/code0xff/1gateway-examples -->

# Korean data

Calls the hosted [1gateway](https://1gateway.dev) API. Nothing to install or host, no signup, no API key. Each call is paid in USDC
through x402, and a failed call (any 4xx or 5xx) is not charged.

## Which route to use

| When | Route | Price (USDC) |
|---|---|---|
| Exports and imports by product code | `/v1/trade/hs` | $0.005 |
| A Bank of Korea statistics series | `/v1/macro/ecos` | $0.005 |
| Recent government policy news | `/v1/kr/policy/latest` | $0.005 |
| The official form of a Korean address | `/v1/kr/address` | $0.002 |

## Good to know

- A period with no data returns 404 and is not charged.
- The sources are Korean government services that sometimes respond slowly or not at all. Such a call is not charged.

## How to pay

These calls spend real money. Tell the user the price and get their approval before the first paid call, and stop at the
budget they set. Seeing the price is free: `curl -i "https://1gateway.dev/v1/macro/ecos?stat=722Y001&cycle=M&start=202401&end=202412"` answers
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
const res = await payFetch("https://1gateway.dev/v1/macro/ecos?stat=722Y001&cycle=M&start=202401&end=202412");
console.log(await res.json());
```

## Calls

### Fetch Korea monthly exports and imports by HS code ($0.005)

`GET /v1/trade/hs`

- `hs` (required): HS code prefix, 2-10 digits (e.g. 8542 integrated circuits, 870323 passenger cars)
- `month`: Month YYYYMM (default: latest finalized month)
- `limit`: Max 10-digit lines returned (1-100, default 20)
- `sort`: Line order (default exports)

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/trade/hs?hs=8542" --max-amount 0.005
```

### Fetch a Bank of Korea ECOS statistics series ($0.005)

`GET /v1/macro/ecos`

- `stat` (required): ECOS statistic table code, e.g. 722Y001 (base rate). Non-BOK tables → 403 (not charged).
- `cycle` (required): A annual, S semi-annual, Q quarterly, M monthly, SM semi-monthly, D daily
- `start` (required): Start period in ECOS format (A: YYYY, Q: YYYYQn, M: YYYYMM, D: YYYYMMDD)
- `end` (required): End period, same format as start
- `item`: Item code 1 (e.g. 0101000); item1 is the same
- `item2`: Item code 2 (positional; an empty earlier slot becomes the ? wildcard)
- `item3`: Item code 3 (positional)
- `item4`: Item code 4 (positional)

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/macro/ecos?stat=722Y001&cycle=M&start=202401&end=202412" --max-amount 0.005
```

### List the latest Korean government policy notices in English ($0.005)

`GET /v1/kr/policy/latest`

- `q`: Keyword filter, Korean or English: English terms match whole words, common topics match both languages (AI = 인공지능); Korean title hits first
- `date`: Only items published that KST day
- `limit`: Max items (default 5)

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/kr/policy/latest?q=safety" --max-amount 0.005
```

### Look up an official Korean address, English form and postcode ($0.002)

`GET /v1/kr/address`

- `q` (required): Korean address or part of it (2+ chars; at most 40 Korean characters; no SQL words or % = > < [ ]); bad input → 400, not charged
- `limit`: Matches returned (default 3)

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/kr/address?q=%ED%85%8C%ED%97%A4%EB%9E%80%EB%A1%9C%20152" --max-amount 0.002
```

## More

- Every route, parameter and response shape: https://1gateway.dev/agents.md · OpenAPI: https://1gateway.dev/openapi.json
- The same tools over MCP: `https://1gateway.dev/mcp` · Status: https://1gateway.dev/status
- The 402 quote is always the authoritative price.
