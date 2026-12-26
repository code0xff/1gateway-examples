---
name: ai-media-tools
description: "Create images, transcribe audio, speak text, translate and understand pictures through the remote 1gateway API, paid per call with x402 (USDC), no model API key. Use when an agent must generate an image from a prompt, turn a recording into text, make an MP3 from text, translate between languages, or answer a question about a photo or chart."
license: MIT
homepage: https://1gateway.dev
metadata:
  author: code0xff
  version: "1.0.1"
  openclaw:
    emoji: "🎨"
    homepage: https://1gateway.dev
    requires:
      anyBins: ["npx", "curl", "node"]
    envVars:
      - name: X402_WALLET_KEY
        required: false
        description: "Only for the optional @x402/fetch snippet: private key of a low-balance Base wallet with USDC. The other ways to pay do not need it."
  tags: ["image-generation","speech-to-text","text-to-speech","translation","vision"]
---

<!-- Generated file: see github.com/code0xff/1gateway-examples -->

# Image, speech and translation tools

Calls the hosted [1gateway](https://1gateway.dev) API. Nothing to install or host, no signup, no API key. Each call is paid in USDC
through x402, and a failed call (any 4xx or 5xx) is not charged.

## Which route to use

| When | Route | Price (USDC) |
|---|---|---|
| Text to image | `/v1/ai/image` | $0.02 |
| A question about a picture | `/v1/ai/vision` | $0.006 |
| Audio to text | `/v1/ai/transcribe` | $0.006 to $0.064 |
| Text to speech, English or Spanish | `/v1/ai/tts` | $0.015 to $0.025 |
| Text from one language to another | `/v1/ai/translate` | $0.003 to $0.005 |

## Good to know

- To read exact text in a picture, use OCR (`/v1/convert/ocr`) rather than vision.
- Transcription is priced per started minute and quoted before payment.
- Prompts are screened for safety. Tell people when an image or a voice was made by AI.

## How to pay

These calls spend real money. Tell the user the price and get their approval before the first paid call, and stop at the
budget they set. Seeing the price is free: `curl -i "https://1gateway.dev/v1/ai/image?prompt=isometric%20illustration%20of%20a%20tiny%20robot%20cafe%2C%20soft%20pastel%20colors"` answers
`402` with the quote in the `PAYMENT-REQUIRED` header.

Use whichever of these the user already has:

- **AgentCash:** the `npx agentcash@0.17.1 fetch` commands below, pinned to a fixed version. `--max-amount` refuses a higher price; where the table
  shows a range, the examples allow the lowest price, so raise it only for the option you chose.
- **Coinbase Wallet MCP:** `probe_x402_response` shows the price, `initiate_x402_request` pays it. Pass the same URL, method and
  body, and set `maxPayment`. It pays on Base, Polygon or Arbitrum.
- **1gateway prepaid credits:** send `Authorization: Bearer <agent key>` with a plain HTTP request. The user buys credits and
  makes a capped key at https://1gateway.dev/account. A call costs $0.001 less than its list price, but never less than $0.001.
- **Your own code,** with a wallet that holds only what you plan to spend:

```ts
// npm i @x402/fetch @x402/evm viem
import { wrapFetchWithPaymentFromConfig } from "@x402/fetch";
import { ExactEvmScheme } from "@x402/evm";
import { privateKeyToAccount } from "viem/accounts";
const payFetch = wrapFetchWithPaymentFromConfig(fetch, {
  schemes: [{ network: "eip155:8453", client: new ExactEvmScheme(privateKeyToAccount(process.env.X402_WALLET_KEY as `0x${string}`)) }],
  spendControls: { maxAmountPerPayment: "$0.02" }, // refuse anything pricier than expected
});
const res = await payFetch("https://1gateway.dev/v1/ai/image?prompt=isometric%20illustration%20of%20a%20tiny%20robot%20cafe%2C%20soft%20pastel%20colors");
console.log(await res.json());
```

## Calls

### Generate a safety-checked 1024x1024 image from a text prompt ($0.02)

`GET /v1/ai/image`

- `prompt` (required): What to draw (English works best). Sexual content, minors in suggestive scenes, real-person deepfakes and gore are refused (422, not charged)
- `steps`: Diffusion steps (default 4; more = finer detail, slower)

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/ai/image?prompt=isometric%20illustration%20of%20a%20tiny%20robot%20cafe%2C%20soft%20pastel%20colors" --max-amount 0.02
```

### Analyze an image: describe it or answer a question about it ($0.006)

`GET /v1/ai/vision`, or `POST` with JSON

- `url`: Public http(s) image URL (png, jpeg, webp, gif; max 5 MB). Bad, private or 1gateway URL → 400 before payment; non-image (AVIF, HEIC, SVG...) → 422 unsupported_image naming the format, not charged. Or send image_base64 / POST a file instead
- `image_base64`: The image bytes as base64 or a base64 data: URL (MCP argument or POST JSON; alternative to url; png, jpeg, webp, gif, max 5 MB decoded; checked before payment)
- `question`: What to ask about the image (default: a detailed description)
- `json`: true returns structured fields instead of free text

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/ai/vision?url=https%3A%2F%2Fupload.wikimedia.org%2Fwikipedia%2Fcommons%2F4%2F47%2FPNG_transparency_demonstration_1.png" --max-amount 0.006
```

### Transcribe speech to text with timestamps in many languages ($0.006 to $0.064)

`GET /v1/ai/transcribe`, or `POST` with JSON

- `url`: Public http(s) URL of an audio file (mp3, wav, m4a, ogg, webm, flac; max 25 MB, 10 min). The first 256 KB are read before payment to set the price; if the duration cannot be read from them → 422 (upload instead), not charged
- `summary`: true adds a short summary, key points and action items from the transcript only (+$0.004)
- `lang`: Spoken language (default auto-detect)

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/ai/transcribe?url=https%3A%2F%2Fraw.githubusercontent.com%2Fopenai%2Fwhisper%2Fmain%2Ftests%2Fjfk.flac" --max-amount 0.006
```

### Convert English or Spanish text to MP3 speech ($0.015 to $0.025)

`GET /v1/ai/tts`

- `text` (required): Text to speak (1-500 chars). Empty or longer text → 400 before payment (not charged)
- `lang`: Speech language: en (English) or es (Spanish) only; default en. One built-in voice per language. Other languages → 400 (not charged)

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/ai/tts?text=Hello%20from%201gateway" --max-amount 0.015
```

### Translate text between 19 languages, keeping terms and numbers ($0.003 to $0.005)

`GET /v1/ai/translate`, or `POST` with JSON

- `text` (required): Text to translate (1-1,500 chars). Up to 500 chars is $0.003; 501-1,500 chars is $0.005. Empty or longer than 1,500 → 400 before payment (not charged)
- `target_lang` (required): Target language code
- `source_lang`: Source language (optional; default auto: the model identifies it and the response says sourceDetected: true). A given source always wins

```bash
npx agentcash@0.17.1 fetch "https://1gateway.dev/v1/ai/translate?text=Hello%2C%20how%20are%20you%3F&target_lang=ko" --max-amount 0.003
```

## More

- Every route, parameter and response shape: https://1gateway.dev/agents.md · OpenAPI: https://1gateway.dev/openapi.json
- The same tools over MCP: `https://1gateway.dev/mcp` · Status: https://1gateway.dev/status
- The 402 quote is always the authoritative price.
