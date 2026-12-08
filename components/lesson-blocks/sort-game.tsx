"use client";

import { useState } from "react";
import { lessonButton, lessonFocus, lessonTitle } from "./styles";

export type SortBucket = { id: string; label: string };

export type SortCard = {
  id: string;
  text: string;
  bucketId: string;
  explanation: string;
};

type Placement = { bucketId: string; correct: boolean };

export function SortGame({
  title,
  instructions,
  buckets,
  cards,
}: {
  title: string;
  instructions: string;
  buckets: SortBucket[];
  cards: SortCard[];
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [placed, setPlaced] = useState<Record<string, Placement>>({});
  const [feedback, setFeedback] = useState<{ correct: boolean; explanation: string } | null>(null);
  const [dropTarget, setDropTarget] = useState<string | null>(null);

  const placedCount = Object.keys(placed).length;
  const done = placedCount === cards.length && cards.length > 0;
  const correctCount = Object.values(placed).filter((entry) => entry.correct).length;

  function place(cardId: string, bucketId: string) {
    if (placed[cardId]) return;
    const card = cards.find((entry) => entry.id === cardId);
    if (!card) return;
    const correct = card.bucketId === bucketId;
    setPlaced((current) => ({ ...current, [cardId]: { bucketId, correct } }));
    setFeedback({ correct, explanation: card.explanation });
    setSelectedId(null);
    setDropTarget(null);
  }

  function reset() {
    setSelectedId(null);
    setPlaced({});
    setFeedback(null);
    setDropTarget(null);
  }

  const remaining = cards.filter((card) => !placed[card.id]);

  return (
    <section className="rounded-xl border border-line bg-surface p-4 min-[760px]:p-5" aria-label={title}>
      <h2 className={lessonTitle}>{title}</h2>
      <p className="mt-2 text-sm leading-6 text-muted">{instructions}</p>
      {remaining.length > 0 ? (
        <ul className="mt-4 space-y-2">
          {remaining.map((card) => {
            const selected = selectedId === card.id;
            return (
              <li key={card.id}>
                <button
                  type="button"
                  draggable
                  aria-pressed={selected}
                  onClick={() => setSelectedId(card.id)}
                  onDragStart={(event) => {
                    event.dataTransfer.setData("text/plain", card.id);
                    event.dataTransfer.effectAllowed = "move";
                    setSelectedId(card.id);
                  }}
                  className={`w-full rounded-lg border px-3 py-3 text-left text-sm text-foreground ${lessonFocus} ${
                    selected ? "border-accent bg-selected" : "border-line bg-background hover:bg-hover"
                  }`}
                >
                  {card.text}
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
      <div className="mt-4 grid gap-3 min-[760px]:grid-cols-2">
        {buckets.map((bucket) => {
          const holding = cards.filter((card) => placed[card.id]?.bucketId === bucket.id);
          return (
            <div
              key={bucket.id}
              onDragOver={(event) => {
                event.preventDefault();
                setDropTarget(bucket.id);
              }}
              onDragLeave={() => setDropTarget((current) => (current === bucket.id ? null : current))}
              onDrop={(event) => {
                event.preventDefault();
                const cardId = event.dataTransfer.getData("text/plain") || selectedId;
                if (cardId) place(cardId, bucket.id);
              }}
              role="button"
              tabIndex={0}
              aria-label={`Place selected card in ${bucket.label}`}
              onClick={() => {
                if (selectedId) place(selectedId, bucket.id);
              }}
              onKeyDown={(event) => {
                if (event.key !== "Enter" && event.key !== " ") return;
                event.preventDefault();
                if (selectedId) place(selectedId, bucket.id);
              }}
              className={`min-h-28 rounded-xl border border-dashed px-3 py-3 ${lessonFocus} ${dropTarget === bucket.id ? "border-accent bg-selected" : "border-line bg-background"}`}
            >
              <h3 className="text-sm font-semibold text-foreground">{bucket.label}</h3>
              <ul className="mt-2 space-y-2">
                {holding.map((card) => {
                  const result = placed[card.id];
                  return (
                    <li key={card.id} className="rounded-lg border border-line bg-surface px-3 py-2 text-sm text-foreground">
                      <p>{card.text}</p>
                      <p className={`mt-1 text-xs font-medium ${result?.correct ? "text-success-text" : "text-warning-text"}`}>
                        {result?.correct ? "Right" : "Not quite"}
                      </p>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </div>
      {feedback ? (
        <p className="mt-4 text-sm leading-6 text-foreground" role="status">
          <span className={`font-semibold ${feedback.correct ? "text-success-text" : "text-warning-text"}`}>
            {feedback.correct ? "Right. " : "Not quite. "}
          </span>
          {feedback.explanation}
        </p>
      ) : null}
      {done ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
          <p className="text-sm font-medium text-foreground">
            {correctCount} of {cards.length} correct.
          </p>
          <button type="button" className={lessonButton} onClick={reset}>
            Try again
          </button>
        </div>
      ) : null}
    </section>
  );
}
