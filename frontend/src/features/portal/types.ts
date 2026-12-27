import type { Account } from "@/features/auth/session";

export type Role = Account["role"];
export type Member = { id:string; name:string; active:boolean; revision:number; role:Role };
export type Personal = Pick<Member,"id"|"name"|"revision"> & { location:string|null };
export type Doctor = Personal & {
  address:string|null; registration:string|null; specialty:string|null; qualifications:string|null;
  clinic:string|null; fee:number|null; active:boolean;
  review:"pending"|"approved"|"rejected"|"suspended";
};
export type Schedule = {profile:Doctor; slots:{published:boolean;id:string;starts_at:string}[]; reason:string|null};
export type Directory = {
  users:Member[]; doctors:Doctor[];
  totals:Record<string,number>;
  history:{actor:string;subject:string;action:string;reason:string;revision:number;created_at:string}[];
};
export type Save = (path:string, values:Record<string,unknown>, success:string)=>Promise<boolean>;
export const words=(s:string)=>s.replaceAll("_"," ");
export const fields = [
  ["specialty","Specialization",100], ["qualifications","Qualifications",250],
  ["registration","Registration number",80], ["clinic","Hospital or clinic",150],
  ["location","City",100], ["address","Clinic address",200], ["fee","Consultation fee (₹)",7],
] as const;
