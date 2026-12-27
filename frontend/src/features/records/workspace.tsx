"use client";

import Link from "next/link";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
  BookOpenCheck,
  Download,
  FilePenLine,
  LockKeyhole,
  Printer,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { SiteHeader } from "@/components/site-header";
import { useSession, submit } from "../auth/session";
import { dateLabel, day, time, useVisits, type Visit } from "../visits/api";
import { Editor } from "./editor";
import { Paper } from "./sheet";
import { phase, type DocumentData, type Sheet } from "./types";
import "@/styles/visits.css";
import "@/styles/records.css";

export function Records({ prescriptions = false }: { prescriptions?: boolean }) {
  const session = useSession(),
    user = session.data;
  return (
    <div className="visits clinical">
      <SiteHeader />
      <main id="main" className="frame">
        <div className="trail">
          <Link href={user ? "/portal/" + user.role : "/"}>
            <ArrowLeft size={16} /> {user ? "Dashboard" : "Home"}
          </Link>
          <Link href="/appointments">
            Appointments <ArrowRight size={16} />
          </Link>
        </div>
        {session.isPending ? (
          <p role="status">Checking session…</p>
        ) : session.isError ? (
          <Button onClick={() => session.refetch()}>Retry session check</Button>
        ) : !user ? (
          <Link href="/login">Log in to view records →</Link>
        ) : user.role === "admin" || (user.role === "doctor" && !user.verified) ? (
          <h1>Clinical access restricted</h1>
        ) : (
          <Workspace
            key={user.email}
            doctor={user.role === "doctor"}
            email={user.email}
            prescriptions={prescriptions}
          />
        )}
      </main>
    </div>
  );
}

function Workspace({
  doctor,
  email,
  prescriptions,
}: {
  doctor: boolean;
  email: string;
  prescriptions: boolean;
}) {
  const query = useQuery<Sheet[]>({
    queryKey: ["records", email],
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    queryFn: async ({ signal }) => {
      const r = await fetch("/api/v1/portal/records", { cache: "no-store", signal });
      if (!r.ok) throw Error();
      return r.json();
    },
  });
  const visits = useVisits(email);
  const [tab, choose] = useState(prescriptions ? "Prescriptions" : doctor ? "Consultations" : "Timeline");
  const [term, search] = useState("");
  const [filter, select] = useState("");
  const [focus, setFocus] = useState(() => window.location.hash.slice(1));
  const [mode, setMode] = useState<"list" | "edit" | "review" | "document" | "shared">("list");
  const [doc, show] = useState<DocumentData>();
  const [shared, view] = useState<Sheet[]>([]);
  const [message, note] = useState(""),
    [error, warn] = useState(""),
    [busy, wait] = useState(false);
  const [confirm, ask] = useState("");
  const [reason, setReason] = useState("");
  const [target, pick] = useState("");
  const [period, setPeriod] = useState("Current");
  const rows = query.data ?? [],
    all = visits.data ?? [];
  const visit = all.find((v) => v.reference === focus);
  const prior = rows.find((s) => s.visit === focus);
  const today = day(new Date(visits.dataUpdatedAt || 1).toISOString());
  const matches = (s: Sheet) =>
    JSON.stringify([
      s.patient,
      s.doctor,
      s.clinic,
      ...Object.values(s.content),
      s.content.medicines.map((m) => Object.values(m)),
    ])
      .toLowerCase()
      .includes(term.toLowerCase().trim());
  const allowed = (s: Sheet) => matches(s) && (!filter || filter === s.status);
  const list = rows.filter(
    (s) =>
      (doctor || !visit || s.visit === focus) &&
      allowed(s) &&
      (tab !== "Prescriptions" || s.content.medicines.length),
  );
  const medicines = rows
    .filter((s) => s.status === "valid")
    .flatMap((s) => s.content.medicines.map((m) => ({ s, m })))
    .filter(
      ({ m, s }) =>
        phase(m, today) === period &&
        [m.name, s.doctor, s.clinic].join(" ").toLowerCase().includes(term.toLowerCase().trim()),
    );
  const completed = all
    .filter(
      (v) =>
        v.status === "completed" &&
        [v.patient, v.clinic].join(" ").toLowerCase().includes(term.toLowerCase().trim()),
    )
    .reverse();
  const open = all.filter((v) => v.status === "confirmed");
  const matchingOpen = open.filter((v) =>
    [v.patient, v.clinic].join(" ").toLowerCase().includes(term.toLowerCase().trim()),
  );
  function move(next: typeof mode, id = "") {
    setFocus(id);
    setMode(next);
    ask("");
    warn("");
    note("");
    pick("");
    setReason("");
    if (next !== "document") show(undefined);
    if (next !== "shared") view([]);
    window.scrollTo(0, 0);
  }
  async function send(path: string, data: Record<string, unknown>, success = "") {
    wait(true);
    warn("");
    note("");
    try {
      const r = await submit(path, data, "portal");
      if (!r.ok) {
        warn(
          r.status === 422
            ? data.format === "pdf"
              ? "For this script, use Print and choose Save as PDF."
              : "Check assessment, treatment, dates and all daily doses. Use complete, unambiguous instructions."
            : r.status === 409
              ? "This revision has changed. Reload before continuing."
              : "Unable to confirm access or save changes. Check your session and reload.",
        );
        return;
      }
      if (path === "document") {
        if (data.format === "pdf") {
          const a = document.createElement("a");
          a.href = URL.createObjectURL(await r.blob());
          a.download = "CareNexus.pdf";
          a.click();
          setTimeout(() => URL.revokeObjectURL(a.href), 30000);
        } else {
          show(await r.json());
          move("document", "");
        }
      } else if (path === "shared") {
        view(await r.json());
        move("shared", String(data.target));
      } else {
        await query.refetch();
        move(path === "draft" ? "review" : "list", path === "draft" ? focus : "");
        note(success);
      }
    } catch {
      warn("Connection interrupted. Reload to check the latest saved version before retrying.");
    } finally {
      wait(false);
    }
  }
  function read(s: Sheet) {
    if (s.release) send("document", { release: s.release, format: "screen" });
    else move("review", s.visit);
  }
  function encounter(v: Visit) {
    const item = rows.find((s) => s.visit === v.reference);
    return (
      <div key={v.reference} className="rxLine">
        <div>
          <small className="dynamic">
            {dateLabel(v.starts_at)} · {time(v.starts_at)} IST
          </small>
          <h3>{v.patient}</h3>
          {v.clinic}
        </div>
        {v.status === "confirmed" ? (
          <Button disabled={busy} variant="outline" onClick={() => send("shared", { target: v.reference })}>
            Check shared history
          </Button>
        ) : (
          <Button disabled={busy} onClick={() => (item ? read(item) : move("edit", v.reference))}>
            {!item ? "Document visit" : item.status === "draft" ? "Review draft" : "View record"}
            <ArrowRight />
          </Button>
        )}
      </div>
    );
  }
  if (query.isError || visits.isError)
    return (
      <section className="paper">
        <h1>Records unavailable</h1>
        <p role="alert">Check your connection and access.</p>
        <Button onClick={() => location.reload()}>Reload</Button>
      </section>
    );
  if (query.isPending || visits.isPending) return <p role="status">Loading private records…</p>;
  const item = doc?.record;
  const source = all.find((v) => v.reference === item?.visit);
  const recipients = open.filter(
    (v) =>
      !rows.find((s) => s.release === item?.release)?.shared_with.includes(v.reference) &&
      v.listing !== source?.listing &&
      Date.parse(v.starts_at) + 1800000 > visits.dataUpdatedAt,
  );
  const tabs = doctor
    ? ["Consultations", "Prescriptions", "Shared history"]
    : ["Timeline", "Prescriptions", "Medicines", "Sharing"];
  return (
    <>
      {mode !== "list" && (
        <Button className="rxBack" disabled={busy} variant="ghost" onClick={() => move("list")}>
          <ArrowLeft />
          Back to {tab.toLowerCase()}
        </Button>
      )}
      {message && <p role="status">{message}</p>}
      {busy && <p role="status">Checking and updating records…</p>}
      {mode === "list" ? (
        <>
          <div className="rxBanner">
            <div>
              <div className="kicker">
                <LockKeyhole size={16} /> Private · Synthetic demo
              </div>
              <h1>{doctor ? "Consultation workspace" : "My health records"}</h1>
              <p>
                {doctor
                  ? "Document completed visits and review each release."
                  : "Follow your consultations, prescriptions and medication schedules."}
              </p>
            </div>
            <div className="rxCount">
              <BookOpenCheck />
              <strong>
                {doctor
                  ? all.filter((v) => v.status === "completed").length
                  : rows.filter((s) => s.status === "valid").length}
              </strong>
              <br />
              {doctor ? "Completed visits" : "Latest valid records"}
            </div>
          </div>
          <div className="view-switch">
            <div className="row">
              {tabs.map((t) => (
                <button
                  key={t}
                  disabled={busy}
                  aria-pressed={tab === t}
                  onClick={() => {
                    choose(t);
                    search("");
                    select("");
                    setFocus("");
                    warn("");
                    note("");
                  }}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>
          <div className="rxLayout">
            <aside className="paper rxSearch">
              <label>
                Search records
                <input
                  type="search"
                  placeholder="Search…"
                  value={term}
                  onChange={(e) => search(e.target.value)}
                />
              </label>
              {["Timeline", "Prescriptions", "Sharing"].includes(tab) && (
                <label>
                  Version status
                  <select value={filter} onChange={(e) => select(e.target.value)}>
                    <option value="">All versions</option>
                    {["valid", "superseded", "revoked", ...(doctor ? ["draft"] : [])].map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </label>
              )}
              {tab === "Medicines" && (
                <label>
                  Schedule
                  <select value={period} onChange={(e) => setPeriod(e.target.value)}>
                    {["Current", "Upcoming", "Past"].map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>
                </label>
              )}
              <ShieldCheck />
              <p>
                {tab === "Sharing"
                  ? "Open a record to share one exact version with another doctor or withdraw access."
                  : tab === "Medicines"
                    ? "Based on dates in valid versions only. All times in IST."
                    : doctor
                      ? "Only assigned visits and explicitly shared records are accessible."
                      : "Only you and the issuing doctor have direct access. You control additional sharing."}
              </p>
            </aside>
            <section className="paper rxTimeline">
              <h2>{tab}</h2>
              {!doctor && visit && (
                <Button variant="ghost" onClick={() => setFocus("")}>
                  Show all visits
                </Button>
              )}
              {doctor && visit && <div className="rxSelected">{encounter(visit)}</div>}
              {tab === "Consultations" || tab === "Shared history"
                ? (tab === "Consultations" ? completed : matchingOpen).filter((v) => v !== visit).map(encounter)
                : tab === "Medicines"
                  ? medicines.map(({ m, s }, i) => (
                      <div key={i} className="rxLine">
                        <div>
                          <h3>
                            {m.name} · {m.strength}
                          </h3>
                          {m.start} – {m.end}
                          <p>
                            {m.dosage} · {m.route} · {m.times.join(", ")} IST
                          </p>
                        </div>
                        <Button variant="outline" disabled={busy} onClick={() => read(s)}>
                          View instructions
                        </Button>
                      </div>
                    ))
                  : list.map((s) => (
                      <div className="rxLine" key={s.draft}>
                        <div>
                          <small className="dynamic">
                            {dateLabel(s.date)} · {time(s.date)} IST
                          </small>
                          <h3>
                            {doctor ? s.patient : s.doctor} · {s.clinic}
                          </h3>
                          <span className={"rxState " + s.status}>
                            {s.status} · v{s.revision}
                          </span>
                          <p>
                            {s.content.medicines.length
                              ? s.content.medicines.map((m) => m.name).join(", ")
                              : "Consultation notes"}
                            {s.content.follow_up && " · Follow-up " + s.content.follow_up}
                          </p>
                          {tab === "Sharing" && <b>{s.shared_with.length} sharing grants</b>}
                        </div>
                        <Button disabled={busy} variant="outline" onClick={() => read(s)}>
                          {tab === "Sharing" ? "Manage sharing" : "Open record"}
                          <ArrowRight />
                        </Button>
                      </div>
                    ))}
              <p className="rxEmpty">
                No matching records.{" "}
                {doctor
                  ? "Check the appointment schedule or try another search."
                  : "Released records appear here after doctor approval."}
              </p>
            </section>
          </div>
        </>
      ) : mode === "edit" && visit ? (
        <>
          <h1 className="rxTitle">Document consultation</h1>
          <Editor
            visit={visit}
            prior={prior}
            busy={busy}
            save={(data) => send("draft", data, "Draft saved. Check every field before release.")}
            cancel={() => move("list")}
          />
        </>
      ) : mode === "shared" ? (
        <>
          <h1>Shared for this visit</h1>
          <p>Read-only history · {visit?.patient}</p>
          {shared.length ? (
            shared.map((s) => <Paper item={s} key={s.draft} />)
          ) : (
            <p>No active sharing grants.</p>
          )}
        </>
      ) : mode === "review" && prior?.status === "draft" ? (
        <div className="rxLayout detail" key={prior.draft}>
          <Paper item={prior} />
          <aside className="paper">
            <h1>Review draft</h1>
            <p>
              Approval releases exactly this revision to the patient. It permanently replaces any current
              version. Corrections require a new draft.
            </p>
            <Button variant="outline" onClick={() => move("edit", focus)} disabled={busy}>
              <FilePenLine />
              Edit draft
            </Button>
            <label className="toggle">
              <input
                type="checkbox"
                checked={confirm === prior.draft}
                onChange={(e) => ask(e.target.checked ? prior.draft : "")}
              />
              I approve this exact revision.
            </label>
            <Button
              disabled={confirm !== prior.draft || busy}
              onClick={() =>
                send(
                  "issue",
                  {
                    visit: focus,
                    draft: prior.draft,
                    approve: prior.content.medicines.length ? "issue" : "release_notes",
                  },
                  "Record released to the patient.",
                )
              }
            >
              {prior.content.medicines.length ? "Issue prescription" : "Release notes"}
            </Button>
          </aside>
        </div>
      ) : doc && item ? (
        <div className="rxLayout detail">
          <Paper item={item} document={doc} />
          <aside className="paper">
            <h1>Record actions</h1>
            <div className="row">
              <Button
                disabled={busy}
                onClick={() => send("document", { release: item.release, format: "pdf" })}
              >
                <Download />
                Download PDF
              </Button>
              <Button variant="outline" onClick={() => window.print()}>
                <Printer />
                Print
              </Button>
            </div>
            {doctor && rows.find((s) => s.visit === item.visit)?.draft === item.draft && (
              <Button disabled={busy} variant="outline" onClick={() => move("edit", item.visit)}>
                Create correction
              </Button>
            )}
            {doctor && item.status === "valid" && (
              <>
                <h2>Revoke version</h2>
                <p>Permanent. Earlier versions stay superseded.</p>
                <label>
                  Reason
                  <select
                    value={reason}
                    onChange={(e) => {
                      ask("");
                      setReason(e.target.value);
                    }}
                  >
                    <option value="">Select reason</option>
                    <option value="entered_in_error">Entered in error</option>
                    <option value="treatment_changed">Treatment changed</option>
                    <option value="safety_review">Safety review</option>
                  </select>
                </label>
                <Button
                  disabled={!reason || busy}
                  variant="outline"
                  onClick={() =>
                    confirm
                      ? send("revoke", { release: item.release, reason }, "Version revoked.")
                      : ask("revoke")
                  }
                >
                  {confirm ? "Confirm revocation" : "Revoke version"}
                </Button>
              </>
            )}
            {!doctor && (
              <>
                <h2>Sharing &amp; privacy</h2>
                <p>
                  Give another doctor read-only access to all fields in this version for one appointment.
                  Access ends on withdrawal, cancellation, rescheduling, completion, slot end or version
                  change.
                </p>
                {open
                  .filter((v) =>
                    rows.find((s) => s.release === item.release)?.shared_with.includes(v.reference),
                  )
                  .map((v) => (
                    <div key={v.reference}>
                      <span className="dynamic">{v.doctor} · {dateLabel(v.starts_at)}</span>
                      <Button
                        disabled={busy}
                        variant="outline"
                        onClick={() =>
                          send(
                            "share",
                            { release: item.release, target: v.reference, active: false },
                            "Sharing withdrawn.",
                          )
                        }
                      >
                        Withdraw access
                      </Button>
                    </div>
                  ))}
                {item.status === "valid" && recipients.length ? (
                  <>
                    <label>
                      Appointment
                      <select className="dynamic" value={target} onChange={(e) => pick(e.target.value)}>
                        <option value="">Select doctor and visit</option>
                        {recipients.map((v) => (
                          <option key={v.reference} value={v.reference}>
                            {v.doctor} · {dateLabel(v.starts_at)} {time(v.starts_at)}
                          </option>
                        ))}
                      </select>
                    </label>
                    <Button
                      disabled={busy || !target}
                      onClick={() =>
                        send(
                          "share",
                          {
                            release: item.release,
                            target,
                            slot: recipients.find((v) => v.reference === target)?.slot,
                            active: true,
                          },
                          "Access granted for this version and appointment.",
                        )
                      }
                    >
                      Share this version
                    </Button>
                  </>
                ) : (
                  <p>No eligible visits for new sharing.</p>
                )}
              </>
            )}
          </aside>
        </div>
      ) : (
        <p>Version changed. Return to your list.</p>
      )}
      {error && <p role="alert">{error}</p>}
    </>
  );
}
