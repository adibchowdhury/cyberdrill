/** Split a command line into words the way a shell does: single and double quotes group words. */
export function tokenize(line: string): { words: string[]; error: string | null } {
  const words: string[] = [];
  let current = "";
  let quote = "";
  let started = false;
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    if (quote) {
      if (char === quote) quote = "";
      else current += char;
    } else if (char === "'" || char === '"') {
      quote = char;
      started = true;
    } else if (/\s/.test(char)) {
      if (started || current) words.push(current);
      current = "";
      started = false;
    } else {
      current += char;
      started = true;
    }
  }
  if (quote) return { words, error: "Unterminated quoted string." };
  if (started || current) words.push(current);
  return { words, error: null };
}

/** Split on a separator character outside quotes. */
export function splitOutsideQuotes(line: string, separator: string) {
  const parts: string[] = [];
  let quote = "";
  let current = "";
  for (const char of line) {
    if (quote) {
      if (char === quote) quote = "";
      current += char;
    } else if (char === "'" || char === '"') {
      quote = char;
      current += char;
    } else if (char === separator) {
      parts.push(current);
      current = "";
    } else current += char;
  }
  parts.push(current);
  return parts;
}

export function normalizeCommand(line: string) {
  return line.trim().replace(/\s+/g, " ");
}

/** Map a column or property name to the name used by the checks. */
export function canonicalColumn(name: string) {
  const key = name.toLowerCase().replace(/[\s_]/g, "");
  if (key === "resourcetype") return "type";
  if (key === "resourcegroupname") return "resourcegroup";
  return key;
}
