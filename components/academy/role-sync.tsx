"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { defaultAcademyRole, isAcademyRole, readAcademyRole, withRole, writeAcademyRole } from "@/lib/academy/role";

export function AcademyRoleSync() {
  const pathname = usePathname();
  const router = useRouter();
  const param = useSearchParams().get("role");

  useEffect(() => {
    if (isAcademyRole(param)) {
      writeAcademyRole(param);
      return;
    }
    const stored = readAcademyRole();
    if (stored !== defaultAcademyRole) router.replace(withRole(pathname, stored));
  }, [param, pathname, router]);

  return null;
}
