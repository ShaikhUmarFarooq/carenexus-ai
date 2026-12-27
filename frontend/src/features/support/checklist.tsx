import { useState } from "react";
import Link from "next/link";
import { Bell, Check, Clock3, Pill, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { submit } from "../auth/session";
import { time, dateLabel } from "../visits/api";
import { usePrivate } from "./support";
import { selectDoses, views, type Plan } from "./types";

type Action = { title: string; path: "dose" | "preferences"; data: Record<string, unknown>; info: string };
export function Checklist({ email }: { email: string }) {
  const query = usePrivate<Plan>("medications", email);
  const [tab, switchTo] = useState<(typeof views)[number]>("Today");
  const [action, confirm] = useState<Action>(),
    [busy, wait] = useState(false),
    [error, warn] = useState(""),
    [note, notify] = useState("");
  async function send(a: Action) {
    wait(true);
    warn("");
    notify("");
    try {
      const result = await submit(a.path, a.data, "portal");
      if (!result.ok) {
        warn("Unable to confirm. Check the latest schedule and your session.");
        return;
      }
      notify("Saved · " + a.title);
      confirm(undefined);
      await query.refetch();
    } catch {
      warn("Update not confirmed. Refresh before retrying.");
    } finally {
      wait(false);
    }
  }
  if (query.isError) return <Button onClick={() => query.refetch()}>Retry medication checklist</Button>;
  if (!query.data) return <p role="status">Loading authorized schedules…</p>;
  const data = query.data,
    today = selectDoses(data, "Today"),
    items = selectDoses(data, tab);
  const taken = today.filter((d) => d.report === "taken").length;
  const unread = selectDoses(data, "Notifications").filter((d) => !d.seen).length;
  const preference = (title: string, enabled: boolean, consent: boolean) =>
    confirm({
      title,
      path: "preferences",
      data: { enabled, consent },
      info: enabled
        ? "I consent to in-app reminders for future doses on all valid prescriptions, even after logout. No email or SMS."
        : "This stops future in-app reminders. Your dose reports stay in history.",
    });
  return (
    <>
      <div className="spread">
        <div>
          <div className="kicker">
            <Pill size={18} /> Medication tracking · IST
          </div>
          <h1>My dose checklist</h1>
        </div>
        <Button variant="outline" disabled={busy || query.isFetching} onClick={() => query.refetch()}>
          <RefreshCw />
          Refresh
        </Button>
      </div>
      <p>Report what happened. Always follow your doctor’s instructions. Synthetic demonstration only.</p>
      <div className="doseLayout">
        <aside>
          <div className="progressPanel">
            <span>
              Today · <span className="dynamic">{dateLabel(data.now)}</span>
            </span>
            <h2>
              {taken} <span>of {today.length} taken</span>
            </h2>
            <progress aria-label="Taken today" max={today.length || 1} value={taken} />
            <div>
              {today.filter((d) => !d.report).length} unreported ·{" "}
              {today.filter((d) => d.report === "skipped" || d.report === "missed").length} skipped or
              missed
            </div>
          </div>
          <div className="paper preferences">
            <h2 className="row">
              <Bell size={18} />
              In-app reminders
            </h2>
            <p>
              {data.enabled
                ? "Enabled · active after logout"
                : data.consent
                  ? "Paused · consent retained"
                  : "Off · no consent granted"}
            </p>
            <Button
              disabled={busy}
              variant={data.enabled ? "outline" : "primary"}
              onClick={() =>
                data.enabled
                  ? preference("Pause reminders", false, true)
                  : preference("Enable reminders", true, true)
              }
            >
              {data.enabled ? "Pause reminders" : "Enable reminders"}
            </Button>
            {data.consent && (
              <Button
                disabled={busy}
                variant="ghost"
                onClick={() => preference("Withdraw consent", false, false)}
              >
                Withdraw consent
              </Button>
            )}
          </div>
        </aside>
        <section className="paper doseBody">
          <div className="view-switch">
            <div className="row">
              {views.map((v) => (
                <button
                  key={v}
                  disabled={busy}
                  aria-pressed={tab === v}
                  onClick={() => {
                    switchTo(v);
                    notify("");
                    warn("");
                  }}
                >
                  {v}
                  {v === "Notifications" && unread ? " · " + unread : ""}
                </button>
              ))}
            </div>
          </div>
          {note && <p role="status">{note}</p>}
          {!action && error && <p role="alert">{error}</p>}
          {tab === "History" && <p>All reports and the last 30 days of unreported doses.</p>}
          {tab === "Upcoming" && (
            <p>
              Scheduled doses over the next 14 days. Cancel a single reminder without changing treatment.
            </p>
          )}
          {tab === "Notifications" && <p>In-app only. A reminder does not mean a dose was taken.</p>}
          {!items.length && (
            <div className="noDoses">
              <Clock3 />
              <h2>{tab === "Notifications" ? "No notifications" : "No entries here"}</h2>
              <p>Check your issued prescriptions for medication dates.</p>
              <Link href="/prescriptions">View prescriptions →</Link>
            </div>
          )}
          {items.map((d) => {
            const due = Date.parse(d.due) <= Date.parse(data.now);
            const label = dateLabel(d.due) + " · " + time(d.due) + " IST";
            return (
              <article key={d.id} className="doseLine">
                <div className="doseTime">
                  <Clock3 size={17} />
                  {time(d.due)}
                </div>
                <div>
                  <small>{dateLabel(d.due)} · IST</small>
                  {tab === "Notifications" ? (
                    <>
                      <h3>Medication reminder</h3>
                      <p>Check the scheduled entry in your checklist.</p>
                      {d.seen ? (
                        <strong>Read</strong>
                      ) : (
                        <Button
                          variant="outline"
                          disabled={busy}
                          onClick={() =>
                            send({
                              title: "Marked read",
                              path: "dose",
                              data: { id: d.id, action: "read" },
                              info: "",
                            })
                          }
                        >
                          Mark read
                        </Button>
                      )}
                    </>
                  ) : (
                    <>
                      <h3>{d.name} · {d.strength}</h3>
                      {d.valid ? (
                        <p>
                          {d.dose} · {d.route} · {d.instructions}
                        </p>
                      ) : (
                        <p>Historical report · inactive version</p>
                      )}
                      {d.report ? (
                        <strong className="row">
                          <Check size={17} />
                          Reported {d.report}
                        </strong>
                      ) : due ? (
                        <div className="row">
                          {["Taken", "Missed", "Skipped"].map((title) => (
                            <Button
                              variant={title === "Taken" ? "primary" : "outline"}
                              key={title}
                              disabled={busy}
                              onClick={() =>
                                confirm({
                                  title: "Report " + title.toLowerCase(),
                                  path: "dose",
                                  data: { id: d.id, action: title.toLowerCase() },
                                  info: d.name + " · " + label + ". Reports are final.",
                                })
                              }
                            >
                              {title}
                            </Button>
                          ))}
                        </div>
                      ) : d.cancelled ? (
                        "Reminder cancelled"
                      ) : data.enabled ? (
                        <Button
                          disabled={busy}
                          variant="outline"
                          onClick={() =>
                            confirm({
                              title: "Cancel this reminder",
                              path: "dose",
                              data: { id: d.id, action: "cancel" },
                              info: d.name + " · " + label + ". Only this notification will be stopped.",
                            })
                          }
                        >
                          Cancel reminder
                        </Button>
                      ) : (
                        "Scheduled"
                      )}
                    </>
                  )}
                </div>
              </article>
            );
          })}
        </section>
      </div>
      {action && (
        <dialog
          ref={(node) => {
            if (node && !node.open) node.showModal();
          }}
          className="paper doseDialog"
          aria-labelledby="action-title"
          onCancel={(e) => {
            e.preventDefault();
            if (!busy) confirm(undefined);
          }}
        >
          <h2 id="action-title">{action.title}?</h2>
          <p>{action.info}</p>
          {error && <p role="alert">{error}</p>}
          <div className="row">
            <Button variant="outline" disabled={busy} onClick={() => confirm(undefined)}>
              Go back
            </Button>
            <Button disabled={busy} onClick={() => send(action)}>
              {busy ? "Saving…" : "Confirm"}
            </Button>
          </div>
        </dialog>
      )}
    </>
  );
}
