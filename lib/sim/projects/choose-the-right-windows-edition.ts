import { lookup } from "../fs";
import { itLaptop } from "../machines/it-laptop";
import type { MachineState } from "../types";
import type { SimProject } from "./types";

export const RECOMMENDATION = "C:\\IT\\edition-recommendation.txt";

type Department = { name: string; accepted: string[]; wrong: string[]; reason: RegExp };

const EDITIONS: Record<string, RegExp> = {
  Home: /\bhome\b/i,
  Pro: /\bpro\b|\bprofessional\b/i,
  Enterprise: /\benterprise\b/i,
  Education: /\beducation\b/i,
  Server: /\bserver\b|\bdatacenter\b/i,
};

const DEPARTMENTS: Department[] = [
  { name: "Finance", accepted: ["Pro"], wrong: ["Home", "Enterprise", "Education", "Server"], reason: /bitlocker|domain|group policy|encrypt/i },
  { name: "Warehouse", accepted: ["Home", "Pro"], wrong: ["Enterprise", "Education", "Server"], reason: /cost|cheap|price|licen[cs]e|kiosk|single|browser|simple|only/i },
  { name: "Reception", accepted: ["Pro"], wrong: ["Home", "Enterprise", "Education", "Server"], reason: /domain|join|shared|group policy/i },
];

// An edition mention counts unless the learner is ruling it out ("not Home", "instead of Enterprise").
const NEGATION = /(\bnot\b|\bno\b|\bnever\b|n't|\bcannot\b|\binstead of\b|\brather than\b|\bthan\b|\bwithout\b|\bover\b|\bavoid\b|\bunlike\b|\bnor\b)[^.;:]{0,20}$/i;

function recommended(line: string) {
  return Object.entries(EDITIONS)
    .filter(([, pattern]) => {
      const match = new RegExp(pattern.source, "gi");
      for (let found = match.exec(line); found; found = match.exec(line)) {
        if (!NEGATION.test(line.slice(0, found.index))) return true;
      }
      return false;
    })
    .map(([name]) => name);
}

function linesOf(state: MachineState) {
  const node = lookup(state.fs, RECOMMENDATION).node;
  if (!node || node.type !== "file") return [];
  return (node.content ?? "").split(/\r?\n/).filter((line) => line.trim());
}

function departmentLines(state: MachineState, department: Department) {
  return linesOf(state).filter((line) => new RegExp(`\\b${department.name}\\b`, "i").test(line));
}

function editionOk(state: MachineState, department: Department) {
  const lines = departmentLines(state, department);
  return lines.some((line) => {
    const picked = recommended(line);
    return picked.some((name) => department.accepted.includes(name)) && !picked.some((name) => department.wrong.includes(name));
  });
}

function reasonOk(state: MachineState, department: Department) {
  return departmentLines(state, department).some((line) => department.reason.test(line));
}

export function kernelModeOk(state: MachineState) {
  return linesOf(state).some((line) => /\bdrivers?\b/i.test(line) && /kernel/i.test(line) && /crash|blue screen|bsod|hardware|full access|memory|performance|speed|privilege|direct|unstable|destabili[sz]e/i.test(line));
}

export const chooseTheRightWindowsEdition: SimProject = {
  path: "windows-administration",
  phase: "windows-foundations",
  module: "windows-architecture",
  slug: "choose-the-right-windows-edition",
  machine: itLaptop,
  ticket: {
    id: "REQ-2001",
    priority: "Normal",
    from: "Maria Chen, Operations Manager",
    title: "Which Windows edition for each department?",
    request: "We're buying PCs for Finance, Warehouse and Reception. Finance needs BitLocker and must join the domain, the warehouse kiosk only runs a browser, and Reception shares one PC. Which Windows edition should each get? Write your recommendation in Notepad and save it as C:\\IT\\edition-recommendation.txt.",
    access: { username: "Administrator", password: itLaptop.administratorPassword },
    requirements: [
      "Finance: domain join, BitLocker, Group Policy",
      "Warehouse kiosk: single app, low cost",
      "Reception: shared PC, domain join",
      "Recommendation must include a reason per department",
      "Write one line per department that starts with the department name, the edition and why, for example: Reception - Pro, because it must join the domain",
      "Add one line explaining why Windows runs drivers in kernel mode",
      "Windows 11 Home cannot join a domain or use Group Policy; Pro adds both, plus BitLocker management. Enterprise costs more and adds features these departments do not need",
    ],
  },
  tasks: [
    {
      id: "features",
      title: "Identify the features each department needs",
      lessonSlug: "lesson-4",
      check: (state) => DEPARTMENTS.every((department) => reasonOk(state, department)),
    },
    {
      id: "compare",
      title: "Compare Home, Pro and Enterprise editions",
      lessonSlug: "lesson-4",
      check: (state) => {
        const text = linesOf(state).join("\n");
        return EDITIONS.Home.test(text) && EDITIONS.Pro.test(text) && EDITIONS.Enterprise.test(text) && DEPARTMENTS.every((d) => departmentLines(state, d).length > 0);
      },
    },
    {
      id: "recommend",
      title: "Recommend an edition for each department",
      lessonSlug: "lesson-4",
      check: (state) => DEPARTMENTS.every((department) => editionOk(state, department)),
    },
    {
      id: "kernel",
      title: "Explain why the system runs drivers in kernel mode",
      lessonSlug: "lesson-2",
      check: kernelModeOk,
    },
    {
      id: "document",
      title: "Document the recommendation with a reason per department",
      lessonSlug: "lesson-4",
      check: (state) => DEPARTMENTS.every((department) => editionOk(state, department) && reasonOk(state, department)),
    },
  ],
};
