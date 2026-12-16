"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const focusRing =
  "outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-wait disabled:opacity-60";

type Plan = "monthly" | "yearly";

/** Starts Stripe Checkout for a plan. Signed-out visitors go to log in first. */
export function SubscribeButtons() {
  const router = useRouter();
  const [busy, setBusy] = useState<Plan | null>(null);

  async function subscribe(plan: Plan) {
    setBusy(plan);
    try {
      const response = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan }),
      });
      if (response.status === 401) {
        router.push(`/login?next=${encodeURIComponent("/pricing")}`);
        return;
      }
      const data = (await response.json().catch(() => null)) as { url?: string; error?: string } | null;
      if (response.ok && data?.url) {
        window.location.assign(data.url);
        return;
      }
      if (data?.error === "already") {
        router.push("/dashboard");
        return;
      }
      router.push(`/pricing?checkout=${data?.error === "unavailable" ? "unavailable" : "error"}`);
    } catch {
      router.push("/pricing?checkout=error");
    }
    setBusy(null);
  }

  return (
    <div className="mt-7 grid gap-3 sm:grid-cols-2">
      <button
        type="button"
        disabled={busy !== null}
        onClick={() => subscribe("monthly")}
        className={`inline-flex h-11 items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-on-accent shadow-sm hover:opacity-90 ${focusRing}`}
      >
        {busy === "monthly" ? "Opening checkout…" : "Subscribe monthly"}
      </button>
      <button
        type="button"
        disabled={busy !== null}
        onClick={() => subscribe("yearly")}
        className={`inline-flex h-11 items-center justify-center rounded-lg border border-line bg-background px-4 text-sm font-semibold text-foreground hover:bg-raised ${focusRing}`}
      >
        {busy === "yearly" ? "Opening checkout…" : "Subscribe yearly"}
      </button>
    </div>
  );
}
