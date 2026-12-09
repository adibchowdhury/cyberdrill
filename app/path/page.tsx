import type { Metadata } from "next";
import { PathOverview } from "@/components/path/path-overview";

export const metadata: Metadata = {
  title: "Learning paths",
  description: "Choose a path and learn the skills employers expect, one module at a time.",
};

export default function PathPage() {
  return <PathOverview />;
}
