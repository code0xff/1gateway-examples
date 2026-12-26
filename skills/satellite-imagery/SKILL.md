---
name: satellite-imagery
description: "Recent satellite images of any place on Earth through the remote 1gateway API, paid per call with x402 (USDC), no API key. Use when an agent must see a location from space, compare it before and after a date (construction, fire, flood, harvest), or measure vegetation over several months with Sentinel-2 NDVI."
license: MIT
homepage: https://1gateway.dev
metadata:
  author: code0xff
  version: "1.0.1"
  openclaw:
    emoji: "🛰️"
    homepage: https://1gateway.dev
    requires:
      anyBins: ["npx", "curl", "node"]
    envVars:
      - name: X402_WALLET_KEY
        required: false
        description: "Only for the optional @x402/fetch snippet: private key of a low-balance Base wallet with USDC. The other ways to pay do not need it."
  tags: ["satellite","sentinel-2","ndvi","earth-observation","agriculture"]
---

<!-- Generated file: see github.com/code0xff/1gateway-examples -->

# Satellite imagery

Calls the hosted [1gateway](https://1gateway.dev) API. Nothing to install or host, no signup, no API key. Each call is paid in USDC
through x402, and a failed call (any 4xx or 5xx) is not charged.

## Which route to use

| When | Route | Price (USDC) |
|---|---|---|
| The clearest recent image | `/v1/geo/satellite` | $0.01 |
| Two dates side by side | `/v1/geo/satellite/compare` | $0.02 |
| Monthly vegetation values | `/v1/geo/satellite/trend` | $0.012 |

## Good to know

- One pixel covers about 10 meters: buildings, fields and roads are visible, cars and people are not.
- Report the date of the scene that was used and its cloud cover, not the date you asked for.
- Compare the same season in different years, or vegetation changes will look like damage.

## How to pay

These calls spend real money. Tell the user the price and get their approval before the first paid call, and stop at the
budget they set. Seeing the price is free: `curl -i "https://1gateway.dev/v1/geo/satellite?lat=37.5665&lon=126.978"` answers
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
  spendControls: { maxAmountPerPayment: "$0.01" }, // refuse anything pricier than expected
});
const res = await payFetch("https://1gateway.dev/v1/geo/satellite?lat=37.5665&lon=126.978");
console.log(await res.json());
```

## Calls

### Fetch the clearest recent Sentinel-2 satellite image ($0.01)

`GET /v1/geo/satellite`

- `lat` (required): Latitude, WGS84 decimal degrees
- `lon` (required): Longitude, WGS84 decimal degrees
- `radius_m`: Half-width of the square area in meters (default 2000)
- `mode`: Rendering (default true_color); URLs for the other modes are returned too
- `date`: Latest acceptable scene date YYYY-MM-DD (default today; 2017-01-01 or later)
- `days`: Look-back window in days before date (default 30)
- `max_cloud`: Target max cloud % inside the area (default 40); if no scene meets it the clearest is returned with fulfillment=best_available
- `size`: Image width/height in px (default 1024)

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/geo/satellite?lat=37.5665&lon=126.978" --max-amount 0.01
```

### Compare before and after Sentinel-2 images with NDVI change ($0.02)

`GET /v1/geo/satellite/compare`

- `lat` (required): Latitude, WGS84 decimal degrees
- `lon` (required): Longitude, WGS84 decimal degrees
- `radius_m`: Half-width of the square area in meters (default 2000)
- `before` (required): Earlier date YYYY-MM-DD (2017-01-01 or later)
- `after` (required): Later date YYYY-MM-DD, at least 20 days after before
- `window_days`: Search ± days around each date (default 15)
- `size`: Image width/height in px (default 768)

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/geo/satellite/compare?lat=37.5665&lon=126.978&before=2026-04-15&after=2026-10-08" --max-amount 0.02
```

### Analyze a monthly vegetation NDVI trend from Sentinel-2 ($0.012)

`GET /v1/geo/satellite/trend`

- `lat` (required): Latitude, WGS84 decimal degrees
- `lon` (required): Longitude, WGS84 decimal degrees
- `radius_m`: Half-width of the square area in meters (default 2000)
- `months`: Number of calendar months ending with the end month (default 6)
- `end`: Last date YYYY-MM-DD (default today)

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/geo/satellite/trend?lat=36.35&lon=127.38" --max-amount 0.012
```

## More

- Every route, parameter and response shape: https://1gateway.dev/agents.md · OpenAPI: https://1gateway.dev/openapi.json
- The same tools over MCP: `https://1gateway.dev/mcp` · Status: https://1gateway.dev/status
- The 402 quote is always the authoritative price.
