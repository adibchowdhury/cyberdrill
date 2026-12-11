import { Suspense, type ReactNode } from "react";
import { AcademyRoleSync } from "@/components/academy/role-sync";

export default function InterviewAcademyLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <Suspense fallback={null}>
        <AcademyRoleSync />
      </Suspense>
      {children}
    </>
  );
}
