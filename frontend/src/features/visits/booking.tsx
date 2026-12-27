"use client";
import Link from "next/link";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowRight, CircleCheck } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { submit, useSession } from "@/features/auth/session";
import { day, dateLabel, money, time, type Listing, type Slot, type Visit } from "./api";

export function Booking({doc,move,close}:{doc:Listing;move?:Visit;close?:()=>void}){
  const params=useSearchParams();
  const session=useSession();
  const client=useQueryClient();
  const dates=[...new Set(doc.slots.map(s=>day(s.starts_at)))];
  const [date,pick]=useState(params.get("date")??"");
  const selected=dates.includes(date)?date:dates[0];
  const [slot,choose]=useState<Slot>();
  const [review,setReview]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [receipt,setReceipt]=useState("");
  const [unknown,setUnknown]=useState(false);
  const valid=slot && doc.slots.some(s=>s.id===slot.id);
  async function confirm(){
    if(!valid||busy||!slot)return;
    setBusy(true);setError("");
    try {
      const result=await submit("book",{listing:doc.listing,slot:slot.id,fee:doc.fee,
        ...(move?{move:move.reference,previous:move.slot}:{})},"portal");
      if(result.status===409||result.status===404){
        setReview(false);choose(undefined);
        setError("This time is no longer available or overlaps another appointment. Check your appointments or choose another time.");
        await client.invalidateQueries({queryKey:["directory"]});
      } else if(result.status===401||result.status===403){
        setError("Check your patient login and try again.");
        await client.invalidateQueries({queryKey:["session"]});
      } else if(result.ok){
        setReceipt((await result.json()).reference);
        if(!move) client.invalidateQueries({queryKey:["directory"]});
      } else throw Error();
    } catch {
      setUnknown(true);
    } finally {setBusy(false);}
  }
  if(unknown) return <div className="paper"><h2>Check your appointments</h2><p role="alert">We couldn’t confirm the result. Check your schedule before trying again.</p><Link href="/appointments">Open appointments →</Link></div>;
  const done=!!receipt;
  const link="?doctor="+doc.listing;
  return <section className="paper booking">
    <div className="kicker">{done?<><CircleCheck size={18}/>Confirmed</>:move?"Reschedule · "+doc.name:"In-person visit · 30 min"}</div>
    <h1>{done?move?"Appointment moved":"Appointment confirmed":review?"Review your visit":"Choose a time"}</h1>
    {error&&<p role="alert">{error}</p>}
    {slot&&!valid&&!done&&<p role="alert">That slot was taken or removed. Choose another time.</p>}
    {(review||done)&&slot?<div>
      <dl>
        <div><dt>Doctor</dt><dd>{doc.name} · {doc.specialty}</dd></div>
        {move&&!done&&<div><dt>Previous time</dt><dd>{dateLabel(move.starts_at)} · {time(move.starts_at)} IST</dd></div>}
        <div><dt>Appointment</dt><dd data-time>{dateLabel(slot.starts_at)} · {time(slot.starts_at)} IST</dd></div>
        <div><dt>Clinic</dt><dd>{[doc.clinic,doc.address,doc.location].filter(Boolean).join(", ")}</dd></div>
        <div><dt>Consultation fee</dt><dd>{money(doc.fee)}</dd></div>
        {done&&<div><dt>Reference</dt><dd className="reference">{receipt}</dd></div>}
      </dl>
      <p>Synthetic demo only. No payment or real consultation.</p>
      {done?move?<Button onClick={close}>Return to appointments</Button>:<Button asChild><Link href="/appointments">View appointments <ArrowRight/></Link></Button>:
        <div className="row"><Button variant="outline" disabled={busy} onClick={()=>setReview(false)}>Change time</Button>
          <Button disabled={busy||!valid||session.isError||session.data?.role!=="patient"} onClick={confirm}>{busy?"Confirming…":move?"Confirm change":"Confirm appointment"}</Button></div>}
    </div>:<>
      <p>India Standard Time · UTC+5:30</p>
      {!dates.length?<p>No times available right now.</p>:<>
        <fieldset><legend>Available dates</legend><div className="day-options">
          {dates.map(d=><button key={d} aria-pressed={selected===d} onClick={()=>{pick(d);choose(undefined);setError("");}}>
            {dateLabel(d+"T12:00:00+05:30").split(",")[0]}<b>{Number(d.slice(-2))}</b>{new Date(d).toLocaleDateString("en-IN",{month:"short",timeZone:"Asia/Kolkata"})}</button>)}
        </div></fieldset>
        <fieldset><legend>Available times</legend><div className="times">
          {doc.slots.filter(s=>day(s.starts_at)===selected).map(s=><button key={s.id} onClick={()=>{choose(s);setError("");}} aria-pressed={slot?.id===s.id}>{time(s.starts_at)}</button>)}
        </div></fieldset>
        {session.isPending?<p role="status">Checking session…</p>:session.isError?<Button onClick={()=>session.refetch()}>Retry session check</Button>:
          !session.data?<div className="row"><Button asChild><Link href={"/login"+link}>Log in to book</Link></Button>
            <Link href={"/register/patient"+link}>Create patient account</Link></div>:
          session.data.role!=="patient"?<p>Booking requires a patient account.</p>:
          <Button className="pill" disabled={!valid||busy} onClick={()=>setReview(true)}>Review appointment <ArrowRight/></Button>}
      </>}
    </>}
    {move&&!done&&<Button variant="ghost" disabled={busy} onClick={close}>Keep current time</Button>}
  </section>;
}
