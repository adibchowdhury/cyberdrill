import type { LogEvent, LogSource, SearchSummary, SocScenario } from "./types";

/** Fields every source has, then the fields of each source. */
export const FIELDS: Record<LogSource, string[]> = {
  linux_auth: ["action", "user", "src_ip", "src_port", "method", "invalid", "program"],
  windows_security: ["event_id", "user", "src_ip", "logon_type", "process", "parent", "service", "encryption", "task", "command_line"],
  firewall: ["action", "src_ip", "dst_ip", "dst_port", "proto"],
  proxy: ["src_ip", "user", "url_host", "url_path", "method", "status", "day", "user_agent", "path"],
  dns: ["src_ip", "query", "rcode"],
  zeek_conn: ["uid", "src_ip", "dst_ip", "dst_port", "proto", "service", "duration", "orig_bytes", "resp_bytes", "gap"],
  zeek_ssl: ["uid", "src_ip", "dst_ip", "server_name", "version", "ja4"],
  hr_app: ["action", "outcome", "user", "src_ip", "records"],
};
const COMMON = ["source", "host", "hour"];

export type QueryResult =
  | { ok: false; error: string }
  | { ok: true; kind: "events"; events: LogEvent[]; matched: number; summary: SearchSummary }
  | { ok: true; kind: "table"; columns: string[]; rows: string[][]; matched: number; summary: SearchSummary };

function tokenize(text: string) {
  const tokens: string[] = [];
  const pattern = /(?:[^\s"]+="[^"]*"|[^\s"]+!="[^"]*"|"[^"]*"|\S+)/g;
  for (const match of text.matchAll(pattern)) tokens.push(match[0]);
  return tokens;
}

const unquote = (value: string) => value.replace(/^"(.*)"$/, "$1");

function wildcard(pattern: string) {
  const escaped = pattern.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*");
  return new RegExp(`^${escaped}$`, "i");
}

function fieldValue(event: LogEvent, field: string) {
  if (field === "source") return event.source;
  if (field === "host") return event.host;
  // Every event has an hour (00 to 23), so a search can bucket by it like a time chart.
  if (field === "hour") return String(Math.floor(event.ts / 3600)).padStart(2, "0");
  return event.fields[field];
}

const clock = (ts: number) => `${String(Math.floor(ts / 3600)).padStart(2, "0")}:${String(Math.floor(ts / 60) % 60).padStart(2, "0")}:${String(ts % 60).padStart(2, "0")}`;

/**
 * The simulator's search language, in the style of SIEM search boxes:
 *   source=linux_auth action=failed | stats count by src_ip | sort -count | head 5
 * Terms before the first pipe are ANDed. `field=value` and `field!=value` accept * wildcards, a bare word
 * searches the raw line, and quotes hold spaces. After a pipe: stats count [by field], sort [-]field,
 * head N, table a,b,c, dedup field, lookup table field (adds the table's columns, such as a department).
 */
export function runQuery(scenario: SocScenario, query: string): QueryResult {
  const text = query.trim();
  if (!text) return { ok: false, error: "Type a search, for example: source=linux_auth action=failed" };
  const [search, ...stages] = text.split("|").map((part) => part.trim());
  const terms: SearchSummary["terms"] = [];
  const words: string[] = [];
  for (const token of tokenize(search)) {
    if (/^(or|and|not)$/i.test(token)) {
      if (token.toLowerCase() === "and") continue;
      return { ok: false, error: `"${token}" is not supported. Terms are combined with AND; use field!=value to exclude, or run two searches.` };
    }
    const match = /^([A-Za-z_0-9]+)(!=|=)(.*)$/.exec(token);
    if (match) {
      terms.push({ field: match[1].toLowerCase(), op: match[2] as "=" | "!=", value: unquote(match[3]) });
    } else {
      words.push(unquote(token).toLowerCase());
    }
  }
  const sources = terms.filter((term) => term.field === "source" && term.op === "=").map((term) => term.value.toLowerCase());
  for (const term of terms) {
    const known = new Set([...COMMON, ...Object.values(FIELDS).flat()]);
    if (!known.has(term.field)) return { ok: false, error: `Unknown field "${term.field}". Fields: ${[...COMMON, ...[...new Set(Object.values(FIELDS).flat())]].join(", ")}.` };
    if (term.field === "source" && !(term.value.toLowerCase() in FIELDS)) return { ok: false, error: `Unknown source "${term.value}". Sources: ${Object.keys(FIELDS).join(", ")}.` };
  }
  let events = scenario.events.filter((event) => {
    for (const term of terms) {
      const actual = fieldValue(event, term.field);
      const hit = actual !== undefined && wildcard(term.value).test(actual);
      if (term.op === "=" ? !hit : hit) return false;
    }
    return words.every((word) => event.raw.toLowerCase().includes(word));
  });
  const matched = events.length;
  const summary: SearchSummary = { query: text, ok: true, sources, terms, statsBy: null, matched };
  let columns: string[] | null = null;
  let rows: string[][] | null = null;
  for (const stage of stages) {
    const parts = stage.split(/\s+/);
    const name = parts[0]?.toLowerCase();
    if (name === "stats") {
      const match = /^stats\s+count(?:\s+by\s+([A-Za-z_0-9]+))?$/i.exec(stage);
      if (!match) return { ok: false, error: "Use: stats count by <field>" };
      const by = match[1]?.toLowerCase();
      if (by && !events.some((event) => fieldValue(event, by) !== undefined) && events.length > 0) return { ok: false, error: `Field "${by}" is not in these events.` };
      const counts = new Map<string, number>();
      for (const event of events) counts.set(by ? (fieldValue(event, by) ?? "(none)") : "all", (counts.get(by ? (fieldValue(event, by) ?? "(none)") : "all") ?? 0) + 1);
      columns = by ? [by, "count"] : ["count"];
      rows = [...counts.entries()].map(([key, count]) => (by ? [key, String(count)] : [String(count)]));
      summary.statsBy = by ?? "";
    } else if (name === "sort") {
      const key = parts[1];
      if (!key) return { ok: false, error: "Use: sort <field> or sort -<field>" };
      const descending = key.startsWith("-");
      const field = key.replace(/^[-+]/, "").toLowerCase();
      if (rows && columns) {
        const index = columns.indexOf(field);
        if (index < 0) return { ok: false, error: `Field "${field}" is not in the results. Columns: ${columns.join(", ")}.` };
        rows = [...rows].sort((a, b) => {
          const left = Number(a[index]);
          const right = Number(b[index]);
          const order = Number.isNaN(left) || Number.isNaN(right) ? a[index].localeCompare(b[index]) : left - right;
          return descending ? -order : order;
        });
      } else {
        if (field === "time") events = [...events].sort((a, b) => (descending ? b.ts - a.ts : a.ts - b.ts));
        else events = [...events].sort((a, b) => (fieldValue(a, field) ?? "").localeCompare(fieldValue(b, field) ?? "") * (descending ? -1 : 1));
      }
    } else if (name === "head") {
      const count = Number(parts[1] ?? "10");
      if (!Number.isInteger(count) || count < 1) return { ok: false, error: "Use: head <number>" };
      if (rows) rows = rows.slice(0, count);
      else events = events.slice(0, count);
    } else if (name === "table") {
      const wanted = stage.slice(5).split(",").map((field) => field.trim().toLowerCase()).filter(Boolean);
      if (wanted.length === 0 || rows) return { ok: false, error: "Use: table field1,field2 on events" };
      columns = wanted;
      rows = events.map((event) => wanted.map((field) => (field === "time" ? clock(event.ts) : (fieldValue(event, field) ?? ""))));
    } else if (name === "dedup") {
      const field = parts[1]?.toLowerCase();
      if (!field || rows) return { ok: false, error: "Use: dedup <field> on events" };
      const seen = new Set<string>();
      events = events.filter((event) => {
        const key = fieldValue(event, field) ?? "";
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
    } else if (name === "lookup") {
      const table = parts[1]?.toLowerCase();
      const key = parts[2]?.toLowerCase();
      if (!table || !key || rows) return { ok: false, error: "Use: lookup <table> <field> on events, for example lookup hr_users user" };
      const data = scenario.lookups?.[table];
      if (!data) return { ok: false, error: `Unknown lookup table "${parts[1]}". Tables: ${Object.keys(scenario.lookups ?? {}).join(", ") || "none"}.` };
      events = events.map((event) => {
        const extra = data[(fieldValue(event, key) ?? "").toLowerCase()];
        return extra ? { ...event, fields: { ...event.fields, ...extra } } : event;
      });
    } else {
      return { ok: false, error: `Unknown command "${parts[0]}". Supported: stats count by, sort, head, table, dedup, lookup.` };
    }
  }
  if (columns && rows) return { ok: true, kind: "table", columns, rows, matched, summary };
  return { ok: true, kind: "events", events, matched, summary };
}

export { clock };
