"""One capability, no database access, patient identity or message payloads."""

import os
import time
from urllib.request import HTTPRedirectHandler, ProxyHandler, Request, build_opener


class LocalOnly(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def main():
    token = os.environ["WORKER_TOKEN"]
    if len(token) < 40:
        raise SystemExit("Configure a unique worker token")
    client = build_opener(ProxyHandler({}), LocalOnly())
    request = Request(
        "http://backend:8000/internal/tick", data=b"", headers={"Authorization": "Bearer " + token}
    )
    failures = 0
    while True:
        try:
            with client.open(request, timeout=12) as response:
                if response.status != 204:
                    raise ValueError
            failures = 0
            time.sleep(15)
        except Exception:
            failures += 1
            print("Reminder batch unavailable", flush=True)
            if failures >= 5:
                raise SystemExit("Reminder worker stopped after five failed attempts") from None
            time.sleep(2**failures)


if __name__ == "__main__":
    main()
