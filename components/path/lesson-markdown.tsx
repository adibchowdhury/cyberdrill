import type { ReactNode } from "react";
import { CopyCode } from "@/components/path/copy-code";
import { VisualBlock } from "@/components/visuals/visual-block";
import { parseMarkdown, termDefinition, type Block, type Inline, type ListItem } from "@/lib/path/markdown";

function InlineText({ nodes }: { nodes: Inline[] }) {
  return nodes.map((node, index) => {
    if (node.type === "text") return <span key={index}>{node.value}</span>;
    if (node.type === "code") {
      return (
        <code key={index} className="rounded bg-surface px-1.5 py-0.5 font-mono text-[0.92em] text-foreground [overflow-wrap:anywhere]">
          {node.value}
        </code>
      );
    }
    return (
      <strong key={index} className="font-semibold text-foreground">
        <InlineText nodes={node.children} />
      </strong>
    );
  });
}

function ListView({ block, nested }: { block: Extract<Block, { type: "list" }>; nested?: boolean }) {
  const Tag = block.ordered ? "ol" : "ul";
  return (
    <Tag className={`${nested ? "mt-2" : "mt-3"} space-y-2 pl-6 ${block.ordered ? "list-decimal" : "list-disc"}`}>
      {block.items.map((item, index) => (
        <ListItemView key={index} item={item} />
      ))}
    </Tag>
  );
}

function ListItemView({ item }: { item: ListItem }) {
  return (
    <li>
      <InlineText nodes={item.inlines} />
      {item.children.map((child, index) => {
        if (child.type === "list") return <ListView key={index} block={child} nested />;
        if (child.type === "code") return <CodeBlock key={index} value={child.value} />;
        return null;
      })}
    </li>
  );
}

function KeyTerms({ items }: { items: ListItem[] }) {
  return (
    <section className="mt-8">
      <h2 className="text-base font-semibold text-foreground">Key terms</h2>
      <dl className="mt-3 divide-y divide-line rounded-lg border border-line">
        {items.map((item, index) => {
          const parts = termDefinition(item);
          return (
            <div key={index} className="grid gap-1 px-3 py-2.5 min-[640px]:grid-cols-[12rem_1fr] min-[640px]:items-baseline min-[640px]:gap-4">
              <dt className="font-semibold text-foreground">
                <InlineText nodes={parts ? parts.term : item.inlines} />
              </dt>
              {parts ? (
                <dd className="text-muted">
                  <InlineText nodes={parts.definition} />
                </dd>
              ) : null}
            </div>
          );
        })}
      </dl>
    </section>
  );
}

const sectionHeading = "mt-8 text-base font-semibold text-foreground";

export function LessonMarkdown({ markdown }: { markdown: string }) {
  const blocks = parseMarkdown(markdown);
  const nodes: ReactNode[] = [];

  for (let index = 0; index < blocks.length; index += 1) {
    const block = blocks[index];
    if (block.type === "heading" && block.text === "Key terms") {
      const next = blocks[index + 1];
      if (next?.type === "list" && !next.ordered) {
        nodes.push(<KeyTerms key={index} items={next.items} />);
        index += 1;
        continue;
      }
    }
    if (block.type === "heading" && block.text === "Common mistakes") {
      const body: ReactNode[] = [];
      let cursor = index + 1;
      while (cursor < blocks.length && blocks[cursor].type !== "heading") {
        body.push(<BlockView key={cursor} block={blocks[cursor]} />);
        cursor += 1;
      }
      nodes.push(
        <section key={index} className="mt-8 border-l-2 border-warning pl-4">
          <h2 className="text-base font-semibold text-warning-text">Common mistakes</h2>
          {body}
        </section>,
      );
      index = cursor - 1;
      continue;
    }
    nodes.push(<BlockView key={index} block={block} />);
  }

  return <div className="w-full min-w-0 text-[17px] leading-[1.75] text-foreground">{nodes}</div>;
}

function BlockView({ block }: { block: Block }) {
  if (block.type === "heading") {
    return <h2 className={sectionHeading}>{block.text}</h2>;
  }
  if (block.type === "paragraph") {
    return (
      <p className="mt-4">
        <InlineText nodes={block.inlines} />
      </p>
    );
  }
  if (block.type === "list") return <ListView block={block} />;
  if (block.type === "visual") return <VisualBlock id={block.id} />;
  return <CodeBlock value={block.value} />;
}

function CodeBlock({ value }: { value: string }) {
  return (
    <figure className="mt-4 w-full max-w-full min-w-0 overflow-hidden rounded-lg bg-terminal">
      <div className="flex justify-end border-b border-terminal-border px-2 py-1">
        <CopyCode code={value} />
      </div>
      <pre className="overflow-x-auto p-4 font-mono text-sm leading-6 text-terminal-foreground">
        <code>{value}</code>
      </pre>
    </figure>
  );
}
