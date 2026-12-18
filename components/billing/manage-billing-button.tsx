"use client";

import { useState } from "react";

const focusRing =
  "outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-wait disabled:opacity-60";

/** Opens Stripe's customer portal: update the card, switch monthly or yearly, cancel, see invoices. */
export function ManageBillingButton() {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function open() {
    setBusy(true);
    setFailed(false);
    try {
      const response = await fetch("/api/stripe/portal", { method: "POST" });
      const data = (await response.json().catch(() => null)) as { url?: string } | null;
      if (response.ok && data?.url) {
        window.location.assign(data.url);
        return;
      }
    } catch {
      // fall through to the message below
    }
    setFailed(true);
    setBusy(false);
  }

  return (
    <div>
      <button
        type="button"
        disabled={busy}
        onClick={open}
        className={`inline-flex h-10 items-center justify-center rounded-lg border border-line bg-background px-4 text-sm font-semibold text-foreground hover:bg-raised ${focusRing}`}
      >
        {busy ? "Opening billing…" : "Manage billing"}
      </button>
      {failed ? (
        <p role="status" className="mt-2 text-sm text-muted">
          We could not open billing just now. Please try again in a moment, or contact us.
        </p>
      ) : null}
    </div>
  );
}
