/**
 * token-vet: vet an unfamiliar Base token before buying it. Three paid calls, $0.015 in total:
 *   1. /v1/onchain/token/risk   $0.010  honeypot, owner/mint/pause signals, pool depth (signals, not a verdict)
 *   2. /v1/onchain/prices       $0.003  USD price and pool depth
 *   3. /v1/onchain/swap/quote   $0.002  price impact for buys of --amounts USD
 * If call 1 shows a high-severity signal or a failed sell simulation, the script stops there and saves $0.005.
 *
 *   npm run token-vet -- --dry                                  # prices only (uses WETH as a stand-in token)
 *   npm run token-vet -- --token 0xAERO...address               # pays on Base
 *
 * Flags: --token 0x... (required when paying), --amounts 100,1000 (USD, up to 5, default 100,1000),
 *        --max-per-call <usd> (default 0.01), --max-total <usd> (default 0.02).
 * Base only. A malformed address is refused here, and by the API before payment.
 */
import { pathToFileURL } from "node:url";
import { DISCLAIMER, Session, UserError, arr, fmt, fmtUsd, loadDotEnv, num, obj, parseCli, runCli, type Deps } from "../lib";

const WETH_BASE = "0x4200000000000000000000000000000000000006";
const ADDR_RE = /^0x[0-9a-fA-F]{40}$/;

export function validateToken(a: string): string {
  if (!ADDR_RE.test(a)) throw new UserError(`--token must be a 0x address (40 hex characters), got "${a}"`);
  return a;
}
export function validateAmounts(v: string): string {
  const parts = v.split(",");
  if (parts.length < 1 || parts.length > 5 || !parts.every((p) => /^\d+(\.\d+)?$/.test(p) && Number(p) > 0 && Number(p) <= 1_000_000)) {
    throw new UserError(`--amounts must be 1 to 5 positive USD numbers up to 1000000, comma separated, got "${v}"`);
  }
  return parts.join(",");
}

export async function run(argv: string[], deps: Deps = {}) {
  const { dry, caps, values } = parseCli(argv, { token: { type: "string" }, amounts: { type: "string" } });
  const log = deps.log ?? console.log;
  if (!dry && !values.token) throw new UserError("Pass --token 0x... (a Base token address), or use --dry to see the prices.");
  const token = validateToken(values.token ?? WETH_BASE);
  const amounts = validateAmounts(values.amounts ?? "100,1000");

  const riskPath = `/v1/onchain/token/risk?chain=base&address=${token}`;
  const pricePath = `/v1/onchain/prices?tokens=base:${token}`;
  const quotePath = `/v1/onchain/swap/quote?chain=base&from=USDC&to=${token}&amounts=${amounts}`;
  const s = new Session({ dry, caps }, deps);
  await s.preflight([
    { label: "onchain/token/risk", path: riskPath },
    { label: "onchain/prices", path: pricePath },
    { label: "onchain/swap/quote", path: quotePath },
  ]);
  if (dry) {
    log(`\nDry run: nothing was paid.${values.token ? "" : " (Stand-in token: WETH on Base.)"}`);
    return { spent: 0n, verdict: undefined as string | undefined };
  }

  // 1. risk
  const risk = obj(await s.paidJson("onchain/token/risk", riskPath));
  const summary = obj(risk.summary);
  const sim = obj(risk.simulation);
  const tok = obj(risk.token);
  const high = num(summary.high) ?? 0;
  log(`  ${String(tok.symbol ?? "?")} (${String(tok.name ?? "unknown")}): riskLevel ${String(risk.riskLevel ?? "n/a")}, signals high ${high} / medium ${num(summary.medium) ?? 0}; buyOk ${String(sim.buyOk)}, sellOk ${String(sim.sellOk)}`);
  log(`  pool depth about $${fmt(num(obj(risk.liquidity).totalDepthUsdApprox), 0)}`);
  if (high > 0 || sim.sellOk === false) {
    log(`\n## Stop: do not buy. A high-severity signal or a failed sell simulation. Skipped prices and quote.`);
    log(`Spent ${fmtUsd(s.spent)} of the ${fmtUsd(caps.total)} cap. ${DISCLAIMER}`);
    return { spent: s.spent, verdict: "stop" };
  }

  // 2. price
  const prices = obj(await s.paidJson("onchain/prices", pricePath));
  const p = obj(arr(prices.prices)[0]);
  log(`  price $${fmt(num(p.priceUsd), 6)} (confidence ${String(p.confidence ?? "n/a")}), best pool depth $${fmt(num(obj(p.pool).depthUsd), 0)}`);

  // 3. price impact
  const q = obj(await s.paidJson("onchain/swap/quote", quotePath));
  for (const row of arr(q.quotes).map(obj)) {
    log(`  buy $${fmt(num(row.amountIn), 0)}: price impact ${fmt(num(obj(row.best).priceImpactPct), 2, "%")} via ${String(obj(row.best).venue ?? "n/a")}`);
  }
  log(`\n## No stop signal from these checks. That is not a safety guarantee.`);
  log(`Spent ${fmtUsd(s.spent)} of the ${fmtUsd(caps.total)} cap. ${DISCLAIMER}`);
  return { spent: s.spent, verdict: "no-stop" };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  loadDotEnv();
  await runCli(async () => void (await run(process.argv.slice(2))));
}
