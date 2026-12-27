"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, ArrowRight, BadgeCheck, Building2, CalendarDays, Clock3, HeartPulse, Leaf, MapPin, Navigation, Search, Star, Stethoscope, Sun } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useSession } from "@/features/auth/session";
import { dateLabel, filterDoctors, money, time, useDirectory, type Listing } from "./api";
import { Booking } from "./booking";
import "@/styles/visits.css";

function Contours(){
  return <svg className="contours" viewBox="0 0 520 250" aria-hidden="true">
    <g fill="none" stroke="#60b7a5" strokeWidth=".85">
      {Array.from({length:31},(_,i)=><path key={i} transform={"translate("+i*6+" "+i*6+")"}
        d="M-120 120 C-8 48 138 222 186 83 S310 22 409 -27 S495 -102 602 -64"/>)}
    </g>
    <path d="M94 197Q92 100 190 121T349 84" fill="none" stroke="#0f766e" strokeWidth="2" strokeDasharray="5 7"/>
    <circle cx="94" cy="197" r="7" fill="#0f766e" stroke="white" strokeWidth="3"/>
    <ellipse cx="350" cy="93" rx="29" ry="9" fill="#0f766e" opacity=".15"/>
    <path d="M350 92C342 81 318 60 318 40a32 32 0 1 1 64 0c0 20-24 41-32 52" fill="#0f766e"/>
    <path d="M350 27v26m-13-13h26" strokeWidth="9" stroke="white" strokeLinecap="round"/>
  </svg>;
}

export function Directory({id}:{id?:string}){
  const query=useDirectory();
  const session=useSession();
  const doc=query.data?.find(d=>d.listing===id);
  return <div className="visits"><SiteHeader/>
    <main id="main" className="frame">
      <div className="trail"><Link href={id?"/doctors":"/"}><ArrowLeft size={16}/>{id?"Doctor directory":"Home"}</Link>
        {session.data && !session.isError && session.data.role!=="admin" && <Link href="/appointments">My appointments <ArrowRight size={16}/></Link>}</div>
      {query.isPending?<p role="status">Checking availability…</p>:
        query.isError?<div className="paper"><h1>Directory unavailable</h1><Button onClick={()=>query.refetch()}>Try again</Button></div>:
        !id?<SearchResults doctors={query.data}/>:
        doc?<div className="booking-layout">
          <section className="paper biography">
            <Identity doc={doc}/>
            <dl>
              <div><dt>Qualifications</dt><dd>{doc.qualifications}</dd></div>
              <div><dt>Consultation fee</dt><dd>{money(doc.fee)} · 30 minutes</dd></div>
              <div><dt>In-person appointment</dt><dd>{doc.clinic}<br/>{[doc.address,doc.location].filter(Boolean).join(", ")}</dd></div>
            </dl>
            <a className="directions" target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer"
              href={"https://www.google.com/maps/dir/?api=1&destination="+encodeURIComponent([doc.clinic,doc.address,doc.location].join(", "))}>
              <Navigation size={16}/>Directions · external map</a>
            <p className="disclaimer">Synthetic profile and location. CareNexus approval is an internal demo check only. No medical license has been verified.</p>
          </section>
          <Booking key={id} doc={doc}/>
        </div>:<section className="paper"><h1>Profile unavailable</h1><p>This doctor is no longer listed.</p><Link href="/doctors">Browse doctors →</Link></section>}
    </main>
  </div>;
}

function Identity({doc}:{doc:Listing}){
  const Glyph=({Cardiology:HeartPulse,Dermatology:Leaf,Paediatrics:Sun} as Record<string,typeof HeartPulse>)[doc.specialty]??Stethoscope;
  return <div className="practitioner">
    <span className="specialty-mark"><Glyph size={30} strokeWidth={1.65}/></span>
    <div><div className="verified"><BadgeCheck size={16}/>Demo approved</div>
      <h2>{doc.name}</h2><p>{doc.specialty}</p>
      <div className="stars"><Star size={16} fill={doc.rating?"currentColor":"none"}/>
        {doc.rating?doc.rating.toFixed(1)+" · "+doc.reviews+(doc.reviews===1?" review":" reviews"):"No reviews yet"}</div>
    </div>
  </div>;
}

function SearchResults({doctors}:{doctors:Listing[]}){
  const [term,setTerm]=useState("");
  const [specialty,setSpecialty]=useState("");
  const [location,setLocation]=useState("");
  const [fee,setFee]=useState("");
  const [date,setDate]=useState("");
  const [sort,setSort]=useState("soonest");
  const [available,setAvailable]=useState(false);
  const options=(key:"specialty"|"location")=>[...new Set(doctors.map(d=>d[key]))].sort().map(item=><option key={item}>{item}</option>);
  const results=filterDoctors(doctors,{term,specialty,location,fee,date,sort,available});
  const reset=()=>{setTerm("");setSpecialty("");setLocation("");setFee("");setDate("");setAvailable(false);setSort("soonest");};
  return <>
    <section className="finder"><Contours/><div className="finder-copy">
      <div className="kicker">Doctor directory</div><h1>Find a doctor</h1>
      <label className="lookup"><Search size={21}/><Input aria-label="Search doctors" type="search" placeholder="Name, specialty, city or clinic" value={term} onChange={e=>setTerm(e.target.value)}/></label>
    </div></section>
    <p className="disclaimer">Synthetic demo · Internal approval does not verify a medical license. All times are IST.</p>
    <div className="discovery">
      <aside className="paper filters-panel">
        <div className="spread"><h2>Filters</h2><button onClick={reset}>Reset</button></div>
        <label>Specialty<select value={specialty} onChange={e=>setSpecialty(e.target.value)}><option value="">All specialties</option>{options("specialty")}</select></label>
        <label>City<select value={location} onChange={e=>setLocation(e.target.value)}><option value="">All cities</option>{options("location")}</select></label>
        <label>Maximum fee (₹)<Input type="number" placeholder="Any fee" min={0} max={1000000} value={fee} onChange={e=>setFee(e.target.value)}/></label>
        <label>Available on<Input type="date" value={date} onChange={e=>setDate(e.target.value)}/></label>
        <label className="toggle"><input type="checkbox" checked={available} onChange={e=>setAvailable(e.target.checked)}/>Open slots only</label>
      </aside>
      <section>
        <div className="spread ordering">
          <h2 aria-live="polite">{results.length} {results.length===1?"doctor":"doctors"}</h2>
          <select aria-label="Sort by" value={sort} onChange={e=>setSort(e.target.value)}>
            <option value="soonest">Earliest available</option><option value="low">Fee · low to high</option><option value="high">Fee · high to low</option>
          </select>
        </div>
        {!results.length&&<div className="paper"><h2>{doctors.length?"No matching doctors":"No published profiles yet"}</h2>
          <p>{doctors.length?"Try another name, location or date.":"Profiles appear when approved doctors publish availability."}</p>
          {!!doctors.length&&<Button variant="outline" onClick={reset}>Clear filters</Button>}</div>}
        {results.map(doc=>{
          const next=doc.slots[0]?.starts_at;
          return <article className="paper result" key={doc.listing}>
            <Identity doc={doc}/>
            <div className="clinic">
              <span><Building2 size={17}/>{doc.clinic}</span>
              <span><MapPin size={17}/>{doc.location}</span>
              <span><Clock3 size={17}/>{money(doc.fee)} · 30 min</span>
            </div>
            <div className="next-time"><div className="verified"><CalendarDays size={16}/>Next available</div>
              <strong>{next?dateLabel(next)+" · "+time(next):"No open slots"}</strong>
              <Button asChild className="pill"><Link href={"/doctors/"+doc.listing+(date?"?date="+date:"")}>View profile <ArrowRight/></Link></Button>
            </div>
          </article>;
        })}
      </section>
    </div>
  </>;
}
