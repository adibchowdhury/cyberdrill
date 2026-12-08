"use client";

import { CrashSimulator } from "@/components/lesson-blocks/crash-simulator";
import { FlipCards } from "@/components/lesson-blocks/flip-cards";
import { HookCard } from "@/components/lesson-blocks/hook-card";
import { ImageCallout } from "@/components/lesson-blocks/image-callout";
import { LayerDiagram } from "@/components/lesson-blocks/layer-diagram";
import { MythFactCards } from "@/components/lesson-blocks/myth-fact-cards";
import { QuickCheck } from "@/components/lesson-blocks/quick-check";
import { SortGame } from "@/components/lesson-blocks/sort-game";
import { StepThrough } from "@/components/lesson-blocks/step-through";

export function UserModeVsKernelMode() {
  return (
    <div className="mt-6 space-y-8">
      <HookCard question="Chrome just crashed. So why is the rest of your PC still running?" />
      <p className="text-[17px] leading-[1.75] text-foreground">
        Windows runs code at two privilege levels: user mode, where apps run, and kernel mode, where the OS core and most drivers run with full access to memory and hardware. The split protects the system.
      </p>
      <LayerDiagram
        layers={[
          {
            label: "User mode",
            description: "Applications run here. Each one gets its own memory.",
            tone: "accent",
            separateBoxes: true,
            spaceLabel: "Private memory",
            items: [{ label: "Notepad" }, { label: "Chrome" }, { label: "Your scripts" }],
          },
          {
            label: "Kernel mode",
            description: "The OS core and most drivers run here, with full access to memory and hardware.",
            tone: "warning",
            spaceLabel: "Full access",
            items: [{ label: "Windows kernel" }, { label: "Drivers" }],
          },
          {
            label: "Hardware",
            description: "CPU, memory, and disk.",
            tone: "neutral",
            separateBoxes: true,
            items: [{ label: "CPU" }, { label: "Memory" }, { label: "Disk" }],
          },
        ]}
      />
      <CrashSimulator
        groups={[
          { id: "user", label: "User mode", effect: "process" },
          { id: "kernel", label: "Kernel mode", effect: "system" },
        ]}
        items={[
          { id: "notepad", label: "Notepad", group: "user" },
          { id: "chrome", label: "Chrome", group: "user" },
          { id: "script", label: "PowerShell script", group: "user" },
          { id: "graphics", label: "Graphics driver", group: "kernel" },
          { id: "network", label: "Network driver", group: "kernel" },
        ]}
        processEndedLabel="Process ended"
        processMessage="Only that process ended. Each app has its own private memory, so the others weren't touched."
        systemMessage="Kernel-mode code shares one address space and can touch anything, so a crash there brings down the whole system with a stop error (the blue screen)."
        stopTitle=":("
        stopText="Stop error"
      />
      <StepThrough
        title="What happens when you save a file"
        markerLabel="Request"
        nodes={[
          { id: "notepad", label: "Notepad" },
          { id: "boundary", label: "User mode / kernel mode", kind: "line" },
          { id: "kernel", label: "Kernel" },
          { id: "disk", label: "Disk" },
        ]}
        steps={[
          {
            caption: "Notepad wants to write a file but can't touch the disk directly.",
            highlight: ["notepad"],
            marker: "notepad",
          },
          {
            caption: "It makes a system call and the CPU switches to kernel mode.",
            highlight: ["notepad", "boundary", "kernel"],
            marker: "kernel",
          },
          {
            caption: "The kernel writes the data to disk.",
            highlight: ["kernel", "disk"],
            marker: "disk",
          },
          {
            caption: "Control returns to Notepad in user mode.",
            highlight: ["notepad"],
            marker: "notepad",
          },
        ]}
      />
      <SortGame
        title="Which kind of problem is it?"
        instructions="Tap a card, then tap a bucket. On a desktop you can also drag a card into a bucket."
        buckets={[
          { id: "user", label: "User-mode problem" },
          { id: "kernel", label: "Kernel-mode problem" },
        ]}
        cards={[
          {
            id: "freeze",
            text: "An app freezes or closes on its own",
            bucketId: "user",
            explanation: "You fix it at the application level.",
          },
          {
            id: "bluescreen",
            text: "The PC blue-screens repeatedly",
            bucketId: "kernel",
            explanation: "This usually points to a kernel-mode component, most often a driver.",
          },
          {
            id: "kernel-time",
            text: "Task Manager shows unusually high kernel time",
            bucketId: "kernel",
            explanation: "Unusually high kernel time often means a driver or hardware issue.",
          },
          {
            id: "one-app",
            text: "One program keeps crashing but everything else is fine",
            bucketId: "user",
            explanation: "A user-mode crash ends only that process. The rest of the PC keeps running.",
          },
        ]}
      />
      <ImageCallout
        title="In Task Manager"
        src="/lessons/windows-architecture/task-manager-performance.png"
        alt="Task Manager Performance tab, with CPU time split into user and kernel time"
        placeholderTitle="Screenshot coming soon"
        placeholderText="Task Manager's Performance tab will go here. Tap the marker for the note."
        markers={[
          {
            id: "cpu",
            x: 72,
            y: 28,
            label: "CPU graph",
            note: "CPU time is split into user and kernel time. Unusually high kernel time often points to a driver or hardware issue.",
          },
        ]}
      />
      <MythFactCards
        title="Myth or fact?"
        cards={[
          {
            id: "admin",
            statement: "Running as Administrator means your code runs in kernel mode",
            answer: "myth",
            explanation: "Administrator is a user-mode account with more permissions. It does not run code in kernel mode.",
          },
          {
            id: "apps-bsod",
            statement: "Apps can directly cause a blue screen",
            answer: "myth",
            explanation: "Stop errors come from kernel-mode components like drivers, or the kernel itself.",
          },
          {
            id: "user-crash",
            statement: "A crash in user mode ends only that process",
            answer: "fact",
            explanation: "The app stops. The rest of the system keeps running.",
          },
        ]}
      />
      <FlipCards
        title="Key terms"
        cards={[
          { id: "user", term: "User mode", definition: "Restricted mode for applications." },
          { id: "kernel", term: "Kernel mode", definition: "Privileged mode for the OS core and drivers." },
          { id: "syscall", term: "System call", definition: "A request from an app to the kernel." },
          { id: "stop", term: "Stop error / blue screen", definition: "A kernel-mode crash." },
        ]}
      />
      <QuickCheck
        title="Quick check"
        questions={[
          {
            id: "user-crash",
            prompt: "What happens when a user-mode app crashes?",
            correctId: "process",
            explanation: "A crash in user mode ends that process. Each app has its own private memory, so the others keep running.",
            choices: [
              { id: "process", text: "Only that process ends" },
              { id: "stop", text: "The whole PC shows a stop error" },
              { id: "all", text: "Every open app closes" },
            ],
          },
          {
            id: "syscall",
            prompt: "What is a system call?",
            correctId: "request",
            explanation: "An app makes a system call when it needs the OS to do something it cannot do itself. The CPU switches to kernel mode, then control returns.",
            choices: [
              { id: "request", text: "A request from an app to the kernel" },
              { id: "crash", text: "A crash in kernel mode" },
              { id: "admin", text: "Signing in as Administrator" },
            ],
          },
          {
            id: "bsod",
            prompt: "What is the most likely cause of repeated blue screens?",
            correctId: "driver",
            explanation: "A machine that blue-screens repeatedly usually points to a kernel-mode component, most often a driver.",
            choices: [
              { id: "driver", text: "A kernel-mode component, most often a driver" },
              { id: "app", text: "One user-mode app closing" },
              { id: "admin", text: "Running as Administrator" },
            ],
          },
        ]}
      />
    </div>
  );
}
