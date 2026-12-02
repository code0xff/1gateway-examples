/**
 * Keep a Sepolia address funded from CI: read its balance, and only when it is below MIN_SEPETH buy one top-up
 * (0.1 SepETH for $0.05 or 1 SepETH for $0.50) from 1gateway with an x402 USDC payment on Base. One run buys at most
 * once and never pays a quote above MAX_USD. Exit code 1 on failure so the CI step fails loudly.
 */
import "dotenv/config";
import { wrapFetchWithPaymentFromConfig } from "@x402/fetch";
import { ExactEvmScheme } from "@x402/evm";
import { createPublicClient, formatEther, getAddress, http, parseEther } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { sepolia } from "viem/chains";

const BASE = "https://1gateway.dev";
const env = (k: string, d?: string) => {
  const v = (process.env[k] ?? d ?? "").trim();
  if (!v) throw new Error(`Set ${k} (see .env.example)`);
  return v;
};

const key = env("BUYER_PRIVATE_KEY") as `0x${string}`;
const target = getAddress(env("TARGET_ADDRESS"));
const min = parseEther(env("MIN_SEPETH", "0.5"));
const size = env("TOPUP_SEPETH", "1");
if (size !== "0.1" && size !== "1") throw new Error("TOPUP_SEPETH must be 0.1 or 1");
const path = size === "1" ? "/v1/testnet/sepolia-eth/1" : "/v1/testnet/sepolia-eth";

// USDC has 6 decimals. Payment options above the cap are dropped, so the call fails instead of paying.
const capAtomic = BigInt(Math.round(Number(env("MAX_USD", "0.50")) * 1e6));
const payFetch = wrapFetchWithPaymentFromConfig(fetch, {
  schemes: [{ network: "eip155:8453", client: new ExactEvmScheme(privateKeyToAccount(key)) }],
  policies: [(_version, reqs) => reqs.filter((r) => BigInt(r.amount) <= capAtomic)],
});

const client = createPublicClient({ chain: sepolia, transport: http(env("SEPOLIA_RPC", "https://ethereum-sepolia-rpc.publicnode.com")) });
const before = await client.getBalance({ address: target });
console.log(`${target} holds ${formatEther(before)} SepETH (minimum ${formatEther(min)})`);
if (before >= min) {
  console.log("Enough gas; nothing bought.");
  process.exit(0);
}

let res: Response;
try {
  res = await payFetch(`${BASE}${path}?to=${target}`);
} catch (e) {
  console.error(`Payment refused, nothing paid: ${(e as Error).message}`); // e.g. quote above MAX_USD
  process.exit(1);
}
const body = (await res.json().catch(() => ({}))) as { txHash?: string; explorerUrl?: string; amountEth?: string; error?: string; message?: string };
if (!res.ok) {
  // 409 = this address hit its daily limit, 503 = sold out or sale paused; both are answered before payment (not charged)
  console.error(`1gateway answered HTTP ${res.status}: ${body.error ?? ""} ${body.message ?? ""}`);
  process.exit(1);
}
console.log(`Bought ${body.amountEth} SepETH: ${body.explorerUrl}`);
