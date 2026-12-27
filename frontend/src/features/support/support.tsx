"use client";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { Button } from "@/components/ui/button";
import { useSession } from "../auth/session";
import { Assistant } from "./assistant";
import { Checklist } from "./checklist";
import "@/styles/visits.css";
import "@/styles/support.css";

export function Support({ checklist = false }: { checklist?: boolean }) {
  const session = useSession(),
    user = session.data;
  return (
    <div className="visits support">
      <SiteHeader />
      <main className="frame" id="main">
        <div className="trail">
          <Link href={user ? "/portal/" + user.role : "/"}>
            <ArrowLeft size={16} />
            {user ? "Dashboard" : "Home"}
          </Link>
          <Link href={checklist ? "/assistant" : "/medications"}>
            {checklist ? "Care assistant" : "Medication checklist"}
            <ArrowUpRight size={16} />
          </Link>
        </div>
        {session.isPending ? (
          <p role="status">Checking session…</p>
        ) : session.isError ? (
          <Button onClick={() => session.refetch()}>Retry session check</Button>
        ) : !user ? (
          <section className="paper">
            <h1>{checklist ? "Medication checklist" : "Care assistant"}</h1>
            <p>Log in with a patient account to continue.</p>
            <Button asChild>
              <Link href="/login">Log in</Link>
            </Button>
          </section>
        ) : user.role !== "patient" ? (
          <h1>Patient access required</h1>
        ) : checklist ? (
          <Checklist key={user.email} email={user.email} />
        ) : (
          <Assistant key={user.email} email={user.email} />
        )}
      </main>
    </div>
  );
}
export function usePrivate<T>(path: string, email: string) {
  return useQuery<T>({
    queryKey: [path, email],
    retry: false,
    gcTime: 0,
    refetchInterval: 30000,
    queryFn: async ({ signal }) => {
      const r = await fetch("/api/v1/portal/" + path, { signal, cache: "no-store" });
      if (!r.ok) throw Error();
      return r.json();
    },
  });
}
