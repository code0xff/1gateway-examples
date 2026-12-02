# Coinbase AgentKit + 1gateway

[AgentKit](https://www.npmjs.com/package/@coinbase/agentkit) ships an x402 action provider
(`x402ActionProvider`) that answers HTTP 402 with a USDC payment on Base. This example gives an agent two
of its actions, `make_http_request` (free probe, shows the price) and `make_http_request_with_x402` (pays),
and exposes them to a Vercel AI SDK model.

## Run

```bash
npm install
cp .env.example .env   # add a fresh test wallet key and ANTHROPIC_API_KEY
npm start -- "What is 100 USD in EUR and KRW? Use 1gateway."
```

## Safety

AgentKit's paying action has no price limit of its own. `agent.ts` wraps it:
- only `https://1gateway.dev` URLs are allowed;
- before paying, it probes the URL unpaid and refuses if the quoted Base USDC price is above
  `MAX_USD_PER_CALL` (default $0.01). The default prompt uses `/v1/fx/rates` ($0.002).

The wallet is a local key through `ViemWalletProvider`, so no CDP account is needed. It needs Base USDC only;
1gateway's facilitator pays gas.

## Known issue

AgentKit 0.10.4 sends an analytics event (including the wallet address) to Coinbase when the wallet provider is
created. The call is not awaited, so if that endpoint rejects it Node exits with an unhandled rejection.
`agent.ts` ignores only that error. Remove the handler once AgentKit fixes it.
