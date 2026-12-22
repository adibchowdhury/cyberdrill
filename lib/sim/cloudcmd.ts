import { padRight } from "./format";
import { tokenize } from "./parse";

// Small helpers shared by the cloud-service stand-in cmdlets (Intune, Exchange Online, Windows Update for Business):
// option parsing, list values, tables and the usual PowerShell errors.

export const unquote = (value: string) => value.replace(/^["']|["']$/g, "");
export const eq = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
export const firstWord = (text: string) => tokenize(text.trim())[0] ?? "";

// -Name value or -Name "a b" or -Name a,b,c. Returns the raw text of the value, or undefined when the switch is absent.
export function option(text: string, name: string) {
  const item = `(?:"[^"]*"|'[^']*'|[^\\s|,"']+)`;
  const match = text.match(new RegExp(`(?:^|\\s)-${name}[:\\s]+(${item}(?:\\s*,\\s*${item})*)`, "i"));
  return match ? match[1] : undefined;
}

export function hasSwitch(text: string, name: string) {
  return new RegExp(`(?:^|\\s)-${name}(?![\\w-])(?!\\s*[:\\s]\\s*\\$false)`, "i").test(text);
}

export const list = (value: string | undefined) => (value ? (value.match(/"[^"]*"|'[^']*'|[^,\s]+/g) ?? []).map(unquote).filter(Boolean) : []);

export function table(headers: string[], rows: string[][]) {
  const widths = headers.map((header, index) => Math.max(header.length, ...rows.map((row) => (row[index] ?? "").length)) + 2);
  const line = (cells: string[]) => cells.map((cell, index) => padRight(cell ?? "", widths[index])).join("").trimEnd();
  return ["", line(headers), line(headers.map((header) => "-".repeat(header.length))), ...rows.map(line), ""];
}

export const notRecognized = (label: string) => `${label} : The term '${label}' is not recognized as the name of a cmdlet, function, script file, or operable program. Check the spelling of the name, or if a path was included, verify that the path is correct and try again.`;
export const failure = (label: string, message: string) => [`${label} : ${message}`];
export const missingParameter = (label: string, name: string) => failure(label, `Cannot process command because of one or more missing mandatory parameters: ${name}.`);
