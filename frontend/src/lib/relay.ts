import type { NextRequest } from "next/server";

const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
export const failure = (status: number) => Response.json({ error: "request_failed" }, { status, headers });
const allowedCookie = /^(?:__Host-)?carenexus_(?:csrf|session)$/;

export async function relay(request: NextRequest, area: "auth" | "portal", path:string) {
  const post = request.method === "POST";
  const originHeader = request.headers.get("origin");
  const expected = process.env.PUBLIC_ORIGIN ?? new URL(request.url).origin;
  if (post && originHeader !== null && originHeader !== expected) return failure(403);
  if (post && (request.headers.get("sec-fetch-site") ?? "same-origin") !== "same-origin") {
    return failure(403);
  }
  if (post && request.headers.get("content-type")?.split(";")[0] !== "application/json") {
    return failure(415);
  }
  const cookies = request.cookies.getAll()
    .filter(c => allowedCookie.test(c.name) && /^[\w-]+$/.test(c.value))
    .map(c => c.name + "=" + c.value).join("; ");
  try {
    const origin = process.env.API_ORIGIN ?? "http://127.0.0.1:8000";
    const body = post ? await request.text() : undefined;
    if (body && body.length > (path==="draft"?32768:4096)) return failure(413);
    const result = await fetch(new URL("/api/v1/" + area + "/" + path, origin), {
      method: request.method, cache: "no-store", redirect: "error", body,
      headers: { cookie: path==="directory"||path==="verify" ? "" : cookies, "content-type": "application/json",
        "x-csrf-token": request.headers.get("x-csrf-token") ?? "" },
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(10000)]),
    });
    if (!result.ok) {
      const response = failure(result.status);
      const retry = result.headers.get("retry-after");
      if (result.status === 429 && retry && /^\d+$/.test(retry)) response.headers.set("Retry-After",retry);
      return response;
    }
    const output = new Headers(headers);
    for (const cookie of result.headers.getSetCookie()) {
      if (allowedCookie.test(cookie.split("=")[0] ?? "")) output.append("Set-Cookie", cookie);
    }
    if (result.status === 204) return new Response(null, { status: 204, headers: output });
    if(path==="document" && result.headers.get("content-type")==="application/pdf"){
      output.set("Content-Type","application/pdf");
      output.set("Content-Disposition","attachment; filename=CareNexus.pdf");
      return new Response(result.body,{headers:output});
    }
    const data = await result.json();
    if (area === "portal") return Response.json(data,{headers:output});
    const payload = path === "csrf" ? { csrf_token: data.csrf_token }
      : { name: data.name, email: data.email, role: data.role, verified: data.verified };
    return Response.json(payload, { headers: output, status: result.status });
  } catch {
    return failure(502);
  }
}
