# 1gateway examples

Examples for [1gateway](https://1gateway.dev): pay-per-call data APIs for AI agents. Each request is paid with
USDC over [x402](https://x402.org) (HTTP 402), on any network listed in the 402 quote. No signup, no API key. Responses are clean English JSON.
Failed calls (any 4xx/5xx) are never charged.

- Agent guide (every route, params, example, response shape): https://1gateway.dev/agents.md
- OpenAPI: https://1gateway.dev/openapi.json · llms.txt: https://1gateway.dev/llms.txt
- Remote MCP: `https://1gateway.dev/mcp` · Status and uptime: https://1gateway.dev/status

## Agent skills (skills.sh / ClawHub format)

Four ready-made skills in [`skills/`](skills). Each is remote, no install needed: the skill only tells the agent
how to call the hosted API with an x402 client (`npx agentcash fetch`, `npx awal x402 pay` or `@x402/fetch`).

| Skill | What | Price (USDC/call) |
|---|---|---|
| [`1gateway-korea-data`](skills/1gateway-korea-data/SKILL.md) | AgentCash-first pack: KR apt/holidays/company + HWP + web read + doc extract (hardcoded fetch URLs) | $0.002–$0.009 |
| [`hwp-remote-to-markdown`](skills/hwp-remote-to-markdown/SKILL.md) | HWP/HWPX (also PDF, DOCX, HTML) to Markdown | $0.0027–$0.009 |
| [`korea-data`](skills/korea-data/SKILL.md) | Apartment trades, holidays, weather, trade stats, Bank of Korea ECOS | $0.0027–$0.0045 |
| [`base-token-risk`](skills/base-token-risk/SKILL.md) | Base ERC-20 token safety check: honeypot and rug-pull signals | $0.009 |

```bash
npx skills add code0xff/1gateway-examples                       # pick skills and agents interactively
npx skills add code0xff/1gateway-examples --skill base-token-risk
```

Each `skills/<name>/` folder is also a ClawHub/OpenClaw skill (`SKILL.md` with `metadata.openclaw`).

## Quick start

```bash
git clone https://github.com/code0xff/1gateway-examples && cd 1gateway-examples
npm install

# 1) No wallet: see the price quote (HTTP 402 + PAYMENT-REQUIRED header)
npm run quote -- "/v1/calendar/holidays?year=2026"

# 2) Pay per call: a wallet with a little USDC on Base (this client pays on Base; use a dedicated low-balance wallet)
cp .env.example .env   # set PRIVATE_KEY, then:
node --env-file=.env --import tsx examples/korea-data.ts
node --env-file=.env --import tsx examples/hwp-to-markdown.ts ./report.hwp
node --env-file=.env --import tsx examples/time-and-satellite.ts
node --env-file=.env --import tsx examples/trading-data.ts
```

The client in [`examples/client.ts`](examples/client.ts) uses `@x402/fetch` + `@x402/evm`: on a 402 it signs a
USDC `transferWithAuthorization` for the quoted amount and retries. A spend cap (`MAX_USD_PER_CALL`, default
$0.01) refuses any payment above it.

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
| [`examples/korea-data.ts`](examples/korea-data.ts) | Korean holidays, Gangnam apartment trades, Seoul weather, trade pulse |
| [`examples/hwp-to-markdown.ts`](examples/hwp-to-markdown.ts) | HWP/HWPX (Hancom) file or URL → Markdown |
| [`examples/time-and-satellite.ts`](examples/time-and-satellite.ts) | Time-zone work-hours overlap, business days (KR/US/…), Sentinel-2 satellite compare & trend |
| [`examples/trading-data.ts`](examples/trading-data.ts) | Hyperliquid funding history & extremes/OI movers, batch Base/Solana DEX prices with price impact |
| [`examples/webhook-verify/`](examples/webhook-verify/) | Verify the signature on webhooks from watches, timers, approvals, email, Agent Run and jobs (Node.js, Python) |
| [`integrations/vercel-ai-sdk/`](integrations/vercel-ai-sdk/) | A Vercel AI SDK agent with a tool backed by a paid 1gateway endpoint |
| [`integrations/langchain-python/`](integrations/langchain-python/) | The same agent in Python with LangChain and the official `x402` client |
| [`integrations/agentkit/`](integrations/agentkit/) | Coinbase AgentKit's built-in x402 action provider calling 1gateway |
| [`integrations/ci-sepolia-topup/`](integrations/ci-sepolia-topup/) | Keep a Sepolia deployer funded from CI: buy 0.1 or 1 SepETH only when the balance is low |
| [`mcp/claude-code.md`](mcp/claude-code.md) | Add the remote MCP server to Claude Code |
| [`mcp/cursor.md`](mcp/cursor.md) | Add the remote MCP server to Cursor |

## MCP

```bash
claude mcp add --transport http 1gateway https://1gateway.dev/mcp
```

Cursor (`~/.cursor/mcp.json`):

```json
{ "mcpServers": { "1gateway": { "url": "https://1gateway.dev/mcp" } } }
```

`tools/list` is free; each `tools/call` is paid with x402 in `params._meta["x402/payment"]`. An unpaid call
returns a payment-required result with the price and charges nothing.

## Endpoints and prices

Prices as of 2026-11-18 (live `openapi.json`), USDC per call. The 402 quote is always authoritative; see `/agents.md` for parameters.

| Path | What | Price |
|---|---|---|
| `/v1/realestate/apartment-trades` | Korea apartment sale transactions (MOLIT) — English JSON with KRW & USD | $0.0045 |
| `/v1/realestate/apartment-trades/summary` | Korea apartment price summary for a district-month (count, median/avg price and price per m²) | $0.0045 |
| `/v1/macro/ecos` | Bank of Korea ECOS statistics (BOK-authored series only) with attribution | $0.0045 |
| `/v1/weather/forecast` | Korea short-term weather forecast (KMA) by latitude/longitude | $0.0045 |
| `/v1/calendar/holidays` | Korea public holidays for a year (KASI), English names | $0.0027 |
| `/v1/trade/exports/10day` | Korea 10-day export flash (Korea Customs): totals, YoY, top items and markets | $0.0045 |
| `/v1/trade/hs` | Korea monthly exports/imports by HS code (Korea Customs), English HS descriptions, YoY | $0.0045 |
| `/v1/trade/pulse` | Korea Trade Pulse: latest export flash, 12-month trend and semiconductor detail in one call | $0.0045 |
| `/v1/web/metadata` | URL metadata / link preview: title, description, Open Graph, Twitter card, icons, feeds, JSON-LD | $0.002 |
| `/v1/domain/lookup` | Domain lookup: DNS records, mail provider, SPF/DMARC, RDAP registrar, creation/expiry dates | $0.0045 |
| `/v1/fx/rates` | FX reference rates (ECB): 30 currencies incl. KRW, any base, conversion, last 90 days | $0.002 |
| `/v1/time/convert` | Time-zone conversion: one instant in many zones, DST-aware, offsets, business hours | $0.002 |
| `/v1/web/site-profile` | Site profile: page metadata + security headers + robots/llms.txt + DNS, mail auth and domain age in one call | $0.009 |
| `/v1/onchain/token/risk` | Token risk: honeypot and rug-pull signals (Base, Ethereum, Arbitrum; buy/sell simulation, contract risk signals) | $0.009 |
| `/v1/onchain/balances` | Wallet balances (Base, Ethereum, Arbitrum, Monad): gas token + many ERC-20s in one call, with nonce and contract flag | $0.002 |
| `/v1/onchain/token-info` | ERC-20 token info (Base, Ethereum, Arbitrum, Monad): name, symbol, decimals, total supply, optional holder balance and allowance | $0.002 |
| `/v1/onchain/tx/receipt` | EVM transaction receipt (Base, Ethereum, Arbitrum, Monad): status, decoded ERC-20 transfers, fee, confirmations | $0.0045 |
| `/v1/convert/markdown` | Document to Markdown: web pages, PDF, DOCX and Korean HWP/HWPX | $0.0027–$0.009 |

## Agent cloud

Tools an agent uses while it works: storage, scheduling, people and code. Files, key-value data, queues and memories
belong to the paying wallet, so those routes need an EVM payment (Base, Monad, Polygon or Arbitrum); email does too,
because the recipient agrees to mail from one wallet. Watches, timers, approvals, inboxes, webhooks and background runs
return a secret instead: reading their status with it is free, and their webhooks are signed
(see [`examples/webhook-verify/`](examples/webhook-verify/)).

| Path | What | Price |
|---|---|---|
| `/v1/agent/files/upload` | Store a file (PNG, JPEG, WebP, PDF, JSON, text) for 1-30 days (default 7); private or public link on 1storage.dev | $0.006+ by size and screened text, quoted before payment |
| `/v1/agent/files/info`, `list`, `sign`, `visibility`, `delete` | Manage your files: details, list, signed download URL, public/private, delete | $0.002 each |
| `/v1/agent/kv/put`, `get`, `list`, `delete`, `touch` | Key-value storage per wallet, TTL 1-90 days | put $0.003, others $0.002 |
| `/v1/agent/queue/push`, `claim`, `ack`, `nack`, `stats` | A work queue per wallet: each job goes to one worker, with leases and dead-lettering | $0.002 each |
| `/v1/agent/memory/put`, `search`, `delete` | Notes the wallet saves and finds again by meaning (vector search) | put $0.005, search $0.003, delete $0.002 |
| `/v1/agent/watch` | Alert on a price, wallet balance, whale transfer, filing, insider trade, Hyperliquid position, sanctions listing or site status, for 1-30 days | $0.001 + $0.002 per day ($0.004 per day for site status) |
| `/v1/agent/timer` | Signed webhook callback later: once, every N seconds, or on a cron schedule in any time zone | $0.003; $0.002 per callback when repeating |
| `/v1/agent/approval` | Ask a person to approve, pick an option or fill in a short form; answer by webhook or polling | $0.01 |
| `/v1/agent/email/send` | Email a person who agreed to mail from your wallet (consent request first, one-click unsubscribe) | $0.02 |
| `/v1/agent/inbox` | A receive-only email address for 1, 7 or 30 days (codes and links pulled out); extend with `/v1/agent/inbox/extend` | $0.01 / $0.03 / $0.10 |
| `/v1/agent/webhook` | A public URL that stores incoming requests (webhooks, callbacks) for 1-168 h | $0.01 |
| `/v1/agent/run` | Run Python, Node.js or TypeScript in a fresh container: 30 s in the response, or up to 10 min with `background=true`; HTTP/HTTPS allowed | $0.005; $0.008 in background |
| `/v1/agent/job` | Run code on a schedule (cron or every N seconds), paid per run from prepaid credits | free to create; $0.007 per run in credits |

Prices change; the 402 response and https://1gateway.dev/agents.md always have the current ones.

## Notes

- The API accepts USDC on Base, Monad, Polygon, Arbitrum and Solana at the same price; every 402 lists each option.
  Payments settle through the Coinbase CDP facilitator, only after a 2xx response.
- Never commit a private key. `.env` is git-ignored; use a wallet that holds only what you plan to spend.
- License: MIT.
