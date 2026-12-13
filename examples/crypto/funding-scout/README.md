# funding-scout

An agent finds the most crowded Hyperliquid perp (highest funding with open interest of at least $1M), checks how unusual that funding is against the coin's own last 7 and 30 days, and compares funding across six DEX venues. The coin from step 1 is passed to steps 2 and 3 with no human in the loop.

**Cost per run: $0.016 USDC on Base.** Prices come from the live HTTP 402 quote (checked 2026-12-14); `--dry` fetches them again for you.

| Call | Price | Why |
|---|---|---|
| `GET /v1/crypto/hyperliquid/screener` | $0.010 | rank perps by funding: find the top coin |
| `GET /v1/crypto/hyperliquid/funding-history` | $0.004 | 7d/30d percentile and z-score of that coin's funding |
| `GET /v1/crypto/perp/funding` | $0.002 | funding on Hyperliquid, dYdX, GMX, Lighter, Paradex and Injective, and the spread |
| **Total** | **$0.016** | |

Source: [`run.ts`](run.ts). Options: `--coin SYMBOL` (skip step 1; then the run costs $0.006), `--min-oi-usd N` (default 1000000), `--hours 24-720` (default 168).

**The verdict rule** is in two constants at the top of `run.ts`: a coin is "crowded" when its 7-day funding percentile is at least 95 and the venue spread is at least 10% APR. Everything else prints "not unusual by this rule". Change the constants to suit you.

The same task through MCP, with Claude making the calls: [`mcp/funding-scout`](../../../mcp/funding-scout/README.md).

## See the price first (no wallet, nothing is paid)

```bash
npm install
npm run funding-scout -- --dry
```

`--dry` sends the calls without payment, reads each 402 quote, prints the total and stops.
A quote also checks your inputs: a bad input is rejected with HTTP 400 before payment and is not charged.

## Run it

```bash
npm run wallet        # creates a local wallet in .env (key never printed) and shows its address
# send a few dollars of USDC on Base to that address, then:
npm run funding-scout
```

Spend limits (both are checked against the live quote before each payment; the script refuses and exits if a price is above them):

| Flag | Env | Default |
|---|---|---|
| `--max-per-call <usd>` | `MAX_USD_PER_CALL` | 0.01 |
| `--max-total <usd>` | `MAX_USD_TOTAL` | 0.02 |

Each call prints a receipt with a Basescan link. A call that fails (4xx or 5xx) is not charged.

## Example output

```text
Price check (free, nothing is paid), 3 calls:
  hl/screener        $0.010
  hl/funding-history $0.004
  perp/funding       $0.002
  Total              $0.016   (caps: $0.010 per call, $0.020 total)

[hl/screener] paid $0.010  paid, tx https://basescan.org/tx/0x…
  top by funding: <COIN>, <x>% APR, open interest $<oi>

[hl/funding-history] paid $0.004  paid, tx https://basescan.org/tx/0x…
  <COIN> funding now <x>% APR; 7d percentile <p>, z-score <z>; 7d avg <a>% APR

[perp/funding] paid $0.002  paid, tx https://basescan.org/tx/0x…
  venues: <venue> <x>%, …
  spread <s>% APR (short <venue>, long <venue>)

## <COIN>: crowded | not unusual by this rule
Spent $0.016 of the $0.020 cap.
```

Output is derived statistics and signals, not investment advice. The numbers above are placeholders, not live data.
