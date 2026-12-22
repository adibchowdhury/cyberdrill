import { alertsRight, initialLogReviewState, integrityRight, questionsRight, retentionRight, sourcesRight, timeRight } from "./engine";
import type { LogReviewProject } from "./types";

export const fixGapsInOurLogging: LogReviewProject = {
  kind: "logreview",
  path: "cybersecurity",
  phase: "monitoring-and-detection",
  module: "logging-fundamentals",
  slug: "fix-gaps-in-our-logging",
  ticket: {
    id: "REQ-4028",
    priority: "Normal",
    from: "Ben Alvarez - Security Team Lead",
    title: "Fix Gaps in Our Logging",
    request: "In the last incident, logs were missing and clocks disagreed, and the attacker's admin account cleared a log before we looked. We take card payments, so audit logs matter. Set up our logging properly: what we collect, how it travels, the clocks, how long we keep it and how we stop it being changed.",
    requirements: ["Configure each log source, then check the replay of last month's near miss on every tab", "Everything must be forwarded off the machine, in transit protection, with an owner", "Keep retention based on the card rules, not on today's disk"],
  },
  tasks: [
    { id: "sources", title: "Collect all six sources with an owner, the right identity events and TLS syslog", lesson: 2, lessonSlug: "lesson-2", check: sourcesRight },
    { id: "time", title: "Fix the clocks: web server on chrony, domain members on the DC, UTC timestamps", lesson: 4, lessonSlug: "lesson-4", check: timeRight },
    { id: "retention", title: "Set retention from the card rules: 12 months, latest 3 months immediately searchable", lesson: 4, lessonSlug: "lesson-4", check: retentionRight },
    { id: "integrity", title: "Protect integrity: forward off-host, separate log admins, immutable archive, hashes kept apart", lesson: 5, lessonSlug: "lesson-5", check: integrityRight },
    { id: "alerts", title: "Alert on log clearing and on a source going quiet, not on every ordinary sign-in", lesson: 5, lessonSlug: "lesson-5", check: alertsRight },
    { id: "questions", title: "Answer the three closing questions", lesson: 3, lessonSlug: "lesson-3", check: questionsRight },
  ],
  initial: initialLogReviewState,
};
