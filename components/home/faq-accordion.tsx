"use client";

import { ChevronDown } from "lucide-react";
import { useRef, useState } from "react";
import { faq } from "@/lib/home-content";

export function FaqAccordion() {
  const [open, setOpen] = useState<number | null>(0);
  const buttons = useRef<Array<HTMLButtonElement | null>>([]);

  function moveFocus(index: number, key: string) {
    const last = faq.length - 1;
    let next = index;
    if (key === "ArrowDown") next = Math.min(last, index + 1);
    else if (key === "ArrowUp") next = Math.max(0, index - 1);
    else if (key === "Home") next = 0;
    else if (key === "End") next = last;
    else return;
    buttons.current[next]?.focus();
  }

  return (
    <div className="mx-auto mt-10 max-w-3xl space-y-3">
      {faq.map((item, index) => {
        const expanded = open === index;
        const buttonId = `faq-question-${index}`;
        const panelId = `faq-answer-${index}`;
        return (
          <div key={item.question} className="rounded-xl border border-line bg-surface">
            <h3>
              <button
                ref={(node) => {
                  buttons.current[index] = node;
                }}
                id={buttonId}
                type="button"
                className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-base font-semibold text-foreground outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
                aria-expanded={expanded}
                aria-controls={panelId}
                onClick={() => setOpen(expanded ? null : index)}
                onKeyDown={(event) => {
                  if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
                    event.preventDefault();
                    moveFocus(index, event.key);
                  }
                }}
              >
                <span>{item.question}</span>
                <ChevronDown
                  className={`h-5 w-5 shrink-0 motion-safe:transition-transform ${expanded ? "rotate-180" : ""}`}
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </button>
            </h3>
            <div
              id={panelId}
              role="region"
              aria-labelledby={buttonId}
              hidden={!expanded}
              className="px-5 pb-4 text-sm leading-6 text-muted"
            >
              {item.answer}
            </div>
          </div>
        );
      })}
    </div>
  );
}
