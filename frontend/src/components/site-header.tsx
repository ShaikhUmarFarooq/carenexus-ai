"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { ArrowUpRight, Menu, X } from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useSession } from "@/features/auth/session";

export function Brand() {
  return <Link href="/" className="brand inline-flex items-center gap-2.5">
    <Image src="/icon.svg" width={38} height={38} alt="" loading="eager" unoptimized />
    <span>CareNexus <span className="text-primary">AI</span></span>
  </Link>;
}

export function SiteHeader({ home = false }: { home?: boolean }) {
  const session = useSession();
  const [open, setOpen] = useState(false);
  const links = [["/", "Home"], ["/doctors", "Find a doctor"], ["/#assistance", "AI assistance"], ["/#doctors", "For doctors"]];
  const items = links.map(([href, text]) => <Link key={text} href={href!}
    aria-current={home && href === "/" ? "page" : undefined} onClick={() => setOpen(false)}>{text}</Link>);
  const signedIn = !session.isError && session.data;
  return <header className="mast">
    <a href="#main" className="skip-link">Skip to content</a>
    <nav aria-label="Main" className="frame">
      <Brand />
      <div className="main-links">{items}</div>
      <div className="actions">
        {session.isPending ? <span role="status" className="checking">Checking session…</span> :
          signedIn || session.isError ?
            <Button asChild className="pill"><Link href="/account">Account <ArrowUpRight /></Link></Button> :
            <><Link href="/login" className="signin">Log in</Link>
            <Button asChild className="pill join"><Link href="/register">Get started <ArrowUpRight /></Link></Button></>}
        <Dialog.Root open={open} onOpenChange={setOpen}>
          <Dialog.Trigger asChild><Button variant="ghost" aria-label="Menu" className="menu-toggle"><Menu /></Button></Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 z-20 bg-forest/40" />
            <Dialog.Content className="mobile-links" aria-describedby={undefined}>
              <Dialog.Title>Menu</Dialog.Title>
              <Dialog.Close aria-label="Close menu"><X /></Dialog.Close>
              {items}
              <Link href={signedIn ? "/account" : "/register"} onClick={() => setOpen(false)}>
                {signedIn ? "Account" : "Get started"}
              </Link>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      </div>
    </nav>
  </header>;
}
