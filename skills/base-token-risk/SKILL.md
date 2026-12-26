---
name: base-token-risk
description: "Token safety and scam check for an ERC-20 on Base, Ethereum or Arbitrum through the remote 1gateway API, paid per call with x402 (USDC): honeypot test via buy/sell simulation with taxes, rug-pull signals (owner, mint/pause/blacklist/fee functions, proxy admin, owner-held supply, pool depth), each with onchain evidence. Use before an agent buys, swaps into or integrates an unfamiliar token. Returns signals, not a safe/unsafe verdict."
license: MIT
homepage: https://1gateway.dev
metadata:
  author: code0xff
  version: "1.1.1"
  openclaw:
    emoji: "🛡️"
    homepage: https://1gateway.dev
    requires:
      anyBins: ["npx", "curl", "node"]
    envVars:
      - name: X402_WALLET_KEY
        required: false
        description: "Only for the optional @x402/fetch snippet: private key of a low-balance Base wallet with USDC. The other ways to pay do not need it."
  tags: ["base","ethereum","arbitrum","token-safety","honeypot","rug-pull"]
---

<!-- Generated file: see github.com/code0xff/1gateway-examples -->

# Token risk check (Base, Ethereum, Arbitrum)

Calls the hosted [1gateway](https://1gateway.dev) API. Nothing to install or host, no signup, no API key. Each call is paid in USDC
through x402, and a failed call (any 4xx or 5xx) is not charged.

## Which route to use

| When | Route | Price (USDC) |
|---|---|---|
| Full list of risk signals with evidence | `/v1/onchain/token/risk` | $0.01 |
| The same signals condensed into a short verdict | `/v1/onchain/token/verdict` | $0.011 |
| Who can mint, pause, freeze or upgrade the token | `/v1/onchain/token/controls` | $0.003 |
| Price impact before trading | `/v1/onchain/swap/quote` | $0.002 |

## Reading the result

- Treat it as evidence to weigh, not a guarantee: `notChecked` lists what could not be verified.
- `simulation.sellOk: false` or a high `sellTaxPct` is the classic honeypot signal.
- Owner-controlled mint, pause, blacklist or fee functions and an upgradeable proxy with a personal wallet as admin are
  common rug-pull levers; check `contract.owner.type` (renounced, eoa, contract, undeclared, unknown).
- An invalid address, or one with no contract code, is refused before payment.
- For a Solana token use the `solana-token-check` skill.

## How to pay

These calls spend real money. Tell the user the price and get their approval before the first paid call, and stop at the
budget they set. Seeing the price is free: `curl -i "https://1gateway.dev/v1/onchain/token/risk?address=0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913"` answers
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
const res = await payFetch("https://1gateway.dev/v1/onchain/token/risk?address=0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913");
console.log(await res.json());
```

## Calls

### Check an EVM token for honeypot and rug-pull risk ($0.01)

`GET /v1/onchain/token/risk`

- `address` (required): Token contract (EIP-55 checksum if mixed case). EOA or bad checksum → 400, not charged
- `chain`: EVM chain (default base); monad → 400

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/onchain/token/risk?address=0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913" --max-amount 0.01
```

### Get a short English AI risk verdict for an EVM token ($0.011)

`GET /v1/onchain/token/verdict`

- `address` (required): Token contract on the chosen chain (EIP-55 checksum if mixed case). EOAs, bad checksums → 400 before payment (not charged)
- `chain`: EVM chain (default base); monad → 400

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/onchain/token/verdict?address=0x4ed4E862860beD51a9570b96d89aF5E1B0Efefed" --max-amount 0.011
```

### Check a token issuer's mint, pause, freeze and upgrade controls ($0.003)

`GET /v1/onchain/token/controls`

- `address` (required): Token contract address
- `chain`: Chain (default ethereum)
- `holder`: Also check this holder's blacklist / frozen status and balance

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/onchain/token/controls?address=0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48" --max-amount 0.003
```

### Calculate a DEX swap quote and price impact for up to 5 sizes ($0.002)

`GET /v1/onchain/swap/quote`

- `from` (required): Token sold: ticker (USDC, USDT, ETH/WETH, BTC/cbBTC/WBTC, wstETH, DAI, AERO, ARB… per chain) or 0x address. Unknown → 400 before payment
- `to` (required): Token bought (same format)
- `amounts` (required): 1-5 trade sizes in units of the from token, comma-separated (alias amount)
- `chain`: Chain (default base)

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/onchain/swap/quote?from=USDC&to=ETH&amounts=1000%2C100000" --max-amount 0.002
```

## More

- Every route, parameter and response shape: https://1gateway.dev/agents.md · OpenAPI: https://1gateway.dev/openapi.json
- The same tools over MCP: `https://1gateway.dev/mcp` · Status: https://1gateway.dev/status
- The 402 quote is always the authoritative price.
