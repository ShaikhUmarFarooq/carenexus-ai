import type { Metadata } from "next";
import type { ReactNode } from "react";
import "@fontsource-variable/inter";
import "@fontsource-variable/manrope";
import "@fontsource-variable/jetbrains-mono";
import "@fontsource-variable/noto-sans-devanagari";
import "@/styles/globals.css";
import "@/styles/public.css";
import { Providers } from "./providers";

export const metadata: Metadata = {
  title: "CareNexus AI · Better care. Beyond the consultation.",
  description: "Explore CareNexus AI and create a patient or doctor account.",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body><Providers>{children}</Providers></body>
    </html>
  );
}
