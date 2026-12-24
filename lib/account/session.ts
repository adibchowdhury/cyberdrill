import { readProfile, type Profile } from "@/lib/account/profile";
import { createClient } from "@/lib/supabase/server";

export type AccountDetails = { userId: string | null; email: string | null; profile: Profile; createdAt: string | null };

const NOBODY: AccountDetails = { userId: null, email: null, profile: { name: "", occupation: "", goal: "" }, createdAt: null };

/** The signed-in learner's own details, fresh from Supabase. Empty when they cannot be read, so a page still opens. */
export async function readAccount(): Promise<AccountDetails> {
  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getUser();
    if (!data.user) return NOBODY;
    return { userId: data.user.id, email: data.user.email ?? null, profile: readProfile(data.user.user_metadata), createdAt: data.user.created_at };
  } catch {
    return NOBODY;
  }
}
