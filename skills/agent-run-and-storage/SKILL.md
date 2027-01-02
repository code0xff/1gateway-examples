---
name: agent-run-and-storage
description: "Give an agent a code sandbox and storage without any cloud account, through the remote 1gateway API, paid per call with x402 (USDC). Use when an agent must run Python, JavaScript or TypeScript in isolation, store a file and share a link, publish an HTML page or a small static site, remember notes between runs, or split work across agents with a queue."
license: MIT
homepage: https://1gateway.dev
metadata:
  author: code0xff
  version: "1.0.5"
  openclaw:
    emoji: "⚙️"
    homepage: https://1gateway.dev
    requires:
      anyBins: ["npx", "curl", "node"]
    envVars:
      - name: X402_WALLET_KEY
        required: false
        description: "Only for the optional @x402/fetch snippet: private key of a low-balance Base wallet with USDC. The other ways to pay do not need it."
  tags: ["sandbox","code-execution","file-storage","agent-memory","queue"]
---

<!-- Generated file: see github.com/code0xff/1gateway-examples -->

# Run code and keep state

Calls the hosted [1gateway](https://1gateway.dev) API. Nothing to install or host, no signup, no API key. Each call is paid in USDC
through x402, and a failed call (any 4xx or 5xx) is not charged.

## Which route to use

| When | Route | Price (USDC) |
|---|---|---|
| Run a program in a fresh container | `/v1/agent/run` | $0.005 to $0.01 |
| Store a file, or publish an HTML page or a folder as a site | `/v1/agent/files/upload` | $0.006 to $1.00 |
| Save a value under a key | `/v1/agent/kv/put` | $0.003 |
| Read it back | `/v1/agent/kv/get` | $0.002 |
| Save a note to find later by meaning | `/v1/agent/memory/put` | $0.005 |
| Find saved notes by meaning | `/v1/agent/memory/search` | $0.003 |
| Add a job | `/v1/agent/queue/push` | $0.002 |
| Take the next job; only one worker gets it | `/v1/agent/queue/claim` | $0.002 |
| Mark a job done | `/v1/agent/queue/ack` | $0.002 |

## Good to know

- The paying wallet is the login. What one wallet stores, only that wallet can read, so keep using the same one.
- Runs have pandas, numpy and matplotlib. Files written to `/workspace/out` come back in the answer. A run ends after 30 seconds,
  or 10 minutes with `background=true`.
- Stored data is not encrypted. Do not save passwords, keys or personal data.
- An HTML page (one file, up to 25 MB) opens at its own address, the `pageUrl` in the answer. Scripts, localStorage, calls
  to other APIs, forms, images from any https site and YouTube or map embeds work; wallet code and password fields are refused.
  The answer's `notes` name the parts of the page that will not work. Never put an API key in a page: every visitor can read it.
- A folder can be a site: upload it as one zip with `index.html` at its top (`cd my-site && zip -r ../site.zip .`, then POST
  the zip with `visibility=public`). Relative paths and links between its pages work as in the folder. At most 25 MB unpacked,
  300 files, 100 images and 256 KB of text and script together, so load large libraries from a CDN. A site with many images
  can take up to a minute to upload. To change it, upload the whole folder again with `previous=<file id>`.
- A page can load your other public files (data, .js, .css, sound) by their `url`. Upload new data with `previous=<file id>` and
  the page shows it without being uploaded again. Each file has its own expiry, so extend them together.
- A public file or page can be opened by anyone with the link. Ask the user before publishing their content.

## How to pay

These calls spend real money. Tell the user the price and get their approval before the first paid call, and stop at the
budget they set. Seeing the price is free: `curl -i "https://1gateway.dev/v1/agent/run" -H "content-type: application/json" -d '{"language":"python","code":"import pandas as pd\nprint(pd.Series([1, 2, 3]).mean())"}'` answers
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
  spendControls: { maxAmountPerPayment: "$0.005" }, // refuse anything pricier than expected
});
const res = await payFetch("https://1gateway.dev/v1/agent/run", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({"language":"python","code":"import pandas as pd\nprint(pd.Series([1, 2, 3]).mean())"}),
});
console.log(await res.json());
```

## Calls

### Run Python, JavaScript or TypeScript now or in the background ($0.005 to $0.01)

`GET /v1/agent/run`, or `POST` with JSON

- `language`: python (3.15, default; pandas, numpy, matplotlib, openpyxl, pillow, beautifulsoup4, requests), node (JavaScript on Node.js 26; lodash, date-fns) or typescript (Node.js 26 type stripping, same packages)
- `code` (required): Program source, max 64 KB; runs as /workspace/main.py, main.js or main.ts; write result files to /workspace/out
- `stdin`: Text fed to the program's standard input, max 256 KB
- `files`: Up to 5 ids of your own /v1/agent/files uploads (same paying wallet), copied to /workspace/in/<filename>; 10 MB total
- `background`: true: run up to 10 minutes in the background ($0.008); the answer is an id and a one-time secret, and GET /v1/agent/run/{id} with header x-run-secret returns the result (?wait=0-25 long-polls). Default false: up to 30 s, result in the response ($0.005)
- `credit_budget`: With Authorization: Bearer <credit session>: USD cap (0.001-20, default 0.10) for 1gateway API calls the program makes; each call is charged its credit price
- `notify_email`: Background only (+$0.002): email when the run ends, with a read-only result link for a person (sent once; GET shows notify.status), to an address that already allowed mail from your wallet (/v1/agent/email/send consent)
- `webhook`: Background only: signed POST (x-1gateway-signature, key = hex(SHA-256(secret))) when the run ends

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/agent/run" -m POST -H "content-type: application/json" -b '{"language":"python","code":"import pandas as pd\nprint(pd.Series([1, 2, 3]).mean())"}' --max-amount 0.005
```

### Upload a file or publish an HTML page people can open ($0.006 to $1.00)

`POST /v1/agent/files/upload`

- `visibility`: private (default): download only with a signed link from /v1/agent/files/sign; public: anyone with the url; paid: sold for price (credits only)
- `ttl_days`: Days to keep the file, 1-30 (default 7); same price for any length
- `filename`: Download filename (sanitized)
- `previous`: Id of your earlier file that this one is a new version of. Once the new file is public or for sale, the earlier links lead to it; send the first id every time to keep one link for a daily report
- `name`: Optional address of your choice, https://{name}.1storage.dev, for a public file: $1 in all for 30 days (ttl_days=30). 5-30 lowercase letters, digits, single -; role and brand names refused. It stays with the paying wallet and leads to the newest version; new versions keep it at the normal price
- `price`: With visibility=paid: the sale price in USDC, above 0 and at most 1, up to 6 decimals. Buyers pay the file owner's wallet; 1gateway takes $0.005 per sale from the owner's credits
- `description`: With visibility=paid: what buyers see before paying (checked by the safety model with the file name; see the price rule)
- `confirm_payout`: With visibility=paid, on a wallet's first listing: the owner's own wallet address, confirming that buyers pay it directly
- `networks`: With visibility=paid: where the owner takes USDC: base, injective, or base,injective. Left out: base, or the current list when the file (or the version it follows) is already for sale
- `discoverable`: With visibility=paid: true shows the file in the public list at 1storage.dev, false sells it by its link only. Left out: shown, or the last choice made for the file (its versions share it)
- `preview`: With visibility=paid: id of a public file of the same wallet (png, jpeg, webp, text or json) that buyers see before paying, such as a picture or a data sample. Left out: none

Send the file as the POST body to `https://1gateway.dev/v1/agent/files/upload` (multipart field `file`, or raw bytes); see "How to pay".

### Create or update a key-value entry for the paying wallet ($0.003)

`GET /v1/agent/kv/put`, or `POST` with JSON

- `key` (required): Key, 1-128 chars of A-Z a-z 0-9 . _ : / - (private to the paying wallet)
- `value` (required): Text in a query string, or any JSON value in a POST body; max 64 KB as JSON
- `ttl_days`: Days to keep the value, 1-90 (default 30); extend later with /v1/agent/kv/touch

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/agent/kv/put" -m POST -H "content-type: application/json" -b '{"key":"notes/today","value":{"step":3,"done":["fetch","parse"]},"ttl_days":30}' --max-amount 0.003
```

### Read a key-value entry saved by the paying wallet ($0.002)

`GET /v1/agent/kv/get`

- `key` (required): Key, 1-128 chars of A-Z a-z 0-9 . _ : / - (private to the paying wallet)

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/agent/kv/get?key=notes%2Ftoday" --max-amount 0.002
```

### Add a note to semantic memory for the paying wallet ($0.005)

`GET /v1/agent/memory/put`, or `POST` with JSON

- `text` (required): The note to remember, any language, up to 4,000 characters
- `tags`: Up to 5 comma-separated tags (a-z 0-9 . _ : -), usable as a search filter
- `ttl_days`: Days to keep the memory, 1-90 (default 30)

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/agent/memory/put" -m POST -H "content-type: application/json" -b '{"text":"User prefers BTC longs under 3x leverage","tags":["prefs","risk"],"ttl_days":30}' --max-amount 0.005
```

### Search the paying wallet's saved notes by meaning ($0.003)

`GET /v1/agent/memory/search`

- `q` (required): What to look for, in any language
- `limit`: How many results, 1-20 (default 5)
- `tag`: Only memories with this tag

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/agent/memory/search?q=what%20leverage%20does%20the%20user%20accept" --max-amount 0.003
```

### Add a job message to the paying wallet's work queue ($0.002)

`GET /v1/agent/queue/push`, or `POST` with JSON

- `payload` (required): Text in a query string, or any JSON value in a POST body; max 16 KB as JSON
- `queue`: Queue name, 1-64 chars of A-Z a-z 0-9 . _ : - (default "default"), private to the paying wallet
- `delay_seconds`: Seconds before the message can be claimed, 0-86400 (default 0)
- `ttl_days`: Days to keep the message if nobody acks it, 1-30 (default 7)

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/agent/queue/push" -m POST -H "content-type: application/json" -b '{"queue":"jobs","payload":{"task":"summarize meeting notes","id":"job-1"}}' --max-amount 0.002
```

### Get the next job from the paying wallet's work queue ($0.002)

`GET /v1/agent/queue/claim`

- `queue`: Queue name, 1-64 chars of A-Z a-z 0-9 . _ : - (default "default"), private to the paying wallet
- `lease_seconds`: Seconds the claim lasts, 10-3600 (default 300); unacked messages return to the queue after it
- `ack`: Receipt of a job you finished: acked first, then the next job is claimed (one paid call)
- `dead`: true = claim a dead-lettered message (failed 5 claims) instead; ack discards it, nack requeues it

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/agent/queue/claim" --max-amount 0.002
```

### Remove a finished job from the paying wallet's queue ($0.002)

`GET /v1/agent/queue/ack`

- `receipt` (required): receipt returned by /v1/agent/queue/claim (valid only while that lease lasts)

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/agent/queue/ack?receipt=q_0123456789abcdef01234567.0123456789abcdef0123456789abcdef" --max-amount 0.002
```

## More

- Every route, parameter and response shape: https://1gateway.dev/agents.md · OpenAPI: https://1gateway.dev/openapi.json
- The same tools over MCP: `https://1gateway.dev/mcp` · Status: https://1gateway.dev/status
- The 402 quote is always the authoritative price.
