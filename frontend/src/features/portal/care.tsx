import Link from "next/link";
import Image from "next/image";
import { ArrowRight, BellRing, CalendarDays, CalendarPlus, ChevronRight, FileHeart, Files, LockKeyhole, Sparkles, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { fields, words, type Doctor, type Personal, type Save, type Schedule } from "./types";

type Actions={save:Save;busy:boolean};
function Tools({doctor=false,locked=false}:{doctor?:boolean;locked?:boolean}){
  return <section className="panel tools">
    <h2>{doctor?"Clinical tools":"Your care"}</h2>
    {locked?<p>Appointments and clinical records unlock after internal approval.</p>:<>
    <Link href="/appointments" className="visit-shortcut"><CalendarDays size={20}/>Appointments<ChevronRight size={16}/></Link>
    <Link href="/records" className="visit-shortcut"><Files size={20}/>{doctor?"Consultation workspace":"Medical history"}<ChevronRight size={16}/></Link>
    <Link href="/prescriptions" className="visit-shortcut"><FileHeart size={20}/>Digital prescriptions<ChevronRight size={16}/></Link></>}
    {!doctor&&<>
      <Link href="/medications" className="visit-shortcut"><BellRing size={20}/>Medication checklist<ChevronRight size={16}/></Link>
      <Link href="/assistant" className="visit-shortcut"><Sparkles size={20}/>Care assistant<ChevronRight size={16}/></Link>
    </>}
  </section>;
}

function Editor({profile,save,busy}:{profile:Personal|Doctor}&Actions){
  const doctor="review" in profile?profile:null;
  if(doctor?.review==="suspended") return <div className="panel">Profile changes are paused during suspension. Only an administrator can reopen review.</div>;
  return <form className="panel" key={profile.revision} onSubmit={event=>{
    event.preventDefault();
    const data=Object.fromEntries(new FormData(event.currentTarget));
    save(doctor?"doctor":"patient",{...data,revision:profile.revision,...(doctor?{fee:Number(data.fee)}:{})},
      doctor?"Profile submitted for internal review.":"Your profile has been saved.");
  }}>
    <h2>{doctor?"Practice details":"Personal details"}</h2>
    <p>Use synthetic details only. {doctor?"Saving submits all fields for internal review. Resolve confirmed appointments before editing.":"Your login email stays the same."}</p>
    <div className="fields">
      <label>Full name<Input required name="name" pattern=".*\S.*" maxLength={120} defaultValue={profile.name}/></label>
      {doctor?fields.map(([key,label,max])=>
        <label key={key}>{label}<Input required name={key} type={key==="fee"?"number":"text"} min={0} max={1000000}
          minLength={key==="registration"?3:1} maxLength={max} defaultValue={doctor[key]??""}/></label>):
        <label>City (optional)<Input name="location" maxLength={200} defaultValue={profile.location??""}/></label>}
    </div>
    {doctor?.review==="approved"&&<label className="warning"><input type="checkbox" required/> I understand that resubmitting removes approval, clears availability and signs me out.</label>}
    <Button disabled={busy} type="submit">{doctor?"Submit for review":"Save changes"}<ArrowRight/></Button>
  </form>;
}

const dateFormat=new Intl.DateTimeFormat("en-IN",{timeZone:"Asia/Kolkata",dateStyle:"medium",timeStyle:"short"});
function Availability({data,save,busy}:{data:Schedule}&Actions){
  return <section className="panel">
    <h2>Consultation hours</h2>
    {data.profile.review!=="approved"?<p><LockKeyhole size={18} className="mr-2 inline"/>Internal approval is required before you can manage availability.</p>:<>
      <p>Publishing lists your practice and this 30-minute slot in the public demo. Times are in India Standard Time (UTC+5:30).</p>
      <form className="slots" onSubmit={event=>{
        event.preventDefault();
        const form=new FormData(event.currentTarget);
        save("availability",{publish:true,starts_at:form.get("date")+"T"+form.get("time")+":00+05:30"},"Availability added.");
      }}>
        <label>Date<Input type="date" name="date" required/></label>
        <label>Start time (IST)<select name="time" defaultValue="09:00">
          {Array.from({length:48},(_,i)=>{
            const t=String(Math.floor(i/2)).padStart(2,"0")+(i%2?":30":":00");
            return <option key={t}>{t}</option>;
          })}
        </select></label>
        <Button type="submit" disabled={busy}><CalendarPlus/>Publish slot</Button>
      </form>
      <h3>Upcoming slots · {data.slots.length}</h3>
      {!data.slots.length&&<p>No availability added yet.</p>}
      {data.slots.map(s=><div className="slot" key={s.id}>{dateFormat.format(new Date(s.starts_at))}
        {!s.published&&<Button variant="outline" disabled={busy} onClick={()=>save("publish",{slot:s.id},"Slot published.")}>Publish</Button>}
        <Button variant="ghost" disabled={busy} onClick={()=>save("remove",{slot:s.id},"Slot removed.")}><Trash2/>Remove</Button></div>)}
    </>}
  </section>;
}

export function Care({tab,data,go,...actions}:{tab:number;data:Personal|Schedule;go:(n:number)=>void}&Actions){
  const practice="profile" in data?data:null;
  const profile="profile" in data?data.profile:data;
  if(tab===1) return <Editor profile={profile} {...actions}/>;
  if(practice && tab===2) return <Availability data={practice} {...actions}/>;
  if(tab>1) return <Tools doctor={!!practice} locked={!!practice&&practice.profile.review!=="approved"}/>;
  if(practice){
    const doc=practice.profile;
    const complete=fields.filter(([key])=>doc[key]!=null).length;
    return <>
      <section className="practice-band">
        <div><div className="kicker">Professional profile</div><h2>{doc.name}</h2>
          <p>{doc.specialty||"Add your specialty and clinic to begin review."}</p>
          <Button variant="outline" onClick={()=>go(1)} disabled={doc.review==="suspended"}>
            {complete?"Edit profile":"Complete profile"}<ArrowRight/></Button>
        </div>
        <div className="progress-ring" style={{background:"conic-gradient(#7be3ce "+complete/fields.length*100+"%,#38605a 0)"}}>
          <div><b>{complete}/{fields.length}</b>Practice fields</div></div>
      </section>
      <div className="split">
        <section className="panel"><div className="kicker">Internal review</div>
          <h2 className="capitalize">{complete?doc.review:"Profile incomplete"}</h2>
          <p>{practice.reason? "Reason · "+words(practice.reason):complete?"Your submission is awaiting an administrator’s decision.":"Submit your practice details to join the review queue."}</p>
          <small>Demo review only. No independent license check.</small>
        </section>
        <section className="panel"><div className="kicker">Availability</div><h2>{practice.slots.length} open {practice.slots.length===1?"slot":"slots"}</h2>
          <p>{doc.review==="approved"?"Set your hours in 30-minute slots.":"Editing unlocks after approval."}</p>
          <Button variant="outline" onClick={()=>go(2)}>View schedule <ArrowRight/></Button>
        </section>
      </div>
      <Tools doctor locked={doc.review!=="approved"}/>
    </>;
  }
  return <>
    <section className="welcome">
      <Image src="/lake.png" alt="" fill sizes="960px" preload/>
      <div><div className="kicker">Patient account</div><h2>Hello, {profile.name}</h2>
        <p>{profile.location||"Your account is active."}</p>
        <Button onClick={()=>go(1)}>Edit profile<ArrowRight/></Button>
      </div>
    </section>
    <div className="split"><Tools/>
      <section className="panel private"><Image src="/records.png" alt="" width={380} height={200}/>
        <div><h2>Privacy &amp; access</h2><p>Manage where you’re signed in and review sharing options.</p>
          <Button variant="outline" onClick={()=>go(3)}>Privacy settings <ArrowRight/></Button></div>
      </section>
    </div>
  </>;
}
