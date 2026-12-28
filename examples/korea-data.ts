/**
 * Korean data endpoints, paid per call with x402 (each call is a separate payment):
 *   PRIVATE_KEY=0x... npm run korea-data
 * Prices: see https://1gateway.dev/agents.md (the 402 quote is authoritative).
 */
import { BASE_URL, payingFetch, receipt } from "./client";

const payFetch = payingFetch();

async function call(label: string, path: string) {
  const res = await payFetch(BASE_URL + path);
  const body = await res.json();
  console.log(`\n## ${label}  (HTTP ${res.status}, ${receipt(res)})`);
  console.log(JSON.stringify(body, null, 2).slice(0, 1200));
}

// Exports and imports by product code (Korea Customs): HS 8542 = integrated circuits
await call("Korea chip trade", "/v1/trade/hs?hs=8542");
// Bank of Korea base rate, monthly
await call("Bank of Korea base rate 2026", "/v1/macro/ecos?stat=722Y001&cycle=M&start=202601&end=202612&item=0101000");
// Find a company by stock code (005930 = Samsung Electronics)
await call("Company lookup", "/v1/kr/company/resolve?stock_code=005930");
