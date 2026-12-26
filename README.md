# 1gateway examples

Examples for [1gateway](https://1gateway.dev): pay-per-call APIs for AI agents. An agent calls an endpoint, gets
HTTP 402 with the price, signs a USDC payment over [x402](https://x402.org) and retries. The call settles onchain.
No signup, no API key: a wallet is the only credential. Responses are clean English JSON.
Failed calls (any 4xx/5xx) are never charged.

- Agent guide (every route, params, example, response shape): https://1gateway.dev/agents.md
- OpenAPI: https://1gateway.dev/openapi.json · llms.txt: https://1gateway.dev/llms.txt
- Remote MCP: `https://1gateway.dev/mcp` (lists tools for free) · Status and uptime: https://1gateway.dev/status

## Use it from Claude, Cursor or any MCP client (start here)

Claude Desktop, Claude Code and Cursor can list 1gateway's tools but cannot sign x402 payments, so the remote URL
alone only returns price quotes. Run the local proxy [`1gateway-mcp`](https://www.npmjs.com/package/1gateway-mcp)
instead: it forwards every tool, and when a call returns a price it pays from your own wallet and retries, within
caps you set (defaults: $1.00 per call, $5.00 per session).

```bash
# Claude Code, crypto tools only (18 tools), capped at $0.01 per call and $0.10 per session
claude mcp add 1gateway -- npx -y 1gateway-mcp --packs crypto --max-per-call 0.01 --max-total 0.10
```

Claude Desktop (`claude_desktop_config.json`) and Cursor (`~/.cursor/mcp.json`):

```json
{
  "mcpServers": {
    "1gateway": {
      "command": "npx",
      "args": ["-y", "1gateway-mcp", "--packs", "crypto", "--max-per-call", "0.01", "--max-total", "0.10"]
    }
  }
}
```

Drop `--packs crypto` to serve every tool. Packs are listed in https://1gateway.dev/agents.md.

**Wallet, option (a): let the proxy create one (default).** With no key set, the first run creates a wallet on your
computer at `~/.1gateway/wallet.json` and prints its address. Send a few dollars of USDC on Base to that address
and paid tools start working. The key never leaves your computer: 1gateway does not see it and cannot recover it,
so back the file up.

**Wallet, option (b): use a key you already have.** Set `ONEGATEWAY_EVM_PRIVATE_KEY` to a dedicated wallet with a small balance:

```bash
claude mcp add 1gateway --env ONEGATEWAY_EVM_PRIVATE_KEY=0xYOUR_PRIVATE_KEY -- npx -y 1gateway-mcp --packs crypto
```

**A funding-scout run.** Ask Claude to find the most crowded Hyperliquid perp, check whether its funding is unusual, and compare
venues. It calls `hl_funding_screener` ($0.010), `hl_funding_history` ($0.004) and `crypto_perp_funding` ($0.002):
**$0.016 per run**. Config, prompt and the expected result shape: [`mcp/funding-scout/`](mcp/funding-scout/README.md).
Setup details for each client: [`mcp/claude-code.md`](mcp/claude-code.md), [`mcp/cursor.md`](mcp/cursor.md).

Without the proxy, `claude mcp add --transport http 1gateway https://1gateway.dev/mcp` (or
`{ "mcpServers": { "1gateway": { "url": "https://1gateway.dev/mcp" } } }` in Cursor) still lists the tools, and an unpaid
`tools/call` returns the price and charges nothing. A paid `tools/call` carries its x402 payment in
`params._meta["x402/payment"]`.

## Crypto and investment examples (scripts)

Each one is a task an agent finishes on its own. Prices are USDC per run on Base from the live 402 quotes (2026-12-14).

| Example | What the agent does | Calls | Cost per run |
|---|---|---|---|
| [pulse-brief](examples/crypto/pulse-brief/README.md) | Reads a one-call market snapshot and summarizes it in three lines | crypto/pulse | $0.002 |
| [funding-scout](examples/crypto/funding-scout/README.md) | Finds the most crowded Hyperliquid perp, checks how unusual its funding is, compares venues | screener, funding-history, perp/funding | $0.016 |
| [token-vet](examples/crypto/token-vet/README.md) | Checks an unfamiliar Base token for risk, price and price impact before buying; stops early on a red flag | token/risk, prices, swap/quote | $0.015 |

```bash
git clone https://github.com/code0xff/1gateway-examples && cd 1gateway-examples
npm install

npm run quote -- /v1/crypto/pulse     # 1. read a price (HTTP 402). No wallet, nothing is paid.
npm run funding-scout -- --dry        # 2. price a whole run: three quotes, prints the total, pays nothing
npm run wallet                        # 3. creates a local wallet in .env (key never printed), shows address and Base USDC balance
npm run funding-scout                 # 4. fund that address with a little USDC on Base, then run it
```

Every script prints its total price before it pays, and refuses to pay above `MAX_USD_PER_CALL` (default $0.01) or
`MAX_USD_TOTAL` (default $0.02). Outputs are derived statistics and signals, not investment advice.

## Agent skills (skills.sh / ClawHub format)

Ready-made skills in [`skills/`](skills). Each is remote, no install needed: the skill only tells the agent how to call the
hosted API and pay for it (AgentCash, Coinbase Wallet MCP, prepaid 1gateway credits or `@x402/fetch`).

<!-- skills:start -->
| Skill | What it covers | Price (USDC/call) |
|---|---|---|
| [`web-research`](skills/web-research/SKILL.md) | Web search, page to Markdown, cited answers, page to JSON, news briefs | $0.002–$0.02 |
| [`crypto-market-data`](skills/crypto-market-data/SKILL.md) | Prices, market pulse, funding across venues, Hyperliquid candles and depth, stablecoins | $0.002–$0.01 |
| [`wallet-and-transaction-lookup`](skills/wallet-and-transaction-lookup/SKILL.md) | Balances, transactions explained, counterparties, gas and ENS on Base, Ethereum, Arbitrum, Monad and Solana | $0.002–$0.01 |
| [`base-token-risk`](skills/base-token-risk/SKILL.md) | Honeypot and rug-pull signals for ERC-20 tokens on Base, Ethereum and Arbitrum | $0.002–$0.011 |
| [`solana-token-check`](skills/solana-token-check/SKILL.md) | Rug-pull signals for Solana tokens, new pump.fun launches | $0.002–$0.01 |
| [`us-company-research`](skills/us-company-research/SKILL.md) | SEC filings, insider trades, 13F holdings, company intelligence, federal rules | $0.003–$0.035 |
| [`sanctions-and-kyb-check`](skills/sanctions-and-kyb-check/SKILL.md) | OFAC, EU and UK screening of names, wallets and transactions; LEI and EU VAT | $0.003–$0.02 |
| [`package-security-check`](skills/package-security-check/SKILL.md) | Known vulnerabilities, license and health of npm, PyPI, crates.io and Go packages | $0.003–$0.01 |
| [`document-tools`](skills/document-tools/SKILL.md) | PDF, DOCX and web page to Markdown, OCR, key facts as JSON, PDF and PNG rendering, screenshots | $0.003–$0.015 |
| [`hwp-remote-to-markdown`](skills/hwp-remote-to-markdown/SKILL.md) | Korean HWP/HWPX (also PDF, DOCX, HTML) to Markdown | $0.003–$0.01 |
| [`ai-media-tools`](skills/ai-media-tools/SKILL.md) | Image generation, image understanding, transcription, speech, translation | $0.003–$0.064 |
| [`agent-run-and-storage`](skills/agent-run-and-storage/SKILL.md) | Isolated code runs, files and pages, key-value data, semantic memory, work queue | $0.002–$0.1848 |
| [`agent-email-and-approval`](skills/agent-email-and-approval/SKILL.md) | Email inbox and sending, human approval, timers, webhook inbox | $0.003–$1.00 |
| [`weather-fx-and-time`](skills/weather-fx-and-time/SKILL.md) | World weather, ECB exchange rates, time zones, meeting times, business days | $0.002–$0.003 |
| [`website-and-domain-check`](skills/website-and-domain-check/SKILL.md) | Uptime, security and SEO audit, DNS and domain age, metadata, email address check | $0.002–$0.01 |
| [`satellite-imagery`](skills/satellite-imagery/SKILL.md) | Recent Sentinel-2 images, before and after, vegetation trend | $0.01–$0.02 |
| [`korea-data`](skills/korea-data/SKILL.md) | Apartment trades, holidays, weather, trade statistics, Bank of Korea series, statutes | $0.003–$0.005 |
| [`korea-company-check`](skills/korea-company-check/SKILL.md) | Korean company lookup, registration status, DART filings in English, public contracts | $0.002–$0.50 |
| [`1gateway-korea-data`](skills/1gateway-korea-data/SKILL.md) | Starter pack: Korean apartments, holidays and companies, plus documents and web pages | $0.002–$0.01 |
<!-- skills:end -->

```bash
npx skills add code0xff/1gateway-examples                       # pick skills and agents interactively
npx skills add code0xff/1gateway-examples --skill base-token-risk
```

Each `skills/<name>/` folder is also a ClawHub/OpenClaw skill (`SKILL.md` with `metadata.openclaw`). The files are generated:
edit [`scripts/skills-data.mjs`](scripts/skills-data.mjs), then run `npm run skills`. `npm run skills:check` fails when a price or
parameter in them no longer matches the live API.

## Pay from your own code

```bash
cp .env.example .env   # set PRIVATE_KEY (or run npm run wallet), then:
node --env-file=.env --import tsx examples/korea-data.ts
node --env-file=.env --import tsx examples/hwp-to-markdown.ts ./report.hwp
node --env-file=.env --import tsx examples/time-and-satellite.ts
node --env-file=.env --import tsx examples/trading-data.ts
```

The client in [`examples/client.ts`](examples/client.ts) uses `@x402/fetch` + `@x402/evm`: on a 402 it signs a
USDC `transferWithAuthorization` for the quoted amount and retries. It pays on Base. A spend cap
(`MAX_USD_PER_CALL`, default $0.01) refuses any payment above it.

```ts
import { wrapFetchWithPaymentFromConfig } from "@x402/fetch";
import { ExactEvmScheme } from "@x402/evm";
import { privateKeyToAccount } from "viem/accounts";

const payFetch = wrapFetchWithPaymentFromConfig(fetch, {
  schemes: [{ network: "eip155:8453", client: new ExactEvmScheme(privateKeyToAccount(process.env.PRIVATE_KEY as `0x${string}`)) }],
  spendControls: { maxAmountPerPayment: "$0.01" },
});
const res = await payFetch("https://1gateway.dev/v1/calendar/holidays?year=2026");
console.log(await res.json());
```

## Examples

| File | What it does |
|---|---|
| [`examples/quote.ts`](examples/quote.ts) | Unpaid call, decodes the 402 price quote (no wallet) |
| [`examples/wallet.ts`](examples/wallet.ts) | `npm run wallet`: creates a local wallet in `.env` or shows the existing one, with its Base USDC balance. Never prints the key |
| [`examples/crypto/`](examples/crypto/) | pulse-brief, funding-scout, token-vet: each with `--dry` and a total spend cap |
| [`examples/korea-data.ts`](examples/korea-data.ts) | Korean holidays, Gangnam apartment trades, Seoul weather, trade pulse |
| [`examples/hwp-to-markdown.ts`](examples/hwp-to-markdown.ts) | HWP/HWPX (Hancom) file or URL → Markdown |
| [`examples/time-and-satellite.ts`](examples/time-and-satellite.ts) | Time-zone work-hours overlap, business days (KR/US/…), Sentinel-2 satellite compare & trend |
| [`examples/trading-data.ts`](examples/trading-data.ts) | Hyperliquid funding history & extremes/OI movers, batch Base/Solana DEX prices with price impact (older; [funding-scout](examples/crypto/funding-scout/README.md) is the guided version) |
| [`examples/webhook-verify/`](examples/webhook-verify/) | Verify the signature on webhooks from watches, timers, approvals, email, Agent Run and jobs (Node.js, Python) |
| [`integrations/vercel-ai-sdk/`](integrations/vercel-ai-sdk/) | A Vercel AI SDK agent with a tool backed by a paid 1gateway endpoint |
| [`integrations/langchain-python/`](integrations/langchain-python/) | The same agent in Python with LangChain and the official `x402` client |
| [`integrations/agentkit/`](integrations/agentkit/) | Coinbase AgentKit's built-in x402 action provider calling 1gateway |
| [`integrations/ci-sepolia-topup/`](integrations/ci-sepolia-topup/) | Keep a Sepolia deployer funded from CI: buy 0.1 or 1 SepETH only when the balance is low |
| [`mcp/funding-scout/`](mcp/funding-scout/README.md) | Funding scout through Claude and `1gateway-mcp` (`--packs crypto`) |
| [`mcp/claude-code.md`](mcp/claude-code.md) | Claude Code and Claude Desktop: remote server and the paying proxy |
| [`mcp/cursor.md`](mcp/cursor.md) | Cursor: remote server and the paying proxy |

Tests: `npm test` (spend caps, `--dry`, input checks with a mocked API; no network, no payments) and `npm run typecheck`.

## Endpoints and prices

Prices checked against live 402 quotes and `openapi.json` on 2026-12-14, USDC per call. The 402 quote is always authoritative; see `/agents.md` for parameters.

| Path | What | Price |
|---|---|---|
| `/v1/realestate/apartment-trades` | Korea apartment sale transactions (MOLIT) — English JSON with KRW & USD | $0.005 |
| `/v1/realestate/apartment-trades/summary` | Korea apartment price summary for a district-month (count, median/avg price and price per m²) | $0.005 |
| `/v1/macro/ecos` | Bank of Korea ECOS statistics (BOK-authored series only) with attribution | $0.005 |
| `/v1/weather/forecast` | Korea short-term weather forecast (KMA) by latitude/longitude | $0.005 |
| `/v1/calendar/holidays` | Public holidays for a year, English names: Korea (KASI) by default, or `country=US`, `GB`, `DE`, `FR`, `JP` | $0.003 |
| `/v1/trade/exports/10day` | Korea 10-day export flash (Korea Customs): totals, YoY, top items and markets | $0.005 |
| `/v1/trade/hs` | Korea monthly exports/imports by HS code (Korea Customs), English HS descriptions, YoY | $0.005 |
| `/v1/trade/pulse` | Korea Trade Pulse: latest export flash, 12-month trend and semiconductor detail in one call | $0.005 |
| `/v1/web/metadata` | URL metadata / link preview: title, description, Open Graph, Twitter card, icons, feeds, JSON-LD | $0.002 |
| `/v1/domain/lookup` | Domain lookup: DNS records, mail provider, SPF/DMARC, RDAP registrar, creation/expiry dates | $0.005 |
| `/v1/fx/rates` | FX reference rates (ECB): 30 currencies incl. KRW, any base, conversion, last 90 days | $0.002 |
| `/v1/time/convert` | Time-zone conversion: one instant in many zones, DST-aware, offsets, business hours | $0.002 |
| `/v1/web/site-profile` | Site profile: page metadata + security headers + robots/llms.txt + DNS, mail auth and domain age in one call | $0.01 |
| `/v1/onchain/token/risk` | Token risk: honeypot and rug-pull signals (Base, Ethereum, Arbitrum; buy/sell simulation, contract risk signals) | $0.01 |
| `/v1/onchain/prices` | DEX pool prices in USD for Base and Solana tokens, with pool depth and confidence | $0.003 |
| `/v1/onchain/swap/quote` | Swap quotes on Base: effective price and price impact by size, across Uniswap and Aerodrome pools | $0.002 |
| `/v1/crypto/pulse` | Crypto market pulse: BTC/ETH/SOL, Fear & Greed, perp funding, stablecoin supply | $0.002 |
| `/v1/crypto/hyperliquid/screener` | Hyperliquid perps ranked by funding, open interest, volume, basis or premium | $0.01 |
| `/v1/crypto/hyperliquid/funding-history` | Funding history for one perp: averages, percentile and z-score vs 7 and 30 days, open interest change | $0.004 |
| `/v1/crypto/perp/funding` | Funding for one coin on Hyperliquid, dYdX, GMX, Lighter, Paradex and Injective, with the spread | $0.002 |
| `/v1/onchain/balances` | Wallet balances (Base, Ethereum, Arbitrum, Monad): gas token + many ERC-20s in one call, with nonce and contract flag | $0.002 |
| `/v1/onchain/token-info` | ERC-20 token info (Base, Ethereum, Arbitrum, Monad): name, symbol, decimals, total supply, optional holder balance and allowance | $0.002 |
| `/v1/onchain/tx/receipt` | EVM transaction receipt (Base, Ethereum, Arbitrum, Monad): status, decoded ERC-20 transfers, fee, confirmations | $0.005 |
| `/v1/convert/markdown` | Document to Markdown: web pages ($0.003), PDF and DOCX ($0.005), Korean HWP/HWPX ($0.01) | $0.003–$0.01 |

## Agent cloud

Tools an agent uses while it works: storage, scheduling, people and code. Files, key-value data, queues and memories
belong to the paying wallet, so those routes need an EVM payment (Base, Monad, Polygon or Arbitrum); email does too,
because the recipient agrees to mail from one wallet. Watches, timers, approvals, inboxes, webhooks and background runs
return a secret instead: reading their status with it is free, and their webhooks are signed
(see [`examples/webhook-verify/`](examples/webhook-verify/)).

| Path | What | Price |
|---|---|---|
| `/v1/agent/files/upload` | Store a file (PNG, JPEG, WebP, PDF, JSON, CSV, text) for 1-30 days (default 7) with a private or public link on 1storage.dev, or publish an HTML page (up to 1 MB, sandboxed) that people open in a browser | $0.006+ by size and screened text, quoted before payment |
| `/v1/agent/files/info`, `list`, `sign`, `visibility`, `touch`, `delete` | Manage your files: details, list, signed download URL, public/private, keep longer at the same URL, delete | from $0.002 (`touch` $0.003; `sign` and `visibility` can cost more for large files) |
| `/v1/agent/kv/put`, `get`, `list`, `delete`, `touch` | Key-value storage per wallet, TTL 1-90 days | put $0.003, others $0.002 |
| `/v1/agent/queue/push`, `claim`, `ack`, `nack`, `touch`, `stats` | A work queue per wallet: each job goes to one worker, with leases (extend one with `touch`) and dead-lettering | $0.002 each |
| `/v1/agent/memory/put`, `search`, `touch`, `delete` | Notes the wallet saves and finds again by meaning (vector search); `touch` keeps one longer | put $0.005, search $0.003, touch and delete $0.002 |
| `/v1/agent/watch` | Alert on a price, wallet balance, whale transfer, filing, insider trade, Hyperliquid position, sanctions listing or site status, for 1-30 days | $0.001 + $0.002 per day ($0.004 per day for site status) |
| `/v1/agent/timer` | Signed webhook callback later: once, every N seconds, or on a cron schedule in any time zone | $0.003; $0.002 per callback when repeating |
| `/v1/agent/approval` | Ask a person to approve, pick an option or fill in a short form; answer by webhook or polling | $0.01 |
| `/v1/agent/email/send` | Email a person who agreed to mail from your wallet (consent request first, one-click unsubscribe) | $0.02 |
| `/v1/agent/inbox` | An email address for 1, 7 or 30 days that receives mail (codes and links pulled out) and sends or replies through `/v1/agent/email/send`; a chosen name for 30 days; extend with `/v1/agent/inbox/extend` | $0.01 / $0.03 / $0.10; $1 with a chosen name |
| `/v1/agent/webhook` | A public URL that stores incoming requests (webhooks, callbacks) for 1-168 h | $0.01 |
| `/v1/agent/run` | Run Python, Node.js or TypeScript in a fresh container: 30 s in the response, or up to 10 min with `background=true`; HTTP/HTTPS allowed | $0.005; $0.008 in background |
| `/v1/agent/job` | Run code on a schedule (cron or every N seconds), paid per run from prepaid credits | free to create; $0.007 per run in credits |

Prices change; the 402 response and https://1gateway.dev/agents.md always have the current ones.

## Notes

- **Prepaid credits instead of a payment per call.** Sign in with a wallet at https://1gateway.dev/account, buy a $1, $5
  or $20 pack (purchased credits last 365 days), and give an agent a capped key. A call paid with credits costs $0.001
  less than its list price, never less than $0.001. Send `Authorization: Bearer <key>` on HTTP routes or on `POST /mcp`;
  the remote MCP server then pays every tool call from credits, so Claude Desktop, Claude Code and Cursor work without
  the local proxy. Failed calls are not charged either way.
- **Networks.** The API accepts USDC at the same price on Base (`eip155:8453`), Monad (`eip155:143`), Polygon (`eip155:137`),
  Arbitrum (`eip155:42161`), Injective (`eip155:1776`, USDC `0xa00C59fF5a080D2b954d0c75e46E22a0c371235a`) and Solana.
  Every 402 lists each option; Base is listed first. Payments settle through the Coinbase CDP facilitator (Injective through
  1gateway's own), only after a 2xx response.
- The clients here pay on Base. `1gateway-mcp` pays on whichever quoted network it can sign for (set `ONEGATEWAY_NETWORKS` to narrow the list).
  For another network in your own code, use an x402 client for that network.
- Never commit a private key. `.env` is git-ignored; use a wallet that holds only what you plan to spend.
- License: MIT.
