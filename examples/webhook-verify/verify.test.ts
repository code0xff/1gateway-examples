import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { verify1gateway } from "./verify";

const v = JSON.parse(readFileSync(new URL("./vectors.json", import.meta.url), "utf8")) as { secret: string; body: string; t: number; header: string };
const at = { now: v.t * 1000 };
test("accepts a server signature", () => assert.equal(verify1gateway(v.secret, v.header, v.body, at), true));
test("rejects a changed body", () => assert.equal(verify1gateway(v.secret, v.header, v.body + " ", at), false));
test("rejects another secret", () => assert.equal(verify1gateway("ws_other", v.header, v.body, at), false));
test("rejects an old timestamp", () => assert.equal(verify1gateway(v.secret, v.header, v.body, { now: (v.t + 301) * 1000 }), false));
test("rejects a malformed header", () => assert.equal(verify1gateway(v.secret, "v1=abc", v.body, at), false));
