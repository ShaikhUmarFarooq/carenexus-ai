// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

import { GET } from "./route";

function request(check: string) {
  return GET(
    new Request("http://localhost/api/v1/health/ignored?userQuery=private", {
      headers: { "X-Client-Only": "private" },
    }),
    { params: Promise.resolve({ check }) },
  );
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("same-origin health route", () => {
  it("uses the runtime origin and exposes only validated fields", async () => {
    vi.stubEnv("API_ORIGIN", "http://backend:8000");
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      Response.json(
        { status: "live", debug: "private" },
        { headers: { "X-Upstream-Only": "private" } },
      ),
    );
    vi.stubGlobal("fetch", fetcher);
    const response = await request("live");
    const [url, options] = fetcher.mock.calls[0] ?? [];
    expect(String(url)).toBe("http://backend:8000/api/v1/health/live");
    expect(options?.headers).toBeUndefined();
    expect(options?.redirect).toBe("error");
    expect(options?.cache).toBe("no-store");
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(response.headers.has("X-Upstream-Only")).toBe(false);
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ status: "live" });
  });

  it("preserves a genuine readiness failure without forwarding details", async () => {
    const upstream = Response.json(
      { status: "unavailable", detail: "private" },
      { status: 503 },
    );
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(upstream));
    const response = await request("ready");
    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toEqual({ status: "unavailable" });
  });

  it("does not forward arbitrary paths", async () => {
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    expect((await request("metrics")).status).toBe(404);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("never maps a broken upstream to a database verdict", async () => {
    const fetcher = vi
      .fn()
      .mockRejectedValueOnce(new Error("private connection details"))
      .mockResolvedValueOnce(new Response("private error", { status: 503 }))
      .mockResolvedValueOnce(Response.json({ status: "live" }));
    vi.stubGlobal("fetch", fetcher);
    for (let i = 0; i < 3; i++) {
      const response = await request("ready");
      expect(response.status).toBe(502);
      expect(response.headers.get("Cache-Control")).toBe("no-store");
      await expect(response.json()).resolves.toEqual({
        error: "Health check failed",
      });
    }
  });

  it("bounds the upstream wait and returns a sanitized timeout", async () => {
    const timeout = AbortSignal.abort(new Error("private timeout details"));
    vi.spyOn(AbortSignal, "timeout").mockReturnValue(timeout);
    vi.stubGlobal("fetch", async (_: URL, { signal }: RequestInit) => {
      signal?.throwIfAborted();
      throw new Error("Expected an aborted signal");
    });
    const response = await request("ready");
    expect(AbortSignal.timeout).toHaveBeenCalledWith(7_000);
    expect(response.status).toBe(504);
    await expect(response.json()).resolves.toEqual({ error: "Health check failed" });
  });
});
