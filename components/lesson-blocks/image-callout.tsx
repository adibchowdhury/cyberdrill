"use client";

import Image from "next/image";
import { useState } from "react";
import { lessonFocus, lessonTitle } from "./styles";

export type CalloutMarker = {
  id: string;
  x: number;
  y: number;
  label: string;
  note: string;
};

export function ImageCallout({
  title,
  src,
  alt,
  markers,
  placeholderTitle,
  placeholderText,
}: {
  title?: string;
  src: string;
  alt: string;
  markers: CalloutMarker[];
  placeholderTitle: string;
  placeholderText?: string;
}) {
  const [status, setStatus] = useState<"loading" | "ready" | "missing">("loading");
  const [openId, setOpenId] = useState<string | null>(null);
  const open = markers.find((marker) => marker.id === openId) ?? null;
  const ready = status === "ready";

  return (
    <section aria-label={title ?? alt}>
      {title ? <h2 className={lessonTitle}>{title}</h2> : null}
      <div className={`${title ? "mt-3" : ""} overflow-hidden rounded-xl border border-line bg-surface`}>
        <div className="relative">
          {ready ? null : (
            <div className="flex aspect-video flex-col items-center justify-center px-6 text-center">
              <p className="text-sm font-medium text-foreground">{placeholderTitle}</p>
              {placeholderText ? <p className="mt-2 max-w-md text-sm leading-6 text-muted">{placeholderText}</p> : null}
            </div>
          )}
          <Image
            src={src}
            alt={ready ? alt : ""}
            width={1280}
            height={720}
            unoptimized
            className={ready ? "block h-auto w-full" : "absolute h-px w-px overflow-hidden"}
            onLoad={() => setStatus("ready")}
            onError={() => setStatus("missing")}
          />
          <div className="absolute inset-0">
            {markers.map((marker, index) => {
              const expanded = openId === marker.id;
              return (
                <button
                  key={marker.id}
                  type="button"
                  className={`absolute flex size-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-background bg-accent text-sm font-semibold text-on-accent ${lessonFocus}`}
                  style={{ left: `${marker.x}%`, top: `${marker.y}%` }}
                  aria-expanded={expanded}
                  aria-controls={`${marker.id}-note`}
                  onClick={() => setOpenId(expanded ? null : marker.id)}
                >
                  {index + 1}
                  <span className="sr-only">{marker.label}</span>
                </button>
              );
            })}
          </div>
        </div>
        {open ? (
          <p id={`${open.id}-note`} className="border-t border-line px-4 py-3 text-sm leading-6 text-foreground" role="status">
            {open.note}
          </p>
        ) : null}
      </div>
    </section>
  );
}
