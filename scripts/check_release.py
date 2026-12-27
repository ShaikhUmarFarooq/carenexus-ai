"""Run a disposable loopback HTTPS rehearsal. Never contact the example public origin."""

import http.client
import json
import os
import secrets
import socket
import ssl
import subprocess
import tempfile
import threading
from http.cookies import SimpleCookie
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

HOST = "preview.example.test"


def check(port, origin):
    class Proxy(BaseHTTPRequestHandler):
        def log_message(self, *args):
            pass

        def do_GET(self):
            upstream = http.client.HTTPConnection("127.0.0.1", port, timeout=12)
            body = self.rfile.read(int(self.headers.get("Content-Length", 0)))
            upstream.request(self.command, self.path, body, dict(self.headers))
            result = upstream.getresponse()
            self.send_response(result.status)
            for key, value in result.getheaders():
                if key.lower() in {"set-cookie", "referrer-policy", "x-frame-options"}:
                    self.send_header(key, value)
            self.end_headers()
            self.wfile.write(result.read())
            upstream.close()

        do_POST = do_GET

    with (
        tempfile.TemporaryDirectory() as folder,
        HTTPServer(("127.0.0.1", 0), Proxy) as server,
    ):
        cert, key = Path(folder) / "cert", Path(folder) / "key"
        subprocess.run(
            [
                "openssl",
                "req",
                "-x509",
                "-newkey",
                "rsa:2048",
                "-nodes",
                "-days",
                "1",
                "-subj",
                "/CN=" + HOST,
                "-addext",
                "subjectAltName=DNS:" + HOST,
                "-keyout",
                key,
                "-out",
                cert,
            ],
            check=True,
            stderr=subprocess.DEVNULL,
        )
        tls = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        tls.load_cert_chain(cert, key)
        server.socket = tls.wrap_socket(server.socket, server_side=True)
        threading.Thread(target=server.serve_forever, daemon=True).start()
        jar = SimpleCookie()
        context = ssl.create_default_context(cafile=str(cert))

        def fetch(path, data=None, status=200, source=origin):
            headers = {"Cookie": jar.output(header="", sep="; ").strip()}
            if data is not None:
                token = fetch("auth/csrf")["csrf_token"]
                headers.update(
                    {
                        "Cookie": jar.output(header="", sep="; ").strip(),
                        "Origin": source,
                        "X-CSRF-Token": token,
                        "Content-Type": "application/json",
                    }
                )
            conn = http.client.HTTPSConnection(HOST, context=context, timeout=15)
            conn.sock = context.wrap_socket(
                socket.create_connection(server.server_address, 15),
                server_hostname=HOST,
            )
            conn.request(
                "GET" if data is None else "POST",
                "/api/v1/" + path,
                None if data is None else json.dumps(data),
                headers,
            )
            response = conn.getresponse()
            assert response.status == status, (path, response.status)
            assert response.getheader("X-Frame-Options") == "DENY"
            for name, value in response.getheaders():
                if name.lower() == "set-cookie":
                    assert all(
                        flag in value
                        for flag in ("__Host-", "HttpOnly", "Secure", "SameSite=strict")
                    )
                    jar.load(value)
            body = response.read()
            conn.close()
            return json.loads(body) if body else None

        try:
            fetch("health/ready")
            credentials = {
                "email": "rehearsal@example.test",
                "password": secrets.token_hex(24),
            }
            fetch(
                "auth/register/patient", dict(**credentials, name="Demo Patient"), 201
            )
            fetch("auth/login", credentials, 403, "https://foreign.example.test")
            fetch("auth/login", credentials)
            assert "__Host-carenexus_session" in jar
            assert fetch("auth/me")["role"] == "patient"
            fetch("portal/admin", status=403)
            fetch("auth/logout", {}, 204)
            fetch("auth/me", status=401)
        finally:
            server.shutdown()


def main():
    if not __debug__:
        raise SystemExit("Run with Python assertions enabled")
    name = "cn011" + secrets.token_hex(8)
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port = sock.getsockname()[1]
    origin = "https://" + HOST
    env = dict(
        os.environ,
        POSTGRES_PASSWORD=secrets.token_hex(32),
        WORKER_TOKEN=secrets.token_hex(32),
        POSTGRES_USER="carenexus",
        POSTGRES_DB="carenexus",
        PUBLIC_ORIGIN=origin,
        FRONTEND_PORT=str(port),
        LLM_ENDPOINT="",
        LLM_MODEL="",
        LLM_KEY="",
    )

    def compose(*args):
        return subprocess.run(
            [
                "docker",
                "compose",
                "--env-file",
                os.devnull,
                "-p",
                name,
                "-f",
                "compose.yaml",
                "-f",
                "compose.release.yaml",
                *args,
            ],
            env=env,
            cwd=Path(__file__).resolve().parents[1],
            check=True,
            capture_output=True,
        ).stdout

    config = json.loads(compose("config", "--format", "json"))
    for service in ("backend", "db", "reminders"):
        assert not config["services"][service].get("ports")
    try:
        compose("up", "--build", "--wait", "-d")
        assert b"0007_limits" in compose(
            "exec", "-T", "backend", "alembic", "current", "--check-heads"
        )
        check(port, origin)
        assert b'"/internal/tick", "status": 204' in compose("logs", "backend")
        print(
            "Release rehearsal passed. Verified TLS, cookies, origin, roles, worker and migration."
        )
    finally:
        # Only the per-run random Compose project and its synthetic volume.
        compose("down", "--volumes", "--rmi", "local")


if __name__ == "__main__":
    main()
