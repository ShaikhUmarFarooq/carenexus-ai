import { notFound } from "next/navigation";
import { Portal } from "@/features/portal/portal";
import "@/styles/portal.css";

export default async function Page({params}:{params:Promise<{role:string}>}) {
  const {role} = await params;
  if(role!=="patient" && role!=="doctor" && role!=="admin") notFound();
  return <Portal role={role} />;
}
