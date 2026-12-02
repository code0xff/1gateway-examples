// Verify a 1gateway webhook (watch, timer, approval, email, Agent Run, scheduled job).
// Header: x-1gateway-signature: t=<unix seconds>,v1=<hex HMAC-SHA256 of `${t}.${raw body}`>
// HMAC key: the lowercase hex string of SHA-256(secret), used as text. `secret` is the one-time secret the create call returned.
import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export function verify1gateway(secret: string, header: string | undefined, rawBody: string, { toleranceS = 300, now = Date.now() } = {}): boolean {
  const m = /^t=(\d+),v1=([0-9a-f]{64})$/.exec(header ?? "");
  if (!m) return false;
  if (Math.abs(now / 1000 - Number(m[1])) > toleranceS) return false; // too old (or from the future): reject replays
  const key = createHash("sha256").update(secret).digest("hex"); // the hex text is the key
  const want = createHmac("sha256", key).update(`${m[1]}.${rawBody}`).digest();
  return timingSafeEqual(want, Buffer.from(m[2], "hex"));
}
