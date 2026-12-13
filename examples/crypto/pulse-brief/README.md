# pulse-brief

An agent reads a one-call crypto market snapshot (BTC, ETH, SOL, Fear & Greed, funding, stablecoin supply) and turns it into a three-line brief before it acts.

**Cost per run: $0.002 USDC on Base.** Prices come from the live HTTP 402 quote (checked 2026-12-14); `--dry` fetches them again for you.

| Call | Price | Why |
|---|---|---|
| `GET /v1/crypto/pulse` | $0.002 | one-call market snapshot |

Source: [`run.ts`](run.ts). No inputs.

## See the price first (no wallet, nothing is paid)

```bash
npm install
npm run pulse-brief -- --dry
```

`--dry` sends the calls without payment, reads each 402 quote, prints the total and stops.
A quote also checks your inputs: a bad input is rejected with HTTP 400 before payment and is not charged.

## Run it

```bash
npm run wallet        # creates a local wallet in .env (key never printed) and shows its address
# send a few dollars of USDC on Base to that address, then:
npm run pulse-brief
```

Spend limits (both are checked against the live quote before each payment; the script refuses and exits if a price is above them):

| Flag | Env | Default |
|---|---|---|
| `--max-per-call <usd>` | `MAX_USD_PER_CALL` | 0.01 |
| `--max-total <usd>` | `MAX_USD_TOTAL` | 0.02 |

Each call prints a receipt with a Basescan link. A call that fails (4xx or 5xx) is not charged.

## Example output

```text
Price check (free, nothing is paid), 1 call:
  crypto/pulse       $0.002
  Total              $0.002

[crypto/pulse] paid $0.002  paid, tx https://basescan.org/tx/0x…

## Brief
- Prices: BTC $<price> (<change>% 24h), ETH …, SOL …
- Mood: Fear & Greed <n> (<label>); OI-weighted funding <x>% APR
- Stablecoin supply, 24h net change: <y>%
```

Output is derived statistics and signals, not investment advice. The numbers above are placeholders, not live data.
