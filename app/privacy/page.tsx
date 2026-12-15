import type { Metadata } from "next";
import { PreparedPage } from "@/components/layout/prepared-page";

const notice =
  "This page is being prepared. CyberDrill is in early development, and the full document will be published before public launch.";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: notice,
  alternates: { canonical: "/privacy" },
  robots: { index: false, follow: false },
};

export default function PrivacyPage() {
  return <PreparedPage title="Privacy Policy" description={notice} />;
}
