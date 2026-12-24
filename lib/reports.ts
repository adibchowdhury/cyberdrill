/** Issue reports from the top bar. The same rules are in the database (supabase/migrations/20261224120000_issue_reports.sql). */
export const reportKinds = [
  { id: "broken", label: "Something is broken" },
  { id: "lesson", label: "Lesson mistake" },
  { id: "project", label: "Project problem" },
  { id: "other", label: "Other" },
] as const;

export type ReportKind = (typeof reportKinds)[number]["id"];

export const REPORT_MIN = 10;
export const REPORT_MAX = 2000;

export type Report = { kind: ReportKind; message: string; page: string | null };

export function readReport(input: { kind: unknown; message: unknown; page: unknown }): Report | { error: string } {
  const kind = reportKinds.find((option) => option.id === input.kind)?.id;
  if (!kind) return { error: "Choose what kind of issue it is." };
  const message = typeof input.message === "string" ? input.message.replace(/\r\n/g, "\n").replace(/\u0000/g, "").trim() : "";
  const length = [...message].length;
  if (length < REPORT_MIN) return { error: "Tell us a little more about what happened." };
  if (length > REPORT_MAX) return { error: `Please keep it under ${REPORT_MAX.toLocaleString("en-US")} characters.` };
  // Only the page itself: anything after ? or # could hold something private.
  const page = typeof input.page === "string" ? input.page.split(/[?#]/)[0] : "";
  return { kind, message, page: /^\/[\w\-/.~%]{0,298}$/.test(page) ? page : null };
}
