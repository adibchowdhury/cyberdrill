import { answerOf } from "../dns";
import { dnsFaultServer, HQ_APP01_ADDRESS } from "../machines/dns-fault-server";
import type { MachineState } from "../types";
import type { SimProject } from "./types";

const ZONE = "harborline.local";
const REVERSE = "30.20.10.in-addr.arpa";
const ISP = ["198.51.100.53", "198.51.100.54"];

function zone(state: MachineState, name: string) {
  return state.dns?.zones.find((item) => item.name === name);
}

function appResolves(state: MachineState) {
  const answer = answerOf(state, `hq-app01.${ZONE}`);
  return answer.ok && answer.addresses.length === 1 && answer.addresses[0] === HQ_APP01_ADDRESS;
}

function intranetResolves(state: MachineState) {
  const answer = answerOf(state, `intranet.${ZONE}`);
  return answer.ok && answer.canonical === `hq-app01.${ZONE}` && answer.addresses.length === 1 && answer.addresses[0] === HQ_APP01_ADDRESS;
}

export const fixNameResolutionAcrossTheCompany: SimProject = {
  path: "windows-administration",
  phase: "windows-server-infrastructure",
  module: "dns-administration",
  slug: "fix-name-resolution-across-the-company",
  machine: dnsFaultServer,
  ticket: {
    id: "INC-2027",
    priority: "High",
    from: "Dev Patel, IT Manager",
    title: "Fix name resolution across the company",
    request: `Users can reach websites but not intranet.${ZONE}, and some servers resolve to old addresses. You are signed in to HQ-DC01, the DNS server for ${ZONE}. HQ-APP01 moved and now has the fixed address ${HQ_APP01_ADDRESS}, but its A record still holds an old address. The intranet site runs on HQ-APP01, so intranet must be an alias (CNAME) for it. Create a reverse lookup zone for 10.20.30.0/24 (Active Directory-integrated, replicated to the domain), forward unknown names to the ISP's DNS servers ${ISP.join(" and ")}, and turn on secure dynamic updates for ${ZONE} and the new reverse zone. Check the result with nslookup. Use the DnsServer PowerShell cmdlets: Get-DnsServerZone, Get-DnsServerResourceRecord, Add-DnsServerResourceRecordA, Add-DnsServerResourceRecordCName, Remove-DnsServerResourceRecord, Add-DnsServerPrimaryZone, Set-DnsServerPrimaryZone, Set-DnsServerForwarder and Get-DnsServerForwarder. There is no DNS Manager window in this simulation, and there is no Set-DnsServerResourceRecord: change a record by removing it and adding the right one.`,
    access: { username: "Administrator", password: dnsFaultServer.administratorPassword },
    requirements: [
      `Fix the stale A record for HQ-APP01 (${HQ_APP01_ADDRESS})`,
      "Create a CNAME intranet → HQ-APP01",
      "Add a reverse lookup zone for 10.20.30.0/24",
      `Configure forwarders to the ISP's DNS (${ISP.join(", ")})`,
      "Enable secure dynamic updates",
    ],
  },
  tasks: [
    {
      id: "a-record",
      title: `Make hq-app01.${ZONE} resolve to ${HQ_APP01_ADDRESS} only (remove the stale address)`,
      lessonSlug: "lesson-2",
      check: appResolves,
    },
    {
      id: "cname",
      title: "Create the CNAME intranet pointing to HQ-APP01",
      lessonSlug: "lesson-2",
      check: intranetResolves,
    },
    {
      id: "forwarders",
      title: "Configure the ISP's DNS servers as forwarders",
      lessonSlug: "lesson-3",
      check: (state) => Boolean(state.dns && state.dns.forwarders.length > 0 && state.dns.forwarders.every((item) => ISP.includes(item)) && state.dns.forwarders.includes(ISP[0])),
    },
    {
      id: "reverse",
      title: "Create the Active Directory-integrated reverse lookup zone for 10.20.30.0/24",
      lessonSlug: "lesson-4",
      check: (state) => Boolean(zone(state, REVERSE)?.reverse && zone(state, REVERSE)?.ds),
    },
    {
      id: "secure",
      title: `Set dynamic updates to Secure on ${ZONE} and the reverse zone`,
      lessonSlug: "lesson-5",
      check: (state) => zone(state, ZONE)?.dynamicUpdate === "Secure" && zone(state, REVERSE)?.dynamicUpdate === "Secure",
    },
    {
      id: "verify",
      title: "Verify with nslookup that intranet and hq-app01 resolve to the right address",
      lessonSlug: "lesson-6",
      check: (state) => Boolean(state.dns?.verified.includes(`intranet.${ZONE}`) && state.dns.verified.includes(`hq-app01.${ZONE}`) && intranetResolves(state) && appResolves(state)),
    },
  ],
};
