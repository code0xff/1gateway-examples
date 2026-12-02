# LangChain (Python) + 1gateway

A LangChain agent with a tool that buys one 1gateway call per use, through the official
[`x402`](https://pypi.org/project/x402/) Python client (protocol v2): the first request gets HTTP 402 with a
price, the client signs a USDC payment on Base, and retries.

## Run (Python 3.10+)

```bash
python3 -m venv .venv && . .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env   # add a fresh test wallet key and ANTHROPIC_API_KEY
python agent.py "How many euros is 250 US dollars?"
```

## Notes

- Default tool: `/v1/fx/rates` at $0.002 per call. `MAX_USD_PER_CALL` (default $0.01) drops any payment
  option above the cap, so a pricier call fails instead of paying.
- Add tools by copying `fx_rates` and changing the path. All endpoints and prices: https://1gateway.dev/llms.txt
- A failed call is never settled, so it is not charged. The wallet needs Base USDC only, no ETH.
- To pay from Solana instead, install `x402[svm]` and register its exact scheme for
  `solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp`.
