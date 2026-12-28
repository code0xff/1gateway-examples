---
name: wallet-and-transaction-lookup
description: "Look up wallets and transactions on Base, Ethereum, Arbitrum, Monad and Solana through the remote 1gateway API, paid per call with x402 (USDC), no RPC node or API key. Use when an agent needs token balances, a transaction's status or a plain-English explanation of it, gas costs, an ENS name, or the counterparties of a wallet."
license: MIT
homepage: https://1gateway.dev
metadata:
  author: code0xff
  version: "1.0.2"
  openclaw:
    emoji: "👛"
    homepage: https://1gateway.dev
    requires:
      anyBins: ["npx", "curl", "node"]
    envVars:
      - name: X402_WALLET_KEY
        required: false
        description: "Only for the optional @x402/fetch snippet: private key of a low-balance Base wallet with USDC. The other ways to pay do not need it."
  tags: ["wallet","balances","transaction","solana","base"]
---

<!-- Generated file: see github.com/code0xff/1gateway-examples -->

# Wallet and transaction lookup

Calls the hosted [1gateway](https://1gateway.dev) API. Nothing to install or host, no signup, no API key. Each call is paid in USDC
through x402, and a failed call (any 4xx or 5xx) is not charged.

## Which route to use

| When | Route | Price (USDC) |
|---|---|---|
| Token balances of an EVM wallet | `/v1/onchain/balances` | $0.002 |
| Token balances of a Solana wallet | `/v1/onchain/solana/balances` | $0.002 |
| What a transaction did, in plain English | `/v1/onchain/tx/explain` | $0.005 |
| Status, decoded transfers and fee of an EVM transaction | `/v1/onchain/tx/receipt` | $0.005 |
| Status and balance changes of a Solana transaction | `/v1/onchain/solana/tx` | $0.005 |
| Who a wallet deals with, and who funded it first | `/v1/onchain/wallet-related` | $0.01 |
| Current gas cost per action | `/v1/onchain/gas` | $0.002 |
| ENS name to address, or address to name | `/v1/onchain/ens` | $0.005 |

## Good to know

- Everything here is read-only. No route signs, sends or needs a private key for the wallet you look up.
- Only public addresses and transaction hashes are needed. Never paste a seed phrase or private key into a request.

## How to pay

These calls spend real money. Tell the user the price and get their approval before the first paid call, and stop at the
budget they set. Seeing the price is free: `curl -i "https://1gateway.dev/v1/onchain/balances?address=0x6246eee0355Dd7A93C888fE59e1151388A0cC5a1"` answers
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
const res = await payFetch("https://1gateway.dev/v1/onchain/balances?address=0x6246eee0355Dd7A93C888fE59e1151388A0cC5a1");
console.log(await res.json());
```

## Calls

### Get an EVM wallet's gas token and ERC-20 balances ($0.002)

`GET /v1/onchain/balances`

- `address` (required): Wallet or contract (0x + 40 hex; mixed case must be a valid EIP-55 checksum). Bad input → 400 (not charged)
- `chain`: EVM chain (default base)
- `tokens`: Up to 20 comma-separated ERC-20 contract addresses on the chosen chain. Omit for the default set. A contract that is not an ERC-20 is listed with status not_an_erc20.

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/onchain/balances?address=0x6246eee0355Dd7A93C888fE59e1151388A0cC5a1" --max-amount 0.002
```

### Get a Solana wallet's SOL and token balances ($0.002)

`GET /v1/onchain/solana/balances`

- `address` (required): Wallet address on Solana mainnet (base58, 32 bytes). Bad input → 400 (not charged)

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/onchain/solana/balances?address=CV8t6fnSsckB3bzJSVRxQjVvTgdB35q11Fu3eaF1nz8u" --max-amount 0.002
```

### Summarize a Solana or Base transaction in plain English ($0.005)

`GET /v1/onchain/tx/explain`

- `tx` (required): Base transaction hash (0x + 64 hex) or Solana signature (base58)
- `chain`: Chain: base or solana, or the CAIP-2 id (default: Base for 0x hashes, Solana otherwise)

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/onchain/tx/explain?tx=0xffbdcb7953401111c60d780212c77c6e01f82295cda8670a9e63a2574a01be32" --max-amount 0.005
```

### Get an EVM transaction receipt with decoded transfers ($0.005)

`GET /v1/onchain/tx/receipt`

- `tx` (required): Transaction hash on the chosen chain (0x + 64 hex). Unknown or not yet mined → 404 (not charged)
- `chain`: EVM chain (default base)

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/onchain/tx/receipt?tx=0x284f8abed91b5631ee28bdb1ccfe78374e18c480cb2ab25f28e3bfac5210fe0b" --max-amount 0.005
```

### Get a Solana transaction status with balance changes ($0.005)

`GET /v1/onchain/solana/tx`

- `tx` (required): Transaction signature on Solana mainnet (base58, 64 bytes). Unknown or not yet confirmed → 404 (not charged)

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/onchain/solana/tx?tx=5Xg1wCobkM4jAJNHE6t7B1amt4ch5wq5GrxuhQXXgoAkUPUAjVMC9tQFCvp1awUGfrqZY9L9sLdPieJ97DcDjXtC" --max-amount 0.005
```

### Find a wallet's counterparties and first funder on EVM chains ($0.01)

`GET /v1/onchain/wallet-related`

- `address` (required): Wallet (or contract) on the chosen chain (example: Uniswap v3 WETH/USDC pool on Base, a busy contract; a quiet wallet returns 0 transfers, not an error)
- `chain`: EVM chain (default base)
- `hours`: Look-back in hours (default 6; max 24, Arbitrum max 6, Monad max 2 and default 2). On Base one call reads at most the newest 44,000 blocks, about 2.4 hours; window.coveredHours says what was read
- `limit`: Counterparty rows (default 15)

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/onchain/wallet-related?address=0xd0b53D9277642d899DF5C87A3966A349A798F224" --max-amount 0.01
```

### Estimate gas and fees per action on major EVM chains ($0.002)

`GET /v1/onchain/gas`

- `chain`: Chain (default base); all = the four compared. Bad value → 400 before payment (not charged)

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/onchain/gas" --max-amount 0.002
```

### Resolve an ENS name to an address, or an address to its name ($0.005)

`GET /v1/onchain/ens`

- `name`: ENS name to resolve (normalized with ENSIP-15; invalid → 400 before payment, not charged)
- `address`: Alone: reverse lookup (primary name). With name: also check the name resolves to this address (matchesExpected)

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/onchain/ens" --max-amount 0.005
```

## More

- Every route, parameter and response shape: https://1gateway.dev/agents.md · OpenAPI: https://1gateway.dev/openapi.json
- The same tools over MCP: `https://1gateway.dev/mcp` · Status: https://1gateway.dev/status
- The 402 quote is always the authoritative price.
