---
name: korea-company-check
description: "Identify and check South Korean companies in English through the remote 1gateway API, paid per call with x402 (USDC), no Korean account or API key. Use when an agent vets a Korean supplier, partner or issuer: find a company by name or number, confirm its business registration is active, read DART filings with English summaries, and see public contracts it won."
license: MIT
homepage: https://1gateway.dev
metadata:
  author: code0xff
  version: "1.0.1"
  openclaw:
    emoji: "🏭"
    homepage: https://1gateway.dev
    requires:
      anyBins: ["npx", "curl", "node"]
    envVars:
      - name: X402_WALLET_KEY
        required: false
        description: "Only for the optional @x402/fetch snippet: private key of a low-balance Base wallet with USDC. The other ways to pay do not need it."
  tags: ["korea","kyb","dart","company-data","supplier-check"]
---

<!-- Generated file: see github.com/code0xff/1gateway-examples -->

# Korean company check

Calls the hosted [1gateway](https://1gateway.dev) API. Nothing to install or host, no signup, no API key. Each call is paid in USDC
through x402, and a failed call (any 4xx or 5xx) is not charged.

## Which route to use

| When | Route | Price (USDC) |
|---|---|---|
| Find the company first: name, business number or stock code | `/v1/kr/company/resolve` | $0.002 |
| Is the registration active, suspended or closed | `/v1/kr/business/status` | $0.002 |
| Identity, tax status, profile and contracts in one call | `/v1/kr/supplier/check` | $0.015 |
| DART registry profile | `/v1/kr/company` | $0.005 |
| Recent disclosures | `/v1/kr/filings` | $0.005 |
| One disclosure explained in English | `/v1/kr/filings/summary` | $0.02 |
| Public contracts it won | `/v1/kr/company/procurement` | $0.01 |
| A full due-diligence report | `/v1/kr/company/report` | $0.50 |

## Good to know

- Resolve the name first: many Korean companies share a name. Confirm the business number with the user when several match.
- `/v1/kr/company/report` costs far more than the other routes. Get the user's approval before calling it.
- Only DART-registered companies have filings. A small private company may have a tax status and nothing else.

## How to pay

These calls spend real money. Tell the user the price and get their approval before the first paid call, and stop at the
budget they set. Seeing the price is free: `curl -i "https://1gateway.dev/v1/kr/company/resolve?q=%EC%82%BC%EC%84%B1%EC%A0%84%EC%9E%90"` answers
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
  spendControls: { maxAmountPerPayment: "$0.002" }, // refuse anything pricier than expected
});
const res = await payFetch("https://1gateway.dev/v1/kr/company/resolve?q=%EC%82%BC%EC%84%B1%EC%A0%84%EC%9E%90");
console.log(await res.json());
```

## Calls

### Resolve a Korean company name or number to a company_id ($0.002)

`GET /v1/kr/company/resolve`

- `q`: Company name (Korean or English), matched exactly after removing legal-form words
- `business_number`: Business registration number (사업자등록번호), 10 digits
- `stock_code`: KRX stock code
- `dart_corp_code`: OpenDART corp_code (8 digits)

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/kr/company/resolve?q=%EC%82%BC%EC%84%B1%EC%A0%84%EC%9E%90" --max-amount 0.002
```

### Check Korean business registration status with NTS ($0.002)

`GET /v1/kr/business/status`

- `business_number` (required): Business registration numbers (사업자등록번호), 10 digits each, comma-separated (max 20); invalid check digit → 400, not charged

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/kr/business/status?business_number=1248100998" --max-amount 0.002
```

### Check a Korean supplier: identity, status, filings, sanctions ($0.015)

`GET /v1/kr/supplier/check`

- `q`: Company name (Korean or English), matched exactly after removing legal-form words
- `business_number`: Business registration number (사업자등록번호), 10 digits
- `stock_code`: KRX stock code
- `dart_corp_code`: OpenDART corp_code (8 digits)

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/kr/supplier/check?q=%EC%82%BC%EC%84%B1%EC%A0%84%EC%9E%90" --max-amount 0.015
```

### Get a Korean company profile from DART and procurement ($0.005)

`GET /v1/kr/company`

- `id` (required): companyId from /v1/kr/company/resolve

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/kr/company?id=kr-dart-00126380" --max-amount 0.005
```

### List recent Korean DART filings for a company or a day ($0.005)

`GET /v1/kr/filings`

- `corp`: DART corp_code (8 digits), KRX stock code (6 characters) or kr-dart-<corp_code>
- `q`: Company name (Korean or English), matched exactly after removing legal-form words
- `date`: Receipt date (KST); with corp, only that day (inside the days window). No filings that day/window → count 0, not an error
- `days`: Look-back window for corp/q (default 30)
- `limit`: Max filings returned (default 20)

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/kr/filings?q=%EC%82%BC%EC%84%B1%EC%A0%84%EC%9E%90" --max-amount 0.005
```

### Summarize a Korean DART filing in English ($0.02)

`GET /v1/kr/filings/summary`

- `rcept_no` (required): DART receipt number (14 digits)

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/kr/filings/summary?rcept_no=20261030801383" --max-amount 0.02
```

### List public-procurement contracts a Korean company won ($0.01)

`GET /v1/kr/company/procurement`

- `id`: companyId from /v1/kr/company/resolve; give id or business_number
- `business_number`: Business registration number; give id or business_number
- `start`: First bid opening date (default: 90 days before end; range at most 92 days)
- `end`: Last bid opening date (default: today)
- `category`: Comma list of goods, works, services, foreign (default all)
- `min_amount`: Only awards of at least this many KRW
- `limit`: Awards per page (default 50)
- `offset`: Paging offset (from page.nextOffset)

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/kr/company/procurement?business_number=1248100998" --max-amount 0.01
```

### Generate a Korean company due-diligence report in English ($0.50)

`GET /v1/kr/company/report`

- `q`: Company name (Korean or English), matched exactly after removing legal-form words
- `business_number`: Business registration number (사업자등록번호), 10 digits
- `stock_code`: KRX stock code
- `dart_corp_code`: OpenDART corp_code (8 digits)
- `format`: markdown adds a readable English Markdown rendering of the same report
- `news`: Include up to 5 recent third-party news headlines (default true)

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/kr/company/report?q=%EC%82%BC%EC%84%B1%EC%A0%84%EC%9E%90" --max-amount 0.5
```

## More

- Every route, parameter and response shape: https://1gateway.dev/agents.md · OpenAPI: https://1gateway.dev/openapi.json
- The same tools over MCP: `https://1gateway.dev/mcp` · Status: https://1gateway.dev/status
- The 402 quote is always the authoritative price.
