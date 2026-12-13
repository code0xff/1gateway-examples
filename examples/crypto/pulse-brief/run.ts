/**
 * pulse-brief: one paid call ($0.002) that returns a market snapshot, then a three-line brief.
 *
 *   npm run pulse-brief -- --dry      # price only, nothing is paid, no wallet needed
 *   npm run pulse-brief               # pays $0.002 USDC on Base (needs PRIVATE_KEY, see npm run wallet)
 *
 * Flags: --max-per-call <usd> (default 0.01), --max-total <usd> (default 0.02), or MAX_USD_PER_CALL / MAX_USD_TOTAL.
 */
import { pathToFileURL } from "node:url";
import { DISCLAIMER, Session, arr, fmt, fmtUsd, loadDotEnv, num, obj, parseCli, runCli, type Deps } from "../lib";

const PATH = "/v1/crypto/pulse";

export async function run(argv: string[], deps: Deps = {}): Promise<{ spent: bigint; lines: string[] }> {
  const { dry, caps } = parseCli(argv);
  const s = new Session({ dry, caps }, deps);
  await s.preflight([{ label: "crypto/pulse", path: PATH }]);
  if (dry) {
    (deps.log ?? console.log)("\nDry run: nothing was paid.");
    return { spent: 0n, lines: [] };
  }
  const body = obj(await s.paidJson("crypto/pulse", PATH));
  const assets = arr(body.assets).map(obj);
  const fg = obj(body.fearGreed);
  const funding = obj(body.funding);
  const stable = obj(body.stablecoins);
  const lines = [
    `Prices: ${assets.map((a) => `${String(a.symbol)} $${fmt(num(a.priceUsd), 2)} (${fmt(num(a.change24hPct), 2, "%")} 24h)`).join(", ") || "n/a"}`,
    `Mood: Fear & Greed ${fmt(num(fg.value), 0)} (${String(fg.label ?? "n/a")}); OI-weighted funding ${fmt(num(funding.oiWeightedAnnualizedPct), 2, "% APR")}`,
    `Stablecoin supply, 24h net change: ${fmt(num(stable.netChange24hPct), 2, "%")}`,
  ];
  const log = deps.log ?? console.log;
  log("\n## Brief");
  for (const l of lines) log("- " + l);
  log(`\nSpent ${fmtUsd(s.spent)} of the ${fmtUsd(caps.total)} cap. ${DISCLAIMER}`);
  return { spent: s.spent, lines };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  loadDotEnv();
  await runCli(async () => void (await run(process.argv.slice(2))));
}
