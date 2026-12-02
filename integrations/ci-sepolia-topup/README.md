# Sepolia gas top-up for CI and agents

Keeps a Sepolia address funded without faucet logins, captchas or mainnet history. The script reads the
address's balance and, only when it is below a threshold, buys one top-up from 1gateway with an x402
payment (USDC on Base):

| Route | Amount | Price |
|---|---|---|
| `GET /v1/testnet/sepolia-eth?to=0x…` | 0.1 SepETH | $0.05 |
| `GET /v1/testnet/sepolia-eth/1?to=0x…` | 1 SepETH | $0.50 |

Limits per UTC day: 5 SepETH per address (both sizes combined), 20 SepETH overall. Limits and stock are
checked before payment, so a refused call is never charged. The response arrives after the transfer is
confirmed on Sepolia. Sepolia ETH has no monetary value.

## Run locally

```sh
npm install
cp .env.example .env   # fill BUYER_PRIVATE_KEY and TARGET_ADDRESS
npm run topup
```

One run buys at most once and refuses any quote above `MAX_USD` (default $0.50).

## GitHub Actions

Store `BUYER_PRIVATE_KEY` as a repository secret (a fresh wallet with a few dollars of USDC on Base only),
then add a step before the job that needs Sepolia gas:

```yaml
jobs:
  e2e:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
      - name: Top up Sepolia deployer if low
        working-directory: ci-sepolia-topup
        run: npm ci && npm run topup
        env:
          BUYER_PRIVATE_KEY: ${{ secrets.BUYER_PRIVATE_KEY }}
          TARGET_ADDRESS: ${{ vars.SEPOLIA_DEPLOYER }}
          MIN_SEPETH: "0.5"
          TOPUP_SEPETH: "1"
          MAX_USD: "0.50"
      # ... deploy contracts / run tests on Sepolia
```

Copy this folder into your repo (or vendor `topup.ts`) so `working-directory` points at it.
