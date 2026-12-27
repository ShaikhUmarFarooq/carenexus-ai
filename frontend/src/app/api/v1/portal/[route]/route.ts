import type { NextRequest } from "next/server";
import { relay, failure } from "@/lib/relay";

async function forward(request: NextRequest, context: { params: Promise<{ route:string }> }) {
  const {route} = await context.params;
  const allowed = request.method === "GET" ? ["patient","doctor","admin","directory","visits","records","sources","medications"] :
    ["patient","doctor","availability","remove","decision","privacy","publish","book","transition","review","draft","issue","document","revoke","verify","share","shared","assist","dose","preferences"];
  if (!allowed.includes(route)) return failure(404);
  return relay(request,"portal",route);
}
export { forward as GET, forward as POST };
