import type { Metadata } from "next";
import { PreparedPage } from "@/components/layout/prepared-page";

export const metadata: Metadata = {
  title: "About",
  description: "This page is being prepared.",
};

export default function AboutPage() {
  return <PreparedPage title="About" description="This page is being prepared." />;
}
