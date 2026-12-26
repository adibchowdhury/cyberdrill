import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArticleBody } from "@/components/blog/article-body";
import { ArticleCard } from "@/components/blog/article-card";
import { Enter } from "@/components/layout/enter";
import { JsonLd } from "@/components/seo/json-ld";
import { allArticles, articleHref, getArticle, longDate } from "@/lib/blog/articles";
import { articleData, breadcrumbData } from "@/lib/structured-data";

export const instant = false;

type Params = { slug: string };

export function generateStaticParams(): Params[] {
  return allArticles().map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const article = getArticle((await params).slug);
  if (!article) return {};
  const { title, description, image, imageAlt, date, updated } = article;
  const images = [{ url: image, width: 1600, height: 900, alt: imageAlt }];
  return {
    title,
    description,
    alternates: { canonical: articleHref(article) },
    openGraph: { type: "article", title, description, images, publishedTime: date, modifiedTime: updated ?? date },
    twitter: { card: "summary_large_image", title, description, images },
  };
}

const focusRing = "rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-accent";

export default async function ArticlePage({ params }: { params: Promise<Params> }) {
  const article = getArticle((await params).slug);
  if (!article) notFound();
  const sections = article.blocks.flatMap((block) => (block.type === "section" ? [block] : []));
  const more = allArticles()
    .filter((other) => other.slug !== article.slug)
    .slice(0, 3);

  return (
    <div className="mx-auto max-w-[1360px] pt-4 pb-20">
      <JsonLd data={articleData(article)} />
      <JsonLd
        data={breadcrumbData([
          { name: "Blog", path: "/blog" },
          { name: article.title, path: articleHref(article) },
        ])}
      />
      <article>
        <Enter as="header" className="mx-auto max-w-[920px]">
          <Link href="/blog" className={`text-sm font-semibold text-accent hover:underline ${focusRing}`}>
            ← All articles
          </Link>
          <h1 className="mt-5 text-[clamp(2.1rem,4.4vw,3.6rem)] leading-[1.08] font-bold tracking-tight text-balance">{article.title}</h1>
          <p className="mt-5 max-w-[44rem] text-xl leading-8 text-soft">{article.description}</p>
          <p className="mt-6 text-sm text-muted">
            By HackLynx · <time dateTime={article.date}>{longDate(article.date)}</time>
            {article.updated ? (
              <>
                {" "}
                · Updated <time dateTime={article.updated}>{longDate(article.updated)}</time>
              </>
            ) : null}{" "}
            · {article.minutes} min read
          </p>
        </Enter>
        <Enter order={1} className="mx-auto mt-9 max-w-[1080px]">
          <Image src={article.image} alt={article.imageAlt} width={1600} height={900} sizes="(min-width: 1140px) 1080px, 100vw" loading="eager" fetchPriority="high" className="h-auto w-full rounded-2xl border border-line" />
        </Enter>
        <div className="mx-auto mt-6 max-w-[720px] min-[1200px]:grid min-[1200px]:max-w-[1080px] min-[1200px]:grid-cols-[250px_minmax(0,720px)] min-[1200px]:justify-between">
          <nav aria-label="In this article" className="mt-6 border-b border-line pb-6 min-[1200px]:sticky min-[1200px]:top-28 min-[1200px]:self-start min-[1200px]:border-0">
            <p className="font-semibold">In this article</p>
            <ul className="mt-3 space-y-2.5 text-[15px] leading-6">
              {sections.map((section) => (
                <li key={section.id}>
                  <a href={`#${section.id}`} className={`text-muted hover:text-foreground motion-safe:transition-colors ${focusRing}`}>
                    {section.text}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <div className="min-w-0">
            <ArticleBody blocks={article.blocks} />
            <aside aria-label="Learn with HackLynx" className="mt-16 rounded-2xl bg-surface p-7 sm:p-9">
              <p className="text-2xl leading-tight font-bold text-balance">Learn IT by doing the work.</p>
              <p className="mt-3 leading-7 text-soft">HackLynx has free lessons and realistic IT tickets you solve in your browser. All you need is an account.</p>
              <Link href="/signup" className="btn btn-primary mt-6 inline-flex h-12 items-center rounded-lg px-6 font-semibold">
                Start learning free
              </Link>
            </aside>
          </div>
        </div>
      </article>
      {more.length > 0 ? (
        <section aria-labelledby="more-title" className="mt-20 border-t border-line pt-12">
          <h2 id="more-title" className="text-2xl font-bold">
            More articles
          </h2>
          <ul className="mt-8 grid gap-x-8 gap-y-12 min-[700px]:grid-cols-2 min-[1100px]:grid-cols-3">
            {more.map((other) => (
              <li key={other.slug}>
                <ArticleCard article={other} level="h3" />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
