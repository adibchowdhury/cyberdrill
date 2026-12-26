import type { Metadata } from "next";
import { PublicHome } from "@/components/home/public-home";
import { JsonLd } from "@/components/seo/json-ld";
import { hero } from "@/lib/home-content";
import { organizationData } from "@/lib/structured-data";

export const metadata: Metadata = {
  title: {
    absolute: "HackLynx: Learn IT and cybersecurity by doing the work",
  },
  description: hero.description,
  alternates: { canonical: "/" },
};

export default function HomePage() {
  return (
    <>
      <JsonLd data={organizationData(hero.description)} />
      <PublicHome />
    </>
  );
}
