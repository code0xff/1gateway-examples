---
name: us-company-research
description: "Research U.S.-listed companies from official SEC data through the remote 1gateway API, paid per call with x402 (USDC), no API key. Use when an agent needs 10-K, 10-Q or 8-K filings, insider buys and sells, a fund's 13F holdings, company financials with risk signals, or new federal rules and notices."
license: MIT
homepage: https://1gateway.dev
metadata:
  author: code0xff
  version: "1.0.2"
  openclaw:
    emoji: "🏢"
    homepage: https://1gateway.dev
    requires:
      anyBins: ["npx", "curl", "node"]
    envVars:
      - name: X402_WALLET_KEY
        required: false
        description: "Only for the optional @x402/fetch snippet: private key of a low-balance Base wallet with USDC. The other ways to pay do not need it."
  tags: ["sec","edgar","filings","insider-trading","13f"]
---

<!-- Generated file: see github.com/code0xff/1gateway-examples -->

# U.S. company research

Calls the hosted [1gateway](https://1gateway.dev) API. Nothing to install or host, no signup, no API key. Each call is paid in USDC
through x402, and a failed call (any 4xx or 5xx) is not charged.

## Which route to use

| When | Route | Price (USDC) |
|---|---|---|
| Filings and key financials, or the latest 8-K events | `/v1/filings/us` | $0.003 |
| What officers and directors bought or sold | `/v1/filings/us/insiders` | $0.006 |
| What a fund holds and how it changed | `/v1/filings/us/13f` | $0.004 |
| Profile, three years of financials, risks and news in one call | `/v1/company/intelligence` | $0.035 |
| Federal Register rules and recent disclosures on a topic | `/v1/us/regs` | $0.005 |

## Good to know

- Start with `/v1/filings/us`. `/v1/company/intelligence` costs more and is worth it when you need the whole picture.
- 13F data is filed up to 45 days after the quarter ends, so say which quarter it describes.
- Cite the filing date and link. This is source data, not investment advice.

## How to pay

These calls spend real money. Tell the user the price and get their approval before the first paid call, and stop at the
budget they set. Seeing the price is free: `curl -i "https://1gateway.dev/v1/filings/us?ticker=AAPL"` answers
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
  spendControls: { maxAmountPerPayment: "$0.003" }, // refuse anything pricier than expected
});
const res = await payFetch("https://1gateway.dev/v1/filings/us?ticker=AAPL");
console.log(await res.json());
```

## Calls

### List SEC EDGAR filings for a US-listed company ($0.003)

`GET /v1/filings/us`

- `ticker`: U.S. ticker (AAPL, BRK.B); give ticker or cik
- `cik`: SEC Central Index Key (e.g. 320193); give ticker or cik
- `form`: Only these form types, comma-separated (10-K, 10-Q, 8-K, DEF 14A, S-1, 4, 13F-HR…)
- `start`: Only filings on or after this date (YYYY-MM-DD)
- `limit`: Max filings (default 20)
- `mode`: filings (default); events: 8-K events (without ticker/cik, the newest 8-Ks across EDGAR); financials: key figures and ratios from XBRL (ticker or cik required)
- `items`: Keep only 8-Ks with these item codes, comma-separated (1.01, 2.02, 5.02, 7.01, 8.01…); other forms unaffected

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/filings/us?ticker=AAPL" --max-amount 0.003
```

### List SEC Form 4 insider buys and sells for a company ($0.006)

`GET /v1/filings/us/insiders`

- `ticker`: U.S. issuer ticker (AAPL, BRK.B); give ticker or cik
- `cik`: Issuer SEC CIK (e.g. 320193); give ticker or cik
- `days`: Look-back window in days (default 90)
- `type`: all transactions, open_market (P and S), buy (P) or sell (S)
- `limit`: Newest Form 4 filings to read in the window (1-40, default 20)

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/filings/us/insiders?ticker=AAPL" --max-amount 0.006
```

### Get a fund manager's 13F holdings and quarterly changes ($0.004)

`GET /v1/filings/us/13f`

- `cik`: SEC CIK of the 13F filer (e.g. 1067983 Berkshire Hathaway); give cik or ticker
- `ticker`: Ticker of a listed manager (e.g. BRK-B); give cik or ticker
- `period`: Quarter end (default the latest 13F-HR); unknown period → 404, not charged
- `limit`: Top holdings to return (default 25)

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/filings/us/13f?ticker=BRK-B" --max-amount 0.004
```

### Get a US company profile, financials, risks and news ($0.035)

`GET /v1/company/intelligence`

- `ticker`: U.S. ticker (NVDA, BRK.B); give ticker or cik
- `cik`: SEC Central Index Key; give ticker or cik
- `news`: Include recent news (default true)

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/company/intelligence?ticker=NVDA" --max-amount 0.035
```

### Fetch Federal Register rules and the latest SEC filings ($0.005)

`GET /v1/us/regs`

- `q`: Topic keywords (Federal Register full text; filters SEC filer names). Empty lists are not an error
- `agency`: Federal Register agency slug
- `doc_type`: Federal Register document type
- `form`: SEC forms, comma-separated (8-K, 13F-HR, NPORT-P, 10-K, 10-Q, 6-K, S-1, N-CSR); default 8-K,13F-HR,NPORT-P
- `source`: Which source (default all)
- `days`: Look-back window in days (default 7)
- `limit`: Max items per source (default 10)

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/us/regs" --max-amount 0.005
```

## More

- Every route, parameter and response shape: https://1gateway.dev/agents.md · OpenAPI: https://1gateway.dev/openapi.json
- The same tools over MCP: `https://1gateway.dev/mcp` · Status: https://1gateway.dev/status
- The 402 quote is always the authoritative price.
