import { endsWithLoggedDeny, fingerprint, flowPasses, groupPasses, hygieneOk, initialSegmentState, remoteRight, zonesRight } from "./engine";
import { FLOWS } from "./scenario";
import type { SegmentProject, SegmentState } from "./types";

const allFlowsPass = (state: SegmentState) => FLOWS.every((flow) => flowPasses(state, flow));

export const segmentAFlatNetwork: SegmentProject = {
  kind: "segment",
  path: "cybersecurity",
  phase: "network-defence",
  module: "network-segmentation-and-zero-trust",
  slug: "segment-a-flat-network",
  ticket: {
    id: "CHG-4021",
    priority: "High",
    from: "Priya Nair - Chief Operating Officer",
    title: "Segment a Flat Network",
    request: "Last week a laptop in accounts picked up malware from a fake invoice. Afterwards we found it could open connections to every server we own. Everything is on one network. I want the damage from one bad laptop to be small, the public website moved somewhere safer, and our remote users to stop getting the whole network. Do not break the shared drive or the website.",
    requirements: ["Sort every device into a zone, then write the policy between zones: first match wins, and the end of the policy denies", "Staff keep what they need (files, name lookups, the web) and lose everything else", "Remote staff reach one application after identity and device checks, not the whole network"],
  },
  tasks: [
    {
      id: "scan",
      title: "Scan the servers from a user laptop and see what a flat network exposes",
      lesson: 1,
      lessonSlug: "lesson-1",
      check: (state) => state.ran.includes("exposed:fileserver") && state.ran.includes("exposed:webdb"),
    },
    {
      id: "zones",
      title: "Put every device group in the right zone, with the website in a DMZ and its database in an inner zone",
      lesson: 2,
      lessonSlug: "lesson-2",
      check: zonesRight,
    },
    {
      id: "users",
      title: "Staff laptops keep files, DNS and the web, and lose remote management, RPC, the database and the consoles",
      lesson: 2,
      lessonSlug: "lesson-2",
      check: (state) => zonesRight(state) && groupPasses(state, "users"),
    },
    {
      id: "dmz",
      title: "Publish the website through the DMZ: the internet reaches it on HTTPS only, it reaches its database on one port, and nothing else",
      lesson: 3,
      lessonSlug: "lesson-3",
      check: (state) => zonesRight(state) && groupPasses(state, "dmz"),
    },
    {
      id: "other",
      title: "Cut guests and cameras off from internal systems, and let administrators manage servers from the management zone",
      lesson: 5,
      lessonSlug: "lesson-5",
      check: (state) => zonesRight(state) && groupPasses(state, "other"),
    },
    {
      id: "hygiene",
      title: "Remove the allow-everything rule and end the policy with a deny that logs",
      lesson: 2,
      lessonSlug: "lesson-2",
      check: hygieneOk,
    },
    {
      id: "remote",
      title: "Replace the whole-network VPN with per-application access that checks MFA, device health and re-verifies every hour",
      lesson: 4,
      lessonSlug: "lesson-4",
      check: remoteRight,
    },
    {
      id: "verify",
      title: "Run the audit on the finished design and confirm every flow behaves as required",
      lesson: 5,
      lessonSlug: "lesson-5",
      check: (state) => allFlowsPass(state) && endsWithLoggedDeny(state) && state.audited === fingerprint(state),
    },
  ],
  initial: initialSegmentState,
};
