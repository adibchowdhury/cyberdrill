"use client";

import { useState } from "react";
import { lessonFocus, lessonTitle } from "./styles";

export type MythFactCard = {
  id: string;
  statement: string;
  answer: "myth" | "fact";
  explanation: string;
};

const choiceClass = `min-h-11 flex-1 rounded-lg border border-line bg-background px-3 text-sm font-medium text-foreground hover:bg-hover ${lessonFocus}`;

export function MythFactCards({ title, cards }: { title: string; cards: MythFactCard[] }) {
  const [picks, setPicks] = useState<Record<string, "myth" | "fact">>({});

  return (
    <section aria-label={title}>
      <h2 className={lessonTitle}>{title}</h2>
      <ul className="mt-3 space-y-3">
        {cards.map((card) => {
          const pick = picks[card.id];
          const flipped = pick !== undefined;
          const correct = pick === card.answer;
          return (
            <li key={card.id} className="[perspective:800px]">
              <div
                className={`grid transition-transform duration-500 motion-reduce:transition-none [transform-style:preserve-3d] ${
                  flipped ? "[transform:rotateY(180deg)]" : ""
                }`}
              >
                <div className={`col-start-1 row-start-1 rounded-xl border border-line bg-surface p-4 [backface-visibility:hidden] ${flipped ? "pointer-events-none" : ""}`} aria-hidden={flipped}>
                  <p className="text-sm leading-6 font-medium text-foreground">{card.statement}</p>
                  <div className="mt-3 flex gap-2">
                    <button type="button" className={choiceClass} disabled={flipped} onClick={() => setPicks((current) => ({ ...current, [card.id]: "myth" }))}>
                      Myth
                    </button>
                    <button type="button" className={choiceClass} disabled={flipped} onClick={() => setPicks((current) => ({ ...current, [card.id]: "fact" }))}>
                      Fact
                    </button>
                  </div>
                </div>
                <div
                  className="col-start-1 row-start-1 rounded-xl border border-line bg-surface p-4 [backface-visibility:hidden] [transform:rotateY(180deg)]"
                  aria-hidden={!flipped}
                >
                  <p className={`text-sm font-semibold ${correct ? "text-success-text" : "text-warning-text"}`}>
                    {correct ? "Right" : "Not quite"}. This is a {card.answer}.
                  </p>
                  <p className="mt-2 text-sm leading-6 text-foreground">{card.explanation}</p>
                </div>
              </div>
              {flipped ? (
                <p className="sr-only" role="status">
                  {correct ? "Right" : "Not quite"}. This is a {card.answer}. {card.explanation}
                </p>
              ) : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
