import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { HqShell } from "@/components/hq/hq-shell";
import { isHqOwner } from "@/lib/hq/owner";

export const metadata: Metadata = {
  title: "Agent HQ",
  robots: { index: false, follow: false, nocache: true },
};

/** The owner's Agent HQ. Anyone else, signed in or not, gets the normal "not found" page. */
export default async function HqPage() {
  if (!(await isHqOwner())) notFound();
  return <HqShell />;
}
