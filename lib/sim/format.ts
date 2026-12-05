export function byteLength(content: string) {
  return new TextEncoder().encode(content).length;
}

export function padRight(value: string, width: number) {
  return value.length >= width ? `${value} ` : value + " ".repeat(width - value.length);
}

export function padLeft(value: string, width: number) {
  return value.length >= width ? value : " ".repeat(width - value.length) + value;
}

export function formatNumber(value: number) {
  return value.toLocaleString("en-US");
}

export function prefixToMask(prefix: number) {
  const bits = prefix <= 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
  return [24, 16, 8, 0].map((shift) => (bits >>> shift) & 255).join(".");
}

export function isIpv4(value: string) {
  const parts = value.split(".");
  if (parts.length !== 4) return false;
  return parts.every((part) => /^\d{1,3}$/.test(part) && Number(part) <= 255);
}

export function formatPsDate(iso: string) {
  const date = new Date(iso);
  const month = date.getUTCMonth() + 1;
  const day = date.getUTCDate();
  const year = date.getUTCFullYear();
  let hour = date.getUTCHours();
  const minute = String(date.getUTCMinutes()).padStart(2, "0");
  const suffix = hour >= 12 ? "PM" : "AM";
  hour = hour % 12 || 12;
  return `${month}/${day}/${year}  ${hour}:${minute} ${suffix}`;
}

export function formatCmdDate(iso: string) {
  const date = new Date(iso);
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  const year = date.getUTCFullYear();
  let hour = date.getUTCHours();
  const minute = String(date.getUTCMinutes()).padStart(2, "0");
  const suffix = hour >= 12 ? "PM" : "AM";
  hour = hour % 12 || 12;
  return `${month}/${day}/${year}  ${String(hour).padStart(2, "0")}:${minute} ${suffix}`;
}

export function psTermError(term: string) {
  return `${term} : The term '${term}' is not recognized as the name of a cmdlet, function, script file, or operable program. Check the spelling of the name, or if a path was included, verify that the path is correct and try again.`;
}

export function psPathError(command: string, path: string) {
  return `${command} : Cannot find path '${path}' because it does not exist.`;
}

export function missingParam(command: string, name: string) {
  return `${command} : Missing an argument for parameter '${name}'. Specify a parameter of type 'System.String' and try again.`;
}

export function cmdNotRecognized(name: string) {
  return `'${name}' is not recognized as an internal or external command, operable program or batch file.`;
}

export function wildMatch(pattern: string, value: string) {
  const escaped = pattern
    .toLowerCase()
    .replace(/[.+^${}()|[\]\\]/g, "\\$&")
    .replace(/\*/g, ".*")
    .replace(/\?/g, ".");
  return new RegExp(`^${escaped}$`).test(value.toLowerCase());
}

export function featureResult(name: string, exitCode: "Success" | "NoChangeNeeded", removing = false) {
  const result = exitCode === "Success" ? `{${name}}` : "{}";
  return [
    removing ? "Uninstallation progress: 100%" : "Installation progress: 100%",
    "",
    "Success  Restart Needed  Exit Code       Feature Result",
    "-------  --------------  ---------       --------------",
    `True     No              ${padRight(exitCode, 16)}${result}`,
  ];
}
