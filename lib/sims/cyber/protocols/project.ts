import { dnsRight, initialProtocolsState, inventoryRight, questionsRight, remoteAccessRight, smbRight, snmpRight, webRight } from "./engine";
import type { ProtocolsProject } from "./types";

export const retireInsecureProtocols: ProtocolsProject = {
  kind: "protocols",
  path: "cybersecurity",
  phase: "network-defence",
  module: "secure-network-protocols-and-dns-security",
  slug: "retire-insecure-protocols",
  ticket: {
    id: "CHG-4023",
    priority: "High",
    from: "Tomas Novak - Web Team Lead",
    title: "Retire Insecure Protocols",
    request: "A scan found Telnet, FTP and SMBv1 in use. Replace each one safely without cutting anyone off, set our minimum TLS standard on the web server and add DNS filtering.",
    requirements: ["Decide what each scan finding needs, then change the real settings on each host", "After every change, re-test: the Tests panel shows what a user or attacker would see", "Do not cause an outage: the admins, the supplier upload and the copier must keep working"],
  },
  tasks: [
    { id: "inventory", title: "Decide what each of the seven scan findings needs", lesson: 1, lessonSlug: "lesson-1", check: inventoryRight },
    { id: "remote", title: "Replace Telnet on ops-gw and FTP on files01 with SSH and SFTP, with no lockout", lesson: 2, lessonSlug: "lesson-2", check: remoteAccessRight },
    { id: "smb", title: "Turn off SMBv1 on fs-old and give the copier a safe plan", lesson: 1, lessonSlug: "lesson-1", check: smbRight },
    { id: "snmp", title: "Move mon01 to SNMPv3 and keep monitoring working", lesson: 2, lessonSlug: "lesson-2", check: snmpRight },
    { id: "web", title: "Set web01: redirect HTTP, TLS 1.2 and 1.3 only, HSTS, automatic renewal with an owner", lesson: 3, lessonSlug: "lesson-3", check: webRight },
    { id: "dns", title: "Filter DNS with a sinkhole and logging, block direct outside DNS, and flag the one tunnelling client", lesson: 5, lessonSlug: "lesson-5", check: dnsRight },
    { id: "questions", title: "Answer the three closing questions", lesson: 5, lessonSlug: "lesson-5", check: questionsRight },
  ],
  initial: initialProtocolsState,
};
