"use client";

import Link from "next/link";
import { useId, useState } from "react";

const focusRing =
  "outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-wait disabled:opacity-60";

const messages: Record<string, string> = {
  confirm: "That does not match your email address. Type it exactly as shown above.",
  subscription: "Your Pro subscription is still active. Open Manage billing on your dashboard and cancel it first, then come back here.",
  signin: "Your session has ended. Log in again, then try once more.",
  unavailable: "Deleting accounts is not available right now. Please try again later or contact us.",
  error: "We could not delete your account just now. Nothing was removed. Please try again in a moment, or contact us.",
};

/** Permanently deletes the account after the learner types their email address. */
export function DeleteAccount({ email }: { email: string }) {
  const inputId = useId();
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function remove(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/account/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirm: typed }),
      });
      if (response.ok) {
        setDone(true);
        return;
      }
      const data = (await response.json().catch(() => null)) as { error?: string } | null;
      setError(messages[data?.error ?? ""] ?? messages.error);
    } catch {
      setError(messages.error);
    }
    setBusy(false);
  }

  if (done) {
    return (
      <p role="status" className="text-sm leading-6 text-foreground">
        Your account and the progress saved to it have been deleted. Lesson progress saved only in this browser stays on this device until you clear your browser data.{" "}
        <Link href="/" className="font-semibold text-accent underline underline-offset-2">
          Back to the homepage
        </Link>
      </p>
    );
  }

  return (
    <form onSubmit={remove} className="flex flex-col gap-3">
      <label htmlFor={inputId} className="text-sm text-foreground">
        To confirm, type your email address: <span className="font-semibold break-all">{email}</span>
      </label>
      <input
        id={inputId}
        type="email"
        autoComplete="off"
        value={typed}
        onChange={(event) => setTyped(event.target.value)}
        className={`h-10 rounded-lg border border-line bg-background px-3 text-sm text-foreground ${focusRing}`}
      />
      <div>
        <button
          type="submit"
          disabled={busy || typed.trim() === ""}
          className={`inline-flex h-10 items-center justify-center rounded-lg border border-warning px-4 text-sm font-semibold text-warning-text hover:bg-raised disabled:cursor-not-allowed ${focusRing}`}
        >
          {busy ? "Deleting…" : "Delete my account"}
        </button>
      </div>
      {error ? (
        <p role="alert" className="text-sm leading-6 text-warning-text">
          {error}
        </p>
      ) : null}
    </form>
  );
}
