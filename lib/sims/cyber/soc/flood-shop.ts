import { evaluate } from "./firewall";
import { initialState } from "./project";
import { FLOOD_ASSETS, FLOOD_EVENTS, FLOOD_PROBES, FLOOD_RULES, MAX_PER_ADDRESS, TOP_PATH } from "./scenarios/flood-shop";
import type { SearchSummary, SocProject, SocState } from "./types";

type Term = SearchSummary["terms"][number];
const has = (term: Term, field: string, value: string) => term.field === field && term.op === "=" && term.value.toLowerCase() === value.toLowerCase();
const found = (state: SocState, test: (search: SearchSummary) => boolean) => state.searches.some((search) => search.ok && search.matched > 0 && test(search));
const said = (value: string | undefined, expected: string) => (value ?? "").trim().toLowerCase() === expected.toLowerCase();

export const prepareForATrafficFlood: SocProject = {
  kind: "soc",
  path: "cybersecurity",
  phase: "network-defence",
  module: "web-proxies-and-denial-of-service-defence",
  slug: "prepare-for-a-traffic-flood",
  ticket: {
    id: "REQ-4026",
    priority: "Normal",
    from: "Tomas Novak - Web Team Lead",
    title: "Prepare for a Traffic Flood",
    request:
      "The shop was unusable for 40 minutes during Friday's sale, though the server's CPU looked fine for most of it. Marketing says it was just customers. Read the proxy log to see what really hit us, then make the firewall force every visitor through the reverse proxy so the next flood meets the proxy first.",
    requirements: [
      "Find the page that took the load and show it came from many addresses, not a few.",
      "Visitors reach the reverse proxy on 443, and only the proxy reaches the web server (port 8080).",
      "The web server must not call out to the internet.",
      "Choose the response that works against this kind of flood.",
    ],
  },
  scenario: { host: "nfs-fw01", hostIp: "10.20.30.1", events: FLOOD_EVENTS, alerts: [], packets: [], processes: [], connections: [], rules: FLOOD_RULES, probes: FLOOD_PROBES, assets: FLOOD_ASSETS },
  tabs: ["siem", "firewall", "findings"],
  siem: { label: "Search the shop proxy log", placeholder: "source=proxy | stats count by url_path | sort -count" },
  findingsForm: {
    intro: "Write each answer from your own search results.",
    zero: "The path that received the most requests",
    failures: "The most requests any single address sent to that path",
    controlLegend: "Which response works against a flood spread over many addresses?",
  },
  controls: [
    { id: "upstream", label: "Rate limit the search path at the reverse proxy and put the shop behind a CDN or upstream DDoS protection, with a written response plan" },
    { id: "block", label: "Block the busiest source addresses one by one as they appear" },
    { id: "bandwidth", label: "Buy a bigger internet link, because the link must have been full" },
    { id: "restart", label: "Restart the web server whenever it slows down" },
  ],
  tasks: [
    {
      id: "path",
      title: "Count proxy requests by path and find the page that took the load",
      lesson: 4,
      lessonSlug: "lesson-4",
      check: (state) => found(state, (search) => search.sources.includes("proxy") && search.statsBy === "url_path") && said(state.findings.zero, TOP_PATH),
    },
    {
      id: "many",
      title: "Count that path's requests by source address",
      lesson: 4,
      lessonSlug: "lesson-4",
      check: (state) => found(state, (search) => search.sources.includes("proxy") && search.statsBy === "src_ip" && search.terms.some((term) => has(term, "url_path", TOP_PATH))) && said(state.findings.failures, String(MAX_PER_ADDRESS)),
    },
    {
      id: "proxy",
      title: "Make the proxy the only way in, and the only way to the web server",
      lesson: 3,
      lessonSlug: "lesson-3",
      check: (state, scenario) => {
        const verdict = (id: string) => evaluate(state.rules, scenario.probes.find((probe) => probe.id === id)!).action;
        return verdict("customer-proxy") === "allow" && verdict("flood-direct") === "deny" && verdict("proxy-backend") === "allow";
      },
    },
    {
      id: "egress",
      title: "Stop the web server calling out to the internet",
      lesson: 2,
      lessonSlug: "lesson-2",
      check: (state, scenario) => evaluate(state.rules, scenario.probes.find((probe) => probe.id === "server-egress")!).action === "deny",
    },
    { id: "response", title: "Choose the response that works against a distributed flood", lesson: 5, lessonSlug: "lesson-5", check: (state) => state.findings.control === "upstream" },
  ],
  initial: () => ({ ...initialState("prepare-for-a-traffic-flood", FLOOD_RULES), tab: "siem", viewed: ["siem"] }),
};
