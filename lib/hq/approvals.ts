/** The 48-hour rule (see "Ideas and approvals" in docs/agents/conventions.md). No imports, so the tests can run it alone. */
export const APPROVAL_WINDOW_MS = 48 * 60 * 60 * 1000;

export type Approval = {
  /** Goes ahead by itself after 48 hours, or waits for the owner's yes however long that takes. */
  lane: "48-hours" | "needs-yes";
  /** When the owner was told (it was listed in a daily report); null until then, and the clock has not started. */
  asked: number | null;
};

/** Reads the lane and the time asked from an idea file. Anything unclear waits for the owner. */
export function parseApproval(text: string): Approval {
  const lane = /^lane:[ \t]*(\S+)[ \t]*$/im.exec(text)?.[1].toLowerCase();
  const asked = Date.parse(/^asked:[ \t]*(\d{4}-\d{2}-\d{2}T[\d:.]+Z)[ \t]*$/im.exec(text)?.[1] ?? "");
  return { lane: lane === "48-hours" ? "48-hours" : "needs-yes", asked: Number.isNaN(asked) ? null : asked };
}

/** When it goes ahead if the owner says nothing; null when it never does, or the clock has not started. */
export function goesAheadAt({ lane, asked }: Approval) {
  return lane === "48-hours" && asked !== null ? asked + APPROVAL_WINDOW_MS : null;
}
