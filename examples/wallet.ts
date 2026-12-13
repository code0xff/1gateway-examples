/**
 * npm run wallet
 *
 * Creates a local wallet the first time (key saved to .env as PRIVATE_KEY, file mode 0600, git-ignored) and shows
 * its address and Base USDC balance on later runs. The private key is never printed.
 *
 * Fund the printed address with a few dollars of USDC on Base. No ETH is needed: the facilitator pays gas.
 * Back up .env: nobody can recover a lost key. Use a dedicated wallet with a small balance.
 */
import { appendFileSync, existsSync, readFileSync } from "node:fs";
import { createPublicClient, erc20Abi, formatUnits, http } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { base } from "viem/chains";
import { BASE_USDC, loadDotEnv } from "./crypto/lib";

const ENV_FILE = ".env";
const KEY_RE = /^0x[0-9a-fA-F]{64}$/;

function fileHasKeyLine(): boolean {
  return existsSync(ENV_FILE) && /^\s*PRIVATE_KEY\s*=/m.test(readFileSync(ENV_FILE, "utf8"));
}

loadDotEnv(ENV_FILE);
let pk = process.env.PRIVATE_KEY;
let created = false;

if (!pk) {
  if (fileHasKeyLine()) {
    console.error(`PRIVATE_KEY in ${ENV_FILE} is empty. Put a key there, or delete that line and run again to create a wallet.`);
    process.exit(2);
  }
  pk = generatePrivateKey();
  const prefix = existsSync(ENV_FILE) && !readFileSync(ENV_FILE, "utf8").endsWith("\n") ? "\n" : "";
  appendFileSync(ENV_FILE, `${prefix}PRIVATE_KEY=${pk}\n`, { mode: 0o600 });
  created = true;
} else if (!KEY_RE.test(pk)) {
  console.error("PRIVATE_KEY is set but is not 0x followed by 64 hex characters (still the 0x... placeholder?). Fix it, or delete the line to create a new wallet.");
  process.exit(2);
}

const account = privateKeyToAccount(pk as `0x${string}`);
console.log(created ? `Created a new wallet. The key was saved to ${ENV_FILE} (git-ignored, not printed). Back that file up.` : "Wallet from PRIVATE_KEY:");
console.log(`Address: ${account.address}`);

try {
  const client = createPublicClient({ chain: base, transport: http(process.env.BASE_RPC_URL) });
  const raw = await client.readContract({ address: BASE_USDC as `0x${string}`, abi: erc20Abi, functionName: "balanceOf", args: [account.address] });
  console.log(`Base USDC balance: ${formatUnits(raw, 6)}`);
} catch {
  console.log("Base USDC balance: could not be read (RPC error). Check the address on https://basescan.org.");
}
console.log("To pay for calls, send a few dollars of USDC on Base to the address above. No ETH needed.");
