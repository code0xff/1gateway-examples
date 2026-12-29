---
name: solana-token-check
description: "Rug-pull and scam check for Solana SPL and Token-2022 tokens through the remote 1gateway API, paid per call with x402 (USDC), no API key. Use before an agent buys, accepts or lists a Solana token, to see mint and freeze authority, holder concentration and token extensions, or to follow new pump.fun launches."
license: MIT
homepage: https://1gateway.dev
metadata:
  author: code0xff
  version: "1.0.1"
  openclaw:
    emoji: "🪙"
    homepage: https://1gateway.dev
    requires:
      anyBins: ["npx", "curl", "node"]
    envVars:
      - name: X402_WALLET_KEY
        required: false
        description: "Only for the optional @x402/fetch snippet: private key of a low-balance Base wallet with USDC. The other ways to pay do not need it."
  tags: ["solana","token-safety","rug-pull","pump-fun","spl-token"]
---

<!-- Generated file: see github.com/code0xff/1gateway-examples -->

# Solana token check

Calls the hosted [1gateway](https://1gateway.dev) API. Nothing to install or host, no signup, no API key. Each call is paid in USDC
through x402, and a failed call (any 4xx or 5xx) is not charged.

## Which route to use

| When | Route | Price (USDC) |
|---|---|---|
| Risk signals for one token | `/v1/onchain/solana/token-risk` | $0.01 |
| Supply, decimals, authorities and extensions only | `/v1/onchain/solana/token-info` | $0.002 |
| New pump.fun tokens of the last hour, with risk flags | `/v1/onchain/solana/meme-launches` | $0.005 |

## Reading the result

- A live mint authority means supply can grow; a live freeze authority means holders can be blocked from selling.
- `riskLevel` can be `unknown`. Report that as unknown, never as safe.
- These are signals with evidence, not financial advice.

## How to pay

These calls spend real money. Tell the user the price and get their approval before the first paid call, and stop at the
budget they set. Seeing the price is free: `curl -i "https://1gateway.dev/v1/onchain/solana/token-risk?mint=JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN"` answers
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
const res = await payFetch("https://1gateway.dev/v1/onchain/solana/token-risk?mint=JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN");
console.log(await res.json());
```

## Calls

### Check a Solana token for rug-pull and scam risk ($0.01)

`GET /v1/onchain/solana/token-risk`

- `mint` (required): Token mint address on Solana mainnet (base58, 32 bytes). Bad input → 400, not a mint → 422 (not charged). Mints with millions of token accounts (USDC, USDT, wrapped SOL): the holder share is null, the other checks run

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/onchain/solana/token-risk?mint=JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN" --max-amount 0.01
```

### Get Solana token mint supply, decimals and authorities ($0.002)

`GET /v1/onchain/solana/token-info`

- `mint` (required): Token mint address on Solana mainnet (base58, 32 bytes). Bad input → 400, not a mint → 422 (not charged)

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/onchain/solana/token-info?mint=EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v" --max-amount 0.002
```

### List the last hour of pump.fun launches with risk flags ($0.005)

`GET /v1/onchain/solana/meme-launches`

- `minutes`: Look-back window in minutes (5-60, default 60)
- `limit`: Newest launches detailed (1-20, default 10)

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/onchain/solana/meme-launches" --max-amount 0.005
```

## More

- Every route, parameter and response shape: https://1gateway.dev/agents.md · OpenAPI: https://1gateway.dev/openapi.json
- The same tools over MCP: `https://1gateway.dev/mcp` · Status: https://1gateway.dev/status
- The 402 quote is always the authoritative price.
