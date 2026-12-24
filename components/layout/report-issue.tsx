"use client";

import { CircleCheck, Send, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useActionState, useEffect, useId, useRef, useState } from "react";
import { sendReport } from "@/app/support/actions";
import { REPORT_MAX, REPORT_MIN, reportKinds, type ReportKind } from "@/lib/reports";

const OPEN_EVENT = "cyberdrill:report-issue";

/** Opens the report form in the top bar, from anywhere on the page. */
export function openReportForm() {
  window.dispatchEvent(new Event(OPEN_EVENT));
}

function ReportForm({ page, onClose }: { page: string; onClose: () => void }) {
  const [state, action, pending] = useActionState(sendReport, { sent: false, error: null });
  const [kind, setKind] = useState<ReportKind>("broken");
  // Kept in state, because a form action clears the fields and an error should not cost you the text.
  const [message, setMessage] = useState("");
  const messageId = useId();
  const errorId = useId();

  if (state.sent) {
    return (
      <div className="py-6 text-center" role="status">
        <CircleCheck className="mx-auto h-12 w-12 text-success-text" strokeWidth={1.6} aria-hidden="true" />
        <p className="mt-4 text-lg font-semibold">Thank you, we got your report</p>
        <p className="mt-1 text-sm text-muted">We read every one.</p>
        <button type="button" autoFocus onClick={onClose} className="btn btn-primary mt-6 inline-flex h-11 items-center rounded-lg px-6 text-sm font-semibold">
          Done
        </button>
      </div>
    );
  }

  return (
    <form action={action}>
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="page" value={page} />
      <fieldset>
        <legend className="mb-2.5 text-sm font-semibold">What kind of issue?</legend>
        <div className="flex flex-wrap gap-x-2.5 gap-y-3.5 pb-1">
          {reportKinds.map((option) => (
            <button key={option.id} type="button" aria-pressed={kind === option.id} onClick={() => setKind(option.id)} className={`btn h-9 rounded-lg px-3 text-sm font-semibold ${kind === option.id ? "btn-primary btn-on" : "btn-secondary"}`}>
              {option.label}
            </button>
          ))}
        </div>
      </fieldset>
      <label htmlFor={messageId} className="mt-6 block text-sm font-semibold">
        What happened?
      </label>
      <textarea
        id={messageId}
        name="message"
        required
        minLength={REPORT_MIN}
        maxLength={REPORT_MAX}
        rows={5}
        value={message}
        onChange={(event) => setMessage(event.target.value)}
        placeholder="What did you do, and what did you expect to happen?"
        aria-invalid={state.error ? true : undefined}
        aria-describedby={state.error ? errorId : undefined}
        className="mt-2 w-full resize-y rounded-lg border border-edge bg-background px-3.5 py-3 text-base text-foreground outline-none focus-visible:ring-2 focus-visible:ring-accent sm:text-sm"
      />
      <p className="mt-2 text-sm text-muted">We also save the page you are on. Please leave out passwords.</p>
      {state.error ? (
        <p id={errorId} role="alert" className="mt-3 text-sm text-danger-text">
          {state.error}
        </p>
      ) : null}
      <div className="mt-5 flex justify-end gap-3">
        <button type="button" onClick={onClose} className="btn btn-secondary inline-flex h-11 items-center rounded-lg px-4 text-sm font-semibold">
          Cancel
        </button>
        <button type="submit" disabled={pending} className="btn btn-primary inline-flex h-11 items-center gap-2 rounded-lg px-4 text-sm font-semibold">
          <Send className="h-4 w-4" aria-hidden="true" />
          {pending ? "Sending…" : "Send report"}
        </button>
      </div>
    </form>
  );
}

/** The report form. It sits in the top bar and opens with `openReportForm`. */
export function ReportIssue() {
  const dialog = useRef<HTMLDialogElement>(null);
  const page = usePathname();
  const titleId = useId();
  // A fresh form each time it opens.
  const [visit, setVisit] = useState(0);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    function show() {
      setVisit((current) => current + 1);
      setOpen(true);
      if (!dialog.current?.open) dialog.current?.showModal();
    }
    window.addEventListener(OPEN_EVENT, show);
    return () => window.removeEventListener(OPEN_EVENT, show);
  }, []);

  const close = () => dialog.current?.close();

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onClose={() => setOpen(false)}
      // A press on the dimmed page around the form lands on the dialog itself.
      onPointerDown={(event) => event.target === dialog.current && close()}
      className="m-auto w-[min(40rem,calc(100vw-2rem))] rounded-2xl border border-line bg-surface p-0 text-foreground backdrop:bg-black/60"
    >
      {open ? (
        <div className="p-5 sm:p-6">
          <div className="mb-5 flex items-center justify-between gap-4 border-b border-line pb-4">
            <h2 id={titleId} className="text-xl font-bold tracking-tight">
              Report an issue
            </h2>
            <button type="button" onClick={close} className="grid h-9 w-9 place-items-center rounded-lg outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-accent">
              <X className="h-5 w-5" aria-hidden="true" />
              <span className="sr-only">Close</span>
            </button>
          </div>
          <ReportForm key={visit} page={page} onClose={close} />
        </div>
      ) : null}
    </dialog>
  );
}
