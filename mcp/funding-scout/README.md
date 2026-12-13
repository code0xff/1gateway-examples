# funding-scout with Claude (MCP)

Claude finds the most crowded Hyperliquid perp, checks whether its funding is unusual, and compares venues. It picks the tools, passes the coin from one call to the next, and pays each call from a local wallet. You approve nothing per call. A spend cap stops it.

**Cost per run: $0.016 USDC on Base** (live 402 quotes, 2026-12-14):

| Tool | Price | What it does |
|---|---|---|
| `hl_funding_screener` | $0.010 | ranks Hyperliquid perps by funding |
| `hl_funding_history` | $0.004 | percentile and z-score of one coin's funding against its 7 and 30 days |
| `crypto_perp_funding` | $0.002 | funding on Hyperliquid, dYdX, GMX, Lighter, Paradex and Injective |

The same task as a script: [`examples/crypto/funding-scout`](../../examples/crypto/funding-scout/README.md).

## 1. Add the proxy

`1gateway-mcp` is a local stdio proxy. Claude Desktop and Claude Code cannot sign x402 payments themselves, so the proxy lists 1gateway's tools, and when a call returns a price it pays from your wallet within your caps and retries. `--packs crypto` serves only the 18 crypto tools, which keeps the agent's context small.

### Claude Code

```bash
claude mcp add 1gateway -- npx -y 1gateway-mcp --packs crypto --max-per-call 0.01 --max-total 0.10
```

### Claude Desktop

Put this in `claude_desktop_config.json` ([`claude_desktop_config.json`](claude_desktop_config.json) in this folder), then restart Claude Desktop:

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

Caps here: $0.01 for any single payment and $0.10 for the session, which is room for six runs. The proxy defaults are $1.00 and $5.00.

## 2. Wallet

### (a) Default: let the proxy create one

Add the server with no key, as above. On its first run the proxy creates a wallet on your computer at `~/.1gateway/wallet.json` and prints its address. Ask Claude "what is my 1gateway wallet address?" if you missed it: the proxy gives the address to the agent.

1. Send a few dollars of USDC on **Base** to that address. No ETH is needed.
2. Paid tools now work.

The key never leaves your computer. 1gateway does not see it and cannot recover it, so **back up `~/.1gateway/wallet.json`**. Anyone who can read the file can spend its balance, so keep a small balance.

### (b) Use a wallet you already have

Set `ONEGATEWAY_EVM_PRIVATE_KEY`. Use a dedicated wallet with a small balance, not your main one.

```bash
claude mcp add 1gateway --env ONEGATEWAY_EVM_PRIVATE_KEY=0xYOUR_PRIVATE_KEY -- npx -y 1gateway-mcp --packs crypto --max-per-call 0.01 --max-total 0.10
```

For Claude Desktop add an `env` block, as in [`claude_desktop_config.existing-wallet.json`](claude_desktop_config.existing-wallet.json). `0xYOUR_PRIVATE_KEY` is a placeholder: replace it locally and never commit the real value.

To see prices without paying at all, add `--dry-run` to the args: paid tools then return their quote and nothing is signed.

## 3. Prompt

```text
Use the 1gateway tools to run a funding scout on Hyperliquid:
1. Call hl_funding_screener with sort=funding, order=desc, limit=5, min_oi_usd=1000000 and take the top coin.
2. Call hl_funding_history for that coin with hours=168 and tell me how unusual its funding is (7-day percentile and z-score).
3. Call crypto_perp_funding for the same coin and compare the venues and the spread.
Make exactly these three paid calls, then say how much you spent in total.
Say "crowded" only if the 7-day percentile is at least 95 and the venue spread is at least 10% APR. This is not investment advice.
```

## 4. What you should see

Each tool result is followed by a line from the proxy, such as `[1gateway-mcp] Paid $0.010 on base. Session total $0.010 of $0.10.` After the third call the session total is $0.016.

The answer has this shape (an **example with placeholders**, not live data):

```text
Top by funding: <COIN>, <x>% APR, open interest $<oi>.
Is it unusual? 7-day percentile <p>, z-score <z>, 7-day average <a>% APR.
Venues: <venue> <x>%, <venue> <y>%, ... Spread <s>% APR (short <venue>, long <venue>).
Verdict: crowded | not unusual by this rule.
Spent $0.016 (3 calls). Derived statistics, not investment advice.
```

## Notes

- A call that fails (4xx or 5xx) is not charged. A bad coin symbol is rejected with HTTP 400 before payment.
- The proxy only pays 1gateway's own receiving address, and refuses a price above your caps without signing anything.
- Prices change; the 402 quote and https://1gateway.dev/agents.md are authoritative.
- More: [`../claude-code.md`](../claude-code.md), [`../cursor.md`](../cursor.md), the [package README](https://www.npmjs.com/package/1gateway-mcp).
