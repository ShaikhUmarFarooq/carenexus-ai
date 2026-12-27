import { useState } from "react";
import { Plus, FilePenLine, Pill, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { dateLabel, type Visit } from "../visits/api";
import { fields, labels, validSchedule, type Medicine, type Sheet } from "./types";

export function Editor({
  visit,
  prior,
  busy,
  save,
  cancel,
}: {
  visit: Visit;
  prior?: Sheet;
  busy: boolean;
  save: (data: Record<string, unknown>) => void;
  cancel: () => void;
}) {
  const initial = prior?.content;
  const [rows, setRows] = useState(() => initial?.medicines.map((_, i) => i) ?? []);
  const [error, warn] = useState("");
  return (
    <form
      className="rxForm"
      autoComplete="off"
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        const text = (k: string) => String(data.get(k) ?? "").trim();
        const medicines = rows.map((id) => {
          const get = (key: string) => text(id + key);
          return {
            ...Object.fromEntries(Object.keys(labels).map((k) => [k, get(k)])),
            frequency: Number(get("frequency")),
            times: get("times")
              .split(",")
              .map((t) => t.trim()),
            start: get("start"),
            end: get("end"),
            days: Number(get("days")),
          } as Medicine;
        });
        const invalid = medicines.findIndex((m) => !validSchedule(m));
        if (invalid >= 0) {
          warn(
            "Medicine " +
              (invalid + 1) +
              " needs clarification. Enter one unique HH:MM time per dose and count both start and end dates.",
          );
          return;
        }
        warn("");
        save({
          visit: visit.reference,
          previous: prior?.draft ?? null,
          content: {
            ...Object.fromEntries(Object.keys(fields).map((k) => [k, text(k)])),
            follow_up: text("follow_up") || null,
            medicines,
          },
        });
      }}
    >
      <div className="paper">
        <div className="row">
          <FilePenLine />
          <h2>{visit.patient}</h2>
        </div>
        <p>
          <span className="dynamic">{dateLabel(visit.starts_at)}</span> · {visit.clinic} · Completed
        </p>
        <fieldset disabled={busy} className="rxGrid">
          {Object.entries(fields).map(([key, title]) => (
            <label key={key}>
              {title}
              <textarea
                rows={3}
                name={key}
                maxLength={1200}
                defaultValue={initial?.[key as keyof typeof fields]}
              />
            </label>
          ))}
          <label>
            Follow-up date
            <input type="date" name="follow_up" defaultValue={initial?.follow_up ?? ""} />
          </label>
        </fieldset>
        <p>
          All released fields are visible to the patient. Include an assessment and treatment instructions
          before release.
        </p>
      </div>
      <div className="paper">
        <div className="spread">
          <h2>Prescription builder</h2>
          <Pill />
        </div>
        <p>
          Daily schedules only · India Standard Time. Leave this section empty for a consultation without
          medicines.
        </p>
        {rows.map((id, index) => {
          const m = initial?.medicines[id];
          return (
            <fieldset key={id} disabled={busy} className="rxMed">
              <legend>Medicine {index + 1}</legend>
              <div className="rxGrid">
                {Object.entries(labels).map(([k, title]) => (
                  <label key={k}>
                    {title}
                    <input
                      name={id + k}
                      required
                      maxLength={k === "instructions" ? 500 : 100}
                      defaultValue={m?.[k as keyof typeof labels]}
                    />
                  </label>
                ))}
                <label>
                  Doses per day
                  <input
                    name={id + "frequency"}
                    type="number"
                    min="1"
                    max="12"
                    required
                    defaultValue={m?.frequency}
                  />
                </label>
                <label>
                  Daily times (HH:MM, IST)
                  <input
                    name={id + "times"}
                    placeholder="08:00, 18:00"
                    required
                    defaultValue={m?.times.join(", ")}
                  />
                </label>
                <label>
                  Duration in days (inclusive)
                  <input
                    name={id + "days"}
                    type="number"
                    min="1"
                    max="366"
                    required
                    defaultValue={m?.days}
                  />
                </label>
                <label>
                  Start date
                  <input name={id + "start"} type="date" required defaultValue={m?.start} />
                </label>
                <label>
                  End date
                  <input name={id + "end"} type="date" required defaultValue={m?.end} />
                </label>
              </div>
              <Button variant="ghost" onClick={() => setRows(rows.filter((n) => n !== id))}>
                <Trash2 />
                Remove medicine
              </Button>
            </fieldset>
          );
        })}
        {rows.length < 12 && (
          <Button
            variant="outline"
            disabled={busy}
            onClick={() => setRows([...rows, Math.max(initial?.medicines.length ?? 0, ...rows) + 1])}
          >
            <Plus />
            Add medicine
          </Button>
        )}
      </div>
      {error && <p role="alert">{error}</p>}
      <div className="row">
        <Button type="submit" disabled={busy}>
          Save draft &amp; review
        </Button>
        <Button variant="ghost" disabled={busy} onClick={cancel}>
          Discard edits
        </Button>
      </div>
    </form>
  );
}
