"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { ArrowUpRight, BookOpen, X } from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { Button } from "@/components/ui/button";

export function Navigation() {
  return (
    <header className="site-header">
      <nav aria-label="Main" className="wrap flex items-center justify-between">
        <Link href="/" className="brand inline-flex items-center gap-2.5 rounded-md">
          <Image src="/icon.svg" width={40} height={40} alt="" loading="eager" unoptimized />
          <span>CareNexus <span className="text-primary">AI</span></span>
        </Link>
        <Dialog.Root>
          <Dialog.Trigger asChild>
            <Button variant="ghost" className="about-trigger">
              <BookOpen aria-hidden /> About this build
            </Button>
          </Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 z-10 bg-forest/35 backdrop-blur-sm" />
            <Dialog.Content className="fixed top-1/2 left-1/2 z-20 max-h-[90dvh] w-[min(92vw,29rem)] -translate-1/2 overflow-y-auto rounded-3xl bg-white p-6 text-[15px] leading-6 text-slate-700 shadow-xl sm:p-8">
              <Dialog.Title className="pr-9 font-display text-2xl font-bold text-forest">About this build</Dialog.Title>
              <Dialog.Description className="mt-3">
                This development preview checks the connections between the CareNexus AI web app, API and database. Clinical services are not available here.
              </Dialog.Description>
              <Dialog.Close asChild>
                <Button aria-label="Close" className="absolute top-4 right-4 size-11 p-0" variant="ghost"><X /></Button>
              </Dialog.Close>
              <div className="my-5 divide-y divide-line border-y border-line">
                {[
                  ["live", "Backend API", "Confirms that FastAPI responds independently of the database."],
                  ["ready", "Database", "Asks the API to run a small read-only query against PostgreSQL."],
                ].map(([endpoint, title, description]) => (
                  <div key={endpoint} className="py-4">
                    <a className="inline-flex items-center gap-1 font-semibold text-primary underline-offset-4 hover:underline" href={`/api/v1/health/${endpoint}`} target="_blank" rel="noopener noreferrer">
                      {title} <ArrowUpRight size={16} aria-hidden /><span className="sr-only">Open JSON response in a new tab</span>
                    </a>
                    <p className="mt-1">{description}</p>
                  </div>
                ))}
              </div>
              <p>Checks run on page load and every 30 seconds while this tab is active. Use Refresh for an immediate update.</p>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      </nav>
    </header>
  );
}
