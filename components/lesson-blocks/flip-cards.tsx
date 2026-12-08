"use client";

import { useState } from "react";
import { lessonFocus, lessonTitle } from "./styles";

export type FlipCard = { id: string; term: string; definition: string };

export function FlipCards({ title, cards }: { title: string; cards: FlipCard[] }) {
  const [flipped, setFlipped] = useState<Record<string, boolean>>({});

  return (
    <section aria-label={title}>
      <h2 className={lessonTitle}>{title}</h2>
      <ul className="mt-3 grid gap-3 min-[640px]:grid-cols-2">
        {cards.map((card) => {
          const open = Boolean(flipped[card.id]);
          return (
            <li key={card.id} className="[perspective:800px]">
              <button
                type="button"
                className={`w-full rounded-xl text-left ${lessonFocus}`}
                aria-pressed={open}
                aria-label={open ? `${card.term}. ${card.definition}. Hide definition` : `${card.term}. Show definition`}
                onClick={() => setFlipped((current) => ({ ...current, [card.id]: !current[card.id] }))}
              >
                <span className={`grid min-h-32 transition-transform duration-500 motion-reduce:transition-none [transform-style:preserve-3d] ${open ? "[transform:rotateY(180deg)]" : ""}`}>
                  <span aria-hidden={open} className="col-start-1 row-start-1 flex items-center rounded-xl border border-line bg-surface px-4 py-4 text-sm font-semibold text-foreground [backface-visibility:hidden]">
                    {card.term}
                  </span>
                  <span aria-hidden={!open} className="col-start-1 row-start-1 flex items-center rounded-xl border border-accent bg-selected px-4 py-4 text-sm leading-6 text-foreground [backface-visibility:hidden] [transform:rotateY(180deg)]">
                    {card.definition}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
