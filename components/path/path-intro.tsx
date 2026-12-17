"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { PATH_INTRO_COOKIE } from "@/lib/path/intro";

const PathIntroScene = dynamic(() => import("@/components/path/path-intro-scene").then((mod) => mod.PathIntroScene), { ssr: false });

/** Without a working 3D scene by then, the page shows without the intro. */
const LOAD_LIMIT_MS = 4000;
const BOOT_MS = 900;
const FADE_MS = 500;

type Stage = "loading" | "flying" | "booting" | "fading" | "done";

const bootLines = ["dc01-rack-a ~ ./open --paths", "Mounting learning paths ......... OK", "Windows · Linux · Network · Cybersecurity · Cloud"];

/**
 * The /path intro: a quick flight through the CyberDrill office into the data center,
 * ending inside a server whose screen opens on the learning paths. Plays once per visit.
 */
export function PathIntro() {
  const [stage, setStage] = useState<Stage>("loading");
  const [progress, setProgress] = useState(0);
  const stageRef = useRef<Stage>("loading");

  function go(next: Stage) {
    stageRef.current = next;
    setStage(next);
  }

  useEffect(() => {
    document.cookie = `${PATH_INTRO_COOKIE}=1; path=/; SameSite=Lax`;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const frame = window.requestAnimationFrame(() => go("done"));
      return () => window.cancelAnimationFrame(frame);
    }
    document.documentElement.style.overflow = "hidden";
    const limit = window.setTimeout(() => {
      if (stageRef.current === "loading") go("fading");
    }, LOAD_LIMIT_MS);
    const finish = () => {
      if (stageRef.current !== "done") go("fading");
    };
    window.addEventListener("keydown", finish);
    return () => {
      window.clearTimeout(limit);
      window.removeEventListener("keydown", finish);
      document.documentElement.style.overflow = "";
    };
  }, []);

  useEffect(() => {
    if (stage === "booting") {
      const timer = window.setTimeout(() => go("fading"), BOOT_MS);
      return () => window.clearTimeout(timer);
    }
    if (stage === "fading") {
      const timer = window.setTimeout(() => {
        document.documentElement.style.overflow = "";
        go("done");
      }, FADE_MS);
      return () => window.clearTimeout(timer);
    }
  }, [stage]);

  function onProgress(t: number) {
    setProgress(t);
    if (t >= 1 && stageRef.current === "flying") go("booting");
  }

  const unlocked = progress >= 0.64;
  const showBadge = stage === "flying" && progress >= 0.5 && progress < 0.74;
  const flash = stage === "flying" ? Math.max(0, (progress - 0.9) / 0.1) : stage === "booting" ? 1 : 0;

  return (
    <>
      <noscript>
        <style>{".path-intro{display:none}"}</style>
      </noscript>
      {stage === "done" ? null : (
        <div
          className="path-intro fixed inset-0 z-[100] overflow-hidden bg-[#0b0d10]"
          style={{ opacity: stage === "fading" ? 0 : 1, transition: `opacity ${FADE_MS}ms ease` }}
          onClick={() => go("fading")}
          aria-hidden="true"
        >
          {stage === "loading" || stage === "flying" ? (
            <div className="absolute inset-0" style={{ opacity: stage === "flying" ? 1 : 0, transition: "opacity 400ms ease" }}>
              <PathIntroScene
                onReady={() => {
                  if (stageRef.current === "loading") go("flying");
                }}
                onProgress={onProgress}
              />
            </div>
          ) : null}

          <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between px-6 py-5 font-mono text-[11px] tracking-[0.2em] text-[#93c5fd]/80 uppercase">
            <span>CyberDrill HQ</span>
            <span>{progress < 0.21 ? "Arriving" : progress < 0.5 ? "Main office" : progress < 0.84 ? "Data center" : "Rack A"}</span>
          </div>

          {showBadge ? (
            <div className="pointer-events-none absolute bottom-[14%] left-1/2 -translate-x-1/2">
              <div
                className={`flex items-center gap-3 rounded-lg border px-4 py-2.5 font-mono text-xs tracking-[0.18em] uppercase backdrop-blur ${
                  unlocked ? "border-emerald-400/60 bg-emerald-500/15 text-emerald-300" : "border-[#60a5fa]/50 bg-[#0b0d10]/70 text-[#93c5fd]"
                }`}
              >
                <span className={`h-2 w-2 rounded-full ${unlocked ? "bg-emerald-400" : "animate-pulse bg-[#60a5fa]"}`} />
                {unlocked ? "Access granted · Data center" : "Badge scan…"}
              </div>
            </div>
          ) : null}

          <div className="pointer-events-none absolute inset-0 bg-[#0a0f1a]" style={{ opacity: flash }} />

          {stage === "booting" || stage === "fading" ? (
            <div className="pointer-events-none absolute inset-0 grid place-items-center px-6">
              <div className="w-full max-w-xl font-mono text-sm leading-7 text-[#93c5fd]">
                {bootLines.map((line, index) => (
                  <p key={line} className="path-boot-line" style={{ animationDelay: `${index * 220}ms` }}>
                    {index === 0 ? <span className="text-[#60a5fa]">$ </span> : null}
                    {line}
                  </p>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      )}
    </>
  );
}
