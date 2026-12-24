import type { Metadata } from "next";
import Image from "next/image";
import { Suspense } from "react";
import { LoginForm } from "@/components/login-form";
import { brandLogo } from "@/lib/brand";

export const metadata: Metadata = {
  title: "Log in",
  description: "Log in to HackLynx with your email and password.",
};

/** The log-in form in a terminal window. The title bar and the typed command are decoration. */
export default function LoginPage() {
  return (
    <section className="mx-auto max-w-2xl overflow-hidden rounded-2xl border border-[#33425c] bg-band font-mono sm:my-4">
      <div className="relative flex h-12 items-center justify-center border-b pl-14 sm:pl-0 border-[#33425c] bg-surface text-sm text-muted" aria-hidden="true">
        <span className="absolute left-5 flex gap-2">
          <span className="h-3 w-3 rounded-full bg-[#566886]" />
          <span className="h-3 w-3 rounded-full bg-[#566886]" />
          <span className="h-3 w-3 rounded-full bg-[#566886]" />
        </span>
        &gt;_ hacklynx – login
      </div>
      <div className="px-5 pt-6 pb-7 sm:px-9 sm:pt-7 sm:pb-9">
        <p className="text-sm text-foreground sm:text-base" aria-hidden="true">
          <span className="text-accent">guest@hacklynx</span>:<span className="text-accent">~</span>
          <span className="text-muted">$</span> login
        </p>
        <div className="mt-6 flex items-center gap-4 sm:gap-7">
          <Image src={brandLogo.mascot} alt="" width={112} height={112} unoptimized priority className="h-20 w-20 shrink-0 sm:h-28 sm:w-28" />
          <div className="min-w-0">
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-4xl">Welcome back.</h1>
            <p className="mt-2 text-sm leading-6 text-muted sm:text-base">Sign in to your workspace.</p>
          </div>
        </div>
        {/* As tall as the form, so the window does not jump when it loads. */}
        <Suspense fallback={<p className="mt-8 min-h-[17.75rem] text-sm text-muted">Loading sign-in…</p>}>
          <LoginForm />
        </Suspense>
      </div>
    </section>
  );
}
