import type { CheckId } from "./types";

export const SUSPECT_HOST = "APP-FIN02";
export const SUSPECT_FILE = "C:\\ProgramData\\svc_update.exe";
export const SUSPECT_HASH = "9f2c1a77d04b3e58a6c1f0d2b97e4c3815ad6f20e7b9c4d1a83f5e60b2c7d914";
export const TODAY = "2026-12-21";

/** The exclusions the vendor documents for the product on each host. */
export const VENDOR_EXCLUSIONS: Record<string, { path: string; product: string }[]> = {
  FS01: [{ path: "D:\\BackupAgent\\Cache", product: "the backup agent" }],
};

export const ANALYSTS = ["Priya", "Marcus", "Elena", "Tomas", "Aisha", "Ben", "Chloe", "Dev"];

export const PROCESSES = [
  "  PID  Name              Path",
  "  4    System",
  "  712  services.exe      C:\\Windows\\System32\\services.exe",
  "  1840 FinApp.exe        D:\\Apps\\Finance\\FinApp.exe",
  "  3320 svc_update.exe    C:\\ProgramData\\svc_update.exe   (parent: cmd.exe, PID 3288)",
];

export const CONNECTIONS = [
  "  Proto  Local              Remote                 State        PID",
  "  TCP    10.20.5.42:49812   198.51.100.77:443      Established  3320 (svc_update.exe)",
  "  TCP    10.20.5.42:1433    10.20.4.10:51022       Established  1840 (FinApp.exe)",
];

export const CHECKS: { id: CheckId; prompt: string; options: { id: string; label: string }[]; answer: string; explanation: string }[] = [
  {
    id: "list",
    prompt: "Which list do you measure coverage against?",
    options: [
      { id: "a", label: "The EDR console's own device list" },
      { id: "b", label: "An independent list such as Active Directory computers" },
      { id: "c", label: "The list of sensor installers that were sent out" },
    ],
    answer: "b",
    explanation: "Lesson 5: the EDR cannot list machines it has never seen, so you need an independent inventory to find them.",
  },
  {
    id: "silence",
    prompt: "A hunting query for a server returns no rows. What does that tell you?",
    options: [
      { id: "a", label: "The server is quiet and safe" },
      { id: "b", label: "Nothing yet: it may have no working sensor, so check its sensor health first" },
      { id: "c", label: "The query is always wrong" },
    ],
    answer: "b",
    explanation: "Lesson 2: a query covers only machines that are reporting. No result can mean no sensor.",
  },
  {
    id: "autoisolate",
    prompt: "You have written a new custom detection. What should its first response action be?",
    options: [
      { id: "a", label: "Alert only, then add automatic isolation after it has run cleanly for a while" },
      { id: "b", label: "Automatic isolation of every matching device from day one" },
      { id: "c", label: "Automatic deletion of the matching files" },
    ],
    answer: "a",
    explanation: "Lesson 4: a wrong automatic isolation of a server is an outage. Start with alert only and tune first.",
  },
];
