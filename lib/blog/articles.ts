import fs from "node:fs";
import path from "node:path";
import { parseMarkdown, type Block } from "@/lib/path/markdown";

/*
 * Blog articles are markdown files in content/blog/<slug>.md. Each starts with a header between two `---` lines:
 * title, description, date (YYYY-MM-DD), topic, image and imageAlt, and `updated` when the article changes later.
 * The body is the same markdown as lessons, plus `## Section`, `[links](https://...)` and pictures on a line of
 * their own: `![What it shows](/blog/picture.webp "Caption")`. Pictures are 1600 by 900.
 */

export type ArticleBlock = Block | { type: "section"; id: string; text: string } | { type: "picture"; src: string; alt: string; caption: string | null };

export type Article = {
  slug: string;
  title: string;
  description: string;
  date: string;
  updated: string | null;
  topic: string;
  image: string;
  imageAlt: string;
  minutes: number;
  blocks: ArticleBlock[];
};

const DIRECTORY = path.join(process.cwd(), "content", "blog");
const SECTION = /^##\s+(.+)$/;
const PICTURE = /^!\[([^\]]+)\]\((\/[^\s)]+)(?:\s+"([^"]+)")?\)\s*$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

function sectionId(text: string) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function parseBody(body: string): ArticleBlock[] {
  const blocks: ArticleBlock[] = [];
  let lines: string[] = [];
  let inCode = false;
  const flush = () => {
    blocks.push(...parseMarkdown(lines.join("\n")));
    lines = [];
  };
  for (const line of body.split("\n")) {
    if (line.trimStart().startsWith("```")) inCode = !inCode;
    const section = inCode ? null : SECTION.exec(line);
    const picture = inCode ? null : PICTURE.exec(line);
    if (section) {
      flush();
      blocks.push({ type: "section", id: sectionId(section[1]), text: section[1].trim() });
    } else if (picture) {
      flush();
      blocks.push({ type: "picture", alt: picture[1], src: picture[2], caption: picture[3] ?? null });
    } else {
      lines.push(line);
    }
  }
  flush();
  return blocks;
}

export function parseArticle(slug: string, source: string): Article {
  const parts = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(source.replace(/\r\n/g, "\n"));
  if (!parts) throw new Error(`content/blog/${slug}.md has no header`);
  const header = new Map(
    parts[1].split("\n").map((line) => {
      const colon = line.indexOf(":");
      return [line.slice(0, colon).trim(), line.slice(colon + 1).trim()] as const;
    }),
  );
  const need = (key: string) => {
    const value = header.get(key);
    if (!value) throw new Error(`content/blog/${slug}.md has no ${key}`);
    return value;
  };
  const date = need("date");
  const updated = header.get("updated") || null;
  for (const day of [date, updated]) if (day && !DAY.test(day)) throw new Error(`content/blog/${slug}.md: write dates as YYYY-MM-DD`);
  return {
    slug,
    title: need("title"),
    description: need("description"),
    date,
    updated,
    topic: need("topic"),
    image: need("image"),
    imageAlt: need("imageAlt"),
    minutes: Math.max(1, Math.round(parts[2].split(/\s+/).length / 230)),
    blocks: parseBody(parts[2]),
  };
}

const articles: Article[] = fs
  .readdirSync(DIRECTORY)
  .filter((file) => file.endsWith(".md"))
  .map((file) => parseArticle(file.slice(0, -3), fs.readFileSync(path.join(DIRECTORY, file), "utf8")))
  .sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title));

/** Every article, newest first. */
export function allArticles() {
  return articles;
}

export function getArticle(slug: string) {
  return articles.find((article) => article.slug === slug) ?? null;
}

export function articleHref(article: Pick<Article, "slug">) {
  return `/blog/${article.slug}`;
}

/** "December 25, 2026", the same day in every time zone. */
export function longDate(day: string) {
  return new Date(`${day}T00:00:00Z`).toLocaleDateString("en-US", { dateStyle: "long", timeZone: "UTC" });
}
