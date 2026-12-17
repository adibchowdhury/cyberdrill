import type { Json } from "./query";

export type OutputFormat = "json" | "table" | "tsv" | "yaml" | "none";

export function parseFormat(value: string): OutputFormat | null {
  const key = value.toLowerCase();
  if (key === "json" || key === "table" || key === "tsv" || key === "yaml" || key === "none") return key;
  if (key === "jsonc") return "json";
  return null;
}

function cell(value: Json | undefined): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

function titleCase(key: string) {
  return key.length ? key[0].toUpperCase() + key.slice(1) : key;
}

export function toJson(value: Json) {
  return JSON.stringify(value, null, 2);
}

function yamlValue(value: Json, indent: number): string {
  const pad = " ".repeat(indent);
  if (Array.isArray(value)) {
    if (!value.length) return "[]";
    return value
      .map((item) => {
        if (item !== null && typeof item === "object") {
          const body = yamlValue(item, indent + 2).split("\n");
          return `${pad}- ${body[0].trimStart()}${body.length > 1 ? "\n" + body.slice(1).join("\n") : ""}`;
        }
        return `${pad}- ${yamlScalar(item)}`;
      })
      .join("\n");
  }
  if (value !== null && typeof value === "object") {
    const keys = Object.keys(value);
    if (!keys.length) return "{}";
    return keys
      .map((key) => {
        const child = value[key];
        if (child !== null && typeof child === "object" && (Array.isArray(child) ? child.length : Object.keys(child).length)) {
          return `${pad}${key}:\n${yamlValue(child, Array.isArray(child) ? indent : indent + 2)}`;
        }
        return `${pad}${key}: ${child !== null && typeof child === "object" ? yamlValue(child, 0) : yamlScalar(child)}`;
      })
      .join("\n");
  }
  return `${pad}${yamlScalar(value)}`;
}

function yamlScalar(value: Json) {
  return value === null ? "null" : String(value);
}

/** Pad rows into the two-space-separated columns the Azure CLI prints for `--output table`. */
export function renderTable(headers: string[], rows: string[][]) {
  const widths = headers.map((header, index) => Math.max(header.length, ...rows.map((row) => row[index].length)));
  const line = (values: string[]) => values.map((value, index) => value.padEnd(widths[index])).join("  ").trimEnd();
  return [line(headers), widths.map((width) => "-".repeat(width)).join("  "), ...rows.map(line)].join("\n");
}

/**
 * Format a command result the way `az` does. `tableColumns` is the default column layout of the
 * command (property key and header) used when the result has no custom projection.
 */
export function formatResult(result: Json, format: OutputFormat, tableColumns: [string, string][] | null): string {
  if (format === "none") return "";
  if (format === "json") return toJson(result);
  if (format === "yaml") return yamlValue(result, 0);
  const items = Array.isArray(result) ? result : result === null ? [] : [result];
  const objects = items.filter((item): item is { [key: string]: Json } => item !== null && typeof item === "object" && !Array.isArray(item));
  if (format === "tsv") {
    return items
      .map((item) => {
        if (Array.isArray(item)) return item.map(cell).join("\t");
        if (item !== null && typeof item === "object") return Object.values(item).map(cell).join("\t");
        return cell(item);
      })
      .join("\n");
  }
  // table
  if (objects.length === 0) {
    if (items.length === 0) return "";
    // Lists of plain values print as a single "Result" column.
    return renderTable(["Result"], items.map((item) => [cell(Array.isArray(item) ? item.join(" ") : item)]));
  }
  let columns: [string, string][];
  if (tableColumns && objects.every((object) => tableColumns.some(([key]) => key in object))) columns = tableColumns;
  else {
    const keys = Object.keys(objects[0]);
    columns = keys.filter((key) => objects.some((object) => object[key] !== null && typeof object[key] !== "object")).map((key) => [key, titleCase(key)]);
  }
  return renderTable(
    columns.map(([, header]) => header),
    objects.map((object) => columns.map(([key]) => cell(object[key]))),
  );
}
