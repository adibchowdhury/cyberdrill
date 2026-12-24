import type { ReactNode } from "react";
import Image from "next/image";
import { brandLogo } from "@/lib/brand";
import { Enter } from "@/components/layout/enter";

/** The frosted glass card for logging in, signing up and passwords. The skyline behind it is in `site-chrome.tsx`. */
export function AccountCard({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <Enter as="section" className="w-full max-w-[23.5rem] rounded-2xl border border-white/40 bg-[#0b1322]/60 px-6 py-6 text-center backdrop-blur-md sm:px-8">
      <Image src={brandLogo.mascot} alt="" width={60} height={60} unoptimized priority className="mx-auto" />
      <h1 className="mt-1 text-2xl font-bold tracking-tight text-foreground">{title}</h1>
      {description ? <p className="mt-1.5 text-sm leading-6 text-white/85">{description}</p> : null}
      {children}
    </Enter>
  );
}
