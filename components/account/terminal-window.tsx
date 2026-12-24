import type { CSSProperties, ReactNode } from "react";
import { TerminalNetwork } from "@/components/account/terminal-network";
import { LynxFace } from "@/components/brand/lynx-face";

const dot = "h-2.5 w-2.5 rounded-full bg-[#566886]";

/**
 * The terminal window around the log-in, sign-up and password forms. The title bar and the typed command are
 * decoration; the heading is the page's own.
 */
export function TerminalWindow({ command, title, description, children }: { command: string; title: string; description: string; children: ReactNode }) {
  return (
    <div className="relative lg:my-12">
      <TerminalNetwork />
      <section className="relative mx-auto max-w-md overflow-hidden rounded-xl border border-[#33425c] bg-band font-mono">
        <div className="relative flex h-9 items-center justify-center border-b border-[#33425c] bg-surface pl-10 text-xs text-muted sm:pl-0" aria-hidden="true">
          <span className="absolute left-4 flex gap-1.5">
            <span className={dot} />
            <span className={dot} />
            <span className={dot} />
          </span>
          &gt;_ hacklynx – {command}
        </div>
        <div className="px-5 pt-5 pb-6 sm:px-7">
          <p className="text-sm text-foreground" aria-hidden="true">
            <span className="text-accent">guest@hacklynx</span>:<span className="text-accent">~</span>
            <span className="text-muted">$</span>{" "}
            <span className="terminal-typed" style={{ "--n": command.length } as CSSProperties}>
              {command}
            </span>
          </p>
          <div className="mt-4 flex items-center gap-4">
            <svg viewBox="185 97 288 288" className="terminal-lynx h-16 w-16 shrink-0" aria-hidden="true">
              <LynxFace />
            </svg>
            <div className="min-w-0">
              <h1 className="text-xl font-bold tracking-tight text-foreground">{title}</h1>
              <p className="mt-1 text-sm leading-5 text-muted">{description}</p>
            </div>
          </div>
          {children}
        </div>
      </section>
    </div>
  );
}
