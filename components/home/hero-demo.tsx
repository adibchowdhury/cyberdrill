"use client";

import dynamic from "next/dynamic";
import { Pause, Play } from "lucide-react";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";

const LiveDemo = dynamic(() => import("@/components/sim/sim-demo").then((mod) => mod.SimDemo), {
  ssr: false,
  loading: () => null,
});

export function HeroDemo() {
  const sceneRef = useRef<HTMLDivElement>(null);
  const slotRef = useRef<HTMLDivElement>(null);
  const [allowLive, setAllowLive] = useState(false);
  const [inView, setInView] = useState(false);
  const [tabVisible, setTabVisible] = useState(true);
  const [mounted, setMounted] = useState(false);
  const [ready, setReady] = useState(false);
  const [userPaused, setUserPaused] = useState(false);
  const [scale, setScale] = useState(0);

  useEffect(() => {
    const narrow = window.matchMedia("(max-width: 639px)");
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => {
      const next = !narrow.matches && !motion.matches;
      setAllowLive(next);
      if (!next) {
        setMounted(false);
        setReady(false);
      }
    };
    narrow.addEventListener("change", sync);
    motion.addEventListener("change", sync);
    const frame = window.requestAnimationFrame(sync);
    return () => {
      window.cancelAnimationFrame(frame);
      narrow.removeEventListener("change", sync);
      motion.removeEventListener("change", sync);
    };
  }, []);

  useEffect(() => {
    const sync = () => setTabVisible(document.visibilityState === "visible");
    document.addEventListener("visibilitychange", sync);
    const frame = window.requestAnimationFrame(sync);
    return () => {
      window.cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);

  useEffect(() => {
    const node = sceneRef.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        setInView(entry.isIntersecting);
        if (entry.isIntersecting) setMounted(true);
      },
      { threshold: 0.25 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const node = slotRef.current;
    if (!node) return;
    const measure = () => setScale(node.clientWidth / 1280);
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    const frame = window.requestAnimationFrame(measure);
    return () => {
      window.cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, []);

  const showLive = allowLive && mounted && scale > 0;

  return (
    <figure className="home-hero-figure">
      <div ref={sceneRef} className="home-hero-screen">
        <div ref={slotRef} className="relative aspect-[1280/800] overflow-hidden">
          <Image
            src="/images/sim-demo-poster.png"
            alt=""
            width={1280}
            height={800}
            priority
            fetchPriority="high"
            unoptimized
            className={`absolute inset-0 h-full w-full object-fill transition-opacity duration-500 ${showLive && ready ? "opacity-0" : "opacity-100"}`}
          />
          {showLive ? (
            <div
              className={`absolute top-0 left-0 origin-top-left transition-opacity duration-500 ${ready ? "opacity-100" : "opacity-0"}`}
              style={{ width: 1280, height: 800, transform: `scale(${scale})` }}
            >
              <LiveDemo playing={inView && tabVisible && !userPaused} onReady={() => setReady(true)} />
            </div>
          ) : null}
        </div>
      </div>
      {showLive ? (
        <button type="button" onClick={() => setUserPaused((value) => !value)} className="home-hero-pause">
          {userPaused ? <Play className="h-3.5 w-3.5" aria-hidden="true" /> : <Pause className="h-3.5 w-3.5" aria-hidden="true" />}
          {userPaused ? "Play demo" : "Pause demo"}
        </button>
      ) : null}
      <p className="sr-only">Demo: a Windows Server is configured with PowerShell while the project&apos;s five tasks are checked off.</p>
    </figure>
  );
}
