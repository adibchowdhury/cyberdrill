"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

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
        className="btn btn-primary inline-flex h-11 items-center justify-center rounded-lg px-4 text-sm font-semibold"
      >
        {busy === "monthly" ? "Opening checkout…" : "Subscribe monthly"}
      </button>
      <button
        type="button"
        disabled={busy !== null}
        onClick={() => subscribe("yearly")}
        className="btn btn-secondary inline-flex h-11 items-center justify-center rounded-lg px-4 text-sm font-semibold"
      >
        {busy === "yearly" ? "Opening checkout…" : "Subscribe yearly"}
      </button>
    </div>
  );
}
