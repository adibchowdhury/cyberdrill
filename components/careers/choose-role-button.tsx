"use client";

import { useRouter } from "next/navigation";
import { useJourney } from "@/components/journey/journey-provider";

export function ChooseRoleButton({ slug }: { slug: string }) {
  const { selectJob } = useJourney();
  const router = useRouter();

  return (
    <button
      type="button"
      onClick={() => {
        selectJob(slug);
        router.push("/assessment");
      }}
      className="inline-flex h-11 items-center justify-center rounded-lg bg-accent px-4 text-sm font-semibold text-on-accent shadow-sm outline-none hover:bg-accent-hover focus-visible:ring-2 focus-visible:ring-accent/40 motion-safe:transition-colors"
    >
      Choose this role
    </button>
  );
}
