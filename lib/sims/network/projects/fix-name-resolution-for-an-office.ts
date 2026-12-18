import { fileRecordAdded, forwardersWork, staleAnswerCleared } from "../dns";
import type { DeviceId, MachineState } from "../types";
import type { NetworkProject } from "./types";

const ran = (state: MachineState, device: DeviceId, pattern: RegExp, code = 0) =>
  state.log.some((entry) => entry.device === device && entry.code === code && pattern.test(entry.line));

export const fixNameResolutionForAnOffice: NetworkProject = {
  path: "network-engineering",
  module: "dns",
  slug: "fix-name-resolution-for-an-office",
  lab: "dns",
  ticket: {
    id: "NET-9001",
    title: "Fix Name Resolution for an Office",
    priority: "High",
    from: "Mira Castillo, Office Manager",
    request:
      "Since this morning nobody can open websites by name, and the new file share \\\\files01 will not open either. The internet connection itself looks fine. PC-A is Reception's PC. DNS1 is our Windows DNS server (10.0.10.5) for the corp.local domain, and the file server's address is 10.0.10.20. Please find where the DNS chain breaks and fix it.",
    requirements: [
      "Work from PC-A first to find the problem, then fix it on DNS1 (use the tabs above the terminal)",
      "Outside names such as www.example.com must resolve through DNS1",
      "files01.corp.local must resolve to the file server, 10.0.10.20",
      "Prove from PC-A that both names work without using another DNS server",
    ],
  },
  tasks: [
    { id: "not-connectivity", title: "From PC-A, show the network itself is fine: ping a public IP address (8.8.8.8) and get replies", lesson: 1, check: (s) => ran(s, "pc-a", /^ping 8\.8\.8\.8$/) },
    { id: "client-servers", title: "From PC-A, find which DNS server it uses (ipconfig /all or Get-DnsClientServerAddress)", lesson: 1, check: (s) => ran(s, "pc-a", /^(ipconfig \/all|get-dnsclientserveraddress)/) },
    { id: "compare-resolver", title: "From PC-A, ask a public resolver directly: nslookup www.example.com 8.8.8.8 works, so the data is fine and DNS1 is the problem", lesson: 5, check: (s) => ran(s, "pc-a", /^nslookup www\.example\.com 8\.8\.8\.8$/) },
    { id: "forwarder", title: "On DNS1, replace the dead forwarder with working resolvers (Set-DnsServerForwarder)", lesson: 4, check: forwardersWork },
    { id: "record", title: "On DNS1, add the missing A record for files01 in the corp.local zone", lesson: 3, check: fileRecordAdded },
    { id: "client-cache", title: "On PC-A, clear the stale cached answer (Clear-DnsClientCache or ipconfig /flushdns)", lesson: 4, check: (s) => fileRecordAdded(s) && staleAnswerCleared(s) },
    {
      id: "verify",
      title: "From PC-A, prove both names work through DNS1: ping files01.corp.local and look up www.example.com (nslookup or Resolve-DnsName)",
      lesson: 5,
      check: (s) => forwardersWork(s) && fileRecordAdded(s) && ran(s, "pc-a", /^ping files01(\.corp\.local)?$/) && ran(s, "pc-a", /^(nslookup|resolve-dnsname) www\.example\.com$/),
    },
  ],
};
