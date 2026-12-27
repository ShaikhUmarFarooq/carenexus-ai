import { Directory } from "@/features/visits/directory";

export default async function Page({params}:{params:Promise<{id:string}>}){
  return <Directory id={(await params).id}/>;
}
