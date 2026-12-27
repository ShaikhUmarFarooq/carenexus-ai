// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

import { checkHealth } from "./health";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("checkHealth", () => {
  it.each([
    ["live", 200, "live"],
    ["ready", 200, "ready"],
    ["ready", 503, "unavailable"],
  ] as const)("recognizes %s HTTP %i with %s", async (check, code, status) => {
    const fetcher = vi.fn().mockResolvedValue(
      Response.json({ status }, { status: code }),
    );
    vi.stubGlobal("fetch", fetcher);

    await expect(checkHealth(check)).resolves.toBe(status);
    expect(fetcher).toHaveBeenCalledWith(
      `/api/v1/health/${check}`,
      expect.objectContaining({ cache: "no-store", credentials: "omit" }),
    );
  });

  it.each([
    ["live", 200, "ready"],
    ["live", 503, "unavailable"],
    ["ready", 200, "unavailable"],
    ["ready", 503, "ready"],
    ["ready", 502, "unavailable"],
    ["ready", 200, null],
  ] as const)(
    "rejects mismatched %s HTTP %i with %s",
    async (check, code, status) => {
      const response = Response.json({ status }, { status: code });
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response));
      await expect(checkHealth(check)).rejects.toThrow("Health check failed");
    },
  );

  it("hides network details and invalid response bodies", async () => {
    const fetcher = vi
      .fn()
      .mockRejectedValueOnce(new Error("private network details"))
      .mockResolvedValueOnce(new Response("<html>private error</html>"));
    vi.stubGlobal("fetch", fetcher);
    await expect(checkHealth("live")).rejects.toThrow(/^Health check failed$/);
    await expect(checkHealth("ready")).rejects.toThrow(/^Health check failed$/);
  });

  it("propagates query cancellation to the in-flight request", async () => {
    const controller = new AbortController();
    vi.stubGlobal("fetch", (_: string, { signal }: RequestInit) =>
      new Promise((_, reject) => {
        signal?.addEventListener("abort", () => reject(signal.reason));
      }),
    );
    const pending = checkHealth("ready", controller.signal);
    controller.abort();
    await expect(pending).rejects.toThrow("Health check failed");
  });
});
