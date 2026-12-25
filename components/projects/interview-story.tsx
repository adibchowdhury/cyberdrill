"use client";

import { useState } from "react";
import { stories } from "@/lib/projects/landing";

/** One project, and what it turns into: a line on a resume, and an answer in an interview. */
export function InterviewStory() {
  const [open, setOpen] = useState(0);
  const story = stories[open];
  return (
    <div>
      <div className="pstory-tabs" role="group" aria-label="Choose a project">
        {stories.map((item, index) => (
          <button key={item.sample} type="button" aria-pressed={index === open} onClick={() => setOpen(index)}>
            {item.tab}
          </button>
        ))}
      </div>

      <div className="pstory-resume">
        <h3>On your resume</h3>
        <p>{story.resume}</p>
      </div>

      <div className="pstory-talk">
        <h3>In the interview</h3>
        <blockquote>{story.question}</blockquote>
        <div className="pstory-heads" aria-hidden="true">
          <span>What happened in the project</span>
          <span>What you can say</span>
        </div>
        <ol>
          {story.answer.map((step) => (
            <li key={step.part}>
              <p className={step.code ? "pstory-from pstory-code" : "pstory-from"}>{step.from}</p>
              <div className="pstory-say">
                <strong>{step.part}</strong>
                <p>{step.say}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
