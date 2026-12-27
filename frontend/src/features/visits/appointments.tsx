"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, ArrowRight, CalendarDays, ChevronDown, Clock3, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SiteHeader } from "@/components/site-header";
import { submit, useSession } from "@/features/auth/session";
import { Booking } from "./booking";
import { dateLabel, day, money, time, useDirectory, useVisits, type Visit } from "./api";
import "@/styles/visits.css";

const transitions={
  cancel:"Cancel appointment",complete:"Complete consultation",no_show:"Mark no-show",
};
type Action=keyof typeof transitions;
const status={confirmed:"Confirmed",completed:"Completed",no_show:"No-show",cancelled:"Cancelled"};

export function Appointments(){
  const session=useSession();
  const account=session.data;
  return <div className="visits"><SiteHeader/>
    <main id="main" className="frame">
      <div className="trail"><Link href={account?"/portal/"+account.role:"/"}><ArrowLeft size={16}/>{account?"Dashboard":"Home"}</Link></div>
      {session.isPending?<p role="status">Checking access…</p>:session.isError?<Button onClick={()=>session.refetch()}>Retry session check</Button>:
        !account?<Link href="/login">Log in to view appointments →</Link>:
        account.role==="admin"||(account.role==="doctor"&&!account.verified)?<h1>Appointment access restricted</h1>:
        <Schedule key={account.email} email={account.email} doctor={account.role==="doctor"}/>}
    </main>
  </div>;
}

function Schedule({email,doctor}:{email:string;doctor:boolean}){
  const query=useVisits(email);
  const [view,change]=useState("Upcoming");
  const [date,pick]=useState(day(new Date().toISOString()));
  const [message,notify]=useState("");
  const [move,setMove]=useState<Visit>();
  const [expanded,expand]=useState("");
  const tabs=doctor?["Upcoming","Daily","History"]:["Upcoming","History"];
  const visits=query.data??[];
  const subset=view==="Daily"?visits.filter(v=>day(v.starts_at)===date):
    view==="Upcoming"?visits.filter(v=>v.status==="confirmed"):visits.filter(v=>v.status!=="confirmed").reverse();

  async function refresh(note:string){
    notify(note);setMove(undefined);expand("");
    await query.refetch();
  }
  if(query.isError) return <section className="paper" role="alert">
    <h1>Appointments unavailable</h1><p>Check your access and connection.</p>
    <Button onClick={()=>query.refetch()}>Retry</Button> <Link href="/account">Account →</Link></section>;
  if(move) return <Move visit={move} close={()=>refresh("")}/>;
  return <div className="agenda">
    <div className="spread"><div>
      <div className="kicker">{doctor?"Doctor schedule":"Patient portal"} · IST</div>
      <h1>{doctor?"Consultation schedule":"My appointments"}</h1></div>
      {!doctor&&<Button asChild className="pill"><Link href="/doctors">Find a doctor <ArrowRight/></Link></Button>}
    </div>
    <p>All times in India Standard Time. These are synthetic demonstration visits.</p>
    <div className="spread view-switch">
      <div className="row">{tabs.map(t=><button key={t} aria-pressed={view===t} onClick={()=>{change(t);expand("");notify("");}}>{t}</button>)}</div>
      <Button variant="ghost" disabled={query.isFetching} onClick={()=>refresh("")}><RefreshCw/>Refresh</Button>
    </div>
    {view==="Daily"&&<label>Schedule date<Input type="date" value={date} onChange={e=>pick(e.target.value)}/></label>}
    {message&&<p role="status">{message}</p>}
    {query.isPending?<p role="status">Loading appointments…</p>:!subset.length?<div className="paper quiet">
      <CalendarDays size={36}/><h2>{view==="Daily"?"No appointments on this day":view==="Upcoming"?"No open appointments":"No appointment history"}</h2>
      <p>{view==="History"?"Completed visits, cancellations and no-shows will appear here.":doctor?"Patient bookings will appear here.":"Browse available doctors to schedule a visit."}</p>
      </div>:subset.map(v=><Entry key={v.reference+v.status+v.slot} visit={v} doctor={doctor} move={()=>setMove(v)}
        open={expanded===v.reference} toggle={()=>expand(expanded===v.reference?"":v.reference)} refresh={refresh}/>)}
  </div>;
}

function Move({visit,close}:{visit:Visit;close:()=>void}){
  const query=useDirectory();
  const doc=query.data?.find(d=>d.listing===visit.listing);
  if(query.isPending) return <p role="status">Checking available times…</p>;
  if(!doc||query.isError) return <div className="paper"><p>Unable to load replacement slots.</p><Button onClick={close}>Return to appointments</Button></div>;
  return <Booking doc={doc} move={visit} close={close}/>;
}

function Entry({visit:v,doctor,open,toggle,refresh,move}:{visit:Visit;doctor:boolean;open:boolean;toggle:()=>void;refresh:(text:string)=>Promise<void>;move:()=>void}){
  const [action,ask]=useState<Action>();
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  async function send(values:Record<string,unknown>){
    setBusy(true);setError("");
    try{
      const result=await submit(action?"transition":"review",{reference:v.reference,...values},"portal");
      if(result.ok){
        await refresh(action? "Appointment updated. See history for the final status.":"Review submitted.");
      }else if([401,403,404,409].includes(result.status)){
        await refresh("Access or appointment status changed. Please check the updated schedule.");
      }else if(result.status===422) setError("Check your rating and use single-line feedback.");
      else throw Error();
    }catch{setError("Update not confirmed. Refresh your schedule before retrying.");}
    finally{setBusy(false);}
  }
  return <article className="paper entry">
    <button className="appointment-row" aria-expanded={open} onClick={()=>{ask(undefined);toggle();}} disabled={busy}>
      <span className="date-tag">{dateLabel(v.starts_at).split(",")[0]}<b>{Number(day(v.starts_at).slice(-2))}</b></span>
      <span><strong>{doctor?v.patient??"Cancelled visit":v.doctor}</strong>{v.clinic}</span>
      <span><strong>{dateLabel(v.starts_at)}</strong><span className="row"><Clock3 size={15}/>{time(v.starts_at)} IST · 30 min</span></span>
      <span className={"visit-state "+v.status}>{status[v.status]}</span><ChevronDown size={20}/>
    </button>
    {open&&<div className="expanded">
      <dl>
        <div><dt>Reference</dt><dd className="reference">{v.reference}</dd></div>
        <div><dt>Clinic</dt><dd>{v.clinic}, {v.address}</dd></div>
        <div><dt>Fee at booking</dt><dd>{money(v.fee)}</dd></div>
      </dl>
      {v.status==="confirmed"&&!v.actions.length&&<p>Start time has passed. Awaiting the doctor’s update.</p>}
      {v.status==="confirmed"&&doctor&&!v.actions.includes("complete")&&<p>Completion opens at the start time. No-show is available after 30 minutes.</p>}
      {action?<div className="confirm-action"><h3>{transitions[action]}?</h3>
        <p>This decision is final.{action==="cancel"?" The time will be released.":""}</p>
        <div className="row"><Button variant="outline" disabled={busy} onClick={()=>ask(undefined)}>Go back</Button>
        <Button disabled={busy} onClick={()=>send({action,slot:v.slot})}>{busy?"Saving…":action==="cancel"?"Confirm cancellation":action==="complete"?"Confirm completion":"Confirm no-show"}</Button></div></div>:
        <div className="row">{v.actions.map(a=>a==="move"?<Button key={a} onClick={move}>Reschedule</Button>:
          <Button variant={a==="complete"?"primary":"outline"} key={a} onClick={()=>ask(a as Action)}>{transitions[a as Action]}</Button>)}</div>}
      {v.status==="completed"&&<Button asChild><Link href={"/records#"+v.reference}>{doctor?"Document consultation":"Open medical history"}</Link></Button>}
      {v.status==="confirmed"&&doctor&&<Button asChild variant="outline"><Link href={"/records#"+v.reference}>Check shared history</Link></Button>}
      {v.status==="completed"&&!doctor&&(v.rating?<p>Your rating · {v.rating}/5</p>:<form onSubmit={e=>{
        e.preventDefault();
        const data=new FormData(e.currentTarget);
        send({rating:Number(data.get("rating")),feedback:data.get("feedback")});
      }}>
        <h3>Review this appointment</h3>
        <p>Only the overall rating is public. Reviews are final. Leave out personal and medical details.</p>
        <label>Rating<select required name="rating" defaultValue=""><option value="" disabled>Choose a rating</option>
          {[5,4,3,2,1].map(n=><option value={n} key={n}>{n} / 5</option>)}</select></label>
        <label>Private feedback (optional)<Input name="feedback" maxLength={300}/></label>
        <Button type="submit" disabled={busy}>{busy?"Submitting…":"Submit review"}</Button>
      </form>)}
      {error&&<p role="alert">{error}</p>}
    </div>}
  </article>;
}
