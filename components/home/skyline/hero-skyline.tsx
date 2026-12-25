"use client";

import { useEffect, useRef, useState } from "react";

/**
 * The night skyline behind the home page's first screen. The page works without it: until it loads, or when the browser
 * has no 3D, the same sky is there as a plain gradient. With reduced motion it is a still picture.
 */
export function HeroSkyline() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let stop: (() => void) | undefined;
    let left = false;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    import("./scene")
      .then(({ startCity }) => {
        if (left || !canvas.current) return;
        stop = startCity(canvas.current, still, () => setReady(true));
      })
      .catch(() => undefined);
    return () => {
      left = true;
      stop?.();
    };
  }, []);

  return (
    <div className="account-sky absolute inset-0 overflow-hidden" aria-hidden="true">
      <canvas ref={canvas} className={`h-full w-full transition-opacity duration-700 motion-reduce:transition-none ${ready ? "opacity-100" : "opacity-0"}`} />
    </div>
  );
}
