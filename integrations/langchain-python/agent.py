"""LangChain agent with a tool backed by a paid 1gateway endpoint.

The tool calls 1gateway through the official x402 Python client: on HTTP 402 it signs a USDC payment on Base and
retries. Payment options above MAX_USD_PER_CALL are dropped, so a pricier call fails instead of paying.
"""

import asyncio
import os
import sys

from dotenv import load_dotenv
from eth_account import Account
from langchain.agents import create_agent
from langchain_core.tools import tool
from x402 import SchemeRegistration, x402ClientConfig
from x402.http.clients import wrapHttpxWithPaymentFromConfig
from x402.http.clients.httpx import PaymentError
from x402.mechanisms.evm.exact import ExactEvmScheme
from x402.mechanisms.evm.signers import EthAccountSigner

load_dotenv()
BASE = "https://1gateway.dev"
KEY = os.environ.get("BUYER_PRIVATE_KEY", "")
if not KEY.startswith("0x"):
    sys.exit("Set BUYER_PRIVATE_KEY in .env (see .env.example)")
CAP_ATOMIC = round(float(os.environ.get("MAX_USD_PER_CALL", "0.01")) * 1_000_000)  # USDC has 6 decimals


def under_cap(_version, requirements):
    return [r for r in requirements if int(r.amount) <= CAP_ATOMIC]


CONFIG = x402ClientConfig(
    schemes=[SchemeRegistration(network="eip155:8453", client=ExactEvmScheme(signer=EthAccountSigner(Account.from_key(KEY))))],
    policies=[under_cap],
)


async def call_1gateway(path: str, params: dict) -> dict:
    async with wrapHttpxWithPaymentFromConfig(CONFIG, timeout=30) as client:
        try:
            res = await client.get(BASE + path, params=params)
        except PaymentError as e:  # e.g. the price is above MAX_USD_PER_CALL: nothing was paid
            return {"error": "payment_refused", "detail": str(e)}
        body = res.json() if res.headers.get("content-type", "").startswith("application/json") else res.text
        return body if res.is_success else {"error": f"HTTP {res.status_code}", "body": body}


@tool
async def fx_rates(base: str, symbols: str) -> dict:
    """Current ECB reference exchange rates, e.g. base="USD", symbols="EUR,KRW". Paid per call ($0.002) via 1gateway."""
    return await call_1gateway("/v1/fx/rates", {"base": base, "symbols": symbols})


# More tools follow the same pattern, e.g. a KYB check ($0.02):
# await call_1gateway("/v1/kyb/check", {"name": "Siemens AG", "country": "DE"})


async def main() -> None:
    agent = create_agent(model=os.environ.get("MODEL", "anthropic:claude-sonnet-5-5"), tools=[fx_rates])
    question = " ".join(sys.argv[1:]) or "How many euros and won is 250 US dollars right now?"
    result = await agent.ainvoke({"messages": [{"role": "user", "content": question}]})
    print(result["messages"][-1].content)


if __name__ == "__main__":
    asyncio.run(main())
