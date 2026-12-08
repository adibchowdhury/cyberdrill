"use client";

import { useState } from "react";
import { lessonButton, lessonFocus, lessonTitle } from "./styles";

export type QuickChoice = { id: string; text: string };

export type QuickQuestion = {
  id: string;
  prompt: string;
  choices: QuickChoice[];
  correctId: string;
  explanation: string;
};

export function QuickCheck({ title, questions }: { title: string; questions: QuickQuestion[] }) {
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const finished = index >= questions.length;
  const correctCount = questions.filter((question) => answers[question.id] === question.correctId).length;

  function reset() {
    setIndex(0);
    setAnswers({});
  }

  if (finished) {
    return (
      <section className="rounded-xl border border-line bg-surface p-4 min-[760px]:p-5" aria-label={title}>
        <h2 className={lessonTitle}>{title}</h2>
        <p className="mt-3 text-sm leading-6 text-foreground" role="status">
          {correctCount} of {questions.length} correct.
        </p>
        <button type="button" className={`${lessonButton} mt-4`} onClick={reset}>
          Try again
        </button>
      </section>
    );
  }

  const question = questions[index];
  if (!question) return null;
  const chosen = answers[question.id];
  const answered = chosen !== undefined;

  return (
    <section className="rounded-xl border border-line bg-surface p-4 min-[760px]:p-5" aria-label={title}>
      <h2 className={lessonTitle}>{title}</h2>
      <p className="mt-1 text-xs font-medium text-muted">
        Question {index + 1} of {questions.length}
      </p>
      <p className="mt-3 text-sm leading-6 font-medium text-foreground" id={`${question.id}-prompt`}>
        {question.prompt}
      </p>
      <div className="mt-3 space-y-2" role="radiogroup" aria-labelledby={`${question.id}-prompt`}>
        {question.choices.map((choice) => {
          const selected = chosen === choice.id;
          const isCorrect = choice.id === question.correctId;
          let tone = "border-line bg-background hover:bg-hover";
          if (answered && selected && isCorrect) tone = "border-success bg-complete";
          if (answered && selected && !isCorrect) tone = "border-warning bg-surface";
          if (answered && !selected && isCorrect) tone = "border-success bg-complete";
          return (
            <button
              key={choice.id}
              type="button"
              role="radio"
              aria-checked={selected}
              disabled={answered}
              onClick={() => setAnswers((current) => ({ ...current, [question.id]: choice.id }))}
              className={`flex min-h-11 w-full items-center rounded-lg border px-3 py-2 text-left text-sm text-foreground disabled:cursor-default ${lessonFocus} ${tone}`}
            >
              {choice.text}
            </button>
          );
        })}
      </div>
      {answered ? (
        <p className="mt-3 text-sm leading-6 text-foreground" role="status">
          <span className={`font-semibold ${chosen === question.correctId ? "text-success-text" : "text-warning-text"}`}>
            {chosen === question.correctId ? "Right. " : "Not quite. "}
          </span>
          {question.explanation}
        </p>
      ) : null}
      <button type="button" className={`${lessonButton} mt-4`} disabled={!answered} onClick={() => setIndex((current) => current + 1)}>
        {index === questions.length - 1 ? "See result" : "Next question"}
      </button>
    </section>
  );
}
