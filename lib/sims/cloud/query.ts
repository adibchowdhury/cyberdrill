/**
 * A small JMESPath subset for `--query`, enough for what the Cloud Administration lessons teach:
 * `[].name`, `[].{Name:name, Type:type}`, `[].[name, location]`, `[?location=='uksouth']`,
 * `[?location=='uksouth'].name`, and a bare property such as `name` on a single object.
 */
export type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

export class QueryError extends Error {}

function isObject(value: Json | undefined): value is { [key: string]: Json } {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function get(value: Json, key: string): Json {
  return isObject(value) && key in value ? value[key] : null;
}

function splitTop(text: string, separator: string) {
  const parts: string[] = [];
  let depth = 0;
  let quote = "";
  let current = "";
  for (const char of text) {
    if (quote) {
      current += char;
      if (char === quote) quote = "";
    } else if (char === "'" || char === '"' || char === "`") {
      quote = char;
      current += char;
    } else if (char === "{" || char === "[") {
      depth += 1;
      current += char;
    } else if (char === "}" || char === "]") {
      depth -= 1;
      current += char;
    } else if (char === separator && depth === 0) {
      parts.push(current);
      current = "";
    } else current += char;
  }
  parts.push(current);
  return parts;
}

function ident(text: string) {
  const trimmed = text.trim();
  if (/^"[^"]*"$/.test(trimmed)) return trimmed.slice(1, -1);
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(trimmed)) throw new QueryError(`Bad jmespath expression: Unknown token '${trimmed}':`);
  return trimmed;
}

function literal(text: string): Json {
  const trimmed = text.trim();
  const quoted = /^'(.*)'$/.exec(trimmed) ?? /^`"?(.*?)"?`$/.exec(trimmed);
  if (quoted) return quoted[1];
  if (/^-?\d+(\.\d+)?$/.test(trimmed)) return Number(trimmed);
  throw new QueryError(`Bad jmespath expression: Unknown token '${trimmed}':`);
}

/** Evaluate a single "field" expression: dotted property path, such as `name` or `sku.name`. */
function evalPath(path: string, value: Json): Json {
  let current = value;
  for (const segment of splitTop(path, ".")) current = get(current, ident(segment));
  return current;
}

function evalFilter(condition: string, item: Json) {
  const match = /^(.+?)\s*(==|!=)\s*(.+)$/.exec(condition.trim());
  if (!match) throw new QueryError(`Bad jmespath expression: Invalid filter '${condition}':`);
  const left = evalPath(match[1], item);
  const rightText = match[3].trim();
  // A bare word is a field name in JMESPath, so `tags.owner==null` compares with a missing field (null).
  const right = /^[A-Za-z_][A-Za-z0-9_]*$/.test(rightText) ? evalPath(rightText, item) : /^`null`$/.test(rightText) ? null : literal(rightText);
  return match[2] === "==" ? left === right : left !== right;
}

function evalProjection(rest: string, items: Json[]): Json {
  // `rest` is what follows `[]` or `[?...]`: empty, or `.something`.
  if (rest === "") return items;
  if (!rest.startsWith(".")) throw new QueryError(`Bad jmespath expression: Unexpected '${rest}':`);
  const body = rest.slice(1).trim();
  if (body.startsWith("{") && body.endsWith("}")) {
    const pairs = splitTop(body.slice(1, -1), ",").map((pair) => {
      const [key, ...value] = splitTop(pair, ":");
      if (!value.length) throw new QueryError(`Bad jmespath expression: Invalid multiselect hash '${pair.trim()}':`);
      return [ident(key), value.join(":")] as const;
    });
    return items.map((item) => Object.fromEntries(pairs.map(([key, path]) => [key, evalPath(path.trim(), item)])) as Json);
  }
  if (body.startsWith("[") && body.endsWith("]")) {
    const paths = splitTop(body.slice(1, -1), ",");
    return items.map((item) => paths.map((path) => evalPath(path.trim(), item)));
  }
  return items.map((item) => evalPath(body, item));
}

export function runQuery(expression: string, data: Json): Json {
  const text = expression.trim();
  if (text.startsWith("[")) {
    const close = text.indexOf("]");
    if (close < 0) throw new QueryError("Bad jmespath expression: Unclosed bracket:");
    const inside = text.slice(1, close).trim();
    const rest = text.slice(close + 1).trim();
    if (!Array.isArray(data)) return null;
    if (inside === "") return evalProjection(rest, data);
    if (inside.startsWith("?")) return evalProjection(rest, data.filter((item) => evalFilter(inside.slice(1), item)));
    throw new QueryError(`Bad jmespath expression: Unsupported expression '${text}':`);
  }
  if (text.startsWith("{") && text.endsWith("}") && !Array.isArray(data)) {
    // A multiselect hash on a single object, such as `{name:displayName, id:id}`.
    return (evalProjection(`.${text}`, [data]) as Json[])[0];
  }
  if (text.startsWith("{") || text.startsWith("[")) throw new QueryError(`Bad jmespath expression: Unsupported expression '${text}':`);
  if (Array.isArray(data)) return null;
  return evalPath(text, data);
}
