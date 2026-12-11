import type { Metadata } from "next";
import { PathOverview } from "@/components/path/path-overview";

export const metadata: Metadata = {
  title: "Learning paths",
  description: "Choose your direction. Build the skills. Advance your career.",
};

export default function PathPage() {
  return <PathOverview />;
}
