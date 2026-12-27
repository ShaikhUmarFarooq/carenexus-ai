"use client";
import { useEffect, useState } from "react";
import { ShieldCheck, ShieldAlert } from "lucide-react";
import { Brand } from "@/components/site-header";
import "@/styles/visits.css";
import "@/styles/records.css";

const outcomes = {
  checking: "Checking status…",
  valid: "Valid version",
  superseded: "Superseded version",
  revoked: "Revoked version",
  unknown: "Code not recognized",
  error: "Verification unavailable",
};
export default function Page() {
  const [result, set] = useState<keyof typeof outcomes>("checking");
  useEffect(() => {
    let active = true;
    const refresh = () => location.reload();
    window.addEventListener("hashchange", refresh);
    const token = window.location.hash.slice(1);
    if (!/^[\w-]{43}$/.test(token)) {
      queueMicrotask(() => set("unknown"));
      return () => window.removeEventListener("hashchange", refresh);
    }
    fetch("/api/v1/portal/verify", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token }),
      credentials: "omit",
      cache: "no-store",
    })
      .then(async (r) => {
        if (!r.ok) throw Error();
        const data = await r.json();
        if (active) set(data.status);
      })
      .catch(() => {
        if (active) set("error");
      });
    return () => {
      active = false;
      window.removeEventListener("hashchange", refresh);
    };
  }, []);
  return (
    <main className="visits rxVerify">
      <section className="paper">
        <Brand />
        <div className="rxRule" />
        {result === "valid" ? <ShieldCheck size={62} /> : <ShieldAlert size={62} />}
        <div className="kicker">Public verification · Demo</div>
        <h1 aria-live="polite">{outcomes[result]}</h1>
        <p>
          This check reports the status of a CareNexus demo version only. It cannot establish the contents
          of a copy, a legal signature or provider credentials.
        </p>
        <button className="text-primary font-semibold" onClick={() => location.reload()}>
          Check again
        </button>
      </section>
    </main>
  );
}
