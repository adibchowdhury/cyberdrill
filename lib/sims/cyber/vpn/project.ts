import { exposureRight, identityRight, investigated, loggingRight, mfaRight, initialVpnState, postureRight, protocolRight, questionsRight, revokeRight, scansRight, scopeRight, testsRight, tunnelRight } from "./engine";
import type { VpnProject } from "./types";

export const secureRemoteAccessForStaff: VpnProject = {
  kind: "vpn",
  path: "cybersecurity",
  phase: "network-defence",
  module: "vpns-and-remote-access",
  slug: "secure-remote-access-for-staff",
  ticket: {
    id: "CHG-4022",
    priority: "Normal",
    from: "Helen Cho - Managing Director",
    title: "Secure Remote Access for Staff",
    request: "About 30 of our 50 staff work from home two or three days a week. Everyone logs in to the VPN with the same user name and password, which was last changed when the VPN was installed. Overnight the gateway log shows someone guessing at it. Make remote access safer, but keep it easy for staff, who are often on hotel and café Wi-Fi.",
    requirements: ["Scan the gateway from outside, retire the legacy protocols and publish only the VPN", "Each person signs in as themselves with MFA and a healthy, managed device, and reaches only what their job needs", "Decide on split tunnelling, logging and what happens when someone leaves", "Prove it by testing connections from the remote users"],
  },
  tasks: [
    { id: "scan", title: "Scan the gateway from outside, over TCP and over UDP, and see what answers", lesson: 2, lessonSlug: "lesson-2", check: (state) => state.ran.includes("scan:tcp") && state.ran.includes("scan:udp") },
    { id: "protocol", title: "Retire PPTP and IKEv1 aggressive mode, choose a modern VPN type and set strong ciphers (AES-GCM, and no old TLS)", lesson: 2, lessonSlug: "lesson-2", check: protocolRight },
    { id: "exposure", title: "Publish only the VPN: take the management page off the internet and update the firmware", lesson: 2, lessonSlug: "lesson-2", check: exposureRight },
    { id: "identity", title: "Give every person their own sign-in with a device certificate, and switch off the shared and built-in accounts", lesson: 4, lessonSlug: "lesson-4", check: identityRight },
    { id: "mfa", title: "Require phishing-resistant MFA or number matching for every user, and lock out password guessing", lesson: 4, lessonSlug: "lesson-4", check: mfaRight },
    { id: "posture", title: "Check device health at sign-in and keep checking while connected", lesson: 4, lessonSlug: "lesson-4", check: postureRight },
    { id: "scope", title: "Give each group access to the one resource its job needs, and remove access to the whole network", lesson: 4, lessonSlug: "lesson-4", check: scopeRight },
    { id: "tunnel", title: "Decide the tunnel for these laptops and bandwidth, and send DNS where it can be filtered", lesson: 5, lessonSlug: "lesson-5", check: tunnelRight },
    { id: "logging", title: "Record who, where, when and the check results, send them to the SIEM and alert on guessing followed by a success", lesson: 5, lessonSlug: "lesson-5", check: loggingRight },
    { id: "revoke", title: "Make disabling an account end its active VPN sessions", lesson: 5, lessonSlug: "lesson-5", check: revokeRight },
    { id: "investigate", title: "Read the overnight sign-in log and block the address that sprayed passwords, without blocking staff", lesson: 4, lessonSlug: "lesson-4", check: investigated },
    { id: "verify", title: "Scan again from outside, then test every remote user on the finished design", lesson: 5, lessonSlug: "lesson-5", check: (state) => scansRight(state) && testsRight(state) },
    { id: "questions", title: "Answer the three closing questions", lesson: 3, lessonSlug: "lesson-3", check: questionsRight },
  ],
  initial: initialVpnState,
};
