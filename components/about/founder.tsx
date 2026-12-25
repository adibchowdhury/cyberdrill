import Image from "next/image";
import { Mascot } from "@/components/brand/mascot";
import { Enter } from "@/components/layout/enter";
import { founder } from "@/lib/about-content";
import styles from "./about.module.css";

export function Founder() {
  return (
    <section id="founder" aria-labelledby="founder-title" className={styles.band}>
      <div className={`${styles.inner} ${styles.founder}`}>
        <Enter className={styles.card}>
          <div className={styles.photo}>
            {founder.photo ? (
              <Image src={founder.photo} alt={`${founder.name}, founder of HackLynx`} fill sizes="(max-width: 900px) 100vw, 420px" />
            ) : (
              <Mascot size={168} />
            )}
          </div>
          <p className={styles.name}>{founder.name}</p>
          <p className={styles.role}>{founder.role}</p>
          <ul aria-label="CompTIA certifications" className={styles.badges}>
            {founder.certifications.map((item) => (
              <li key={item.name}>
                {item.badge ? (
                  <Image src={item.badge} alt={`CompTIA ${item.name}`} width={112} height={112} />
                ) : (
                  <span className={styles.plate}>
                    <span>CompTIA</span>
                    <strong>{item.name}</strong>
                  </span>
                )}
              </li>
            ))}
          </ul>
        </Enter>
        <Enter order={1} className={styles.bio}>
          <h2 id="founder-title">{founder.title}</h2>
          {founder.bio.map((text) => (
            <p key={text}>{text}</p>
          ))}
        </Enter>
      </div>
    </section>
  );
}
