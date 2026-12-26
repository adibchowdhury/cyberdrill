import type { Metadata } from "next";
import { ArticleCard } from "@/components/blog/article-card";
import { Enter } from "@/components/layout/enter";
import { allArticles } from "@/lib/blog/articles";
import { pageMeta } from "@/lib/site";

export const metadata: Metadata = {
  ...pageMeta("Blog", "Plain-English articles on IT and cybersecurity: how-tos, career advice, tech news explained and stories from the field."),
  alternates: { canonical: "/blog" },
};

export default function BlogPage() {
  const [newest, ...older] = allArticles();
  return (
    <div className="mx-auto max-w-[1360px] pt-4 pb-20">
      <Enter as="header">
        <h1 className="font-display text-[clamp(3.2rem,5.6vw,5.6rem)] leading-[0.98] tracking-[0.02em] uppercase">Blog</h1>
        <p className="mt-3 max-w-2xl text-lg leading-8 text-soft">How-tos, career advice, tech news in plain English, and the odd strange story from the world of IT and cybersecurity.</p>
      </Enter>
      <Enter order={1} className="mt-10">
        <ArticleCard article={newest} large />
      </Enter>
      {older.length > 0 ? (
        <ul className="mt-16 grid gap-x-8 gap-y-14 border-t border-line pt-14 min-[700px]:grid-cols-2 min-[1100px]:grid-cols-3">
          {older.map((article) => (
            <li key={article.slug}>
              <ArticleCard article={article} />
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
