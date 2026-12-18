import { ACCOUNTS, ACL_ENTRIES, PATCH_ITEMS, REVIEW_DATE, SERVICES } from "./scenario";
import { IMAGE_STATE_VERSION } from "./types";
import type { ImageProject, ImageState } from "./types";

function initial(): ImageState {
  return {
    version: IMAGE_STATE_VERSION,
    project: "review-a-new-laptop-build",
    tool: "accounts",
    viewed: ["accounts"],
    accounts: {},
    acl: Object.fromEntries(ACL_ENTRIES.map((entry) => [entry.id, entry.right])),
    services: Object.fromEntries(SERVICES.map((service) => [service.id, service.startup])),
    patches: {},
    updatesResumed: false,
    note: "",
    completedAt: null,
  };
}

export const reviewANewLaptopBuild: ImageProject = {
  kind: "image",
  path: "cybersecurity",
  phase: "security-foundations",
  module: "operating-system-security-basics",
  slug: "review-a-new-laptop-build",
  ticket: {
    id: "REQ-4003",
    priority: "Normal",
    from: "Omar Haddad - IT Support Lead",
    title: "Review a New Laptop Build",
    request: "Before we roll the new laptop image to 200 staff, review its accounts, services and patch state and list what must change.",
    requirements: ["Find accounts with more privilege than needed", "List services that should be disabled", "Confirm the patch state"],
  },
  tasks: [
    {
      id: "accounts",
      title: "List accounts and privilege levels",
      lesson: 2,
      lessonSlug: "lesson-2",
      check: (state) => ACCOUNTS.every((account) => state.accounts[account.id] === account.correct),
    },
    {
      id: "files",
      title: "Review file permissions on a shared folder",
      lesson: 3,
      lessonSlug: "lesson-3",
      check: (state) => ACL_ENTRIES.every((entry) => state.acl[entry.id] === entry.correct),
    },
    {
      id: "services",
      title: "Identify unneeded services",
      lesson: 4,
      lessonSlug: "lesson-4",
      check: (state) => SERVICES.every((service) => (service.needed ? state.services[service.id] !== "disabled" : state.services[service.id] === "disabled")),
    },
    {
      id: "patches",
      title: "Check the patch state",
      lesson: 5,
      lessonSlug: "lesson-5",
      check: (state) => state.updatesResumed && PATCH_ITEMS.every((item) => state.patches[item.id] === item.correct),
    },
    {
      id: "report",
      title: "Write the image review",
      lesson: 5,
      lessonSlug: "lesson-5",
      check: (state) => {
        const note = state.note.toLowerCase();
        return state.note.trim().length >= 120 && note.includes(REVIEW_DATE) && /least privilege/.test(note) && note.includes("everyone") && note.includes("telnet") && /patch|update/.test(note);
      },
    },
  ],
  initial,
};
