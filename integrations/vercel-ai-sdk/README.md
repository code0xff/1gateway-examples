# Vercel AI SDK + 1gateway

An AI SDK agent with a tool that buys one 1gateway call per use. Payments go through
[`@x402/fetch`](https://www.npmjs.com/package/@x402/fetch): the first request gets HTTP 402 with a price,
the wrapper signs a USDC payment on Base, and retries.

## Run

```bash
npm install
cp .env.example .env   # add a test wallet key and ANTHROPIC_API_KEY
npm start -- "How many euros is 250 US dollars?"
```

## Notes

- Default tool: `/v1/fx/rates` at $0.002 per call. `MAX_USD_PER_CALL` (default $0.01) drops any payment
  option above the cap, so a pricier call fails instead of paying.
- Add tools by copying `fxRates` and changing the path. Every endpoint and its price is in
  https://1gateway.dev/llms.txt and https://1gateway.dev/openapi.json.
- A failed call (4xx/5xx after payment) is never settled, so it is not charged.
- Any AI SDK provider works; swap `@ai-sdk/anthropic` for your own.
- To pay from Solana instead, register `@x402/svm`'s scheme for `solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp`.
