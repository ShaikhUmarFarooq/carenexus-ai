import { useQuery } from "@tanstack/react-query";

export type Slot = { id:string; starts_at:string };
export type Listing = {
  listing:string; name:string; specialty:string; qualifications:string; clinic:string;
  address:string; location:string; fee:number; rating:number|null; reviews:number; slots:Slot[];
};
export type Visit = {
  reference:string; listing:string|null; slot:string|null; doctor:string; patient:string|null;
  starts_at:string; fee:number; clinic:string; address:string; status:"confirmed"|"completed"|"cancelled"|"no_show";
  rating:number|null; actions:string[];
};

export function useDirectory(){
  return useQuery<Listing[]>({
    queryKey:["directory"],retry:false,refetchInterval:30000,
    queryFn:async({signal})=>{
      const result=await fetch("/api/v1/portal/directory",{cache:"no-store",signal,credentials:"omit"});
      if(!result.ok) throw Error();
      return result.json();
    },
  });
}
export function useVisits(email?:string){
  return useQuery<Visit[]>({
    queryKey:["visits", email],enabled:!!email,gcTime:0,retry:false,refetchInterval:30000,
    queryFn:async({signal})=>{
      const result=await fetch("/api/v1/portal/visits",{cache:"no-store",signal});
      if(!result.ok) throw Error(String(result.status));
      return result.json();
    },
  });
}
const zone="Asia/Kolkata";
const calendar=new Intl.DateTimeFormat("en-CA",{timeZone:zone,year:"numeric",month:"2-digit",day:"2-digit"});
const clock=new Intl.DateTimeFormat("en-IN",{timeZone:zone,hour:"numeric",minute:"2-digit",hour12:true});
const date=new Intl.DateTimeFormat("en-IN",{timeZone:zone,weekday:"short",month:"short",day:"numeric",year:"numeric"});
export const day=(value:string)=>calendar.format(new Date(value));
export const time=(value:string)=>clock.format(new Date(value));
export const dateLabel=(value:string)=>date.format(new Date(value));
export const money=(fee:number)=>"₹"+fee.toLocaleString("en-IN");

type Filters = {term:string; specialty:string; location:string; fee:string; date:string; sort:string; available:boolean};
export function filterDoctors(doctors:Listing[],{term,specialty,location,fee,date,sort,available}:Filters) {
  return doctors.filter(d=>
    (!specialty||specialty===d.specialty)&&(!location||location===d.location)&&(!fee||d.fee<=Number(fee))&&
    term.toLowerCase().trim().split(/\s+/).every(word=>
      [d.name,d.specialty,d.location,d.address,d.clinic].join(" ").toLowerCase().includes(word)))
    .map(d=>({...d,slots:d.slots.filter(s=>!date||day(s.starts_at)===date)}))
    .filter(d=>!(date||available)||d.slots.length)
    .sort((a,b)=>sort==="low"?a.fee-b.fee:sort==="high"?b.fee-a.fee:
      (a.slots[0]?.starts_at??"z").localeCompare(b.slots[0]?.starts_at??"z"));
}
