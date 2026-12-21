import { permanentRedirect } from "next/navigation";

/**
 * /learn was an early sample catalog (25 lessons, most marked "Coming soon"). The learning paths
 * replaced it, so it sends visitors there.
 */
export default function LearnPage() {
  permanentRedirect("/path");
}
