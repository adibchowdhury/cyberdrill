"use client";

import { useEffect, useRef, useState } from "react";

/**
 * The data center behind the home page's first screen. The page works without it: until it loads, or when the browser
 * has no 3D, the same dark blue is there as a plain gradient. With reduced motion it is a still picture.
 */
export function HeroAisle() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let stop: (() => void) | undefined;
    let left = false;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    import("./scene")
      .then(({ startAisle }) => {
        if (left || !canvas.current) return;
        stop = startAisle(canvas.current, still, () => setReady(true));
      })
      .catch(() => undefined);
    return () => {
      left = true;
      stop?.();
    };
  }, []);

  return (
    <div className="home-hero-room absolute inset-0 overflow-hidden" aria-hidden="true">
      <canvas ref={canvas} className={`h-full w-full transition-opacity duration-700 motion-reduce:transition-none ${ready ? "opacity-100" : "opacity-0"}`} />
    </div>
  );
}
