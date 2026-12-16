"use client";

import { useEffect } from "react";
import { startProgressSync } from "@/lib/progress/sync";

/** Saves lesson progress to the signed-in learner's account. Renders nothing. */
export function ProgressSync() {
  useEffect(() => {
    if (!process.env.NEXT_PUBLIC_SUPABASE_URL) return;
    return startProgressSync();
  }, []);
  return null;
}
