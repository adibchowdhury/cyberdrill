/** Small helpers for the PowerShell-style prompts of the Windows machines in the DHCP lab. */

/** A PowerShell error block in the format the console prints. */
export function psError(line: string, command: string, message: string, category: string, id: string): string {
  return `${command} : ${message}\nAt line:1 char:1\n+ ${line}\n+ ${"~".repeat(Math.max(1, line.length))}\n    + CategoryInfo          : ${category}\n    + FullyQualifiedErrorId : ${id}\n`;
}

/** Splits a line into words, keeping quoted text together and dropping the quotes and line-continuation backticks. */
export function words(line: string) {
  const out: string[] = [];
  for (const match of line.matchAll(/"([^"]*)"|'([^']*)'|(\S+)/g)) {
    const word = match[1] ?? match[2] ?? match[3];
    if (word !== "`") out.push(word);
  }
  return out;
}

/** The value after `-name` (case-insensitive), or null. */
export function flagValue(tokens: string[], name: string) {
  const index = tokens.findIndex((token) => token.toLowerCase() === `-${name.toLowerCase()}`);
  return index >= 0 && index + 1 < tokens.length && !tokens[index + 1].startsWith("-") ? tokens[index + 1] : null;
}

/** The comma or space separated values after `-name`, up to the next flag; null when the flag is missing or empty. */
export function listValue(tokens: string[], name: string) {
  const index = tokens.findIndex((token) => token.toLowerCase() === `-${name.toLowerCase()}`);
  if (index < 0) return null;
  const rest: string[] = [];
  for (const token of tokens.slice(index + 1)) {
    if (token.startsWith("-")) break;
    rest.push(token);
  }
  const list = rest.join(" ").split(/[,\s]+/).filter(Boolean);
  return list.length ? list : null;
}

export function canonicalOf(line: string) {
  return line.trim().replace(/\s+/g, " ").toLowerCase();
}

/** A PowerShell Format-Table: header, rule, rows, columns padded. */
export function table(headers: string[], rows: string[][]) {
  const widths = headers.map((header, column) => Math.max(header.length, ...rows.map((row) => (row[column] ?? "").length)) + 3);
  const fmt = (cells: string[]) => cells.map((cell, column) => (column === cells.length - 1 ? cell : cell.padEnd(widths[column]))).join("").trimEnd();
  return `\n${fmt(headers)}\n${fmt(headers.map((header) => "-".repeat(header.length)))}\n${rows.map(fmt).join("\n")}\n`;
}

export function notRecognised(tokens: string[], line: string) {
  const word = tokens[0];
  return `${word} : The term '${word}' is not recognized as the name of a cmdlet, function, script file, or operable program. Check the\nspelling of the name, or if a path was included, verify that the path is correct and try again.\nAt line:1 char:1\n+ ${line}\n+ ${"~".repeat(word.length)}\n    + CategoryInfo          : ObjectNotFound: (${word}:String) [], CommandNotFoundException\n    + FullyQualifiedErrorId : CommandNotFoundException\n`;
}
