import type { Metadata } from "next";
import { Suspense } from "react";
import { PasswordUpdatedNotice } from "@/components/home/password-updated-notice";
import { PublicHome } from "@/components/home/public-home";
import { hero } from "@/lib/home-content";

export const metadata: Metadata = {
  title: { absolute: "CyberDrill" },
  description: hero.description,
};

export default function HomePage() {
  return (
    <>
      <Suspense fallback={null}>
        <PasswordUpdatedNotice />
      </Suspense>
      <PublicHome />
    </>
  );
}
