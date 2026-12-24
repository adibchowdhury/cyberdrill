"use server";

import { readReport } from "@/lib/reports";
import { createClient } from "@/lib/supabase/server";

export type ReportState = { sent: boolean; error: string | null };

/** Saves a learner's issue report. Row level security ties it to their account (supabase/migrations). */
export async function sendReport(_state: ReportState, formData: FormData): Promise<ReportState> {
  const report = readReport({ kind: formData.get("kind"), message: formData.get("message"), page: formData.get("page") });
  if ("error" in report) return { sent: false, error: report.error };
  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getUser();
    if (!data.user) return { sent: false, error: "Your session has ended. Log in again, then send your report." };
    const { error } = await supabase.from("issue_reports").insert(report);
    if (!error) return { sent: true, error: null };
    if (error.message.includes("limit reached")) return { sent: false, error: "You have sent a lot of reports today. Please try again tomorrow, or email us from the Contact page." };
    console.error(`Issue report not saved: ${error.code}`);
  } catch {
    console.error("Issue report not saved: could not reach the database");
  }
  return { sent: false, error: "We could not send your report just now. Please try again in a moment." };
}
