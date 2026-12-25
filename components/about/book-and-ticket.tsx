"use client";

import { useState } from "react";
import { gapTopics } from "@/lib/about-content";
import styles from "./about.module.css";

/** The same topic twice: as a page in a textbook, and as the ticket it turns into at work. */
export function BookAndTicket() {
  const [topicId, setTopicId] = useState(gapTopics[0].id);
  const shown = gapTopics.find((topic) => topic.id === topicId) ?? gapTopics[0];

  return (
    <div>
      <div role="group" aria-label="Choose a topic" className={styles.topics}>
        {gapTopics.map((topic) => (
          <button key={topic.id} type="button" aria-pressed={topic.id === shown.id} onClick={() => setTopicId(topic.id)}>
            {topic.label}
          </button>
        ))}
      </div>

      {/* Every topic is laid out in the same place, so the page keeps its height when another one is chosen. */}
      <div className={styles.stack} aria-live="polite">
        {gapTopics.map((topic) => (
          <div key={topic.id} className={styles.pair} data-shown={topic.id === shown.id} inert={topic.id !== shown.id}>
            <section aria-label="In the book" className={styles.book}>
              <h3>{topic.book.chapter}</h3>
              {topic.book.text.map((text) => (
                <p key={text}>{text}</p>
              ))}
              <p className={styles.remember}>{topic.book.remember}</p>
            </section>

            <section aria-label="On the job" className={styles.job}>
              <div className={styles.ticket}>
                <p className={styles.ticketId}>{topic.ticket.id}</p>
                <h3>{topic.ticket.title}</h3>
                <p>{topic.ticket.request}</p>
                <p className={styles.from}>{topic.ticket.from}</p>
              </div>
              <div className={styles.window}>
                <p className={styles.windowBar}>{topic.evidence.title}</p>
                <pre tabIndex={0} aria-label={`${topic.evidence.title} output`}>
                  {topic.evidence.lines.map((line, index) => (
                    <span key={index} data-kind={line.kind}>
                      {line.text}
                    </span>
                  ))}
                </pre>
              </div>
              <p className={styles.questions}>{topic.questions}</p>
            </section>
          </div>
        ))}
      </div>
    </div>
  );
}
