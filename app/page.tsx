import type { Metadata } from "next";
import { PublicHome } from "@/components/home/public-home";
import { hero } from "@/lib/home-content";

export const metadata: Metadata = {
  title: { absolute: "CyberDrill" },
  description: hero.description,
  alternates: { canonical: "/" },
};

export default function HomePage() {
  return <PublicHome />;
}
