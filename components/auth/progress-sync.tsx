"use client";

import { useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import { setCurrentUser } from "@/lib/progress/account";
import { startProgressSync } from "@/lib/progress/sync";

/**
 * Tells the browser storage code who is signed in, and saves their progress to the account.
 * The session lives in cookies, so it is read from the Supabase client here. Renders nothing.
 */
export function ProgressSync() {
  useEffect(() => {
    if (!process.env.NEXT_PUBLIC_SUPABASE_URL) {
      setCurrentUser(null);
      return;
    }
    const supabase = createClient();
    let stop = () => {};
    let syncing: string | null | undefined;
    let closed = false;

    // Sign-in and sign-out do not reload the page, so restart sync for whoever is signed in now.
    const apply = (id: string | null) => {
      if (closed) return;
      setCurrentUser(id);
      if (id === syncing) return;
      syncing = id;
      stop();
      stop = id ? startProgressSync(id) : () => {};
    };

    supabase.auth
      .getSession()
      .then(({ data }) => apply(data.session?.user?.id ?? null))
      .catch(() => undefined);
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      const id = session?.user?.id ?? null;
      // Supabase calls made inside this callback can deadlock, so start sync just after it.
      setTimeout(() => apply(id), 0);
    });
    return () => {
      closed = true;
      data.subscription.unsubscribe();
      stop();
    };
  }, []);
  return null;
}
