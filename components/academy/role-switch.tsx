"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { academy, type AcademyRole } from "@/lib/academy/data";
import { withRole, writeAcademyRole } from "@/lib/academy/role";

const focusRing =
  "outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background";

export function RoleSwitch({ role }: { role: AcademyRole }) {
  const pathname = usePathname();

  return (
    <div role="group" aria-label="Candidate role" className="flex flex-wrap gap-2">
      {academy.roles.map((item) => {
        const current = item === role;
        return (
          <Link
            key={item}
            href={withRole(pathname, item)}
            aria-current={current ? "page" : undefined}
            onClick={() => writeAcademyRole(item)}
            className={`inline-flex h-9 items-center rounded-lg px-3 text-sm motion-safe:transition-colors ${focusRing} ${
              current ? "bg-selected font-semibold text-accent" : "bg-surface text-foreground hover:bg-hover"
            }`}
          >
            {academy.roleLabels[item]}
          </Link>
        );
      })}
    </div>
  );
}
