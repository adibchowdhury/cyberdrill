import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { CopyCode } from "@/components/path/copy-code";
import type { ArticleBlock } from "@/lib/blog/articles";
import type { Block, Inline, ListItem } from "@/lib/path/markdown";

const LINK = /\[([^\]]+)\]\((https:\/\/[^\s)]+|\/[^\s)]*)\)/g;
const focusRing = "rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-accent";
const linkClass = `text-accent underline decoration-1 underline-offset-[3px] hover:text-accent-hover ${focusRing}`;

/** Text with `[label](address)` turned into links. */
function linked(text: string) {
  const parts: ReactNode[] = [];
  let end = 0;
  for (const match of text.matchAll(LINK)) {
    const [whole, label, href] = match;
    parts.push(text.slice(end, match.index));
    parts.push(
      href.startsWith("/") ? (
        <Link key={match.index} href={href} className={linkClass}>
          {label}
        </Link>
      ) : (
        <a key={match.index} href={href} className={linkClass}>
          {label}
        </a>
      ),
    );
    end = match.index + whole.length;
  }
  parts.push(text.slice(end));
  return parts;
}

function InlineText({ nodes }: { nodes: Inline[] }) {
  return nodes.map((node, index) => {
    if (node.type === "text") return <span key={index}>{linked(node.value)}</span>;
    if (node.type === "code") {
      return (
        <code key={index} className="rounded bg-surface px-1.5 py-0.5 font-mono text-[0.9em] [overflow-wrap:anywhere]">
          {node.value}
        </code>
      );
    }
    return (
      <strong key={index} className="font-semibold">
        <InlineText nodes={node.children} />
      </strong>
    );
  });
}

function ListView({ ordered, items }: { ordered: boolean; items: ListItem[] }) {
  const Tag = ordered ? "ol" : "ul";
  return (
    <Tag className={`mt-5 space-y-2.5 pl-6 marker:text-muted ${ordered ? "list-decimal" : "list-disc"}`}>
      {items.map((item, index) => (
        <li key={index} className="pl-1">
          <InlineText nodes={item.inlines} />
          {item.children.map((child, place) => (
            <BlockView key={place} block={child} />
          ))}
        </li>
      ))}
    </Tag>
  );
}

function TableView({ block }: { block: Extract<Block, { type: "table" }> }) {
  return (
    <div className="mt-7 overflow-x-auto rounded-xl border border-line" tabIndex={0} role="group" aria-label="Table">
      <table className="w-full border-collapse text-left text-base leading-6">
        <thead>
          <tr className="bg-surface">
            {block.head.map((cell, index) => (
              <th key={index} scope="col" className="px-4 py-3 font-semibold">
                <InlineText nodes={cell} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {block.rows.map((row, rowIndex) => (
            <tr key={rowIndex} className="border-t border-line">
              {row.map((cell, index) => (
                <td key={index} className="min-w-32 px-4 py-3 align-top">
                  <InlineText nodes={cell} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function BlockView({ block }: { block: ArticleBlock }) {
  switch (block.type) {
    case "section":
      return (
        <h2 id={block.id} className="mt-14 scroll-mt-28 text-[28px] leading-tight font-bold text-balance">
          {block.text}
        </h2>
      );
    case "heading":
      return <h3 className="mt-9 text-xl leading-snug font-bold">{block.text}</h3>;
    case "paragraph":
      return (
        <p className="mt-5">
          <InlineText nodes={block.inlines} />
        </p>
      );
    case "list":
      return <ListView ordered={block.ordered} items={block.items} />;
    case "table":
      return <TableView block={block} />;
    case "picture":
      return (
        <figure className="mt-9">
          <Image src={block.src} alt={block.alt} width={1600} height={900} sizes="(min-width: 800px) 720px, 100vw" className="h-auto w-full rounded-xl border border-line" />
          {block.caption ? <figcaption className="mt-3 text-[15px] leading-6 text-muted">{block.caption}</figcaption> : null}
        </figure>
      );
    case "code":
      return (
        <figure data-theme="dark" className="mt-6 overflow-hidden rounded-xl bg-terminal">
          <div className="flex justify-end border-b border-terminal-border px-2 py-1">
            <CopyCode code={block.value} />
          </div>
          <pre className="overflow-x-auto p-4 font-mono text-sm leading-6 text-terminal-foreground">
            <code>{block.value}</code>
          </pre>
        </figure>
      );
    default:
      // Lesson diagrams are not used in articles.
      return null;
  }
}

export function ArticleBody({ blocks }: { blocks: ArticleBlock[] }) {
  return (
    <div className="text-lg leading-[1.75]">
      {blocks.map((block, index) => (
        <BlockView key={index} block={block} />
      ))}
    </div>
  );
}
