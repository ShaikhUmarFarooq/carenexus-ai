import { relay, failure } from "@/lib/relay";
import type { NextRequest } from "next/server";

const methods = new Map([
  ["csrf", "GET"], ["me", "GET"], ["login", "POST"], ["logout", "POST"],
  ["register/patient", "POST"], ["register/doctor", "POST"],
]);
async function forward(request: NextRequest, context: { params: Promise<{ route: string[] }> }) {
  const parts = (await context.params).route;
  if (parts.some(part => part.includes("/"))) return failure(404);
  const path = parts.join("/");
  if (methods.get(path) !== request.method) return failure(404);
  return relay(request, "auth", path);
}
export { forward as GET, forward as POST };
