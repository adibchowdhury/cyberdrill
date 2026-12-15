import type { Metadata } from "next";
import { PreparedPage } from "@/components/layout/prepared-page";

const notice =
  "This page is being prepared. CyberDrill is in early development, and the full document will be published before public launch.";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: notice,
  alternates: { canonical: "/terms" },
  robots: { index: false, follow: false },
};

export default function TermsPage() {
  return <PreparedPage title="Terms of Service" description={notice} />;
}