import Image from "next/image";
import { SiteHeader } from "@/components/site-header";

export default function IdentityLayout({ children }: { children: React.ReactNode }) {
  return <div className="identity">
    <SiteHeader />
    <main id="main" className="frame">
      <div className="form-pane">{children}</div>
      <div className="scenery"><Image src="/lake.png" alt="" fill sizes="1200px" preload /></div>
    </main>
  </div>;
}
