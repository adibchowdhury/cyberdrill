import { EVERYTHING_FREE } from "@/lib/access-rules";

/**
 * A Stripe payment link for donations, made by the owner. The donation button on /support stays hidden while this is
 * null; the Terms need a line about donations before it is set.
 */
export const DONATION_URL: string | null = null;

export type HelpItem = { question: string; answer: string; link?: { href: string; label: string } };

export const helpItems: HelpItem[] = [
  { question: "Does my progress follow me to another device?", answer: "Yes. While you are signed in, your lessons, projects and saved projects are kept with your account. Sign in on the other device and carry on." },
  { question: "How do I start a project again?", answer: "Open the project and choose Start over or Reset in its menu or task panel. That project goes back to the beginning. Your other work stays as it is." },
  { question: "Can I use HackLynx on a phone?", answer: "Lessons work well on a phone. Projects copy real computer screens, so they are much easier on a computer." },
  { question: "How do I change my email, password or name?", answer: "Go to Settings. We ask for your current password before your email or password changes.", link: { href: "/account", label: "Open Settings" } },
  { question: "I forgot my password", answer: "Ask for a reset link and we email it to you. Check your spam folder if it does not arrive in a few minutes.", link: { href: "/forgot-password", label: "Reset your password" } },
  EVERYTHING_FREE
    ? { question: "What does HackLynx cost?", answer: "Every lesson and project is free right now. You only need an account, and we do not ask for a card." }
    : { question: "How do I cancel my plan?", answer: "Go to Settings and choose Manage billing. You keep Pro until the end of the time you paid for.", link: { href: "/account", label: "Open Settings" } },
  { question: "How do I delete my account?", answer: "Go to Settings and choose Delete account. It removes your account and everything saved to it, and it cannot be undone.", link: { href: "/account", label: "Open Settings" } },
];
