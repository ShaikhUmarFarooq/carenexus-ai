"use client";

import Image from "next/image";
import Link from "next/link";
import { Activity, ArrowRight, ArrowUpRight, CalendarDays, FileText, FolderHeart, Sparkles, Stethoscope, X } from "lucide-react";
import * as Dialog from "@radix-ui/react-dialog";
import { motion } from "motion/react";
import { Brand, SiteHeader } from "@/components/site-header";
import { Button } from "@/components/ui/button";
import { useSession } from "@/features/auth/session";

const services = [
  { icon: Stethoscope, title: "Find a doctor", text: "" },
  { icon: CalendarDays, title: "Book a visit", text: "" },
  { icon: FileText, title: "Prescriptions", text: "Digital prescriptions will be available here after your doctor reviews and issues them." },
  { icon: FolderHeart, title: "Health records", text: "Review released visits and manage sharing in your medical history." },
];

export default function Home() {
  const session = useSession();
  const signedIn = !session.isError && session.data;
  const account = signedIn ? "/account" : "/register";
  return <div className="public-site">
    <SiteHeader home />
    <main id="main">
      <section className="vista">
        <Image src="/lake.png" alt="" fill sizes="(max-width: 700px) 850px, 100vw" preload className="landscape" />
        <div className="frame">
          <div className="kicker"><Activity size={22} /> Connected healthcare</div>
          <h1>Better care.<br />Beyond the <span>consultation.</span></h1>
          <p>We’re connecting appointments, prescriptions and health records with AI support in one place.</p>
          <div className="hero-actions">
            <Button asChild className="pill"><Link href={signedIn ? account : "/register/patient"}>
              {signedIn ? "My account" : "Join as a patient"} <ArrowRight /></Link></Button>
            {!signedIn && <Button asChild className="pill" variant="outline">
              <Link href="/register/doctor"><Stethoscope /> I’m a doctor</Link>
            </Button>}
          </div>
        </div>
      </section>
      <section className="frame shortcuts" id="services" aria-label="Care services">
        {services.map(({ icon: Icon, title, text }) => !text ? <Link key={title} href="/doctors">
          <span className="tile"><Icon /></span>{title}<ArrowUpRight className="jump" size={18} />
        </Link> : <Dialog.Root key={title}>
          <Dialog.Trigger asChild>
            <motion.button whileHover={{ y: -3 }} transition={{ duration: .16 }}>
              <span className="tile"><Icon /></span>{title}<ArrowUpRight className="jump" size={18} />
            </motion.button>
          </Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 z-20 bg-forest/40 backdrop-blur-sm" />
            <Dialog.Content className="feature-dialog">
              <Dialog.Close aria-label="Close"><X /></Dialog.Close>
              <div className="kicker"><Icon /> Private workspace</div>
              <Dialog.Title>{title}</Dialog.Title>
              <Dialog.Description>{text}</Dialog.Description>
              <Button asChild className="pill"><Link href={signedIn ? title==="Prescriptions"?"/prescriptions":"/records":"/login"}>{signedIn ? "Open workspace" : "Log in"} <ArrowRight /></Link></Button>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>)}
      </section>
      <section className="frame story">
        <Image src="/records.png" alt="" width={600} height={600} sizes="(max-width:700px) 90vw, 42vw" />
        <div>
          <div className="kicker">Continuity of care</div>
          <h2>After your visit</h2>
          <section><h3>Digital prescriptions</h3><p>Revisit your doctor’s instructions and download a copy of the prescription they approved.</p></section>
          <section><h3>Health records</h3><p>Look back at past visits and choose which records to share with your care team.</p></section>
          <section id="assistance"><h3><Sparkles size={22} /> AI assistance</h3><p>Search appointments, read prescription instructions and check upcoming doses. <Link className="text-primary font-semibold" href="/assistant">Open assistant →</Link></p></section>
        </div>
      </section>
      <section id="doctors"><div className="frame">
        <div><h2>For doctors</h2><p>Register now. Submit a professional profile for internal review. Document completed visits after approval.</p></div>
        <Button asChild className="pill" variant="outline"><Link href={signedIn ? account : "/register/doctor"}>
          {signedIn ? "My account" : "Register as a doctor"} <ArrowRight /></Link></Button>
      </div></section>
    </main>
    <footer className="frame">
      <Brand /><Link href="#services">Care services</Link><Link href={account}>{signedIn ? "Account" : "Get started"}</Link>
      <Link href="/status">System status</Link>
      <p>© 2026 CareNexus AI · Development preview · Use synthetic information only. No clinical services are available.</p>
    </footer>
  </div>;
}
