"use client";

import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { motion } from "motion/react";
import { ArrowUpRight, CalendarDays, ClipboardCheck, FileClock, LayoutGrid, LockKeyhole, Settings2, ShieldCheck, SlidersHorizontal, Stethoscope, BookOpen, RefreshCw } from "lucide-react";
import { Brand } from "@/components/site-header";
import { Button } from "@/components/ui/button";
import { submit, useSession, type Account } from "@/features/auth/session";
import type { Directory, Personal, Role, Save, Schedule } from "./types";
import { Care } from "./care";
import { Administration } from "./administration";

const navigation = {
  patient:[["Overview",LayoutGrid],["My profile",Settings2],["Care services",BookOpen]],
  doctor:[["Practice",LayoutGrid],["Professional profile",Stethoscope],["Availability",CalendarDays],["Clinical tools",BookOpen]],
  admin:[["Review desk",ClipboardCheck],["User access",SlidersHorizontal],["Decision history",FileClock]],
} as const;

function Gate({message,retry}:{message:string;retry?:()=>void}){
  return <main className="gate"><Brand/><h1>{message}</h1>
    {retry ? <Button onClick={retry}>Try again</Button> : <Link href="/account">Go to account →</Link>}</main>;
}

export function Portal({role}:{role:Role}) {
  const session=useSession();
  if(session.isPending) return <p className="gate" role="status">Checking access…</p>;
  if(session.isError) return <Gate message="Couldn’t check your session" retry={()=>session.refetch()}/>;
  if(!session.data) return <Gate message="Log in to open this portal" />;
  if(session.data.role!==role) return <Gate message="This portal is restricted" />;
  return <Workspace key={session.data.email} account={session.data}/>;
}

function Workspace({account}:{account:Account}) {
  const role=account.role;
  const [tab,setTab]=useState(0);
  const [busy,setBusy]=useState(false);
  const [note,setNote]=useState("");
  const [problem,setProblem]=useState("");
  const client=useQueryClient();
  const state=useQuery<Directory|Personal|Schedule>({
    queryKey:["portal",role,account.email],retry:false,gcTime:0,
    queryFn:async ({signal})=>{
      const response=await fetch("/api/v1/portal/"+role,{cache:"no-store",signal});
      if(!response.ok) throw Error(String(response.status));
      return response.json();
    },
    refetchInterval:60000,
  });
  function go(next:number){
    setTab(next);setNote("");setProblem("");
    document.getElementById("workspace")?.focus();
  }
  const save:Save=async (path,values,success)=>{
    if(busy) return false;
    setBusy(true);setNote("");setProblem("");
    try {
      const result=await submit(path,values,"portal");
      if(result.status===401){
        window.location.replace("/account");return false;
      }
      if(!result.ok){
        setProblem(result.status===422 ? (path==="availability" ? "Select a future half-hour within the next year." : "Check the required fields and remove any blank values.") :
          result.status===409 ? (path==="doctor"?"Resolve confirmed appointments or refresh a stale profile before editing.":"The data changed or this time is already listed. Refresh before trying again.") :
          result.status===403 ? "Access denied. Refresh to check your current permissions." :
          "Couldn’t confirm this change. Refresh before retrying.");
        return false;
      }
      setNote(success);
      await Promise.all([state.refetch(),client.invalidateQueries({queryKey:["session"]})]);
      return true;
    } catch {
      setProblem("Connection interrupted. Refresh to confirm the result before retrying.");
      return false;
    } finally {setBusy(false);}
  };
  const tabs=[...navigation[role],["Privacy",LockKeyhole] as const];
  const title=role==="admin"?"Administrator":role==="doctor"?"Doctor":"Patient";
  return <div className={"portal "+role}>
    <a href="#workspace" className="skip-link">Skip to dashboard</a>
    <header><div className="port-width"><Brand/><span>{title} portal</span>
      <Link href="/account">Account &amp; logout <ArrowUpRight size={16}/></Link></div></header>
    <div className="port-width canvas">
      <nav aria-label="Portal">
        <div className="nav-title">Workspace</div>
        {tabs.map(([label,Icon],i)=><button key={label} type="button" aria-current={i===tab?"page":undefined}
          disabled={busy} onClick={()=>go(i)}><Icon size={18}/>{label}</button>)}
        {(role==="patient"||role==="doctor"&&account.verified)&&<Link href="/appointments" className="visit-nav"><CalendarDays size={18}/>Appointments</Link>}
        <div className="footnote"><ShieldCheck size={20}/>Development preview<br/>Synthetic data only</div>
      </nav>
      <main id="workspace" tabIndex={-1}>
        <div className="port-title">
          <h1>{tabs[tab]?.[0]}</h1>
          <Button variant="ghost" disabled={busy||state.isFetching} onClick={()=>{setProblem("");setNote("");state.refetch();}}>
            <RefreshCw className={state.isFetching?"animate-spin":""}/>Refresh</Button>
        </div>
        <div aria-live="polite">{busy ? "Saving…" : note && <p className="feedback">{note}</p>}</div>
        {problem && <p role="alert">{problem}</p>}
        {state.isPending ? <p role="status">Loading dashboard…</p> :
          state.isError ? <div className="panel" role="alert">{["401","403"].includes(state.error.message)?
            <Link href="/account">Access ended. Return to your account →</Link>:"Couldn’t load your data. Try Refresh."}</div> :
          <motion.div key={tab} initial={{opacity:.84}} animate={{opacity:1}} transition={{duration:.15}}>
            {tab===tabs.length-1 ? <section className="panel"><h2>Session privacy</h2>
              <p>Signed in as {account.email}. End access on other browsers and devices while keeping this session open.</p>
              <Button disabled={busy} onClick={()=>save("privacy",{},"Other sessions ended.")}>Sign out other sessions</Button>
              {(role==="patient"||role==="doctor"&&account.verified)&&<><h3>Record sharing</h3><p><Link href="/records">{role==="doctor"?"Check shared history for a visit":"Manage sharing from medical history"} →</Link></p></>}</section> :
              role==="admin" ? <Administration tab={tab} data={state.data as Directory} save={save} busy={busy}/> :
              <Care tab={tab} data={state.data as Personal|Schedule} go={go} save={save} busy={busy}/>}
          </motion.div>}
      </main>
    </div>
  </div>;
}
