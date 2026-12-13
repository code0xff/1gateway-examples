# token-vet

An agent vets an unfamiliar Base token before buying: risk signals first, then price and pool depth, then the price impact of buying a given size. If the risk call shows a high-severity signal or a failed sell simulation, it stops and does not pay for the other two calls.

**Cost per run: $0.015 ($0.010 if it stops early) USDC on Base.** Prices come from the live HTTP 402 quote (checked 2026-12-14); `--dry` fetches them again for you.

| Call | Price | Why |
|---|---|---|
| `GET /v1/onchain/token/risk` | $0.010 | honeypot simulation, owner/mint/pause signals, pool depth. Signals, not a verdict |
| `GET /v1/onchain/prices` | $0.003 | USD price from pool state, with depth and confidence |
| `GET /v1/onchain/swap/quote` | $0.002 | price impact of buying `--amounts` USD of the token |
| **Total** | **$0.015** | |

Source: [`run.ts`](run.ts). Base only. Options: `--token 0x…` (required when paying; the API checks the address and its checksum before payment), `--amounts 100,1000` (1 to 5 USD sizes).

`--dry` without `--token` uses WETH on Base as a stand-in, because the price does not depend on the token.

Passing the checks is not a safety guarantee. It means these signals did not trigger.

## See the price first (no wallet, nothing is paid)

```bash
npm install
npm run token-vet -- --dry --token 0xYOUR_TOKEN_ADDRESS
```

`--dry` sends the calls without payment, reads each 402 quote, prints the total and stops.
A quote also checks your inputs: a bad input is rejected with HTTP 400 before payment and is not charged.

## Run it

```bash
npm run wallet        # creates a local wallet in .env (key never printed) and shows its address
# send a few dollars of USDC on Base to that address, then:
npm run token-vet -- --token 0xYOUR_TOKEN_ADDRESS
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
  onchain/token/risk $0.010
  onchain/prices     $0.003
  onchain/swap/quote $0.002
  Total              $0.015   (caps: $0.010 per call, $0.020 total)

[onchain/token/risk] paid $0.010  paid, tx https://basescan.org/tx/0x…
  <SYMBOL> (<name>): riskLevel <level>, signals high <h> / medium <m>; buyOk <b>, sellOk <s>
  pool depth about $<d>
[onchain/prices] paid $0.003  …
[onchain/swap/quote] paid $0.002  …
  buy $100: price impact <i>% via <venue>

## No stop signal from these checks. That is not a safety guarantee.
```

Output is derived statistics and signals, not investment advice. The numbers above are placeholders, not live data.
