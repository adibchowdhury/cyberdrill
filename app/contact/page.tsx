import type { Metadata } from "next";
import { PreparedPage } from "@/components/layout/prepared-page";

export const metadata: Metadata = {
  title: "Contact",
  description: "This page is being prepared.",
  alternates: { canonical: "/contact" },
};

export default function ContactPage() {
  return <PreparedPage title="Contact" description="This page is being prepared." />;
}
