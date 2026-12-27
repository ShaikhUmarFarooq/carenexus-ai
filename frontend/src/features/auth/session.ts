"use client";

import { useQuery } from "@tanstack/react-query";

export type Account = { name: string; email: string; role: "patient" | "doctor" | "admin"; verified: boolean };
const api = "/api/v1/auth/";
export function useSession() {
  return useQuery<Account | null>({
    queryKey: ["session"],
    queryFn: async ({ signal }) => {
      const response = await fetch(api + "me", { signal, cache: "no-store" });
      if (response.status === 401) return null;
      if (!response.ok) throw new Error("Session unavailable");
      return response.json();
    },
    retry: false,
    refetchInterval: 60000,
    gcTime: 0,
  });
}

export async function submit(path: string, fields: Record<string, unknown>, area: "auth" | "portal" = "auth") {
  const csrf = await fetch(api + "csrf", { cache: "no-store" });
  if (!csrf.ok) throw new Error("Session unavailable");
  const { csrf_token } = await csrf.json();
  return fetch("/api/v1/" + area + "/" + path, {
    method: "POST", cache: "no-store",
    headers: { "Content-Type": "application/json", "X-CSRF-Token": csrf_token },
    body: JSON.stringify(fields),
  });
}
