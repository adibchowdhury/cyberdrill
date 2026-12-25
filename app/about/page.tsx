import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import styles from "@/components/about/about.module.css";
import { BookAndTicket } from "@/components/about/book-and-ticket";
import { Founder } from "@/components/about/founder";
import { Enter } from "@/components/layout/enter";
import { aboutCta, aboutHero, expect, gap } from "@/lib/about-content";
import { EVERYTHING_FREE } from "@/lib/access-rules";

export const metadata: Metadata = {
  title: "About",
  description: "Why HackLynx exists, who is behind it, and what to expect from its IT and cybersecurity lessons and projects.",
  alternates: { canonical: "/about" },
};

const items: { title: string; text: string; link?: { label: string; href: string } }[] = [...(EVERYTHING_FREE ? [expect.free] : []), ...expect.items];

export default function AboutPage() {
  return (
    <div data-theme="dark" className={styles.about}>
      <section aria-labelledby="about-title" className={`under-bar ${styles.hero}`}>
        <Image src="/path/office-cybersecurity.webp" alt="" width={2000} height={800} unoptimized loading="eager" fetchPriority="high" className={styles.office} />
        <Enter className={styles.heroText}>
          <h1 id="about-title">
            {aboutHero.title[0]} <span>{aboutHero.title[1]}</span>
          </h1>
          <p>{aboutHero.description}</p>
          <div className={styles.actions}>
            <Link href={aboutHero.primary.href} className="btn btn-primary">
              {aboutHero.primary.label}
            </Link>
            <a href={aboutHero.secondary.href} className="btn btn-secondary">
              {aboutHero.secondary.label}
            </a>
          </div>
        </Enter>
      </section>

      <section aria-labelledby="gap-title" className={styles.inner}>
        <Enter>
          <h2 id="gap-title">
            {gap.title[0]} <span>{gap.title[1]}</span>
          </h2>
          <p className={styles.lead}>{gap.description}</p>
        </Enter>
        <Enter order={1}>
          <BookAndTicket />
        </Enter>
        <p className={styles.note}>{gap.note}</p>
      </section>

      <Founder />

      <section aria-labelledby="expect-heading" className={`${styles.inner} ${styles.expect}`}>
        <Enter>
          <h2 id="expect-heading">{expect.title}</h2>
        </Enter>
        <Enter order={1}>
          <dl>
            {items.map((item) => (
              <div key={item.title}>
                <dt>{item.title}</dt>
                <dd>
                  {item.text}
                  {item.link ? (
                    <>
                      {" "}
                      <Link href={item.link.href}>{item.link.label}</Link>
                    </>
                  ) : null}
                </dd>
              </div>
            ))}
          </dl>
        </Enter>
      </section>

      <section aria-labelledby="about-cta" className={styles.cta}>
        <h2 id="about-cta">{aboutCta.title}</h2>
        <Link href={aboutCta.action.href} className="btn btn-primary btn-pop">
          {aboutCta.action.label}
        </Link>
      </section>
    </div>
  );
}
