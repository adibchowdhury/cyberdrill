import { redirect } from "next/navigation";
import { getViewer, redirectToLogin as loginRedirect } from "@/lib/access";

export async function academySignedIn() {
  return (await getViewer()).signedIn;
}

export function redirectToLogin(nextPath: string): never {
  loginRedirect(nextPath, "/interview-academy");
}

/** The Interview Academy is all Pro: free accounts go back to its overview, which explains. */
export async function requireAcademySession(nextPath: string) {
  const viewer = await getViewer();
  if (!viewer.signedIn) redirectToLogin(nextPath);
  if (!viewer.pro) redirect("/interview-academy");
}
