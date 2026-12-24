"use client";

import { useEffect } from "react";
import { visualRegistry } from "@/components/visuals/registry";

const warned = new Set<string>();

export function VisualBlock({ id }: { id: string }) {
  const Visual = visualRegistry[id];

  useEffect(() => {
    if (Visual || process.env.NODE_ENV === "production" || warned.has(id)) return;
    warned.add(id);
    console.warn(`Missing visual: ${id}`);
  }, [Visual, id]);

  if (Visual)
    return (
      // The diagrams are drawn for a dark screen, so they keep one in light mode.
      <div data-theme="dark" className="lesson-visual">
        <Visual />
      </div>
    );
  if (process.env.NODE_ENV === "production") return null;
  return (
    <div className="mt-6 rounded-xl border border-dashed border-muted px-4 py-3 text-[13px] text-muted">
      Missing visual: {id}
    </div>
  );
}
