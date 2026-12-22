import { QUESTIONS, SETTINGS, SPOTS } from "./scenario";
import { PHYSICAL_STATE_VERSION } from "./types";
import type { PhysicalProject, PhysicalState } from "./types";

export const PROJECT_SLUG = "review-office-physical-security";

function initial(): PhysicalState {
  return {
    version: PHYSICAL_STATE_VERSION,
    project: PROJECT_SLUG,
    tab: "plan",
    spot: "front-door",
    inspected: [],
    settings: Object.fromEntries(SETTINGS.map((setting) => [setting.id, setting.initial])),
    answers: {},
    message: "",
    completedAt: null,
  };
}

const is = (state: PhysicalState, id: string, ...values: string[]) => values.includes(state.settings[id]);

export const reviewOfficePhysicalSecurity: PhysicalProject = {
  kind: "physical",
  path: "cybersecurity",
  phase: "security-foundations",
  module: "physical-security",
  slug: PROJECT_SLUG,
  ticket: {
    id: "REQ-4010",
    priority: "Normal",
    from: "Marcus Webb - Office Manager",
    title: "Review Office Physical Security",
    request:
      "An unbadged visitor followed staff into the Northwind Dental Group office on Tuesday and sat in meeting room 2 for an hour. Walk the office, find the gaps and fix the controls.",
    requirements: [
      "Inspect every area on the floor plan before changing it",
      "Fix the gaps with real controls: a sign or sticker on its own does not count",
      "Dispose of old equipment at the right NIST SP 800-88 level and record it",
      "Answer the three short questions at the end",
    ],
  },
  tasks: [
    {
      id: "walk",
      title: "Walk the office and inspect all seven areas",
      lesson: 1,
      lessonSlug: "lesson-1",
      check: (state) => SPOTS.every((spot) => state.inspected.includes(spot.id)),
    },
    {
      id: "front-door",
      title: "Stop the front door being held open: remove the wedge, take deliveries at reception, alarm the door and put a camera on it",
      lesson: 2,
      lessonSlug: "lesson-2",
      check: (state) => is(state, "door.wedge", "removed") && is(state, "door.deliveries", "reception") && is(state, "door.alarm", "on") && is(state, "door.camera", "on"),
    },
    {
      id: "visitors",
      title: "Fix visitor management: photo ID, a distinct badge, an escort and time in and out",
      lesson: 2,
      lessonSlug: "lesson-2",
      check: (state) => is(state, "visitor.id", "photo") && is(state, "visitor.badge", "distinct") && is(state, "visitor.escort", "always") && is(state, "visitor.log", "inout"),
    },
    {
      id: "rear-door",
      title: "Make the rear fire door's alarm impossible for staff to silence, with an alert and a camera",
      lesson: 2,
      lessonSlug: "lesson-2",
      check: (state) => is(state, "fire.silence", "locked") && is(state, "fire.alert", "on") && is(state, "fire.camera", "on"),
    },
    {
      id: "tailgating",
      title: "Stop tailgating: everyone badges in, and staff are backed when they challenge a stranger",
      lesson: 3,
      lessonSlug: "lesson-3",
      check: (state) => is(state, "tail.rule", "badge") && is(state, "tail.challenge", "backed"),
    },
    {
      id: "rogue-devices",
      title: "Close the live port in meeting room 2 (disable it or require 802.1X) and walk the office for unknown devices",
      lesson: 3,
      lessonSlug: "lesson-3",
      check: (state) => is(state, "port.state", "disabled", "dot1x") && is(state, "port.walk", "monthly"),
    },
    {
      id: "desk",
      title: "Stop shoulder surfing at the front desk: privacy filter, a 10-minute screen lock and a clean desk policy",
      lesson: 3,
      lessonSlug: "lesson-3",
      check: (state) => is(state, "desk.screen", "filter") && is(state, "desk.lock", "10") && is(state, "desk.clean", "policy"),
    },
    {
      id: "disposal",
      title: "Sanitise the old PC (Clear), the encrypted SSD laptop (Purge) and the failed drive (Destroy), and record each in the asset register",
      lesson: 4,
      lessonSlug: "lesson-4",
      check: (state) => is(state, "disp.pc", "clear") && is(state, "disp.laptop", "purge") && is(state, "disp.drive", "destroy") && is(state, "disp.record", "register"),
    },
    {
      id: "server-room",
      title: "Turn the server cupboard into a controlled room: named badge access, a reviewed log, a locked rack, no storage, UPS, sensors and a recorded test",
      lesson: 5,
      lessonSlug: "lesson-5",
      check: (state) =>
        is(state, "srv.access", "badge") && is(state, "srv.log", "reviewed") && is(state, "srv.rack", "locked") && is(state, "srv.storage", "cleared") && is(state, "srv.ups", "ups") && is(state, "srv.sensors", "temp-leak") && is(state, "srv.test", "recorded"),
    },
    {
      id: "questions",
      title: "Answer the three closing questions correctly",
      lesson: 5,
      lessonSlug: "lesson-5",
      check: (state) => QUESTIONS.every((question) => state.answers[question.id] === question.answer),
    },
  ],
  initial,
};
