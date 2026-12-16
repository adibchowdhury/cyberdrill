"use client";

import { useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import { startProgressSync } from "@/lib/progress/sync";

/** Saves lesson progress to the signed-in learner's account. Renders nothing. */
export function ProgressSync() {
  useEffect(() => {
    if (!process.env.NEXT_PUBLIC_SUPABASE_URL) return;
    let stop = startProgressSync();
    let lastUser: string | undefined;
    // Sign-in and sign-out do not reload the page, so restart sync for whoever is signed in now.
    const { data } = createClient().auth.onAuthStateChange((_event, session) => {
      const id = session?.user?.id;
      if (id === lastUser) return;
      lastUser = id;
      stop();
      stop = startProgressSync();
    });
    return () => {
      data.subscription.unsubscribe();
      stop();
    };
  }, []);
  return null;
}
