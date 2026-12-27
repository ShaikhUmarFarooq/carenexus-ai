export type HealthCheck = "live" | "ready";
export type HealthStatus = HealthCheck | "unavailable";

// A gateway error by itself tells us nothing about PostgreSQL.
export async function readHealth(
  check: HealthCheck,
  response: Response,
): Promise<HealthStatus> {
  const body: unknown = await response.json();
  if (body && typeof body === "object" && "status" in body) {
    if (response.status === 200 && body.status === check) return check;
    if (
      check === "ready" &&
      response.status === 503 &&
      body.status === "unavailable"
    ) {
      return "unavailable";
    }
  }
  throw new Error("Unexpected health response");
}

export async function checkHealth(
  check: HealthCheck,
  signal?: AbortSignal,
): Promise<HealthStatus> {
  try {
    const timeout = AbortSignal.timeout(9_000);
    const response = await fetch(`/api/v1/health/${check}`, {
      cache: "no-store",
      credentials: "omit",
      redirect: "error",
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    });
    return await readHealth(check, response);
  } catch {
    throw new Error("Health check failed");
  }
}
