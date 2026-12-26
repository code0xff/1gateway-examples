---
name: korea-data
description: "South Korean public data as clean English JSON through the remote 1gateway API, paid per call with x402 (USDC): apartment sale transactions and district price summaries (MOLIT), public holidays (KASI; also US, GB, DE, FR and JP), short-term weather forecasts (KMA), trade statistics (Korea Customs), Bank of Korea ECOS series and statute text. Remote, no install needed. Use when an agent needs Korean real estate, holiday, weather, trade, macro or legal data without a Korean API key."
license: MIT
homepage: https://1gateway.dev
metadata:
  author: code0xff
  version: "1.2.3"
  openclaw:
    emoji: "🇰🇷"
    homepage: https://1gateway.dev
    requires:
      anyBins: ["npx", "curl", "node"]
    envVars:
      - name: X402_WALLET_KEY
        required: false
        description: "Only for the optional @x402/fetch snippet: private key of a low-balance Base wallet with USDC. The other ways to pay do not need it."
  tags: ["korea","real-estate","weather","trade","bank-of-korea"]
---

<!-- Generated file: see github.com/code0xff/1gateway-examples -->

# Korean data

Calls the hosted [1gateway](https://1gateway.dev) API. Nothing to install or host, no signup, no API key. Each call is paid in USDC
through x402, and a failed call (any 4xx or 5xx) is not charged.

## Which route to use

| When | Route | Price (USDC) |
|---|---|---|
| Each apartment sale in a district and month | `/v1/realestate/apartment-trades` | $0.005 |
| Count, median and average price | `/v1/realestate/apartment-trades/summary` | $0.005 |
| Public holidays of a year: KR, US, GB, DE, FR or JP | `/v1/calendar/holidays` | $0.003 |
| Official short-term forecast for a place in Korea | `/v1/weather/forecast` | $0.005 |
| Export headline, 12-month trend and semiconductors | `/v1/trade/pulse` | $0.005 |
| The 10-day export release | `/v1/trade/exports/10day` | $0.005 |
| Exports and imports by product code | `/v1/trade/hs` | $0.005 |
| A Bank of Korea statistics series | `/v1/macro/ecos` | $0.005 |
| The text of a Korean law | `/v1/kr/law` | $0.005 |

## Good to know

- Apartment data uses 5-digit district codes: 11680 Gangnam-gu, 11110 Jongno-gu, 41135 Bundang-gu.
- A period with no data returns 404 and is not charged.
- The sources are Korean government services that sometimes respond slowly or not at all. Such a call is not charged; try later.

## How to pay

These calls spend real money. Tell the user the price and get their approval before the first paid call, and stop at the
budget they set. Seeing the price is free: `curl -i "https://1gateway.dev/v1/calendar/holidays?year=2026&country=KR"` answers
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
const res = await payFetch("https://1gateway.dev/v1/calendar/holidays?year=2026&country=KR");
console.log(await res.json());
```

## Calls

### Fetch Korea apartment sale transactions in KRW and USD ($0.005)

`GET /v1/realestate/apartment-trades`

- `region` (required): 5-digit 시군구 code (LAWD_CD), e.g. 11680 = Seoul Gangnam-gu, 11110 = Jongno-gu, 41135 = Seongnam Bundang-gu. Unknown codes → 400 (not charged).
- `month` (required): Contract month YYYYMM, 200601 to the current month (KST)

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/realestate/apartment-trades?region=11680&month=202609" --max-amount 0.005
```

### Summarize Korea apartment prices for a district and month ($0.005)

`GET /v1/realestate/apartment-trades/summary`

- `region` (required): 5-digit 시군구 code (LAWD_CD), e.g. 11680 = Seoul Gangnam-gu. Unknown codes → 400 (not charged).
- `month` (required): Contract month YYYYMM, 200601 to the current month (KST)

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/realestate/apartment-trades/summary?region=11680&month=202609" --max-amount 0.005
```

### List public holidays for a year: KR, US, GB, DE, FR, JP ($0.003)

`GET /v1/calendar/holidays`

- `year` (required): Year YYYY (KR 2004–2100; other countries 2024–2099)
- `country` (required): Country (GB = England and Wales)

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/calendar/holidays?year=2026&country=KR" --max-amount 0.003
```

### Get a Korea short-term weather forecast by coordinates ($0.005)

`GET /v1/weather/forecast`

- `lat` (required): Latitude, WGS84 decimal degrees (KMA domain ≈ 32–44; outside → 400, not charged)
- `lon` (required): Longitude, WGS84 decimal degrees (KMA domain ≈ 123–133)

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/weather/forecast?lat=37.5665&lon=126.978" --max-amount 0.005
```

### Summarize Korea exports: latest flash and 12-month trend ($0.005)

`GET /v1/trade/pulse`

- `PAYMENT-SIGNATURE`: This endpoint takes no query input. x402 v2 payment payload (base64 JSON) for the paid retry after the 402 quote; omit on the first call.

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/trade/pulse" --max-amount 0.005
```

### Fetch the Korea 10-day export flash from Korea Customs ($0.005)

`GET /v1/trade/exports/10day`

- `month`: Release month YYYYMM (default: latest release; from 201701)
- `period`: 10 (days 1-10), 20 (days 1-20) or full; requires month. Default: latest available for the month

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/trade/exports/10day" --max-amount 0.005
```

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

### Fetch Korean statute text by law name or article ($0.005)

`GET /v1/kr/law`

- `q`: Statute name in Korean (exact name preferred), e.g. 근로기준법. Required unless mst is given.
- `mst`: 법령일련번호 (law serial number) from a previous answer
- `article`: Single article number, e.g. 2 or 제2조
- `limit`: Max articles when no article is given (default 30)
- `offset`: Paging offset in the article list (from page.nextOffset); not with article

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/kr/law?q=%EA%B7%BC%EB%A1%9C%EA%B8%B0%EC%A4%80%EB%B2%95" --max-amount 0.005
```

## More

- Every route, parameter and response shape: https://1gateway.dev/agents.md · OpenAPI: https://1gateway.dev/openapi.json
- The same tools over MCP: `https://1gateway.dev/mcp` · Status: https://1gateway.dev/status
- The 402 quote is always the authoritative price.
