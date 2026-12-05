export function isCurrent(pathname: string, href: string) {
  if (href === "/careers") return pathname === "/careers" || pathname.startsWith("/careers/");
  return pathname === href || pathname.startsWith(`${href}/`);
}
