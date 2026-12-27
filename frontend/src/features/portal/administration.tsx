import {useState} from "react";
import { BookOpenCheck, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { fields, words, type Directory, type Member, type Save, type Doctor } from "./types";

const outcomes={
  approved:["Approve","profile_complete","corrections_checked"],
  rejected:["Reject","registration_unclear","qualification_mismatch","clinic_unclear"],
  suspended:["Suspend","review_required","policy_concern"],
  pending:["Reopen","reopened"],
  disabled:["Disable","account_request","security_review"],
  enabled:["Enable","access_restored"],
} as const;
type Action=keyof typeof outcomes;
type Props={data:Directory;tab:number;busy:boolean;save:Save};

function Decision({target,save,busy}:{target:Member|Doctor}&Pick<Props,"save"|"busy">){
  const [action,setAction]=useState<Action|null>(null);
  const review="review" in target;
  const choices:Action[]=review?target.review==="pending"?["approved","rejected"]:
    target.review==="approved"?["suspended"]:["pending"]:[target.active?"disabled":"enabled"];
  if(review&&(!target.active||!target.registration)) return <p>{!target.active?"Access disabled.":"No profile submitted."}</p>;
  if(!review && target.role==="admin") return <p>Administrator access is managed outside the portal.</p>;
  return <div className="decision">
    <div className="flex flex-wrap gap-2">
      {choices.map(a=><Button key={a} variant={(action??choices[0])===a?"primary":"outline"}
        onClick={()=>setAction(a)} disabled={busy} aria-pressed={action===a}>{outcomes[a][0]}</Button>)}
    </div>
    {action&&<form key={action} onSubmit={async e=>{
      e.preventDefault();
      const reason=new FormData(e.currentTarget).get("reason");
      await save("decision",{action,reason,revision:target.revision,subject:target.id},"Decision recorded.");
    }}>
      <label>Decision reason<select required name="reason" defaultValue="">
        <option value="" disabled>Select a reason</option>
        {outcomes[action].slice(1).map(code=><option key={code} value={code}>{words(code)}</option>)}
      </select></label>
      <p>{action==="approved"?"This grants private availability access and ends existing sessions.":
        action==="suspended"||action==="disabled"?"This ends active sessions, cancels open appointments and removes availability.":
        "This change will be recorded in the decision history."}</p>
      <Button type="submit" disabled={busy}>Confirm {outcomes[action][0].toLowerCase()}</Button>
    </form>}
  </div>;
}

export function Administration({data,tab,busy,save}:Props){
  const [selected,setSelected]=useState("");
  const [query,setQuery]=useState("");
  const [filter,setFilter]=useState("pending");
  const users=tab===1;
  const list=(users?data.users:data.doctors.filter(d=>filter==="all"||
    (d.active&&d.registration&&d.review===filter)))
    .filter(person=>person.name.toLowerCase().includes(query.trim().toLowerCase()));
  const target=list.find(u=>u.id===selected)??list[0];
  const label=(id:string)=>data.users.find(u=>u.id===id)?.name+" · "+id.slice(0,8);
  if(tab===2) return <section className="panel log"><h2>Recent decisions</h2>
    <p>Up to 100 recent decisions · UTC</p>
    {!data.history.length&&<p>No decisions recorded yet.</p>}
    {data.history.map(event=><article key={event.subject+":"+event.revision}>
      <strong>{label(event.subject)}</strong> · {event.action} · {words(event.reason)}
      <p>{new Date(event.created_at).toISOString().slice(0,16).replace("T"," ")} · by {label(event.actor)} · Revision {event.revision}</p>
    </article>)}</section>;
  return <>
    {!users&&<section className="totals" aria-label="Account totals">
      {Object.entries(data.totals).map(([key,value])=><div key={key}>{key}<strong>{value}</strong></div>)}
    </section>}
    <div className="desk">
      <section className="panel queue">
        <h2>{users?"Accounts":"Doctor profiles"}</h2>
        <div className="filters">
          <Input aria-label="Search by name" placeholder="Search by name" value={query} onChange={e=>setQuery(e.target.value)}/>
          {!users&&<select aria-label="Review status" value={filter} onChange={e=>setFilter(e.target.value)}>
            {["pending","approved","rejected","suspended","all"].map(s=><option key={s} value={s}>{s==="all"?"All doctors":s[0]!.toUpperCase()+s.slice(1)}</option>)}
          </select>}
        </div>
        <div className="results">
          {!target&&<p>{query?"No matches. Try another name.":"No accounts in this view."}</p>}
          {list.map(u=><button key={u.id} disabled={busy} onClick={()=>{setSelected(u.id);
            if(window.innerWidth<861) document.getElementById("review")?.focus();}}
            aria-pressed={u===target}><span>{u.name}<small>{"review" in u?u.specialty||"No submission":u.role+" · "+u.id.slice(0,8)}</small></span>
            <ChevronRight size={18}/></button>)}
        </div>
      </section>
      <section className="panel review" id="review" tabIndex={-1}>
        <div className="kicker"><BookOpenCheck size={18}/>{users?"Account access":"Internal review"}</div>
        {target?<><h2>{target.name}</h2>
          {"review" in target?<><p>Demo review only. This does not confirm a medical license.</p>
            <dl>{fields.map(([key,label])=><div key={key}><dt>{label}</dt><dd>{target[key]??"—"}</dd></div>)}</dl>
            <strong>Status · {!target.active?"Disabled":target.registration?target.review:"Incomplete"}</strong>
          </>:<p>{target.role} · {target.active?"Active":"Disabled"} · {target.id.slice(0,8)}</p>}
          <Decision key={target.id+":"+target.revision} target={target} save={save} busy={busy}/>
        </>:<p>Select an account to inspect its details.</p>}
      </section>
    </div>
  </>;
}
