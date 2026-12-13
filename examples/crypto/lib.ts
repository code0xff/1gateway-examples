/**
 * Shared helpers for the crypto examples (pulse-brief, funding-scout, token-vet).
 *
 *  - quote():      unpaid GET, reads the price from the 402 PAYMENT-REQUIRED header. Free.
 *  - Session:      checks every price against a per-call cap and a total cap BEFORE paying.
 *                  With --dry it only quotes and never signs anything.
 *  - Money is handled as integer USDC atomic units (6 decimals), never floats.
 *
 * The payer is the same x402 client as examples/client.ts (@x402/fetch + @x402/evm, Base USDC).
 */
import { existsSync, readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { wrapFetchWithPaymentFromConfig } from "@x402/fetch";
import { ExactEvmScheme } from "@x402/evm";
import { privateKeyToAccount } from "viem/accounts";
import { BASE_URL, receipt } from "../client";

export const BASE_NETWORK = "eip155:8453";
export const BASE_USDC = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
/** 1gateway's receiving address on EVM chains. A quote that asks for any other address is refused. */
export const PAY_TO = "0x6246eee0355Dd7A93C888fE59e1151388A0cC5a1";
export const DISCLAIMER = "Derived statistics and signals, not investment advice.";

export class UserError extends Error {}

/** Load .env (KEY=VALUE lines) into process.env without overriding values that are already set. */
export function loadDotEnv(file = ".env"): void {
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(line);
    if (!m || line.trim().startsWith("#")) continue;
    if (process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, "$2");
  }
}

/** "0.016" -> 16000n. Accepts up to 6 decimals. */
export function usdToAtomic(s: string, what = "amount"): bigint {
  if (!/^\d+(\.\d{1,6})?$/.test(s)) throw new UserError(`${what} must be a USD number with up to 6 decimals, got "${s}"`);
  const [i, f = ""] = s.split(".");
  return BigInt(i) * 1_000_000n + BigInt(f.padEnd(6, "0"));
}

export function fmtUsd(a: bigint): string {
  const s = a.toString().padStart(7, "0");
  return "$" + s.slice(0, -6) + "." + s.slice(-6).replace(/0+$/, "").padEnd(3, "0");
}

export interface Quote { path: string; atomic: bigint }
export type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;

/** Unpaid GET. Returns the Base USDC price from the 402 quote. Nothing is paid. */
export async function quote(path: string, fetchImpl: FetchLike = fetch): Promise<Quote> {
  const res = await fetchImpl(BASE_URL + path);
  const header = res.headers.get("payment-required");
  if (res.status !== 402 || !header) {
    const body = (await res.text()).slice(0, 300);
    if (res.status >= 400 && res.status < 500 && res.status !== 402) throw new UserError(`The API rejected the request (HTTP ${res.status}, not charged): ${body}`);
    throw new Error(`Expected a 402 quote for ${path}, got HTTP ${res.status}: ${body}`);
  }
  const q = JSON.parse(Buffer.from(header, "base64").toString("utf8")) as { accepts?: Array<Record<string, string>> };
  const base = (q.accepts ?? []).find((a) => a.network === BASE_NETWORK && a.scheme === "exact");
  if (!base) throw new Error(`The quote for ${path} has no Base (${BASE_NETWORK}) option`);
  if (base.asset?.toLowerCase() !== BASE_USDC.toLowerCase()) throw new Error(`Unexpected asset in the quote: ${base.asset}`);
  if (base.payTo?.toLowerCase() !== PAY_TO.toLowerCase()) throw new Error(`Unexpected payTo in the quote: ${base.payTo}. Refusing.`);
  if (!/^\d+$/.test(base.amount ?? "")) throw new Error("Malformed amount in the quote");
  return { path, atomic: BigInt(base.amount) };
}

export interface Caps { perCall: bigint; total: bigint }
export interface CommonOpts { dry: boolean; caps: Caps }

/** Flags shared by all examples, plus per-example string options. */
export function parseCli(argv: string[], extra: Record<string, { type: "string" }> = {}): { dry: boolean; caps: Caps; values: Record<string, string | undefined> } {
  let parsed;
  try {
    parsed = parseArgs({
      args: argv,
      strict: true,
      allowPositionals: false,
      options: {
        dry: { type: "boolean" },
        "max-per-call": { type: "string" },
        "max-total": { type: "string" },
        ...extra,
      },
    });
  } catch (e) {
    throw new UserError((e as Error).message);
  }
  const v = parsed.values as Record<string, string | boolean | undefined>;
  const perCall = usdToAtomic(String(v["max-per-call"] ?? process.env.MAX_USD_PER_CALL ?? "0.01"), "MAX_USD_PER_CALL");
  const total = usdToAtomic(String(v["max-total"] ?? process.env.MAX_USD_TOTAL ?? "0.02"), "MAX_USD_TOTAL");
  const values: Record<string, string | undefined> = {};
  for (const k of Object.keys(extra)) values[k] = v[k] as string | undefined;
  return { dry: v.dry === true, caps: { perCall, total }, values };
}

export function makePayFetch(perCall: bigint): FetchLike {
  const pk = process.env.PRIVATE_KEY;
  if (!pk || !/^0x[0-9a-fA-F]{64}$/.test(pk)) {
    throw new UserError("Set PRIVATE_KEY (0x + 64 hex) in .env or the environment, or run `npm run wallet` to create one. Use --dry to see prices without a wallet.");
  }
  return wrapFetchWithPaymentFromConfig(fetch, {
    schemes: [{ network: BASE_NETWORK, client: new ExactEvmScheme(privateKeyToAccount(pk as `0x${string}`)) }],
    spendControls: { maxAmountPerPayment: `$${fmtUsd(perCall).slice(1)}` },
  }) as FetchLike;
}

export interface Deps { fetch?: FetchLike; payFetch?: FetchLike; log?: (s: string) => void }

export class Session {
  spent = 0n;
  private readonly fetchImpl: FetchLike;
  private payFetch?: FetchLike;
  private readonly log: (s: string) => void;
  constructor(readonly opts: CommonOpts, deps: Deps = {}) {
    this.fetchImpl = deps.fetch ?? fetch;
    this.payFetch = deps.payFetch;
    this.log = deps.log ?? ((s) => console.log(s));
  }

  /**
   * Quote every planned call (free) and check the sum against the caps.
   * Throws before anything is paid when a call or the total is over its cap.
   */
  async preflight(plan: Array<{ label: string; path: string }>): Promise<bigint> {
    let sum = 0n;
    this.log(`Price check (free, nothing is paid), ${plan.length} call${plan.length === 1 ? "" : "s"}:`);
    for (const p of plan) {
      const q = await quote(p.path, this.fetchImpl);
      this.log(`  ${p.label.padEnd(18)} ${fmtUsd(q.atomic)}`);
      if (q.atomic > this.opts.caps.perCall) throw new UserError(`${p.label} costs ${fmtUsd(q.atomic)}, above MAX_USD_PER_CALL ${fmtUsd(this.opts.caps.perCall)}. Nothing was paid.`);
      sum += q.atomic;
    }
    this.log(`  ${"Total".padEnd(18)} ${fmtUsd(sum)}   (caps: ${fmtUsd(this.opts.caps.perCall)} per call, ${fmtUsd(this.opts.caps.total)} total)`);
    if (sum > this.opts.caps.total) throw new UserError(`Total ${fmtUsd(sum)} is above MAX_USD_TOTAL ${fmtUsd(this.opts.caps.total)}. Nothing was paid. Raise it with --max-total or MAX_USD_TOTAL.`);
    return sum;
  }

  /** Pay for one call and return its JSON body. Re-checks the live price against both caps first. */
  async paidJson(label: string, path: string): Promise<unknown> {
    const q = await quote(path, this.fetchImpl);
    if (q.atomic > this.opts.caps.perCall) throw new UserError(`${label} now costs ${fmtUsd(q.atomic)}, above MAX_USD_PER_CALL. Stopped.`);
    if (this.spent + q.atomic > this.opts.caps.total) throw new UserError(`${label} would take the total to ${fmtUsd(this.spent + q.atomic)}, above MAX_USD_TOTAL. Stopped.`);
    this.payFetch ??= makePayFetch(this.opts.caps.perCall);
    const res = await this.payFetch(BASE_URL + path);
    const rc = receipt(res);
    if (!res.ok) throw new Error(`${label}: HTTP ${res.status} (${rc}). A 4xx/5xx is not charged.`);
    this.spent += q.atomic;
    this.log(`\n[${label}] paid ${fmtUsd(q.atomic)}  ${rc}`);
    return res.json();
  }
}

export function num(x: unknown): number | undefined {
  return typeof x === "number" && Number.isFinite(x) ? x : undefined;
}
export function obj(x: unknown): Record<string, unknown> {
  return x && typeof x === "object" && !Array.isArray(x) ? (x as Record<string, unknown>) : {};
}
export function arr(x: unknown): unknown[] {
  return Array.isArray(x) ? x : [];
}
export function fmt(n: number | undefined, digits = 2, suffix = ""): string {
  return n === undefined ? "n/a" : n.toFixed(digits) + suffix;
}

/** Run a script's main(), print user errors without a stack trace, set the exit code. */
export async function runCli(main: () => Promise<void>): Promise<void> {
  try {
    await main();
  } catch (e) {
    console.error(e instanceof UserError ? `Error: ${e.message}` : e);
    process.exitCode = e instanceof UserError ? 2 : 1;
  }
}
