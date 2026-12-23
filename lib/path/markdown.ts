export type Inline =
  | { type: "text"; value: string }
  | { type: "code"; value: string }
  | { type: "bold"; children: Inline[] };

export type ListItem = {
  inlines: Inline[];
  children: Block[];
};

export type Block =
  | { type: "heading"; text: string }
  | { type: "paragraph"; inlines: Inline[] }
  | { type: "list"; ordered: boolean; items: ListItem[] }
  | { type: "code"; value: string }
  | { type: "table"; head: Inline[][]; rows: Inline[][][] }
  /** An interactive diagram, written `{{visual:<id>}}` on a line of its own. */
  | { type: "visual"; id: string };

const VISUAL_LINE = /^\s*\{\{visual:([a-z0-9-]+)\}\}\s*$/;

/** A table row, written `| a | b |`. */
const TABLE_ROW = /^\s*\|.*\|\s*$/;
const TABLE_DIVIDER = /^\s*\|(\s*:?-{3,}:?\s*\|)+\s*$/;

function startsTable(lines: string[], index: number) {
  return TABLE_ROW.test(lines[index]) && index + 1 < lines.length && TABLE_DIVIDER.test(lines[index + 1]);
}

/** Splits on the bars between cells; a bar inside `code` or written `\|` stays in its cell. */
function tableCells(line: string): Inline[][] {
  const row = line.trim().slice(1, -1);
  const cells: string[] = [];
  let cell = "";
  let inCode = false;
  for (let index = 0; index < row.length; index += 1) {
    if (row[index] === "\\" && row[index + 1] === "|") {
      cell += "|";
      index += 1;
      continue;
    }
    if (row[index] === "`") inCode = !inCode;
    if (row[index] === "|" && !inCode) {
      cells.push(cell);
      cell = "";
      continue;
    }
    cell += row[index];
  }
  cells.push(cell);
  return cells.map((value) => parseInline(value.trim()));
}

function parseInline(input: string): Inline[] {
  const nodes: Inline[] = [];
  let text = "";
  let index = 0;

  function flush() {
    if (text.length === 0) return;
    nodes.push({ type: "text", value: text });
    text = "";
  }

  while (index < input.length) {
    if (input.startsWith("**", index)) {
      const end = input.indexOf("**", index + 2);
      if (end !== -1) {
        flush();
        nodes.push({ type: "bold", children: parseInline(input.slice(index + 2, end)) });
        index = end + 2;
        continue;
      }
    }
    if (input[index] === "`") {
      const end = input.indexOf("`", index + 1);
      if (end !== -1) {
        flush();
        nodes.push({ type: "code", value: input.slice(index + 1, end) });
        index = end + 1;
        continue;
      }
    }
    text += input[index];
    index += 1;
  }

  flush();
  return nodes;
}

function listMarker(line: string) {
  const match = /^( *)(?:[-*]|\d+\.)\s+(.*)$/.exec(line);
  if (!match) return null;
  return {
    indent: match[1].length,
    ordered: /^\d+\./.test(line.trimStart()),
    text: match[2],
  };
}

function parseFence(lines: string[], start: number): { block: Block; next: number } {
  const indent = /^( *)```/.exec(lines[start])?.[1].length ?? 0;
  const code: string[] = [];
  let index = start + 1;
  while (index < lines.length && !/^( *)```\s*$/.test(lines[index])) {
    const prefix = " ".repeat(indent);
    const line = lines[index];
    code.push(line.startsWith(prefix) ? line.slice(indent) : line);
    index += 1;
  }
  if (index < lines.length) index += 1;
  return { block: { type: "code", value: code.join("\n").replace(/\s+$/, "") }, next: index };
}

function parseList(lines: string[], start: number, indent: number): { block: Block; next: number } {
  const first = listMarker(lines[start]);
  const ordered = first?.ordered ?? false;
  const items: ListItem[] = [];
  let index = start;

  while (index < lines.length) {
    const marker = listMarker(lines[index]);
    if (!marker || marker.indent !== indent || marker.ordered !== ordered) break;
    index += 1;
    const children: Block[] = [];
    while (index < lines.length) {
      if (lines[index].trim().length === 0) break;
      const fence = /^( *)```/.exec(lines[index]);
      if (fence && fence[1].length > indent) {
        const parsed = parseFence(lines, index);
        children.push(parsed.block);
        index = parsed.next;
        continue;
      }
      const nested = listMarker(lines[index]);
      if (!nested || nested.indent <= indent) break;
      const parsed = parseList(lines, index, nested.indent);
      children.push(parsed.block);
      index = parsed.next;
    }
    items.push({ inlines: parseInline(marker.text), children });
  }

  return { block: { type: "list", ordered, items }, next: index };
}

export function parseMarkdown(source: string): Block[] {
  const lines = source.split(/\r?\n/);
  const blocks: Block[] = [];
  let index = 0;

  while (index < lines.length) {
    const line = lines[index];
    if (line.trim().length === 0) {
      index += 1;
      continue;
    }
    if (/^( *)```/.test(line)) {
      const parsed = parseFence(lines, index);
      blocks.push(parsed.block);
      index = parsed.next;
      continue;
    }
    const visual = VISUAL_LINE.exec(line);
    if (visual) {
      blocks.push({ type: "visual", id: visual[1] });
      index += 1;
      continue;
    }
    const heading = /^###\s+(.+)$/.exec(line);
    if (heading) {
      blocks.push({ type: "heading", text: heading[1].trim() });
      index += 1;
      continue;
    }
    if (startsTable(lines, index)) {
      const head = tableCells(line);
      const rows: Inline[][][] = [];
      index += 2;
      while (index < lines.length && TABLE_ROW.test(lines[index])) {
        rows.push(tableCells(lines[index]));
        index += 1;
      }
      blocks.push({ type: "table", head, rows });
      continue;
    }
    if (listMarker(line)) {
      const parsed = parseList(lines, index, listMarker(line)?.indent ?? 0);
      blocks.push(parsed.block);
      index = parsed.next;
      continue;
    }
    const paragraph: string[] = [];
    while (index < lines.length) {
      const current = lines[index];
      if (current.trim().length === 0 || current.startsWith("```") || /^###\s+/.test(current) || listMarker(current) || VISUAL_LINE.test(current) || startsTable(lines, index)) break;
      paragraph.push(current.trim());
      index += 1;
    }
    blocks.push({ type: "paragraph", inlines: parseInline(paragraph.join(" ")) });
  }

  return blocks;
}

/** The closing sections of a lesson. Every other heading is part of the teaching text. */
export const SUPPORT_HEADINGS = ["In practice", "Common mistakes", "Key ideas", "Key terms"];

export function termDefinition(item: ListItem): { term: Inline[]; definition: Inline[] } | null {
  const [first, ...rest] = item.inlines;
  if (!first || first.type !== "bold" || rest.length === 0 || rest[0].type !== "text") return null;
  const definition = rest[0].value.replace(/^\s*:\s*/, "");
  if (definition === rest[0].value) return null;
  return {
    term: first.children,
    definition: definition.length > 0 ? [{ type: "text", value: definition }, ...rest.slice(1)] : rest.slice(1),
  };
}
