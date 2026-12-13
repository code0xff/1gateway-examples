/**
 * funding-scout: an agent finds the most crowded Hyperliquid perp, checks whether its funding is unusual,
 * and compares funding across venues. Three paid calls, $0.016 in total:
 *   1. /v1/crypto/hyperliquid/screener       $0.010  rank perps by funding (open interest >= --min-oi-usd)
 *   2. /v1/crypto/hyperliquid/funding-history $0.004  percentile / z-score of that funding vs the last 7 and 30 days
 *   3. /v1/crypto/perp/funding               $0.002  funding on Hyperliquid, dYdX, GMX, Lighter, Paradex, Injective
 *
 *   npm run funding-scout -- --dry                 # prices only, nothing is paid, no wallet needed
 *   npm run funding-scout                          # pays 3 calls on Base
 *   npm run funding-scout -- --coin BTC            # skip the screener's pick (then it is $0.006: calls 2 and 3 only)
 *
 * Flags: --coin SYMBOL, --min-oi-usd N (default 1000000), --hours 24-720 (default 168),
 *        --max-per-call <usd> (default 0.01), --max-total <usd> (default 0.02).
 */
import { pathToFileURL } from "node:url";
import { DISCLAIMER, Session, UserError, arr, fmt, fmtUsd, loadDotEnv, num, obj, parseCli, runCli, type Deps } from "../lib";

/** The verdict rule. Change these and re-run; they are the only judgement in this script. */
export const CROWDED_PERCENTILE_D7 = 95;
export const MIN_SPREAD_APR_PCT = 10;

const COIN_RE = /^[A-Za-z0-9]{1,16}$/;

export function validateCoin(c: string): string {
  if (!COIN_RE.test(c)) throw new UserError(`--coin must be a Hyperliquid symbol such as BTC or kPEPE (letters and digits, up to 16), got "${c}"`);
  return c;
}
export function validateInt(name: string, v: string, min: number, max: number): number {
  if (!/^\d+$/.test(v) || Number(v) < min || Number(v) > max) throw new UserError(`${name} must be an integer from ${min} to ${max}, got "${v}"`);
  return Number(v);
}

export async function run(argv: string[], deps: Deps = {}) {
  const { dry, caps, values } = parseCli(argv, { coin: { type: "string" }, "min-oi-usd": { type: "string" }, hours: { type: "string" } });
  const fixedCoin = values.coin !== undefined ? validateCoin(values.coin) : undefined;
  const minOi = validateInt("--min-oi-usd", values["min-oi-usd"] ?? "1000000", 0, 1_000_000_000_000);
  const hours = validateInt("--hours", values.hours ?? "168", 24, 720);
  const log = deps.log ?? console.log;

  const screenerPath = `/v1/crypto/hyperliquid/screener?sort=funding&order=desc&limit=5&min_oi_usd=${minOi}`;
  const historyPath = (coin: string) => `/v1/crypto/hyperliquid/funding-history?coin=${encodeURIComponent(coin)}&hours=${hours}`;
  const venuesPath = (coin: string) => `/v1/crypto/perp/funding?coin=${encodeURIComponent(coin)}`;

  // The coin is only known after call 1, so the price check uses BTC as a stand-in: the price does not depend on the coin.
  const stand = fixedCoin ?? "BTC";
  const plan = [
    ...(fixedCoin ? [] : [{ label: "hl/screener", path: screenerPath }]),
    { label: "hl/funding-history", path: historyPath(stand) },
    { label: "perp/funding", path: venuesPath(stand) },
  ];
  const s = new Session({ dry, caps }, deps);
  await s.preflight(plan);
  if (dry) {
    log("\nDry run: nothing was paid.");
    return { spent: 0n, verdict: undefined as string | undefined };
  }

  // 1. find
  let coin = fixedCoin;
  if (!coin) {
    const screen = obj(await s.paidJson("hl/screener", screenerPath));
    const top = obj(arr(screen.rows)[0]);
    const topCoin = String(top.coin ?? "");
    // The coin comes from a response body: validate it before it goes into the next URL.
    if (!COIN_RE.test(topCoin)) throw new Error("The screener returned no usable top coin. Try a lower --min-oi-usd.");
    coin = topCoin;
    log(`  top by funding: ${coin}, ${fmt(num(top.fundingAnnualizedPct), 2, "% APR")}, open interest $${fmt(num(top.openInterestUsd), 0)}`);
  }

  // 2. check how unusual it is
  const hist = obj(await s.paidJson("hl/funding-history", historyPath(coin)));
  const f = obj(hist.funding);
  const cur = obj(f.current);
  const pct7 = num(obj(f.percentile).d7);
  const z7 = num(obj(f.zScore).d7);
  log(`  ${coin} funding now ${fmt(num(cur.annualizedPct), 2, "% APR")}; 7d percentile ${fmt(pct7, 1)}, z-score ${fmt(z7, 2)}; 7d avg ${fmt(num(obj(f.avg).d7), 2, "% APR")}`);

  // 3. compare venues
  const venues = obj(await s.paidJson("perp/funding", venuesPath(coin)));
  const spread = obj(venues.spread);
  const spreadPct = num(spread.annualizedSpreadPct);
  const ranked = arr(venues.venues).map(obj);
  log(`  venues: ${ranked.map((v) => `${String(v.venue)} ${fmt(num(v.annualizedPct), 1, "%")}`).join(", ") || "n/a"}`);
  log(`  spread ${fmt(spreadPct, 2, "% APR")} (short ${String(spread.shortVenue ?? "n/a")}, long ${String(spread.longVenue ?? "n/a")})`);

  const crowded = pct7 !== undefined && pct7 >= CROWDED_PERCENTILE_D7 && spreadPct !== undefined && spreadPct >= MIN_SPREAD_APR_PCT;
  const verdict = crowded ? "crowded" : "not unusual by this rule";
  log(`\n## ${coin}: ${verdict}`);
  log(`Rule: 7d funding percentile >= ${CROWDED_PERCENTILE_D7} and venue spread >= ${MIN_SPREAD_APR_PCT}% APR.`);
  log(`Spent ${fmtUsd(s.spent)} of the ${fmtUsd(caps.total)} cap. ${DISCLAIMER}`);
  return { spent: s.spent, verdict };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  loadDotEnv();
  await runCli(async () => void (await run(process.argv.slice(2))));
}
