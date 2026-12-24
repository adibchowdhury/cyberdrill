import Link from "next/link";
import { Mascot } from "@/components/brand/mascot";
import { Enter } from "@/components/layout/enter";

export default function NotFound() {
  return (
    <Enter className="max-w-lg py-16">
      <Mascot mood="puzzled" size={96} className="mb-6" />
      <p className="font-mono text-[11px] tracking-[0.16em] text-cyan-text uppercase">404</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">Page not found</h1>
      <p className="mt-3 text-sm leading-6 text-muted">That page is not part of HackLynx.</p>
      <Link
        href="/"
        className="mt-6 inline-flex text-sm font-medium text-accent outline-none hover:text-accent-hover focus-visible:ring-2 focus-visible:ring-accent"
      >
        Back to home
      </Link>
    </Enter>
  );
}
