---
name: crypto-market-data
description: "Live crypto prices and perpetual-futures data through the remote 1gateway API, paid per call with x402 (USDC), no API key. Use when an agent needs a BTC, ETH, SOL or token price, a market overview, funding rates across venues, Hyperliquid candles, order-book depth or slippage, or stablecoin supply and peg."
license: MIT
homepage: https://1gateway.dev
metadata:
  author: code0xff
  version: "1.0.3"
  openclaw:
    emoji: "📈"
    homepage: https://1gateway.dev
    requires:
      anyBins: ["npx", "curl", "node"]
    envVars:
      - name: X402_WALLET_KEY
        required: false
        description: "Only for the optional @x402/fetch snippet: private key of a low-balance Base wallet with USDC. The other ways to pay do not need it."
  tags: ["crypto","price","hyperliquid","funding-rate","stablecoin"]
---

<!-- Generated file: see github.com/code0xff/1gateway-examples -->

# Crypto market data

Calls the hosted [1gateway](https://1gateway.dev) API. Nothing to install or host, no signup, no API key. Each call is paid in USDC
through x402, and a failed call (any 4xx or 5xx) is not charged.

## Which route to use

| When | Route | Price (USDC) |
|---|---|---|
| Price of a major coin by ticker | `/v1/crypto/price` | $0.002 |
| Price of any Base or Solana token by contract address | `/v1/onchain/prices` | $0.003 |
| Market overview in one call | `/v1/crypto/pulse` | $0.002 |
| One coin's funding compared across venues | `/v1/crypto/perp/funding` | $0.002 |
| Rank every Hyperliquid perp by funding, open interest or volume | `/v1/crypto/hyperliquid/screener` | $0.01 |
| OHLCV history for one market | `/v1/crypto/hyperliquid/candles` | $0.002 |
| Depth and expected slippage for an order size | `/v1/crypto/hyperliquid/orderbook` | $0.004 |
| Stablecoin supply and peg | `/v1/crypto/stablecoins` | $0.002 |

## Reading the result

- Prices come from onchain pools and say which pool, its depth and a confidence. Low depth means the price is easy to move.
- Always report the timestamp with a price.
- This is market data, not advice. The skill never places an order.

## How to pay

These calls spend real money. Tell the user the price and get their approval before the first paid call, and stop at the
budget they set. Seeing the price is free: `curl -i "https://1gateway.dev/v1/crypto/price?symbols=BTC%2CETH"` answers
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
const res = await payFetch("https://1gateway.dev/v1/crypto/price?symbols=BTC%2CETH");
console.log(await res.json());
```

## Calls

### Get a crypto price by ticker from onchain DEX pools ($0.002)

`GET /v1/crypto/price`

- `symbols` (required): 1-5 tickers, comma-separated (BTC, ETH, SOL, USDC, AERO, DEGEN, BONK, JUP, CBBTC, WETH; alias symbol). Unknown ticker → 400 before payment

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/crypto/price?symbols=BTC%2CETH" --max-amount 0.002
```

### Get token prices from onchain DEX pools with depth ($0.003)

`GET /v1/onchain/prices`

- `tokens` (required): Comma-separated chain:address list, max 10 (base:0x… ERC-20, sol:<mint> base58), or tickers BTC, ETH, SOL, USDC, AERO, DEGEN, BONK, JUP. Bad input → 400 before payment (not charged)

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/onchain/prices?tokens=base%3A0x940181a94A35A4569E4529A3CDfB74e38FD98631" --max-amount 0.003
```

### Get a crypto market pulse: prices, sentiment and funding ($0.002)

`GET /v1/crypto/pulse`

- `PAYMENT-SIGNATURE`: This endpoint takes no query input. x402 v2 payment payload (base64 JSON) for the paid retry after the 402 quote; omit on the first call.

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/crypto/pulse" --max-amount 0.002
```

### Compare perp funding rates across DEX venues ($0.002)

`GET /v1/crypto/perp/funding`

- `coin` (required): Hyperliquid perp symbol (BTC, ETH, SOL). Not listed: 400 before payment (not charged); venues that do not list it are reported as unavailable

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/crypto/perp/funding?coin=BTC" --max-amount 0.002
```

### Compare Hyperliquid perps by funding, OI, volume and basis ($0.01)

`GET /v1/crypto/hyperliquid/screener`

- `sort`: Ranking field (default funding = 1h funding rate)
- `order`: desc (highest first, default) or asc
- `limit`: Rows returned (1-50, default 20)
- `min_oi_usd`: Only markets with open interest >= this many USD (default 1,000,000; 0 keeps thin markets)
- `min_volume_usd`: Only markets with 24h notional volume >= this many USD
- `funding`: Funding sign filter (positive = longs pay shorts)
- `min_abs_apr`: Only markets whose \|annualized Hyperliquid funding\| >= this percent

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/crypto/hyperliquid/screener" --max-amount 0.01
```

### Fetch Hyperliquid OHLCV candles with realized volatility ($0.002)

`GET /v1/crypto/hyperliquid/candles`

- `coin` (required): Hyperliquid perp symbol (BTC, ETH, kPEPE) or HIP-3 dex:COIN (xyz:TSLA). Not listed or delisted: 400 before payment (not charged)
- `interval`: Candle interval (default 1h)
- `limit`: Number of candles, newest last (1-500, default 100)
- `start`: Start time: ISO date/time or unix seconds/ms (default end - limit x interval)
- `end`: End time, exclusive: ISO date/time or unix seconds/ms (default now)

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/crypto/hyperliquid/candles?coin=ETH" --max-amount 0.002
```

### Get Hyperliquid order book depth and slippage estimates ($0.004)

`GET /v1/crypto/hyperliquid/orderbook`

- `coin` (required): Hyperliquid perp symbol (BTC, ETH, kPEPE) or HIP-3 dex:COIN (xyz:TSLA). Not listed or delisted: 400 before payment (not charged)
- `amounts_usd`: 1-5 comma-separated order notionals in USD, 10 to 50,000,000 (default 1000,10000,100000)
- `levels`: Book levels per side to return (0-20, default 10)

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/crypto/hyperliquid/orderbook?coin=BTC" --max-amount 0.004
```

### Monitor stablecoin supply, peg and mint-burn flows onchain ($0.002)

`GET /v1/crypto/stablecoins`

- `chain`: Chain filter (default all)
- `symbol`: Only this stablecoin (USDT, USDC, USDS, DAI, USDe, PYUSD, FDUSD, RLUSD, USD1, EURC)
- `peg`: true adds peg rows: Chainlink price, deviation in bp vs $1 (EURC vs EUR/USD), feed age, ok/watch/depeg/stale

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/crypto/stablecoins" --max-amount 0.002
```

## More

- Every route, parameter and response shape: https://1gateway.dev/agents.md · OpenAPI: https://1gateway.dev/openapi.json
- The same tools over MCP: `https://1gateway.dev/mcp` · Status: https://1gateway.dev/status
- The 402 quote is always the authoritative price.
