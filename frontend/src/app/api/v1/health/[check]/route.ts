import { readHealth } from "@/lib/health";

const headers = { "Cache-Control": "no-store" };

export async function GET(
  request: Request,
  { params }: { params: Promise<{ check: string }> },
) {
  const { check } = await params;
  if (check !== "live" && check !== "ready") {
    return Response.json({ error: "Unknown check" }, { status: 404, headers });
  }

  // Select the destination on the server. Never forward user headers or query data.
  const timeout = AbortSignal.timeout(7_000);
  try {
    const origin = process.env.API_ORIGIN ?? "http://127.0.0.1:8000";
    const url = new URL(`/api/v1/health/${check}`, origin);
    const upstream = await fetch(url, {
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.any([request.signal, timeout]),
    });
    const status = await readHealth(check, upstream);
    return Response.json({ status }, { status: upstream.status, headers });
  } catch {
    return Response.json(
      { error: "Health check failed" },
      { status: timeout.aborted ? 504 : 502, headers },
    );
  }
}
