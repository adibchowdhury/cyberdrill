import { alertsRight, guestRight, initialWifiState, questionsRight, radiusRight, rogueRight, scanRight, staffModeRight } from "./engine";
import type { WifiProject } from "./types";

export const secureTheOfficeWiFi: WifiProject = {
  kind: "wifi",
  path: "cybersecurity",
  phase: "network-defence",
  module: "wi-fi-defence",
  slug: "secure-the-office-wi-fi",
  ticket: {
    id: "CHG-4024",
    priority: "Normal",
    from: "Rita Gomez - Finance Manager",
    title: "Secure the Office Wi-Fi",
    request: "The Wi-Fi password is on a sticky note in the kitchen and at least two people who left last year still know it. Can we make it safer? Visitors ask for the password every week and I want them kept away from the finance shares. Someone also said a second 'OfficeWiFi' shows up near the meeting room.",
    requirements: ["Move staff Wi-Fi to individual logins with 802.1X, and switch off the weak settings", "Classify what the controller scan found and shut down the rogue device", "Build a separate guest network and prove it from a guest device", "Turn on the right wireless alerts"],
  },
  tasks: [
    { id: "mode", title: "Set the staff SSID to WPA3-Enterprise with PMF required and WPS off", lesson: 2, lessonSlug: "lesson-2", check: staffModeRight },
    { id: "radius", title: "Use EAP-TLS with two RADIUS servers, unique secrets, server validation and logs sent to the SIEM", lesson: 3, lessonSlug: "lesson-3", check: radiusRight },
    { id: "scan", title: "Classify all four access points in the controller scan", lesson: 4, lessonSlug: "lesson-4", check: scanRight },
    { id: "rogue", title: "Respond to the rogue AP: lock its switch port, remove it, then reset credentials of whoever joined it", lesson: 4, lessonSlug: "lesson-4", check: rogueRight },
    { id: "guest", title: "Build Guest-WiFi on VLAN 30 so a guest device reaches only the internet", lesson: 5, lessonSlug: "lesson-5", check: guestRight },
    { id: "alerts", title: "Turn on the wireless detection and alert rules that matter, and leave the useless ones off", lesson: 5, lessonSlug: "lesson-5", check: alertsRight },
    { id: "questions", title: "Answer the three closing questions", lesson: 5, lessonSlug: "lesson-5", check: questionsRight },
  ],
  initial: initialWifiState,
};
