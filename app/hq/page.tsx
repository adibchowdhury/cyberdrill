import type { Metadata } from "next";
import { HqShell } from "@/components/hq/hq-shell";

export const metadata: Metadata = {
  title: "Agent HQ",
  robots: { index: false, follow: false, nocache: true },
};

export default function HqPage() {
  return <HqShell />;
}
