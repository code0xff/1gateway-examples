/**
 * Coinbase AgentKit + 1gateway. AgentKit's built-in x402 action provider pays 1gateway's HTTP 402 responses in USDC
 * on Base. Its actions have no price limit of their own, so this example wraps the paying action: it allows only
 * https://1gateway.dev URLs and checks the quoted price against MAX_USD_PER_CALL before paying.
 */
import "dotenv/config";
import { AgentKit, ViemWalletProvider, x402ActionProvider } from "@coinbase/agentkit";
import { generateText, stepCountIs, tool, type ToolSet } from "ai";
import { anthropic } from "@ai-sdk/anthropic";
import { createWalletClient, http } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { base } from "viem/chains";

// AgentKit 0.10.4 posts an un-awaited analytics event when a wallet provider is created; if that endpoint rejects it,
// the rejection is unhandled and Node exits. Ignore only that error.
process.on("unhandledRejection", (e) => {
  if (String((e as Error)?.stack ?? e).includes("sendAnalyticsEvent")) return;
  throw e;
});

const ORIGIN = "https://1gateway.dev";
const key = process.env.BUYER_PRIVATE_KEY as `0x${string}` | undefined;
if (!key?.startsWith("0x")) throw new Error("Set BUYER_PRIVATE_KEY in .env (see .env.example)");
const capAtomic = BigInt(Math.round(Number(process.env.MAX_USD_PER_CALL ?? "0.01") * 1e6)); // USDC, 6 decimals

const walletProvider = new ViemWalletProvider(createWalletClient({ account: privateKeyToAccount(key), chain: base, transport: http() }));
const agentkit = await AgentKit.from({ walletProvider, actionProviders: [x402ActionProvider()] });

/** Unpaid probe: the 402 quote's Base USDC amount (null when the URL is free or not x402). */
async function quotedAtomic(url: string): Promise<bigint | null> {
  const res = await fetch(url);
  const header = res.headers.get("payment-required");
  if (res.status !== 402 || !header) return null;
  const quote = JSON.parse(Buffer.from(header, "base64").toString("utf8")) as { accepts: { network: string; amount: string }[] };
  const opt = quote.accepts.find((a) => a.network === "eip155:8453");
  return opt ? BigInt(opt.amount) : null;
}

const KEEP = new Set(["make_http_request", "make_http_request_with_x402"]);
const tools: ToolSet = {};
for (const action of agentkit.getActions()) {
  const name = action.name.split("_").slice(1).join("_") || action.name; // AgentKit prefixes the provider name
  if (![...KEEP].some((k) => action.name.endsWith(k))) continue;
  tools[name] = tool({
    description: action.description,
    inputSchema: action.schema as never, // AgentKit zod schema (Standard Schema), accepted by the AI SDK as is
    execute: async (args: { url: string; queryParams?: Record<string, string> | null }) => {
      const url = new URL(args.url);
      for (const [k, v] of Object.entries(args.queryParams ?? {})) url.searchParams.set(k, v);
      if (url.origin !== ORIGIN) return `Refused: only ${ORIGIN} URLs are allowed in this example.`;
      if (action.name.endsWith("make_http_request_with_x402")) {
        const price = await quotedAtomic(url.toString());
        if (price !== null && price > capAtomic) return `Refused: price ${Number(price) / 1e6} USD is above MAX_USD_PER_CALL.`;
      }
      return action.invoke(args as never);
    },
  });
}

const { text } = await generateText({
  model: anthropic(process.env.MODEL ?? "claude-sonnet-5-5"),
  tools,
  stopWhen: stepCountIs(5),
  system: `You can buy data from ${ORIGIN} (endpoint list: ${ORIGIN}/llms.txt). Use make_http_request_with_x402 for paid endpoints.`,
  prompt: process.argv.slice(2).join(" ") || `Get USD to EUR and KRW rates from ${ORIGIN}/v1/fx/rates?base=USD&symbols=EUR,KRW`,
});
console.log(text);
