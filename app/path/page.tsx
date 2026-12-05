import type { Metadata } from "next";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Learning Path",
  description: "Your CyberDrill learning path.",
};

export const instant = false;

export default async function LearningPathPage() {
  await connection();

  let signedIn = false;
  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getClaims();
    signedIn = Boolean(data?.claims?.sub);
  } catch {
    signedIn = false;
  }
  if (!signedIn) redirect("/login");

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-3xl font-semibold tracking-tight text-foreground">Learning Path</h1>
      <p className="mt-3 text-base leading-7 text-muted">
        Coming soon. This is where the guided path through all 7 domains will live.
      </p>
    </div>
  );
}
