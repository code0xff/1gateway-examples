/**
 * A Vercel AI SDK agent with one tool backed by a paid 1gateway endpoint.
 * The tool calls 1gateway through @x402/fetch: on HTTP 402 it signs a USDC payment on Base and retries.
 */
import "dotenv/config";
import { generateText, stepCountIs, tool } from "ai";
import { anthropic } from "@ai-sdk/anthropic";
import { wrapFetchWithPaymentFromConfig } from "@x402/fetch";
import { ExactEvmScheme } from "@x402/evm";
import { privateKeyToAccount } from "viem/accounts";
import { z } from "zod";

const BASE = "https://1gateway.dev";
const key = process.env.BUYER_PRIVATE_KEY as `0x${string}` | undefined;
if (!key?.startsWith("0x")) throw new Error("Set BUYER_PRIVATE_KEY in .env (see .env.example)");

// USDC has 6 decimals: $0.01 = 10000 atomic units. Payment options above the cap are dropped, so the call fails instead of paying.
const capAtomic = BigInt(Math.round(Number(process.env.MAX_USD_PER_CALL ?? "0.01") * 1e6));
const payFetch = wrapFetchWithPaymentFromConfig(fetch, {
  schemes: [{ network: "eip155:8453", client: new ExactEvmScheme(privateKeyToAccount(key)) }],
  policies: [(_version, reqs) => reqs.filter((r) => BigInt(r.amount) <= capAtomic)],
});

async function call1gateway(path: string): Promise<unknown> {
  let res: Response;
  try {
    res = await payFetch(BASE + path);
  } catch (e) {
    return { error: "payment_refused", detail: (e as Error).message }; // e.g. above MAX_USD_PER_CALL: nothing was paid
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok) return { error: `HTTP ${res.status}`, body };
  return body;
}

const fxRates = tool({
  description: "Current ECB reference exchange rates. Paid per call ($0.002) via 1gateway.",
  inputSchema: z.object({
    base: z.string().length(3).describe("Base currency, e.g. USD"),
    symbols: z.string().describe("Comma-separated target currencies, e.g. EUR,KRW,JPY"),
    amount: z.number().positive().optional(),
  }),
  execute: async ({ base, symbols, amount }) =>
    call1gateway(`/v1/fx/rates?${new URLSearchParams({ base, symbols, ...(amount ? { amount: String(amount) } : {}) })}`),
});

// More tools follow the same pattern, e.g. a KYB check ($0.02):
// call1gateway(`/v1/kyb/check?${new URLSearchParams({ name: "Siemens AG", country: "DE" })}`)

const { text } = await generateText({
  model: anthropic(process.env.MODEL ?? "claude-sonnet-5-5"),
  tools: { fxRates },
  stopWhen: stepCountIs(4),
  prompt: process.argv.slice(2).join(" ") || "How many euros and yen is 250 US dollars right now?",
});
console.log(text);
