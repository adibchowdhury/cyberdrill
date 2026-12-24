import Image from "next/image";
import Link from "next/link";
import { brandLogo } from "@/lib/brand";

export function BrandLink({ href }: { href: string }) {
  return (
    <Link
      href={href}
      className="inline-flex shrink-0 items-center rounded-md outline-none focus-visible:ring-2 focus-visible:ring-accent"
    >
      <Image
        src={brandLogo.headerOnDark}
        alt="HackLynx"
        width={brandLogo.width}
        height={brandLogo.height}
        priority
        unoptimized
        className="on-dark h-8 w-auto"
      />
      <Image src={brandLogo.headerOnLight} alt="HackLynx" width={brandLogo.width} height={brandLogo.height} loading="lazy" unoptimized className="on-light h-8 w-auto" />
    </Link>
  );
}
