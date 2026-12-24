import type { Metadata } from "next";
import { connection } from "next/server";
import { AccountArea } from "@/components/account/account-area";
import { ProfileView } from "@/components/account/profile-view";
import { getViewer, redirectToLogin } from "@/lib/access";
import { displayName } from "@/lib/account/profile";
import { readAccount } from "@/lib/account/session";
import { learningPaths } from "@/lib/path/paths";
import { unpublishedLessonKeys } from "@/lib/progress/published";

export const metadata: Metadata = {
  title: "Profile",
  description: "Your HackLynx profile: what you have finished and what you are working toward.",
  robots: { index: false, follow: false },
};

export const instant = false;

export default async function ProfilePage() {
  await connection();
  const viewer = await getViewer();
  if (!viewer.signedIn) redirectToLogin("/profile", "/dashboard");
  const { email, profile, createdAt } = await readAccount();

  return (
    <AccountArea current="/profile">
      <ProfileView
        profile={profile}
        name={displayName(profile, email) || "Your profile"}
        memberSince={createdAt ? new Date(createdAt).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" }) : null}
        paths={learningPaths.filter((path) => path.status === "available").map(({ slug, title, color }) => ({ slug, title, color, unpublished: unpublishedLessonKeys(slug) }))}
      />
    </AccountArea>
  );
}
