// Writes skills/*/SKILL.md and the skills table in README.md from scripts/skills-data.mjs and the live openapi.json, so
// prices, parameters and wallet instructions live in one place. `--check` writes nothing and fails if a file is out of date.
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { SKILLS } from "./skills-data.mjs";

const ORIGIN = "https://1gateway.dev";
// Pinned: an unpinned npx would run whatever release is newest, next to the user's wallet (npm registry, checked 2026-12-26).
const AGENTCASH = "agentcash@0.17.1";
const check = process.argv.includes("--check");
const root = new URL("../", import.meta.url);
const api = await (await fetch(`${ORIGIN}/openapi.json`)).json();

const usd = (s) => "$" + String(Number(s)).replace(/^(\d+)$/, "$1.00").replace(/^(\d+\.\d)$/, "$10");
const route = (path) => {
  const item = api.paths[path];
  if (!item) throw new Error(`${path} is not in openapi.json`);
  const op = item.get ?? item.post;
  const p = op["x-payment-info"].price;
  const max = Number(p.mode === "fixed" ? p.amount : p.max);
  return { path, extra: "", op, get: !!item.get, post: item.post, max, min: Number(p.mode === "fixed" ? p.amount : p.min), price: p.mode === "fixed" ? usd(p.amount) : `${usd(p.min)} to ${usd(p.max)}` };
};
const example = (q) => q.example ?? q.schema?.example;
// One of these must be given although the API marks none as required.
const PICK = ["url", "ticker", "q", "business_number", "corp_code", "stock_code", "symbols"];
function call(r) {
  const body = r.post?.requestBody?.content?.["application/json"]?.example;
  if (!r.get || (body && r.path.startsWith("/v1/agent/"))) {
    if (body) return { url: ORIGIN + r.path, body: JSON.stringify(body) };
    return { url: ORIGIN + r.path, upload: true };
  }
  const ps = r.op.parameters ?? [];
  let use = ps.filter((q) => q.required);
  if (!use.length) use = ps.filter((q) => PICK.includes(q.name) && example(q) != null).slice(0, 1);
  const qs = [...use.map((q) => `${q.name}=${encodeURIComponent(String(example(q)))}`), r.extra].filter(Boolean).join("&");
  return { url: ORIGIN + r.path + (qs ? `?${qs}` : "") };
}
const command = (r) => {
  const c = call(r);
  if (c.upload) return `Send the file as the POST body to \`${c.url}\` (multipart field \`file\`, or raw bytes); see "How to pay".`;
  const data = c.body ? ` -m POST -H "content-type: application/json" -b '${c.body.replaceAll("'", "'\\''")}'` : "";
  return "```bash\nnpx " + AGENTCASH + " fetch \"" + c.url + "\"" + data + ` --max-amount ${r.min}\n\`\`\``;
};
const cell = (s) => s.replace(/\s+/g, " ").replaceAll("|", "\\|").trim();
const priceRange = (rs) => {
  const a = Math.min(...rs.map((r) => r.min)), b = Math.max(...rs.map((r) => r.max));
  return a === b ? usd(a) : `${usd(a)}–${usd(b)}`;
};

function render(s) {
  const rs = s.routes.map(([p, when, extra = ""]) => ({ ...route(p), when, extra }));
  const ex = rs.find((r) => r.path === s.ex);
  const c = call(ex);
  const init = c.body ? `, {\n  method: "POST",\n  headers: { "content-type": "application/json" },\n  body: JSON.stringify(${c.body}),\n}` : "";
  const params = (r) => (r.op.parameters ?? []).map((q) => `- \`${q.name}\`${q.required ? " (required)" : ""}: ${cell(q.description ?? "")}`).join("\n");
  return `---
name: ${s.name}
description: ${JSON.stringify(s.description)}
license: MIT
homepage: ${ORIGIN}
metadata:
  author: code0xff
  version: "${s.version}"
  openclaw:
    emoji: "${s.emoji}"
    homepage: ${ORIGIN}
    requires:
      anyBins: ["npx", "curl", "node"]
    envVars:
      - name: X402_WALLET_KEY
        required: false
        description: "Only for the optional @x402/fetch snippet: private key of a low-balance Base wallet with USDC. The other ways to pay do not need it."
  tags: ${JSON.stringify(s.tags)}
---

<!-- Generated file: see github.com/code0xff/1gateway-examples -->

# ${s.title}

Calls the hosted [1gateway](${ORIGIN}) API. Nothing to install or host, no signup, no API key. Each call is paid in USDC
through x402, and a failed call (any 4xx or 5xx) is not charged.

## Which route to use

| When | Route | Price (USDC) |
|---|---|---|
${rs.map((r) => `| ${r.when} | \`${r.path}\` | ${r.price} |`).join("\n")}

${s.body}

## How to pay

These calls spend real money. Tell the user the price and get their approval before the first paid call, and stop at the
budget they set. Seeing the price is free: \`curl -i "${c.url}"${c.body ? ` -H "content-type: application/json" -d '${c.body.replaceAll("'", "'\\''")}'` : ""}\` answers
\`402\` with the quote in the \`PAYMENT-REQUIRED\` header.

Use whichever of these the user already has:

- **AgentCash:** the \`npx ${AGENTCASH} fetch\` commands below, pinned to a fixed version. \`--max-amount\` refuses a higher price; where the table
  shows a range, the examples allow the lowest price, so raise it only for the option you chose.
- **Coinbase Wallet MCP:** \`probe_x402_response\` shows the price, \`initiate_x402_request\` pays it. Pass the same URL, method and
  body, and set \`maxPayment\`. It pays on Base, Polygon or Arbitrum.
- **1gateway prepaid credits:** send \`Authorization: Bearer <agent key>\` with a plain HTTP request. The user buys credits and
  makes a capped key at ${ORIGIN}/account. A call costs $0.001 less than its list price, but never less than $0.001.
- **Your own code,** with a wallet that holds only what you plan to spend:

\`\`\`ts
// npm i @x402/fetch @x402/evm viem
import { wrapFetchWithPaymentFromConfig } from "@x402/fetch";
import { ExactEvmScheme } from "@x402/evm";
import { privateKeyToAccount } from "viem/accounts";
const payFetch = wrapFetchWithPaymentFromConfig(fetch, {
  schemes: [{ network: "eip155:8453", client: new ExactEvmScheme(privateKeyToAccount(process.env.X402_WALLET_KEY as \`0x\${string}\`)) }],
  spendControls: { maxAmountPerPayment: "${usd(ex.min)}" }, // refuse anything pricier than expected
});
const res = await payFetch("${c.url}"${init});
console.log(await res.json());
\`\`\`

## Calls

${rs.map((r) => `### ${cell(r.op.summary ?? r.path)} (${r.price})

\`${r.get ? "GET" : "POST"} ${r.path}\`${r.get && r.post ? ", or `POST` with JSON" : ""}
${params(r) ? `\n${params(r)}\n` : ""}
${command(r)}`).join("\n\n")}

## More

- Every route, parameter and response shape: ${ORIGIN}/agents.md · OpenAPI: ${ORIGIN}/openapi.json
- The same tools over MCP: \`${ORIGIN}/mcp\` · Status: ${ORIGIN}/status
- The 402 quote is always the authoritative price.
`;
}

const table = `| Skill | What it covers | Price (USDC/call) |\n|---|---|---|\n${SKILLS.map((s) => {
  const rs = s.routes.map(([p]) => route(p));
  return `| [\`${s.name}\`](skills/${s.name}/SKILL.md) | ${cell(s.covers)} | ${priceRange(rs)} |`;
}).join("\n")}`;

let stale = 0;
const put = (rel, text) => {
  const f = new URL(rel, root);
  if (existsSync(f) && readFileSync(f, "utf8") === text) return;
  stale++;
  console.log(`${check ? "out of date" : "wrote"}: ${rel}`);
  if (!check) { mkdirSync(new URL("./", f), { recursive: true }); writeFileSync(f, text); }
};
for (const s of SKILLS) {
  if (s.description.length > 1024) throw new Error(`${s.name}: description is over 1024 characters`);
  put(`skills/${s.name}/SKILL.md`, render(s));
}
const readme = readFileSync(new URL("README.md", root), "utf8");
const marks = /<!-- skills:start -->[\s\S]*<!-- skills:end -->/;
if (!marks.test(readme)) throw new Error("README.md has no skills:start / skills:end marks");
put("README.md", readme.replace(marks, () => `<!-- skills:start -->\n${table}\n<!-- skills:end -->`));
if (check && stale) process.exit(1);
console.log(check ? "all skills are up to date" : `${SKILLS.length} skills built`);
