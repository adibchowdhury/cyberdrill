"use client";

import { useState, type ReactNode } from "react";
import Image from "next/image";
import { Mic, PhoneOff, User, Video } from "lucide-react";
import type { AcademyInterview } from "@/lib/academy/data";

const waveHeights = [
  8, 14, 22, 12, 28, 18, 34, 10, 24, 16, 30, 9, 20, 36, 14, 26, 11, 32, 18, 8, 22, 15, 28, 12, 19, 33, 10, 24, 17, 7,
  29, 13, 21, 35, 16, 11, 25, 9, 31, 18, 14, 27, 12, 20, 8, 34, 15, 23,
];

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function firstName(name: string) {
  return name.trim().split(/\s+/)[0] ?? name;
}

function StatusPill({ mode }: { mode: "demo" | "preview" }) {
  if (mode === "demo") {
    return <span className="inline-flex items-center rounded-md bg-[#14301f] px-2 py-0.5 text-xs text-[#4ade80]">In progress</span>;
  }
  return <span className="inline-flex items-center rounded-md bg-[#3a2a12] px-2 py-0.5 text-xs text-[#f5b942]">Coming soon</span>;
}

function RoundButton({ label, tone, children }: { label: string; tone: "neutral" | "end"; children: ReactNode }) {
  return (
    <button
      type="button"
      disabled
      aria-label={label}
      title="Coming soon"
      className={`grid h-11 w-11 place-items-center rounded-full text-white outline-none cursor-default disabled:cursor-default disabled:opacity-100 ${
        tone === "end" ? "bg-[#dc2626]" : "bg-[#2a2d35]"
      }`}
    >
      {children}
    </button>
  );
}

function InterviewerPortrait({ name, title, photo }: { name: string; title: string; photo?: string }) {
  const [failed, setFailed] = useState(false);
  if (!photo || failed) {
    return (
      <span className="grid h-[100px] w-[100px] place-items-center rounded-full bg-accent text-[28px] font-semibold text-on-accent" aria-hidden="true">
        {initials(name)}
      </span>
    );
  }
  return (
    <Image
      src={photo}
      alt={`${name}, ${title}`}
      width={100}
      height={100}
      className="h-[100px] w-[100px] rounded-full border-2 border-[#2d3039] object-cover"
      onError={() => setFailed(true)}
    />
  );
}

export function InterviewRoom({
  stageTitle,
  interview,
  roleLabel,
  heading = "h1",
  mode = "preview",
}: {
  stageTitle: string;
  interview: AcademyInterview;
  roleLabel: string;
  heading?: "h1" | "h2";
  mode?: "demo" | "preview";
}) {
  const questionNumber = mode === "demo" ? 4 : 1;
  const questionTotal = mode === "demo" ? 15 : interview.questionCount;
  const progress = Math.min(100, (questionNumber / questionTotal) * 100);
  const Title = heading;
  const status = mode === "demo" ? "Listening to your response..." : "Preview";
  const caption = mode === "demo" ? "Illustrative interface concept" : "Preview — live interview simulations are coming soon.";

  return (
    <>
      <style>{`
        @keyframes interview-room-wave {
          0%, 100% { transform: scaleY(0.82); }
          50% { transform: scaleY(1); }
        }
        .interview-room-wave-bar {
          transform-origin: center;
          animation: interview-room-wave 2.8s ease-in-out infinite;
        }
        @media (prefers-reduced-motion: reduce) {
          .interview-room-wave-bar { animation: none; }
        }
      `}</style>
      <section className="rounded-[16px] border border-[#26282e] bg-[#111214] p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2">
            <Video className="h-5 w-5 shrink-0 text-[#4a78c2]" strokeWidth={1.75} aria-hidden="true" />
            <Title className="text-base font-semibold text-white">Interview Simulator</Title>
          </div>
          <StatusPill mode={mode} />
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="flex h-[190px] flex-col items-center justify-center rounded-xl bg-[#1e2027] px-4 text-center">
            <InterviewerPortrait name={interview.interviewer.name} title={interview.interviewer.title} photo={interview.interviewer.photo} />
            <p className="mt-3 text-base font-semibold text-white">{firstName(interview.interviewer.name)}</p>
            <p className="mt-1 text-sm text-[#9ca3af]">{interview.interviewer.title}</p>
          </div>
          <div className="flex h-[190px] flex-col items-center justify-center rounded-xl bg-[#1e2027] px-4 text-center">
            <User className="h-8 w-8 text-[#9ca3af]" strokeWidth={1.75} aria-hidden="true" />
            <p className="mt-3 text-base font-semibold text-white">You</p>
            <p className="mt-1 text-sm text-[#9ca3af]">{roleLabel}</p>
          </div>
        </div>

        <div className="mt-4 flex items-baseline justify-between gap-3">
          <p className="min-w-0 text-sm font-normal text-[#d1d5db]">{stageTitle}</p>
          <p className="shrink-0 text-sm font-normal text-[#d1d5db]">
            Question {questionNumber} of {questionTotal}
          </p>
        </div>
        <div className="relative mt-2 h-[2px]" aria-hidden="true">
          <div className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-[#34363d]" />
          <div className="absolute top-0 left-0 h-[2px] bg-[#9ca3af]" style={{ width: `${progress}%` }} />
        </div>

        <div className="mt-4 rounded-xl bg-[#1c1f28] p-4">
          <p className="text-[13px] font-normal text-[#9ca3af] uppercase">Interviewer</p>
          <p className="mt-2 text-[17px] leading-relaxed text-white">&ldquo;{interview.sampleQuestion}&rdquo;</p>
        </div>

        <div className="mx-auto mt-4 flex h-9 w-[320px] max-w-full items-center justify-center gap-[3px]" aria-hidden="true">
          {waveHeights.map((height, index) => (
            <span
              key={index}
              className="interview-room-wave-bar w-[3px] shrink-0 rounded-full bg-[#4a78c2]"
              style={{ height, animationDelay: `${index * 0.05}s` }}
            />
          ))}
        </div>
        <p className="mt-3 text-center text-sm text-[#9ca3af]">{status}</p>

        <div className="mt-4 flex items-center justify-center gap-4">
          <RoundButton label="Microphone" tone="neutral">
            <Mic className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
          </RoundButton>
          <RoundButton label="Camera" tone="neutral">
            <Video className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
          </RoundButton>
          <RoundButton label="End call" tone="end">
            <PhoneOff className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
          </RoundButton>
        </div>
        <p className="mt-3 text-center text-sm text-[#9ca3af]">{caption}</p>
        <p className="mt-1 text-center text-xs text-[#9ca3af]">Interviewers are fictional characters with AI-generated portraits.</p>
      </section>
    </>
  );
}
