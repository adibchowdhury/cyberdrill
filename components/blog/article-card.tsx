import Image from "next/image";
import Link from "next/link";
import { articleHref, longDate, type Article } from "@/lib/blog/articles";

/** An article in a list. The newest one on the blog page is `large`: picture and text side by side. */
export function ArticleCard({ article, large = false, level: Heading = "h2" }: { article: Article; large?: boolean; level?: "h2" | "h3" }) {
  return (
    <article className={`group relative ${large ? "grid items-center gap-7 min-[900px]:grid-cols-[1.35fr_1fr] min-[900px]:gap-12" : ""}`}>
      <div className="overflow-hidden rounded-2xl border border-line">
        <Image
          src={article.image}
          alt=""
          width={1600}
          height={900}
          sizes={large ? "(min-width: 1440px) 820px, (min-width: 900px) 56vw, 100vw" : "(min-width: 1100px) 460px, (min-width: 700px) 50vw, 100vw"}
          loading={large ? "eager" : "lazy"}
          fetchPriority={large ? "high" : "auto"}
          className="h-auto w-full motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover:scale-[1.02]"
        />
      </div>
      <div className={large ? "" : "mt-5"}>
        <Heading className={large ? "text-[clamp(1.75rem,2.6vw,2.6rem)] leading-[1.12] font-bold tracking-tight text-balance" : "text-xl leading-snug font-bold text-balance"}>
          {/* The link covers the whole card. */}
          <Link href={articleHref(article)} className="outline-none group-hover:text-accent after:absolute after:inset-0 after:rounded-2xl focus-visible:after:ring-2 focus-visible:after:ring-accent focus-visible:after:ring-offset-4 focus-visible:after:ring-offset-background motion-safe:transition-colors">
            {article.title}
          </Link>
        </Heading>
        <p className={`mt-3 text-soft ${large ? "text-lg leading-8" : "leading-7"}`}>{article.description}</p>
        <p className="mt-4 text-sm text-muted">
          {article.topic} · <time dateTime={article.date}>{longDate(article.date)}</time> · {article.minutes} min read
        </p>
      </div>
    </article>
  );
}
