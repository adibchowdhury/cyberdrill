/**
 * What is new on HackLynx, shown in the notifications bell. Add an entry when something learners will notice goes live:
 * a new id, the time it went live, one short sentence, and the page to open.
 */
export type NewsItem = { id: string; at: string; text: string; href: string };

export const news: NewsItem[] = [
  { id: "2026-12-24-account", at: "2026-12-24T07:30:00.000Z", text: "You now have a profile page, light mode and more settings", href: "/profile" },
  { id: "2026-12-24-projects", at: "2026-12-24T06:26:00.000Z", text: "The Projects page has a new look, with tasks done and saved projects", href: "/projects" },
];
