import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import styles from "@/components/about/about.module.css";
import { BookAndTicket } from "@/components/about/book-and-ticket";
import { Enter } from "@/components/layout/enter";
import { aboutCta, credentials, expect, founder, mission } from "@/lib/about-content";
import { EVERYTHING_FREE } from "@/lib/access-rules";

export const metadata: Metadata = {
  title: "About",
  description: "Meet Adib, the cybersecurity professional who founded HackLynx, and see the mission behind it.",
  alternates: { canonical: "/about" },
};

const items: { title: string; text: string; link?: { label: string; href: string } }[] = [...(EVERYTHING_FREE ? [expect.free] : []), ...expect.items];

export default function AboutPage() {
  return (
    <div data-theme="dark" className={styles.about}>
      <section aria-labelledby="about-title" className={styles.hero}>
        <Enter className={styles.heroText}>
          <h1 id="about-title">{founder.title}</h1>
          <p>{founder.intro}</p>
          <div className={styles.actions}>
            <a href="#credentials" className="btn btn-primary">
              See my credentials
            </a>
            <a href="#mission" className="btn btn-secondary">
              Read the mission
            </a>
          </div>
        </Enter>
        <Enter as="figure" order={1}>
          <Image
            src={founder.photo}
            alt="Adib, arms crossed, standing beside a server rack"
            width={1402}
            height={1122}
            sizes="(max-width: 1000px) 100vw, 55vw"
            loading="eager"
            fetchPriority="high"
            className={styles.photo}
          />
          <figcaption className={styles.caption}>
            <div>
              <p className={styles.name}>{founder.name}</p>
              <p className={styles.role}>{founder.role}</p>
            </div>
            <ul aria-label="Certifications" className={styles.held}>
              {credentials.certifications.map((item) => (
                <li key={item.name}>
                  <span>CompTIA</span> {item.name}
                </li>
              ))}
            </ul>
          </figcaption>
        </Enter>
      </section>

      <div className={styles.band}>
        <div className={`${styles.inner} ${styles.story}`}>
          <section aria-labelledby="story-title">
            <Enter className={styles.bio}>
              <h2 id="story-title">My story</h2>
              {founder.bio.map((text) => (
                <p key={text}>{text}</p>
              ))}
            </Enter>
          </section>

          <section id="credentials" aria-labelledby="credentials-title">
            <Enter order={1} className={styles.record}>
              <h2 id="credentials-title">{credentials.title}</h2>
              <h3>Certifications</h3>
              <ul className={styles.certs}>
                {credentials.certifications.map((item) => (
                  <li key={item.name}>
                    <div>
                      <span>CompTIA</span> <strong>{item.name}</strong>
                    </div>
                    <p>{item.covers}</p>
                  </li>
                ))}
              </ul>
              <h3>Education</h3>
              <ul className={styles.degrees}>
                {credentials.education.map((item) => (
                  <li key={item.degree}>
                    <strong>{item.field}</strong> <span>{item.degree}</span>
                  </li>
                ))}
              </ul>
              <h3>Experience</h3>
              <ul className={styles.fields}>
                {credentials.experience.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </Enter>
          </section>
        </div>
      </div>

      <section id="mission" aria-labelledby="mission-title" className={styles.inner}>
        <Enter>
          <h2 id="mission-title">
            {mission.title[0]} <span>{mission.title[1]}</span>
          </h2>
          <p className={styles.lead}>{mission.description}</p>
        </Enter>
        <Enter order={1}>
          <BookAndTicket />
        </Enter>
        <p className={styles.note}>{mission.note}</p>
      </section>

      <div className={styles.band}>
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
      </div>

      <section aria-labelledby="about-cta" className={styles.cta}>
        <h2 id="about-cta">{aboutCta.title}</h2>
        <Link href={aboutCta.action.href} className="btn btn-primary btn-pop">
          {aboutCta.action.label}
        </Link>
      </section>
    </div>
  );
}
