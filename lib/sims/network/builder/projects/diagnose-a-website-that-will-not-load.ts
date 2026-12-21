import { lastProbe, probed } from "../apps";
import type { BuilderState } from "../types";
import type { BuilderProject } from "./types";

/**
 * Diagnose a Website That Will Not Load. The staff portal answers ping and TCP 443 but browsers refuse it. The learner tests
 * from the clients, finds that the server sends only its own certificate, fixes it on the server, then checks the phones'
 * mail ports and the remote administration ports. Everything is read from the state their commands produced.
 */

const get = (state: BuilderState, id: string) => state.devices.find((item) => item.id === id);
const matches = (state: BuilderState, pattern: RegExp) => (state.probes ?? []).some((entry) => pattern.test(entry));
const latest = (state: BuilderState, pattern: RegExp) => [...(state.probes ?? [])].reverse().find((entry) => pattern.test(entry));

const chainFixed = (state: BuilderState) => {
  const cert = get(state, "portal")?.app?.cert;
  return !!cert && cert.intermediateStored && cert.chainSent && get(state, "portal")!.app!.services.w3svc.state === "running";
};

const mailFixed = (state: BuilderState) => {
  const mail = get(state, "mail")?.app;
  return !!mail && mail.services.msexchangefrontendtransport.state === "running" && !!latest(state, /^tnc\|[^|]+\|mail\|587\|1$/) && !!latest(state, /^tnc\|[^|]+\|mail\|993\|1$/);
};

const remoteFixed = (state: BuilderState) => {
  const portal = get(state, "portal")?.app;
  if (!portal) return false;
  const telnet = portal.services.tlntsvr;
  const ssh = portal.services.sshd;
  const lastSsh = latest(state, /^tnc\|[^|]+\|portal\|22\|/);
  const lastTelnet = latest(state, /^tnc\|[^|]+\|portal\|23\|/);
  return telnet.state === "stopped" && telnet.start === "disabled" && ssh.state === "running" && lastSsh?.endsWith("|1") === true && lastTelnet?.endsWith("|0") === true;
};

export const diagnoseAWebsiteThatWillNotLoad: BuilderProject = {
  path: "network-engineering",
  module: "application-protocols",
  slug: "diagnose-a-website-that-will-not-load",
  ticket: {
    id: "NET-13001",
    title: "Diagnose a Website That Will Not Load",
    priority: "High",
    from: "Marta Okafor, Operations Manager",
    request:
      "The new staff portal (https://portal.corp.example) will not open for most of us. Ping works and the IT desk says the server is up, yet browsers show a certificate warning and curl gives an error. Hamid says it loads fine on his laptop. Please find the real cause from the clients, fix it on the server, and while you are on PORTAL and MAIL, check the phones' mail ports and the way administrators connect remotely.",
    requirements: [
      "Reproduce the failure from the KIOSK and narrow it down layer by layer: name, TCP port, TLS.",
      "Fix the cause on the server, not on the clients, and prove the portal now loads from the KIOSK.",
      "The phones can read mail but cannot send it. Find the port that is not answering on MAIL and restore it.",
      "Administrators must manage PORTAL over an encrypted protocol only, and Telnet must stay off.",
    ],
  },
  facts: [
    "Machines: OFFICE-PC (Marta, 10.10.5.41), KIOSK (reception, 10.10.5.60) and HAMID-LAPTOP (10.10.5.77) are on the user network. PORTAL (portal.corp.example, 10.20.0.30) and MAIL (mail.corp.example, 10.20.0.40) are on the server network, behind R1.",
    "Open the command prompt of each machine from the device list. Clients can run curl, Test-NetConnection and openssl s_client. Servers can also run sc, net, certutil and iisreset.",
    "The portal's certificate was issued by Corp Issuing CA 1. The intermediate certificate file is on PORTAL at C:\\Certs\\Corp-Issuing-CA-1.cer. Hamid installed that CA on his laptop for the old intranet.",
    "Services on PORTAL: w3svc (web), tlntsvr (Telnet), sshd (OpenSSH). Services on MAIL: msexchangetransport (port 25), msexchangefrontendtransport (submission, port 587) and msexchangeimap4 (IMAP over TLS, port 993). Use sc query state= all to see a server's services. Supplier file uploads will use SFTP, which runs inside SSH on port 22.",
    "Today is 17 December 2026 and every clock in the office is correct.",
  ],
  devices: [
    {
      id: "r1",
      kind: "router",
      name: "R1",
      x: 50,
      y: 18,
      ifaces: {
        "GigabitEthernet0/0": { ip: "10.10.5.1", mask: "255.255.255.0", shutdown: false },
        "GigabitEthernet0/1": { ip: "10.20.0.1", mask: "255.255.255.0", shutdown: false },
      },
    },
    { id: "swuser", kind: "switch", name: "SW-USER", x: 22, y: 52 },
    { id: "swsrv", kind: "switch", name: "SW-SRV", x: 76, y: 52 },
    { id: "pc", kind: "pc", name: "OFFICE-PC", x: 8, y: 86, ifaces: { Ethernet0: { ip: "10.10.5.41", mask: "255.255.255.0" } }, gateway: "10.10.5.1", app: { services: {}, listens: [] } },
    { id: "kiosk", kind: "pc", name: "KIOSK", x: 25, y: 86, ifaces: { Ethernet0: { ip: "10.10.5.60", mask: "255.255.255.0" } }, gateway: "10.10.5.1", app: { services: {}, listens: [] } },
    { id: "hamid", kind: "pc", name: "HAMID-LAPTOP", x: 42, y: 86, ifaces: { Ethernet0: { ip: "10.10.5.77", mask: "255.255.255.0" } }, gateway: "10.10.5.1", app: { services: {}, listens: [], trustsIntermediate: true } },
    {
      id: "portal",
      kind: "server",
      name: "PORTAL",
      x: 66,
      y: 86,
      ifaces: { Ethernet0: { ip: "10.20.0.30", mask: "255.255.255.0" } },
      gateway: "10.20.0.1",
      app: {
        fqdn: "portal.corp.example",
        services: {
          w3svc: { display: "World Wide Web Publishing Service", state: "running", start: "auto" },
          tlntsvr: { display: "Telnet", state: "running", start: "auto" },
          sshd: { display: "OpenSSH SSH Server", state: "stopped", start: "manual" },
        },
        listens: [
          { port: 80, service: "w3svc" },
          { port: 443, service: "w3svc" },
          { port: 23, service: "tlntsvr" },
          { port: 22, service: "sshd" },
        ],
        cert: { subject: "portal.corp.example", issuer: "Corp Issuing CA 1", san: ["portal.corp.example"], notBefore: "Dec 10 08:00:00 2026 GMT", notAfter: "Mar 10 08:00:00 2027 GMT", intermediateStored: false, chainSent: false },
      },
    },
    {
      id: "mail",
      kind: "server",
      name: "MAIL",
      x: 86,
      y: 86,
      ifaces: { Ethernet0: { ip: "10.20.0.40", mask: "255.255.255.0" } },
      gateway: "10.20.0.1",
      app: {
        fqdn: "mail.corp.example",
        services: {
          msexchangetransport: { display: "Microsoft Exchange Transport", state: "running", start: "auto" },
          msexchangefrontendtransport: { display: "Microsoft Exchange Frontend Transport", state: "stopped", start: "auto" },
          msexchangeimap4: { display: "Microsoft Exchange IMAP4", state: "running", start: "auto" },
        },
        listens: [
          { port: 25, service: "msexchangetransport" },
          { port: 587, service: "msexchangefrontendtransport" },
          { port: 993, service: "msexchangeimap4" },
        ],
      },
    },
  ],
  cables: [
    { type: "straight", a: ["r1", "GigabitEthernet0/0"], b: ["swuser", "FastEthernet0/1"] },
    { type: "straight", a: ["swuser", "FastEthernet0/2"], b: ["pc", "Ethernet0"] },
    { type: "straight", a: ["swuser", "FastEthernet0/3"], b: ["kiosk", "Ethernet0"] },
    { type: "straight", a: ["swuser", "FastEthernet0/4"], b: ["hamid", "Ethernet0"] },
    { type: "straight", a: ["r1", "GigabitEthernet0/1"], b: ["swsrv", "FastEthernet0/1"] },
    { type: "straight", a: ["swsrv", "FastEthernet0/2"], b: ["portal", "Ethernet0"] },
    { type: "straight", a: ["swsrv", "FastEthernet0/3"], b: ["mail", "Ethernet0"] },
  ],
  tasks: [
    { id: "reproduce", title: "From the KIOSK, run curl -v https://portal.corp.example and see where the request fails", lesson: 1, check: (state) => probed(state, "curl|kiosk|portal|60") },
    { id: "narrow", title: "Run Test-NetConnection portal.corp.example -Port 443 from a client and see that TCP connects", lesson: 1, check: (state) => matches(state, /^tnc\|[^|]+\|portal\|443\|1$/) },
    { id: "inspect", title: "Run openssl s_client against the portal and find what the server presents", lesson: 2, check: (state) => matches(state, /^openssl\|[^|]+\|portal\|missing$/) },
    { id: "fix", title: "On PORTAL, install the intermediate certificate in the CA store and restart the web service so it is sent", lesson: 2, check: chainFixed },
    { id: "verify", title: "From the KIOSK, curl the portal again and get a 200 response with the certificate verified", lesson: 1, check: (state) => chainFixed(state) && lastProbe(state, "curl|kiosk|portal|")?.endsWith("|200") === true },
    { id: "mail", title: "Find the mail port that is not answering on MAIL, restore its service, and test ports 587 and 993", lesson: 3, check: mailFixed },
    { id: "remote", title: "Stop and disable Telnet on PORTAL, start SSH, and test port 22 open and port 23 closed", lesson: 5, check: remoteFixed },
  ],
};
