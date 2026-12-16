export function tokenize(input: string) {
  const tokens: string[] = [];
  let index = 0;
  while (index < input.length) {
    while (input[index] === " " || input[index] === "\t") index += 1;
    if (index >= input.length) break;
    if (input[index] === ",") {
      tokens.push(",");
      index += 1;
      continue;
    }
    const quote = input[index];
    if (quote === '"' || quote === "'") {
      index += 1;
      let value = "";
      while (index < input.length && input[index] !== quote) {
        value += input[index];
        index += 1;
      }
      if (input[index] === quote) index += 1;
      tokens.push(value);
      continue;
    }
    let value = "";
    while (index < input.length && input[index] !== " " && input[index] !== "\t" && input[index] !== "," && input[index] !== '"' && input[index] !== "'") {
      value += input[index];
      index += 1;
    }
    tokens.push(value);
  }
  return tokens;
}

export function splitStatements(input: string) {
  const statements: string[] = [];
  let current = "";
  let quote: string | null = null;
  let depth = 0;
  for (const char of input) {
    if (quote) {
      current += char;
      if (char === quote) quote = null;
      continue;
    }
    if (char === '"' || char === "'") {
      quote = char;
      current += char;
      continue;
    }
    if (char === "#") break;
    if (char === "{" || char === "(") depth += 1;
    if ((char === "}" || char === ")") && depth > 0) depth -= 1;
    if (char === ";" && depth === 0) {
      if (current.trim()) statements.push(current.trim());
      current = "";
      continue;
    }
    current += char;
  }
  if (current.trim()) statements.push(current.trim());
  return statements;
}

export type ParsedCommand = {
  command: string;
  positional: string[];
  named: Record<string, string[]>;
  switches: Set<string>;
  // Every token after the command, as typed, for programs that read their own switches.
  args: string[];
};

const SWITCH_NAMES = new Set(["force", "recurse", "restart", "includemanagementtools", "resetserveraddresses", "all", "confirm", "file", "directory", "hidden", "nopassword", "accountneverexpires", "passwordneverexpires", "asplaintext"]);

function isSwitchToken(token: string) {
  return (token.startsWith("-") && token.length > 1 && !/^-\d/.test(token)) || token.startsWith("/");
}

export function parseCommand(input: string): ParsedCommand | null {
  const tokens = tokenize(input);
  if (tokens.length === 0) return null;
  const command = tokens[0].toLowerCase();
  const positional: string[] = [];
  const named: Record<string, string[]> = {};
  const switches = new Set<string>();
  let index = 1;
  while (index < tokens.length) {
    const token = tokens[index];
    if (token === ",") {
      index += 1;
      continue;
    }
    if (isSwitchToken(token)) {
      const name = token.replace(/^[-/]/, "").toLowerCase();
      const next = tokens[index + 1];
      if (SWITCH_NAMES.has(name) || next === undefined || isSwitchToken(next)) {
        switches.add(name);
        index += 1;
        continue;
      }
      const values = [next];
      index += 2;
      while (tokens[index] === "," && tokens[index + 1] && !isSwitchToken(tokens[index + 1])) {
        values.push(tokens[index + 1]);
        index += 2;
      }
      named[name] = values;
      continue;
    }
    positional.push(token);
    index += 1;
  }
  return { command, positional, named, switches, args: tokens.slice(1) };
}

export function take(parsed: ParsedCommand, names: string[], positionalIndex?: number) {
  for (const name of names) {
    const value = parsed.named[name.toLowerCase()];
    if (value && value.length > 0) return value;
  }
  if (positionalIndex === undefined) return undefined;
  const value = parsed.positional[positionalIndex];
  return value === undefined ? undefined : [value];
}

export function takeOne(parsed: ParsedCommand, names: string[], positionalIndex?: number) {
  return take(parsed, names, positionalIndex)?.[0];
}

export function hasSwitch(parsed: ParsedCommand, names: string[]) {
  return names.some((name) => parsed.switches.has(name.toLowerCase()));
}
