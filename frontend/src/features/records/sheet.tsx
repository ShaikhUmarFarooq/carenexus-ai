import Image from "next/image";
import { Brand } from "@/components/site-header";
import { dateLabel, time } from "../visits/api";
import { fields, type Sheet, type DocumentData } from "./types";

export function Paper({ item, document }: { item: Sheet; document?: DocumentData }) {
  const c = item.content;
  return (
    <article className="paper rxSheet">
      <div className="spread">
        <Brand />
        <strong className={"rxState " + item.status}>
          {item.status} · v{item.revision}
        </strong>
      </div>
      <div className="rxRule" />
      <div className="kicker">Synthetic demonstration · No clinical use</div>
      <h2>{c.medicines.length ? "Digital prescription" : "Consultation record"}</h2>
      {item.release && <div className="reference">{item.release}</div>}
      {item.reason && <p>Revocation reason · {item.reason.replaceAll("_", " ")}</p>}
      <div className="rxIdentity">
        <div>
          Patient<strong>{item.patient}</strong>
        </div>
        <div>
          Synthetic provider<strong>{item.doctor}</strong>
          {item.clinic}
        </div>
        <div>
          Consultation<strong className="dynamic">{dateLabel(item.date)}</strong>
          {time(item.date)} IST
        </div>
      </div>
      {c.medicines.map((m, i) => (
        <section className="rxDose" key={i}>
          <div className="spread">
            <h3>
              {i + 1}. {m.name} · {m.strength}
            </h3>
            <b>{m.days} days</b>
          </div>
          <p>
            Dose · {m.dosage} &nbsp; / &nbsp; Route · {m.route}
          </p>
          <div className="row">
            {m.frequency} per day
            {m.times.map((t) => (
              <b key={t}>{t} IST</b>
            ))}
          </div>
          <p>
            {m.start} through {m.end} inclusive
          </p>
          <strong>{m.instructions}</strong>
        </section>
      ))}
      <dl>
        {Object.entries(fields).map(([k, title]) => {
          const value = c[k as keyof typeof fields];
          return (
            value && (
              <div key={k}>
                <dt>{title}</dt>
                <dd>{value}</dd>
              </div>
            )
          );
        })}
        {c.follow_up && (
          <div>
            <dt>Follow-up</dt>
            <dd>{c.follow_up}</dd>
          </div>
        )}
      </dl>
      <div className="rxFoot">
        {document && (
          <a className="qr" href={document.url} target="_blank" rel="noreferrer">
            <Image
              alt="Verify version status"
              src={"data:image/png;base64," + document.qr}
              unoptimized
              width={124}
              height={124}
            />
          </a>
        )}
        <div>
          {document ? (
            <strong>Scan or open the QR code for current status.</strong>
          ) : (
            item.status === "draft" && <strong>Unissued draft · Doctor review required</strong>
          )}
          <p>Demonstration only. No legal signature or independent license verification.</p>
        </div>
      </div>
    </article>
  );
}
