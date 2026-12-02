"""Verify a 1gateway webhook (watch, timer, approval, email, Agent Run, scheduled job).

Header: x-1gateway-signature: t=<unix seconds>,v1=<hex HMAC-SHA256 of f"{t}.{raw body}">
HMAC key: the lowercase hex string of SHA-256(secret), used as text. `secret` is the one-time secret the create call returned.
"""
import hashlib
import hmac
import re
import time


def verify_1gateway(secret: str, header: str, raw_body: bytes, tolerance: int = 300, now: float | None = None) -> bool:
    m = re.fullmatch(r"t=(\d+),v1=([0-9a-f]{64})", header or "")
    if not m:
        return False
    if abs((time.time() if now is None else now) - int(m[1])) > tolerance:  # too old: reject replays
        return False
    key = hashlib.sha256(secret.encode()).hexdigest().encode()
    want = hmac.new(key, m[1].encode() + b"." + raw_body, hashlib.sha256).hexdigest()
    return hmac.compare_digest(want, m[2])
