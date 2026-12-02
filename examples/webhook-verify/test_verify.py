import json
import pathlib
import unittest

from verify import verify_1gateway

V = json.loads((pathlib.Path(__file__).parent / "vectors.json").read_text())


class VerifyTest(unittest.TestCase):
    def test_accepts_server_signature(self):
        self.assertTrue(verify_1gateway(V["secret"], V["header"], V["body"].encode(), now=V["t"]))

    def test_rejects_changed_body(self):
        self.assertFalse(verify_1gateway(V["secret"], V["header"], (V["body"] + " ").encode(), now=V["t"]))

    def test_rejects_old_timestamp(self):
        self.assertFalse(verify_1gateway(V["secret"], V["header"], V["body"].encode(), now=V["t"] + 301))


if __name__ == "__main__":
    unittest.main()
