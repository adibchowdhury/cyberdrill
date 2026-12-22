import { accessRight, complianceRight, enrolledAll, initialByodState, lostDone, policyRight, questionsRight, usbControlRight, usbHygieneRight } from "./engine";
import type { ByodProject } from "./types";

export const writeABYODAndUsbPolicy: ByodProject = {
  kind: "byod",
  path: "cybersecurity",
  phase: "endpoint-and-host-security",
  module: "mobile-and-removable-device-security",
  slug: "write-a-byod-and-usb-policy",
  ticket: {
    id: "REQ-4016",
    priority: "Normal",
    from: "Chidi Eze - Head of Sales",
    title: "Write a BYOD and USB Policy",
    request: "My team of 12 reads work email and uses the CRM on their own phones, and they carry customer price lists on 9 personal USB sticks. Last month Ayo left his phone in a taxi and told nobody for two days. I do not want to ban everything, because they would just work around it. Give us a simple policy and the controls that back it up.",
    requirements: ["Enrol the phones as personal devices and enforce a baseline, so the rules are more than advice", "Only enrolled, compliant phones with app-based MFA reach email and the CRM", "Control USB storage and give staff a better option, then publish the one-page policy"],
  },
  tasks: [
    { id: "enrol", title: "Enrol all 12 sales phones in the MDM as personal (BYOD) devices", lesson: 2, lessonSlug: "lesson-2", check: enrolledAll },
    { id: "compliance", title: "Set the baseline compliance rules (six-digit passcode, encryption, supported OS, no rooted phones) and enforce them", lesson: 2, lessonSlug: "lesson-2", check: complianceRight },
    { id: "access", title: "Set conditional access so only enrolled, compliant phones with an authenticator app reach email and the CRM", lesson: 2, lessonSlug: "lesson-2", check: accessRight },
    { id: "lost", title: "Run the lost-phone procedure on Ayo's phone: mark lost, lock, revoke sessions, selective wipe, record the incident", lesson: 3, lessonSlug: "lesson-3", check: lostDone },
    { id: "usb", title: "Block personal USB storage and unapproved keyboards, and allow only the three IT-issued encrypted drives", lesson: 4, lessonSlug: "lesson-4", check: usbControlRight },
    { id: "usb-better", title: "Log and scan drive use, and offer approved cloud storage and loan drives so staff do not need sticks", lesson: 4, lessonSlug: "lesson-4", check: usbHygieneRight },
    { id: "policy", title: "Complete and publish the one-page policy so it matches the controls you set", lesson: 5, lessonSlug: "lesson-5", check: policyRight },
    { id: "questions", title: "Answer the three closing questions", lesson: 5, lessonSlug: "lesson-5", check: questionsRight },
  ],
  initial: initialByodState,
};
