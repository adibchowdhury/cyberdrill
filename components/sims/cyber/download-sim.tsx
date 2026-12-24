"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, Circle, RotateCcw } from "lucide-react";
import { lessonHref } from "@/lib/path/data";
import { applyAction } from "@/lib/sims/cyber/download/engine";
import { createBrowserStore } from "@/lib/sims/cyber/download/persistence";
import { CERT_NAMES, DOWNLOADS, FILE_NAME, HOST_NAME, SIGNING_CHAIN, SITE, VENDOR_PAGE } from "@/lib/sims/cyber/download/scenario";
import type { ChainAnswer, DownloadAction, DownloadProject, DownloadState, DownloadTool } from "@/lib/sims/cyber/download/types";
import { whenProgressReady } from "@/lib/progress/account";
import { RecordTasks } from "@/components/path/record-tasks";

const store = createBrowserStore();

const TOOLS: { id: DownloadTool; label: string }[] = [
  { id: "vendor", label: "Vendor page" },
  { id: "console", label: "PowerShell" },
  { id: "certificate", label: "Certificate viewer" },
  { id: "site", label: "Download page check" },
  { id: "note", label: "Findings and note" },
];

const field = "w-full rounded border border-line bg-background px-2 py-1.5 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-accent";
const button = "rounded border border-line bg-surface px-3 py-1.5 text-sm text-foreground outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-accent";
const primary = "rounded bg-primary px-3 py-1.5 text-sm font-medium text-on-accent outline-none hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-50";

type Dispatch = (action: DownloadAction) => void;

export function DownloadWorkbench({ definition, title, eyebrow, backHref }: { definition: DownloadProject; title: string; eyebrow: string; backHref: string }) {
  const [state, setState] = useState<DownloadState>(() => definition.initial());
  const [loaded, setLoaded] = useState(false);
  const stateRef = useRef(state);

  useEffect(() => {
    let cancelled = false;
    // Wait for account sync so the latest saved work loads, not an older copy from this browser.
    void whenProgressReady().then(() => {
      if (cancelled) return;
      const saved = store.load(definition.slug);
      if (saved) {
        stateRef.current = saved;
        setState(saved);
      }
      setLoaded(true);
    });
    return () => {
      cancelled = true;
    };
  }, [definition]);

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  const dispatch = useCallback(
    (action: DownloadAction) => {
      const next = applyAction(definition, stateRef.current, action);
      stateRef.current = next;
      setState(next);
      if (action.type === "reset") store.clear(definition.slug);
      else store.save(definition.slug, next);
    },
    [definition],
  );

  function onTabKey(event: React.KeyboardEvent, index: number) {
    const move = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!move) return;
    event.preventDefault();
    const next = TOOLS[(index + move + TOOLS.length) % TOOLS.length].id;
    dispatch({ type: "tool.open", tool: next });
    document.getElementById(`download-tab-${next}`)?.focus();
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-background text-foreground">
      <header className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-line bg-surface px-4 py-2">
        <Link href={backHref} className="text-sm text-accent underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-accent">
          Back to learning path
        </Link>
        <div className="min-w-0 flex-1">
          <p className="text-xs uppercase tracking-wide text-muted">{eyebrow}</p>
          <h1 className="truncate text-base font-semibold">{title}</h1>
        </div>
        <p className="text-xs text-muted">HackLynx simulation · not affiliated with any security vendor</p>
        <button type="button" className={`${button} inline-flex items-center gap-1`} onClick={() => dispatch({ type: "reset" })}>
          <RotateCcw size={14} aria-hidden="true" /> Start over
        </button>
      </header>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto min-[900px]:flex-row min-[900px]:overflow-hidden">
        <main className="flex min-h-[28rem] min-w-0 flex-1 flex-col">
          <div role="tablist" aria-label="Verification tools" className="flex flex-wrap gap-1 border-b border-line px-3 pt-2">
            {TOOLS.map((tool, index) => (
              <button
                key={tool.id}
                id={`download-tab-${tool.id}`}
                type="button"
                role="tab"
                aria-selected={state.tool === tool.id}
                aria-controls="download-panel"
                tabIndex={state.tool === tool.id ? 0 : -1}
                onClick={() => dispatch({ type: "tool.open", tool: tool.id })}
                onKeyDown={(event) => onTabKey(event, index)}
                className={`rounded-t border border-b-0 px-3 py-1.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-accent ${state.tool === tool.id ? "border-line bg-raised text-foreground" : "border-transparent text-muted hover:text-foreground"}`}
              >
                {tool.label}
              </button>
            ))}
          </div>
          <div id="download-panel" role="tabpanel" aria-labelledby={`download-tab-${state.tool}`} className="min-h-0 flex-1 overflow-y-auto bg-raised p-4">
            {!loaded ? <p className="text-sm text-muted">Loading your saved work…</p> : null}
            {loaded ? <RecordTasks project={definition.slug} done={definition.tasks.filter((task) => task.check(state)).length} total={definition.tasks.length} complete={state.completedAt !== null} /> : null}
            {loaded && state.tool === "vendor" ? <VendorPage /> : null}
            {loaded && state.tool === "console" ? <Console state={state} dispatch={dispatch} /> : null}
            {loaded && state.tool === "certificate" ? <CertificateViewer /> : null}
            {loaded && state.tool === "site" ? <SiteCheck /> : null}
            {loaded && state.tool === "note" ? <Findings definition={definition} state={state} dispatch={dispatch} /> : null}
          </div>
        </main>
        <Ticket definition={definition} state={state} dispatch={dispatch} />
      </div>
    </div>
  );
}

function Ticket({ definition, state, dispatch }: { definition: DownloadProject; state: DownloadState; dispatch: Dispatch }) {
  const results = definition.tasks.map((task) => task.check(state));
  const ready = results.every(Boolean);
  const { ticket } = definition;
  return (
    <aside aria-label="Ticket" className="shrink-0 overflow-y-auto border-t border-line bg-surface p-4 min-[900px]:w-80 min-[900px]:border-l min-[900px]:border-t-0">
      <p className="text-xs text-muted">
        {ticket.id} · {ticket.priority} priority
      </p>
      <h2 className="mt-1 text-sm font-semibold">{ticket.title}</h2>
      <p className="mt-1 text-xs text-muted">From {ticket.from}</p>
      <p className="mt-2 text-sm">{ticket.request}</p>
      <h3 className="mt-4 text-xs font-semibold uppercase tracking-wide text-muted">Requirements</h3>
      <ul className="mt-1 list-disc space-y-1 pl-5 text-sm">
        {ticket.requirements.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
      <h3 className="mt-4 text-xs font-semibold uppercase tracking-wide text-muted">Tasks</h3>
      <ul className="mt-1 space-y-2">
        {definition.tasks.map((task, index) => (
          <li key={task.id} className="flex items-start gap-2 text-sm">
            {results[index] ? <Check size={16} className="mt-0.5 shrink-0 text-success" aria-hidden="true" /> : <Circle size={16} className="mt-0.5 shrink-0 text-muted" aria-hidden="true" />}
            <span>
              <span className="sr-only">{results[index] ? "Done: " : "Not done: "}</span>
              {task.title}
              <a className="block text-xs text-accent underline-offset-2 hover:underline" href={lessonHref(definition.path, definition.slug, task.lessonSlug)} target="_blank" rel="noreferrer">
                Review lesson {task.lesson}
              </a>
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-xs text-muted" role="status">
        {state.completedAt ? "Ticket submitted. Every task passed." : ready ? "All tasks are done. Submit the ticket." : `${results.filter(Boolean).length} of ${results.length} tasks done. Progress is saved in this browser.`}
      </p>
      <button type="button" className={`${primary} mt-2`} disabled={!ready || state.completedAt !== null} onClick={() => dispatch({ type: "ticket.submit", at: new Date().toISOString() })}>
        {state.completedAt ? "Submitted" : "Submit ticket"}
      </button>
    </aside>
  );
}

function VendorPage() {
  return (
    <section aria-label="Vendor checksum page">
      <p className="text-sm text-muted">The vendor&apos;s own site, reached by typing its address, not through the email link.</p>
      <p className="mt-2 font-mono text-xs">{VENDOR_PAGE.url}</p>
      <pre className="mt-3 overflow-x-auto whitespace-pre-wrap break-all rounded border border-line bg-background p-3 font-mono text-xs">{VENDOR_PAGE.lines.join("\n")}</pre>
      <p className="mt-3 text-sm text-muted">
        The installer you were sent is in {DOWNLOADS} on {HOST_NAME}. Use the PowerShell tab to inspect it.
      </p>
    </section>
  );
}

function Console({ state, dispatch }: { state: DownloadState; dispatch: Dispatch }) {
  const [input, setInput] = useState("");
  const log = useRef<HTMLDivElement>(null);
  useEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight });
  }, [state.console.length]);
  return (
    <section aria-label="PowerShell session">
      <p className="text-sm text-muted">
        Session on {HOST_NAME}, in {DOWNLOADS}. Type <code>help</code> to see the commands.
      </p>
      <div ref={log} role="log" aria-label="Session output" className="mt-3 h-80 overflow-y-auto rounded border border-line bg-terminal p-3 font-mono text-xs text-terminal-foreground">
        {state.console.length === 0 ? <p className="text-terminal-muted">No commands run yet.</p> : null}
        {state.console.map((line, index) => (
          <pre key={index} className={`whitespace-pre-wrap break-all ${line.kind === "input" ? "text-terminal-prompt" : line.kind === "error" ? "text-warning" : ""}`}>
            {line.kind === "input" ? `PS ${DOWNLOADS}> ${line.text}` : line.text}
          </pre>
        ))}
      </div>
      <form
        className="mt-2 flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          dispatch({ type: "console.run", input });
          setInput("");
        }}
      >
        <label className="flex-1">
          <span className="sr-only">Command</span>
          <input className={`${field} font-mono`} value={input} onChange={(event) => setInput(event.target.value)} spellCheck={false} autoComplete="off" placeholder={`Get-FileHash .\\${FILE_NAME}`} />
        </label>
        <button type="submit" className={primary}>
          Run
        </button>
      </form>
    </section>
  );
}

function CertificateViewer() {
  return (
    <section aria-label="Certificate viewer">
      <p className="text-sm text-muted">The certificate path of the installer&apos;s signature, as Windows shows it when you open the signer certificate.</p>
      <ol className="mt-3 space-y-3">
        {SIGNING_CHAIN.map((cert, index) => (
          <li key={cert.id} className="rounded border border-line bg-background p-3" style={{ marginLeft: `${index * 1}rem` }}>
            <h3 className="text-sm font-semibold">
              {cert.commonName} <span className="font-normal text-muted">({cert.role === "leaf" ? "signer certificate" : cert.role === "intermediate" ? "intermediate CA" : "root CA"})</span>
            </h3>
            <dl className="mt-2 grid gap-x-3 gap-y-1 font-mono text-xs sm:grid-cols-[8rem_1fr]">
              <dt className="text-muted">Subject</dt>
              <dd className="break-all">{cert.subject}</dd>
              <dt className="text-muted">Issued by</dt>
              <dd className="break-all">{cert.issuer}</dd>
              <dt className="text-muted">Valid from</dt>
              <dd>{cert.notBefore}</dd>
              <dt className="text-muted">Valid to</dt>
              <dd>{cert.notAfter}</dd>
              <dt className="text-muted">Purposes</dt>
              <dd>{cert.uses}</dd>
              <dt className="text-muted">Thumbprint</dt>
              <dd className="break-all">{cert.thumbprint}</dd>
            </dl>
            <p className="mt-2 text-xs text-muted">{cert.note}</p>
          </li>
        ))}
      </ol>
      <p className="mt-3 text-xs text-muted">Today in this scenario is 16 December 2026. </p>
    </section>
  );
}

function SiteCheck() {
  const { certificate } = SITE;
  return (
    <section aria-label="Download page check">
      <p className="text-sm text-muted">
        What a check of the page behind the email link found. On a server you own you would see the same with <code>openssl s_client</code> and your browser&apos;s developer tools.
      </p>
      <p className="mt-2 font-mono text-xs">{SITE.url}</p>
      <h3 className="mt-4 text-sm font-semibold">Certificate presented</h3>
      <dl className="mt-1 grid gap-x-3 gap-y-1 font-mono text-xs sm:grid-cols-[8rem_1fr]">
        <dt className="text-muted">Subject</dt>
        <dd>{certificate.subject}</dd>
        <dt className="text-muted">Names</dt>
        <dd>{certificate.san}</dd>
        <dt className="text-muted">Issuer</dt>
        <dd>{certificate.issuer}</dd>
        <dt className="text-muted">Valid</dt>
        <dd>
          {certificate.notBefore} to {certificate.notAfter}
        </dd>
        <dt className="text-muted">Chain</dt>
        <dd>{certificate.chain}</dd>
      </dl>
      <h3 className="mt-4 text-sm font-semibold">Protocol versions the server accepted</h3>
      <table className="mt-1 border-collapse font-mono text-xs">
        <caption className="sr-only">Protocol versions the server accepted</caption>
        <thead>
          <tr className="text-left text-muted">
            <th className="pr-6 font-normal">Protocol</th>
            <th className="font-normal">Result</th>
          </tr>
        </thead>
        <tbody>
          {SITE.protocols.map((protocol) => (
            <tr key={protocol.name}>
              <td className="pr-6">{protocol.name}</td>
              <td>{protocol.accepted ? "accepted" : "refused"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <h3 className="mt-4 text-sm font-semibold">Response headers</h3>
      <pre className="mt-1 whitespace-pre-wrap rounded border border-line bg-background p-3 font-mono text-xs">{SITE.headers.join("\n")}</pre>
      <h3 className="mt-4 text-sm font-semibold">Resources the page loads</h3>
      <ul className="mt-1 space-y-1 font-mono text-xs">
        {SITE.resources.map((resource) => (
          <li key={resource.url} className="break-all">
            {resource.url}
          </li>
        ))}
      </ul>
    </section>
  );
}

function Findings({ definition, state, dispatch }: { definition: DownloadProject; state: DownloadState; dispatch: Dispatch }) {
  const chainSelect = (name: keyof ChainAnswer, label: string) => (
    <label className="text-sm">
      <span className="mb-1 block text-xs text-muted">{label}</span>
      <select className={field} value={state.chain[name]} onChange={(event) => dispatch({ type: "chain.set", field: name, value: event.target.value })}>
        <option value="">Choose…</option>
        {CERT_NAMES.map((cert) => (
          <option key={cert}>{cert}</option>
        ))}
      </select>
    </label>
  );
  const yesNo = (name: "inDate" | "trusted", label: string) => (
    <label className="text-sm">
      <span className="mb-1 block text-xs text-muted">{label}</span>
      <select className={field} value={state.chain[name]} onChange={(event) => dispatch({ type: "chain.set", field: name, value: event.target.value })}>
        <option value="">Choose…</option>
        <option value="yes">Yes</option>
        <option value="no">No</option>
      </select>
    </label>
  );
  return (
    <div className="space-y-6">
      <fieldset className="space-y-3">
        <legend className="text-sm font-semibold">1. The hash</legend>
        <label className="block text-sm">
          <span className="mb-1 block text-xs text-muted">SHA-256 you computed for {FILE_NAME} (copy it from PowerShell)</span>
          <input className={`${field} font-mono`} value={state.computedHash} spellCheck={false} onChange={(event) => dispatch({ type: "hash.set", value: event.target.value })} />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block text-xs text-muted">Compared with the vendor&apos;s published SHA-256, the hashes</span>
          <select className={field} value={state.hashVerdict} onChange={(event) => dispatch({ type: "hash.verdict", value: event.target.value as DownloadState["hashVerdict"] })}>
            <option value="">Choose…</option>
            <option value="match">Match</option>
            <option value="mismatch">Do not match</option>
          </select>
        </label>
      </fieldset>

      <fieldset className="space-y-3">
        <legend className="text-sm font-semibold">2. The signature</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm">
            <span className="mb-1 block text-xs text-muted">Status reported by Get-AuthenticodeSignature</span>
            <select className={field} value={state.sigStatus} onChange={(event) => dispatch({ type: "sig.status", value: event.target.value as DownloadState["sigStatus"] })}>
              <option value="">Choose…</option>
              <option>Valid</option>
              <option>HashMismatch</option>
              <option>NotSigned</option>
              <option>UnknownError</option>
            </select>
          </label>
          <label className="text-sm">
            <span className="mb-1 block text-xs text-muted">What that status means</span>
            <select className={field} value={state.sigMeaning} onChange={(event) => dispatch({ type: "sig.meaning", value: event.target.value as DownloadState["sigMeaning"] })}>
              <option value="">Choose…</option>
              <option value="safe">Signed and unchanged, so the software is safe</option>
              <option value="changed">The file was changed after it was signed</option>
              <option value="unsigned">The file has no signature</option>
              <option value="untrusted">The signer&apos;s certificate does not chain to a trusted root</option>
            </select>
          </label>
        </div>
      </fieldset>

      <fieldset className="space-y-3">
        <legend className="text-sm font-semibold">3. The certificate chain behind the signature</legend>
        <div className="grid gap-3 sm:grid-cols-3">
          {chainSelect("leaf", "Signer (leaf) certificate")}
          {chainSelect("intermediate", "Issuing intermediate CA")}
          {chainSelect("root", "Root CA")}
          {yesNo("inDate", "Every certificate is within its dates?")}
          {yesNo("trusted", "The root is in the trust store?")}
        </div>
      </fieldset>

      <fieldset className="space-y-3">
        <legend className="text-sm font-semibold">4. TLS risks on the download page</legend>
        <p className="text-xs text-muted">Tick only the statements that the page check supports.</p>
        {definition.risks.map((option) => (
          <label key={option.id} className="flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-1" checked={state.tlsRisks.includes(option.id)} onChange={() => dispatch({ type: "risk.toggle", id: option.id })} />
            <span>{option.label}</span>
          </label>
        ))}
      </fieldset>

      <fieldset className="space-y-3">
        <legend className="text-sm font-semibold">5. Decision and verification note</legend>
        <label className="block text-sm">
          <span className="mb-1 block text-xs text-muted">Should procurement approve this installer?</span>
          <select className={field} value={state.decision} onChange={(event) => dispatch({ type: "decision.set", value: event.target.value as DownloadState["decision"] })}>
            <option value="">Choose…</option>
            <option value="approve">Approve it</option>
            <option value="reject">Do not approve it</option>
          </select>
        </label>
        <label className="block text-sm">
          <span className="mb-1 block text-xs text-muted">Verification note: the file, the hash result, the signature result, the chain and the TLS risks</span>
          <textarea className={`${field} h-32`} value={state.note} onChange={(event) => dispatch({ type: "note.set", value: event.target.value })} />
        </label>
      </fieldset>
    </div>
  );
}
