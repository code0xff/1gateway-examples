import assert from "node:assert/strict";
import { test } from "node:test";
import { quote, fmtUsd, usdToAtomic, parseCli, Session, UserError, PAY_TO, BASE_USDC, type FetchLike } from "./lib";
import { run as pulse } from "./pulse-brief/run";
import { run as scout, validateCoin } from "./funding-scout/run";
import { run as vet, validateToken, validateAmounts } from "./token-vet/run";

// A fake API: unpaid GET -> 402 quote; "paid" GET -> a canned JSON body. No network, no signing.
const PRICES: Record<string, bigint> = {
  "/v1/crypto/pulse": 2000n,
  "/v1/crypto/hyperliquid/screener": 10000n,
  "/v1/crypto/hyperliquid/funding-history": 4000n,
  "/v1/crypto/perp/funding": 2000n,
  "/v1/onchain/token/risk": 10000n,
  "/v1/onchain/prices": 3000n,
  "/v1/onchain/swap/quote": 2000n,
};
function quoteResponse(atomic: bigint, payTo = PAY_TO): Response {
  const body = { accepts: [
    { scheme: "exact", network: "eip155:8453", asset: BASE_USDC, amount: String(atomic), payTo },
    { scheme: "exact", network: "eip155:1776", asset: "0xa00C59fF5a080D2b954d0c75e46E22a0c371235a", amount: String(atomic), payTo },
  ] };
  return new Response("{}", { status: 402, headers: { "payment-required": Buffer.from(JSON.stringify(body)).toString("base64") } });
}
const fakeFetch = (payTo?: string): FetchLike => async (url) => quoteResponse(PRICES[new URL(url).pathname], payTo);
const BODIES: Record<string, unknown> = {
  "/v1/crypto/pulse": { assets: [{ symbol: "BTC", priceUsd: 100, change24hPct: 1 }], fearGreed: { value: 50, label: "Neutral" }, funding: { oiWeightedAnnualizedPct: 5 }, stablecoins: { netChange24hPct: 0.1 } },
  "/v1/crypto/hyperliquid/screener": { rows: [{ coin: "ABC", fundingAnnualizedPct: 80, openInterestUsd: 2e6 }] },
  "/v1/crypto/hyperliquid/funding-history": { funding: { current: { annualizedPct: 80 }, percentile: { d7: 97 }, zScore: { d7: 2.5 }, avg: { d7: 20 } } },
  "/v1/crypto/perp/funding": { venues: [{ venue: "dydx", annualizedPct: 80 }], spread: { annualizedSpreadPct: 40, shortVenue: "dydx", longVenue: "gmx" } },
  "/v1/onchain/token/risk": { riskLevel: "low", summary: { high: 0, medium: 1 }, simulation: { buyOk: true, sellOk: true }, token: { symbol: "TKN" }, liquidity: { totalDepthUsdApprox: 5e5 } },
  "/v1/onchain/prices": { prices: [{ priceUsd: 1.5, confidence: "high", pool: { depthUsd: 5e5 } }] },
  "/v1/onchain/swap/quote": { quotes: [{ amountIn: 100, best: { priceImpactPct: 0.1, venue: "uniswap_v3" } }] },
};
function fakePay(calls: string[], overrides: Record<string, unknown> = {}): FetchLike {
  return async (url) => {
    const p = new URL(url).pathname;
    calls.push(p);
    return new Response(JSON.stringify(overrides[p] ?? BODIES[p]), { status: 200, headers: { "content-type": "application/json" } });
  };
}
const silent = () => {};

test("money helpers use integer atomic units", () => {
  assert.equal(usdToAtomic("0.016"), 16000n);
  assert.equal(usdToAtomic("1"), 1000000n);
  assert.equal(fmtUsd(16000n), "$0.016");
  assert.equal(fmtUsd(1500n), "$0.0015");
  assert.throws(() => usdToAtomic("0.0000001"), UserError);
  assert.throws(() => usdToAtomic("-1"), UserError);
  assert.throws(() => usdToAtomic("abc"), UserError);
});

test("quote reads the Base price and refuses a foreign payTo", async () => {
  assert.equal((await quote("/v1/crypto/pulse", fakeFetch())).atomic, 2000n);
  await assert.rejects(quote("/v1/crypto/pulse", fakeFetch("0x0000000000000000000000000000000000000001")), /payTo/);
});

test("unknown flags are rejected", () => {
  assert.throws(() => parseCli(["--nope"]), UserError);
  assert.throws(() => parseCli(["--max-total", "x"]), UserError);
});

test("--dry quotes without paying, for all three scripts", async () => {
  for (const [name, fn, total] of [["pulse", pulse, 2000n], ["scout", scout, 16000n], ["vet", vet, 15000n]] as const) {
    const calls: string[] = [];
    const out: string[] = [];
    const r = await fn(["--dry", "--max-total", "0.05"], { fetch: fakeFetch(), payFetch: fakePay(calls), log: (s) => out.push(s) });
    assert.equal(r.spent, 0n, name);
    assert.equal(calls.length, 0, name + " must not pay");
    assert.ok(out.join("\n").includes(fmtUsd(total)), `${name} prints ${fmtUsd(total)}`);
  }
});

test("funding-scout pays three calls, passes the screener's coin on, and stays within the total", async () => {
  const calls: string[] = [];
  const r = await scout([], { fetch: fakeFetch(), payFetch: fakePay(calls), log: silent });
  assert.deepEqual(calls, ["/v1/crypto/hyperliquid/screener", "/v1/crypto/hyperliquid/funding-history", "/v1/crypto/perp/funding"]);
  assert.equal(r.spent, 16000n);
  assert.equal(r.verdict, "crowded");
});

test("a total cap below the price refuses before any payment", async () => {
  const calls: string[] = [];
  await assert.rejects(scout(["--max-total", "0.015"], { fetch: fakeFetch(), payFetch: fakePay(calls), log: silent }), /MAX_USD_TOTAL/);
  assert.equal(calls.length, 0);
  await assert.rejects(vet(["--token", "0x4200000000000000000000000000000000000006", "--max-per-call", "0.005"], { fetch: fakeFetch(), payFetch: fakePay(calls), log: silent }), /MAX_USD_PER_CALL/);
  assert.equal(calls.length, 0);
});

test("a price that rises after the check is caught before paying", async () => {
  const calls: string[] = [];
  let n = 0;
  const rising: FetchLike = async (url) => {
    const p = new URL(url).pathname;
    // second quote for funding-history (the real one) is much dearer than in the preflight
    if (p.endsWith("funding-history") && ++n === 2) return quoteResponse(11000n);
    return quoteResponse(PRICES[p]);
  };
  await assert.rejects(scout(["--max-total", "0.02", "--max-per-call", "0.02"], { fetch: rising, payFetch: fakePay(calls), log: silent }), /MAX_USD_TOTAL/);
  assert.deepEqual(calls, ["/v1/crypto/hyperliquid/screener"]);
});

test("token-vet stops after the risk call on a high-severity signal", async () => {
  const calls: string[] = [];
  const bad = { "/v1/onchain/token/risk": { riskLevel: "high", summary: { high: 2 }, simulation: { sellOk: false } } };
  const r = await vet(["--token", "0x4200000000000000000000000000000000000006"], { fetch: fakeFetch(), payFetch: fakePay(calls, bad), log: silent });
  assert.deepEqual(calls, ["/v1/onchain/token/risk"]);
  assert.equal(r.spent, 10000n);
  assert.equal(r.verdict, "stop");
});

test("input validation", async () => {
  assert.equal(validateCoin("kPEPE"), "kPEPE");
  assert.throws(() => validateCoin("BTC&x=1"), UserError);
  assert.throws(() => validateCoin("../etc"), UserError);
  assert.throws(() => validateToken("0x123"), UserError);
  assert.throws(() => validateAmounts("100,abc"), UserError);
  assert.throws(() => validateAmounts("1,2,3,4,5,6"), UserError);
  assert.equal(validateAmounts("100,1000"), "100,1000");
  await assert.rejects(vet([], { fetch: fakeFetch(), log: silent }), /--token/);
  await assert.rejects(scout(["--hours", "5"], { fetch: fakeFetch(), log: silent }), /--hours/);
});

test("a hostile coin in a response body is not forwarded", async () => {
  const calls: string[] = [];
  const evil = { "/v1/crypto/hyperliquid/screener": { rows: [{ coin: "BTC&limit=999" }] } };
  await assert.rejects(scout([], { fetch: fakeFetch(), payFetch: fakePay(calls, evil), log: silent }), /no usable top coin/);
  assert.deepEqual(calls, ["/v1/crypto/hyperliquid/screener"]);
});

test("Session keeps a running total", async () => {
  const calls: string[] = [];
  const s = new Session({ dry: false, caps: { perCall: 10000n, total: 7000n } }, { fetch: fakeFetch(), payFetch: fakePay(calls), log: silent });
  await s.paidJson("a", "/v1/crypto/pulse");
  await s.paidJson("b", "/v1/crypto/pulse");
  await assert.rejects(s.paidJson("c", "/v1/crypto/hyperliquid/funding-history?coin=BTC"), /MAX_USD_TOTAL/);
  assert.equal(s.spent, 4000n);
});
