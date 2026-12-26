import { EVERYTHING_FREE } from "@/lib/access-rules";

const pricing = EVERYTHING_FREE ? [] : [{ href: "/pricing", label: "Pricing" }];

/** The top menu for signed-out visitors, on desktop and in the mobile menu. */
export const publicNav = [
  { href: "/path", label: "Learning paths" },
  { href: "/projects", label: "Projects" },
  { href: "/interview-academy", label: "Interview Academy" },
  { href: "/blog", label: "Blog" },
  { href: "/about", label: "About" },
  ...pricing,
];

/** The top menu for signed-in learners. */
export const learnerNav = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/path", label: "Learning paths" },
  { href: "/projects", label: "Projects" },
  { href: "/interview-academy", label: "Interview Academy" },
  { href: "/blog", label: "Blog" },
  ...pricing,
];

export function isCurrent(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}
