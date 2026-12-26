---
name: weather-fx-and-time
description: "Everyday facts for agents through the remote 1gateway API, paid per call with x402 (USDC), no API key. Use when an agent needs the weather forecast for any place, official exchange rates or a currency conversion, a time-zone conversion, a meeting time across cities, or a business-day count that skips public holidays."
license: MIT
homepage: https://1gateway.dev
metadata:
  author: code0xff
  version: "1.0.1"
  openclaw:
    emoji: "🌍"
    homepage: https://1gateway.dev
    requires:
      anyBins: ["npx", "curl", "node"]
    envVars:
      - name: X402_WALLET_KEY
        required: false
        description: "Only for the optional @x402/fetch snippet: private key of a low-balance Base wallet with USDC. The other ways to pay do not need it."
  tags: ["weather","exchange-rate","currency","time-zone","business-days"]
---

<!-- Generated file: see github.com/code0xff/1gateway-examples -->

# Weather, exchange rates and time

Calls the hosted [1gateway](https://1gateway.dev) API. Nothing to install or host, no signup, no API key. Each call is paid in USDC
through x402, and a failed call (any 4xx or 5xx) is not charged.

## Which route to use

| When | Route | Price (USDC) |
|---|---|---|
| Current weather and a 10-day forecast by coordinates | `/v1/weather/global` | $0.002 |
| Convert an amount, today or on a past date | `/v1/fx/convert` | $0.002 |
| All reference rates for a base currency | `/v1/fx/rates` | $0.002 |
| One moment in several time zones | `/v1/time/convert` | $0.002 |
| Working hours that several cities share | `/v1/time/overlap` | $0.002 |
| Add or count working days | `/v1/time/business-days` | $0.003 |

## Good to know

- Weather needs latitude and longitude. For a city, use its well-known coordinates.
- Exchange rates are the European Central Bank's daily reference rates. They are not live trading prices, so state the date.
- Time conversion follows daylight saving time. Use names such as `Asia/Seoul`, not `KST`.

## How to pay

These calls spend real money. Tell the user the price and get their approval before the first paid call, and stop at the
budget they set. Seeing the price is free: `curl -i "https://1gateway.dev/v1/weather/global"` answers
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
const res = await payFetch("https://1gateway.dev/v1/weather/global");
console.log(await res.json());
```

## Calls

### Get a worldwide weather forecast for any coordinates ($0.002)

`GET /v1/weather/global`

- `lat`: Latitude, WGS84 decimal degrees (rounded to 0.01); with lon, or use city
- `lon`: Longitude, WGS84 decimal degrees (rounded to 0.01); with lat, or use city
- `city`: City name instead of lat/lon, optional ,CC country code (most populous match; unknown city → 400 before payment)
- `hours`: Hourly steps to return (default 24)
- `tz`: IANA time zone for daily summaries and local hours (default UTC)

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/weather/global" --max-amount 0.002
```

### Convert an amount between currencies at ECB rates ($0.002)

`GET /v1/fx/convert`

- `from` (required): Source currency, ISO 4217 (one of the 30 ECB reference currencies)
- `to` (required): 1–10 comma-separated target currencies. Supported: EUR,USD,JPY,KRW,CNY,GBP,AUD,BRL,CAD,CHF,CZK,DKK,HKD,HUF,IDR,ILS,INR,ISK,MXN,MYR,NOK,NZD,PHP,PLN,RON,SEK,SGD,THB,TRY,ZAR
- `amount`: Amount in the source currency (default 1)
- `date`: Fixing date YYYY-MM-DD from 1999-01-04 (default latest)

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/fx/convert?from=USD&to=KRW%2CJPY" --max-amount 0.002
```

### Get ECB reference FX rates for 30 currencies including KRW ($0.002)

`GET /v1/fx/rates`

- `base`: Base currency, ISO 4217 (one of the 30 ECB reference currencies; default EUR)
- `symbols`: Comma-separated target currencies (default: all). Supported: EUR,USD,JPY,KRW,CNY,GBP,AUD,BRL,CAD,CHF,CZK,DKK,HKD,HUF,IDR,ILS,INR,ISK,MXN,MYR,NOK,NZD,PHP,PLN,RON,SEK,SGD,THB,TRY,ZAR
- `date`: Fixing date YYYY-MM-DD within the last ~90 days (default latest)
- `amount`: Amount in base currency to convert

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/fx/rates?symbols=KRW%2CJPY%2CEUR" --max-amount 0.002
```

### Convert one instant across time zones, DST-aware ($0.002)

`GET /v1/time/convert`

- `to` (required): 1–25 target zones, comma-separated (IANA names like Asia/Seoul, UTC, or abbreviations like KST, PST, CET)
- `from`: Zone of the input local time (default UTC; ignored when time has an offset)
- `time`: ISO 8601 date-time (2026-10-12T09:00, 2026-10-12T09:00:00+09:00), Unix seconds/ms, or now

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/time/convert?to=America%2FNew_York%2CEurope%2FLondon" --max-amount 0.002
```

### Find working-hour overlap across time zones for a meeting ($0.002)

`GET /v1/time/overlap`

- `zones` (required): 2–10 time zones, comma-separated; the first is the anchor whose local date is scanned
- `date`: Meeting date YYYY-MM-DD in the anchor zone (default today UTC)
- `work_start`: Local start of working hours, HH:MM
- `work_end`: Local end of working hours, HH:MM
- `include_weekends`: Count Saturday/Sunday as working days

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/time/overlap?zones=America%2FNew_York%2CEurope%2FLondon%2CAsia%2FSeoul" --max-amount 0.002
```

### Calculate business days, skipping weekends and holidays ($0.003)

`GET /v1/time/business-days`

- `start` (required): Start date YYYY-MM-DD (2004–2099)
- `days`: Business days to add (negative = go back); give days or end (days wins if both)
- `end`: Count business days from start (excluded) to end (included), at most 2 years apart; ignored when days is given
- `country`: Public holiday calendar (omit for weekends only)

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/time/business-days?start=2026-12-22&days=10" --max-amount 0.003
```

## More

- Every route, parameter and response shape: https://1gateway.dev/agents.md · OpenAPI: https://1gateway.dev/openapi.json
- The same tools over MCP: `https://1gateway.dev/mcp` · Status: https://1gateway.dev/status
- The 402 quote is always the authoritative price.
