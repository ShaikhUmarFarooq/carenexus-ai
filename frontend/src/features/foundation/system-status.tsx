"use client";

import { useQuery } from "@tanstack/react-query";
import { Database, RefreshCw, Server, type LucideIcon } from "lucide-react";
import { motion } from "motion/react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ErrorState, Skeleton, StatusIndicator } from "@/components/ui/feedback";
import { checkHealth, type HealthCheck } from "@/lib/health";

function useProbe(check: HealthCheck) {
  return useQuery({
    queryKey: ["health", check],
    queryFn: ({ signal }) => checkHealth(check, signal),
    refetchInterval: 30_000,
    retry: false,
    networkMode: "always",
  });
}

type ProbeState = "Connected" | "Ready" | "Unreachable" | "Unavailable" | "Unknown" | "Checking…";

function Service({ icon: Icon, name, detail, state }: {
  icon: LucideIcon; name: string; detail: string; state: ProbeState;
}) {
  const healthy = state === "Connected" || state === "Ready";
  return (
    <Card className="service">
      <div className="service-icon"><Icon size={24} strokeWidth={1.75} aria-hidden /></div>
      <div className="min-w-0 flex-1">
        <h3>{name}</h3>
        <p>{detail}</p>
      </div>
      {state === "Checking…" ? (
        <div className="relative flex items-center justify-center">
          <Skeleton className="absolute inset-0 rounded-full bg-mist" />
          <span className="relative px-3 py-1.5 text-xs font-medium text-forest">{state}</span>
        </div>
      ) : (
        <motion.div key={state} initial={{ opacity: 0.45, y: 3 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.16 }}>
          <StatusIndicator tone={healthy ? "success" : state === "Unknown" ? "neutral" : "error"}>
            {state}
          </StatusIndicator>
        </motion.div>
      )}
    </Card>
  );
}

export function SystemStatus() {
  const api = useProbe("live");
  const db = useProbe("ready");
  const busy = api.isFetching || db.isFetching || api.isPending || db.isPending;
  const timestamp = Math.max(api.dataUpdatedAt, api.errorUpdatedAt, db.dataUpdatedAt, db.errorUpdatedAt);
  // Never keep the previous green result on screen after a failed refetch.
  const apiState = api.isError ? "Unreachable" : api.data === "live" ? "Connected" : "Checking…";
  const dbState = db.isError ? "Unknown" : db.data === "unavailable" ? "Unavailable"
    : db.data === "ready" ? "Ready" : "Checking…";
  const problem = api.isError || db.isError || dbState === "Unavailable";

  return (
    <section aria-labelledby="status-title" aria-busy={busy} className="system">
      <div className="status-toolbar">
        <h2 id="status-title" tabIndex={-1}>System status</h2>
        <span className="checked" data-checked-at="">
          {busy ? "Checking…" : <>Last checked <time dateTime={new Date(timestamp).toISOString()}>
            {new Date(timestamp).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", second: "2-digit" })}
          </time></>}
        </span>
        <Button
          className="refresh"
          aria-label="Refresh status"
          disabled={busy}
          onClick={() => { void api.refetch(); void db.refetch(); }}
        >
          <RefreshCw aria-hidden className={busy ? "animate-spin" : ""} />Refresh
        </Button>
      </div>
      <div className="services" aria-live="polite" aria-atomic="true">
        <Service name="Backend API" detail="FastAPI" icon={Server} state={apiState} />
        <Service name="Database" detail="PostgreSQL" icon={Database} state={dbState} />
      </div>
      {!busy && problem && (
        <div className="mt-4">
          <ErrorState title={api.isError ? "API check failed." : db.isError ? "Readiness check failed." : "Database unavailable."}>
            {db.isError ? "Database readiness could not be verified." : dbState === "Unavailable" ? "The API could not reach PostgreSQL." : "The database check responded separately."}
            {" "}Check the local services and refresh.
          </ErrorState>
        </div>
      )}
    </section>
  );
}
