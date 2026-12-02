// Minimal webhook receiver: verifies the signature on the raw body, then handles the event.
//   WEBHOOK_SECRET=<secret from the create call> node server.mjs   (listens on :8080)
import { createServer } from "node:http";
import { verify1gateway } from "./verify.mjs";

const secret = process.env.WEBHOOK_SECRET;
if (!secret) throw new Error("Set WEBHOOK_SECRET to the secret the create call returned.");

createServer((req, res) => {
  const chunks = [];
  req.on("data", (c) => chunks.push(c));
  req.on("end", () => {
    const raw = Buffer.concat(chunks).toString("utf8"); // verify the exact bytes, before JSON.parse
    if (!verify1gateway(secret, req.headers["x-1gateway-signature"], raw)) {
      res.writeHead(401).end("bad signature");
      return;
    }
    const event = req.headers["x-1gateway-event"] ?? "(none)";
    console.log("verified", event, JSON.parse(raw));
    res.writeHead(200).end("ok"); // answer 2xx quickly; failed deliveries are retried after 1, 5 and 30 minutes
  });
}).listen(8080, () => console.log("listening on http://localhost:8080"));
