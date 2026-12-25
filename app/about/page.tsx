import { Check } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import styles from "@/components/about/about.module.css";
import { Enter } from "@/components/layout/enter";
import { aboutHero, approach, behind, founder, mission, start, why } from "@/lib/about-content";
import { EVERYTHING_FREE } from "@/lib/access-rules";
import { learningPaths } from "@/lib/path/paths";

export const metadata: Metadata = {
  title: "About",
  description: "Why HackLynx exists, who built it, and how its IT and cybersecurity training connects hands-on work to interviews and jobs.",
  alternates: { canonical: "/about" },
};

const { work, resume, interview } = mission.steps;

function Pin({ number }: { number: number }) {
  return (
    <span className={styles.pin} aria-hidden="true">
      {number}
    </span>
  );
}

export default function AboutPage() {
  return (
    <div data-theme="dark" className={styles.about}>
      <section aria-labelledby="about-title" className={styles.hero}>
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
        {/* One room for each learning path. */}
        <Enter order={1} className={styles.rooms} aria-hidden="true">
          {learningPaths.map((path) => (
            <Image key={path.slug} src={`/dashboard/room-${path.slug}.webp`} alt="" width={880} height={560} unoptimized loading="eager" />
          ))}
        </Enter>
      </section>

      <div className={styles.band}>
        <section id="mission" aria-labelledby="mission-title" className={styles.inner}>
          <Enter>
            <h2 id="mission-title">{mission.title}</h2>
            <p className={styles.statement}>{mission.statement}</p>
            <p className={styles.lead}>{mission.text}</p>
          </Enter>
          <Enter as="ol" order={1} className={styles.chain}>
            <li>
              <h3>{work.title}</h3>
              <div className={styles.solved}>
                <p>{work.ticket}</p>
                <ul>
                  {work.tasks.map((task) => (
                    <li key={task}>
                      <Check aria-hidden="true" strokeWidth={3} />
                      {task}
                    </li>
                  ))}
                </ul>
              </div>
            </li>
            <li>
              <h3>{resume.title}</h3>
              <div className={styles.resume}>
                <p>Projects</p>
                <p>{resume.line}</p>
              </div>
            </li>
            <li>
              <h3>{interview.title}</h3>
              <div className={styles.talk}>
                <p>
                  <span className="sr-only">Interviewer: </span>
                  {interview.question}
                </p>
                <p>
                  <span className="sr-only">You: </span>
                  {interview.answer}
                </p>
              </div>
            </li>
          </Enter>
          <p className={styles.note}>{mission.note}</p>
        </section>
      </div>

      <section id="founder" aria-labelledby="founder-title" className={styles.inner}>
        <Enter className={styles.founder}>
          <figure>
            <Image src={founder.photo} alt="Adib, arms crossed, standing beside a server rack" width={1402} height={1122} sizes="520px" className={styles.photo} />
            <figcaption>
              <strong>{founder.name}</strong>
              <span>{founder.role}</span>
            </figcaption>
          </figure>
          <div className={styles.bio}>
            <h2 id="founder-title">{founder.title}</h2>
            <p>{founder.intro}</p>
            {founder.bio.map((text) => (
              <p key={text}>{text}</p>
            ))}
          </div>
          <div className={styles.credentials}>
            <div>
              <h3>Education</h3>
              <ul>
                {founder.education.map((item) => (
                  <li key={item.degree}>
                    <strong>{item.field}</strong> <span>{item.degree}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3>Experience</h3>
              <p>
                <strong>{founder.experience.length}</strong> <span>{founder.experience.place}</span>
              </p>
              <ul className={styles.fields}>
                {founder.experience.fields.map((field) => (
                  <li key={field}>{field}</li>
                ))}
              </ul>
            </div>
          </div>
        </Enter>
      </section>

      <div className={styles.band}>
        <section aria-labelledby="why-title" className={`${styles.inner} ${styles.why}`}>
          <Enter>
            <h2 id="why-title">{why.title}</h2>
            <p className={styles.statement}>{why.statement}</p>
            <p className={styles.lead}>{why.text}</p>
          </Enter>
          <Enter order={1}>
            <table>
              <thead>
                <tr>
                  {why.headings.map((heading) => (
                    <th key={heading} scope="col">
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {why.pairs.map(([study, job]) => (
                  <tr key={study}>
                    <td>{study}</td>
                    <td>{job}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Enter>
        </section>
      </div>

      <section aria-labelledby="approach-title" className={styles.inner}>
        <Enter>
          <h2 id="approach-title">{approach.title}</h2>
        </Enter>
        <Enter as="ol" order={1} className={styles.approach}>
          {approach.steps.map((step, index) => (
            <li key={step.title}>
              <Pin number={index + 1} />
              <h3>{step.title}</h3>
              <p>{step.text}</p>
            </li>
          ))}
        </Enter>
      </section>

      <div className={styles.band}>
        <section aria-labelledby="behind-title" className={styles.inner}>
          <Enter>
            <h2 id="behind-title">{behind.title}</h2>
            <p className={styles.statement}>{behind.statement}</p>
          </Enter>
          <Enter order={1} className={styles.behind}>
            <div className={styles.ticket}>
              <div>
                <Pin number={1} />
                <p className={styles.quiet}>{behind.ticket.id}</p>
                <h3>{behind.ticket.title}</h3>
                <p>{behind.ticket.request}</p>
                <p className={styles.quiet}>{behind.ticket.from}</p>
              </div>
              <div>
                <Pin number={2} />
                <h4>Requirements</h4>
                <ul>
                  {behind.ticket.requirements.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
              <div>
                <Pin number={3} />
                <h4>Tasks</h4>
                <ul className={styles.tasks}>
                  {behind.ticket.tasks.map((task) => (
                    <li key={task.text} data-done={task.done}>
                      <span aria-hidden="true">{task.done ? <Check strokeWidth={3} /> : null}</span>
                      {task.text}
                      <span className="sr-only">{task.done ? " (done)" : " (not done)"}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <Pin number={4} />
                <p className={styles.review}>{behind.ticket.link}</p>
              </div>
            </div>
            <ol className={styles.rules}>
              {behind.rules.map((rule, index) => (
                <li key={rule.title}>
                  <Pin number={index + 1} />
                  <h3>{rule.title}</h3>
                  <p>{rule.text}</p>
                </li>
              ))}
            </ol>
          </Enter>
        </section>
      </div>

      <section aria-labelledby="start-title" className={styles.start}>
        <Enter>
          <h2 id="start-title">{start.title}</h2>
          <p className={styles.lead}>
            {start.text} {EVERYTHING_FREE ? start.free : null}
          </p>
          <div className={styles.actions}>
            <Link href={start.primary.href} className="btn btn-primary btn-pop">
              {start.primary.label}
            </Link>
            <Link href={start.secondary.href} className="btn btn-secondary">
              {start.secondary.label}
            </Link>
          </div>
          <p className={styles.note}>
            {start.note} Questions? <Link href={start.contact.href}>{start.contact.label}</Link>
          </p>
        </Enter>
      </section>
    </div>
  );
}
