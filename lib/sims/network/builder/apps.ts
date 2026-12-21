import { formatIp, parseIp } from "../addressing";
import { addressed, pingResult } from "./sim";
import type { BDevice, BuilderState, CommandResult, ServiceState } from "./types";

/**
 * The application layer of a Windows host: services, listening ports, TLS certificates and the tools that
 * test them (Test-NetConnection, curl, openssl) or change them (sc, net, certutil, iisreset).
 */

const INTERMEDIATE_FILE = "c:\\certs\\corp-issuing-ca-1.cer";

const withDevice = (state: BuilderState, device: BDevice): BuilderState => ({ ...state, devices: state.devices.map((item) => (item.id === device.id ? device : item)) });
const say = (state: BuilderState, output: string, code = 0): CommandResult => ({ state, output, code });

export function addProbe(state: BuilderState, entry: string): BuilderState {
  return { ...state, probes: [...(state.probes ?? []), entry].slice(-80) };
}

/** The most recent probe whose text starts with `prefix`, or undefined. */
export function lastProbe(state: BuilderState, prefix: string): string | undefined {
  const list = state.probes ?? [];
  for (let i = list.length - 1; i >= 0; i -= 1) if (list[i].startsWith(prefix)) return list[i];
  return undefined;
}

export const probed = (state: BuilderState, prefix: string) => (state.probes ?? []).some((entry) => entry.startsWith(prefix));

function words(line: string): string[] {
  return (line.match(/"[^"]*"|\S+/g) ?? []).map((token) => token.replace(/^"|"$/g, ""));
}

/** A name or address the learner typed, to the device it points at. */
export function resolve(state: BuilderState, target: string): { device: BDevice; ip: string } | null {
  const text = target.toLowerCase();
  const byName = state.devices.find((item) => item.app?.fqdn?.toLowerCase() === text);
  const ipLiteral = parseIp(target);
  const device = byName ?? (ipLiteral === null ? undefined : state.devices.find((item) => addressed(item).some((owner) => owner.ip === ipLiteral)));
  if (!device) return null;
  const ip = ipLiteral !== null ? formatIp(ipLiteral) : addressed(device)[0] ? formatIp(addressed(device)[0].ip) : "";
  return ip ? { device, ip } : null;
}

type Reach = "network" | "refused" | "open";

/** A TCP connection needs a working path both ways, and a running service on the port. */
export function tcpReach(state: BuilderState, from: BDevice, to: BDevice, ip: string, port: number): Reach {
  const dst = parseIp(ip);
  if (dst === null || !pingResult(state, from.id, dst).ok) return "network";
  const listener = to.app?.listens.find((item) => item.port === port);
  return listener && to.app?.services[listener.service]?.state === "running" ? "open" : "refused";
}

const sourceIp = (state: BuilderState, from: BDevice, ip: string) => {
  const dst = parseIp(ip);
  return dst === null ? "" : pingResult(state, from.id, dst).srcIp || (addressed(from)[0] ? formatIp(addressed(from)[0].ip) : "");
};

// ------------------------------------------------------------ client tools

function testNetConnection(state: BuilderState, from: BDevice, tokens: string[]): CommandResult {
  let name = "";
  let port: number | null = null;
  for (let i = 1; i < tokens.length; i += 1) {
    const token = tokens[i].toLowerCase();
    if (token === "-port" || token === "-commontcpport") {
      port = Number(tokens[i + 1]);
      i += 1;
    } else if (token === "-computername") {
      name = tokens[i + 1] ?? "";
      i += 1;
    } else if (!name && !token.startsWith("-")) name = tokens[i];
  }
  if (!name) return say(state, "\nTest-NetConnection : Cannot validate argument: a computer name is required.\n", 1);
  const target = resolve(state, name);
  if (!target) return say(state, `WARNING: Name resolution of ${name} failed\n\nComputerName           : ${name}\nRemoteAddress          :\nNameResolutionSucceeded : False\n`, 1);
  const src = sourceIp(state, from, target.ip);
  if (port === null) {
    const ok = pingResult(state, from.id, parseIp(target.ip)!).ok;
    const lines = ok ? [] : [`WARNING: Ping to ${target.ip} failed with status: TimedOut`];
    return say(state, `${lines.join("\n")}${lines.length ? "\n" : ""}\nComputerName           : ${name}\nRemoteAddress          : ${target.ip}\nInterfaceAlias         : Ethernet0\nSourceAddress          : ${src}\nPingSucceeded          : ${ok ? "True" : "False"}\n`, ok ? 0 : 1);
  }
  const reach = tcpReach(state, from, target.device, target.ip, port);
  const ok = reach === "open";
  const warn = ok ? "" : `WARNING: TCP connect to (${target.ip} : ${port}) failed\n`;
  const out = `${warn}\nComputerName     : ${name}\nRemoteAddress    : ${target.ip}\nRemotePort       : ${port}\nInterfaceAlias   : Ethernet0\nSourceAddress    : ${src}\nTcpTestSucceeded : ${ok ? "True" : "False"}\n`;
  return { state: addProbe(state, `tnc|${from.id}|${target.device.id}|${port}|${ok ? 1 : 0}`), output: out, code: ok ? 0 : 1 };
}

function curl(state: BuilderState, from: BDevice, tokens: string[]): CommandResult {
  const flags = tokens.slice(1).filter((token) => token.startsWith("-")).map((token) => token.toLowerCase());
  const urlText = tokens.slice(1).find((token) => !token.startsWith("-"));
  if (!urlText) return say(state, "curl: try 'curl --help' for more information\n", 2);
  const match = /^(https?):\/\/([^/:]+)(?::(\d+))?(\/.*)?$/i.exec(urlText);
  if (!match) return say(state, `curl: (3) URL rejected: Bad hostname or scheme in "${urlText}"\n`, 3);
  const [, scheme, host, portText] = match;
  const https = scheme.toLowerCase() === "https";
  const port = portText ? Number(portText) : https ? 443 : 80;
  const verbose = flags.includes("-v");
  const head = flags.includes("-i") || flags.includes("--head") || tokens.includes("-I");
  const insecure = flags.includes("-k") || flags.includes("--insecure");
  const target = resolve(state, host);
  if (!target) return say(state, `curl: (6) Could not resolve host: ${host}\n`, 6);
  const verboseLines: string[] = verbose ? [`* Host ${host}:${port} was resolved.`, `* IPv4: ${target.ip}`, `*   Trying ${target.ip}:${port}...`] : [];
  const reach = tcpReach(state, from, target.device, target.ip, port);
  if (reach === "network") return { state: addProbe(state, `curl|${from.id}|${target.device.id}|net`), output: `${verboseLines.join("\n")}${verbose ? "\n" : ""}curl: (28) Failed to connect to ${host} port ${port} after 21034 ms: Timeout was reached\n`, code: 28 };
  if (reach === "refused") return { state: addProbe(state, `curl|${from.id}|${target.device.id}|refused`), output: `${verboseLines.join("\n")}${verbose ? "\n" : ""}curl: (7) Failed to connect to ${host} port ${port} after 3 ms: Could not connect to server\n`, code: 7 };
  if (verbose) verboseLines.push(`* Connected to ${host} (${target.ip}) port ${port}`);
  const app = target.device.app!;
  if (https) {
    if (!app.cert) return { state: addProbe(state, `curl|${from.id}|${target.device.id}|tls`), output: `${verboseLines.join("\n")}${verbose ? "\n" : ""}curl: (35) schannel: failed to receive handshake, SSL/TLS connection failed\n`, code: 35 };
    if (verbose) verboseLines.push("* TLSv1.3 (OUT), TLS handshake, Client hello (1):", "* TLSv1.3 (IN), TLS handshake, Server hello (2):", "* TLSv1.3 (IN), TLS handshake, Certificate (11):");
    const trusted = app.cert.chainSent || from.app?.trustsIntermediate === true;
    if (!trusted && !insecure) {
      if (verbose) verboseLines.push("* TLSv1.3 (OUT), TLS alert, unknown CA (560):", "* SSL certificate problem: unable to get local issuer certificate", "* closing connection");
      return { state: addProbe(state, `curl|${from.id}|${target.device.id}|60`), output: `${verboseLines.join("\n")}${verbose ? "\n" : ""}curl: (60) SSL certificate problem: unable to get local issuer certificate\nMore details here: https://curl.se/docs/sslcerts.html\n`, code: 60 };
    }
    if (verbose) verboseLines.push("* TLSv1.3 (IN), TLS handshake, Finished (20):", trusted ? "* SSL certificate verify ok." : "* SSL certificate verification skipped by -k, the identity of the server was not checked.");
  }
  const status = https ? "HTTP/2 200" : "HTTP/1.1 301 Moved Permanently";
  const headers = https ? ["content-type: text/html; charset=utf-8", "server: Microsoft-IIS/10.0"] : [`location: https://${host}/`, "server: Microsoft-IIS/10.0"];
  const body = https ? "<!DOCTYPE html><html><head><title>Staff portal</title></head><body>Welcome to the staff portal.</body></html>" : "";
  const lines = [...verboseLines];
  if (verbose) lines.push(`> ${head ? "HEAD" : "GET"} / HTTP/${https ? "2" : "1.1"}`, `> Host: ${host}`, "> User-Agent: curl/8.4.0", "> Accept: */*", ">", `< ${status}`, ...headers.map((header) => `< ${header}`), "<");
  else if (head) lines.push(status, ...headers, "");
  if (!head) lines.push(body);
  const entry = `curl|${from.id}|${target.device.id}|${https ? (insecure ? "insecure" : "200") : "301"}`;
  return { state: addProbe(state, entry), output: `${lines.join("\n")}\n`, code: 0 };
}

function opensslClient(state: BuilderState, from: BDevice, segments: string[][]): CommandResult {
  const client = segments.find((tokens) => tokens[0]?.toLowerCase() === "openssl" && tokens[1]?.toLowerCase() === "s_client");
  if (!client) return say(state, "Invalid command.\n", 1);
  const at = client.findIndex((token) => token.toLowerCase() === "-connect");
  const hostPort = at >= 0 ? client[at + 1] : undefined;
  const match = hostPort ? /^([^:]+):(\d+)$/.exec(hostPort) : null;
  if (!match) return say(state, "s_client: -connect needs host:port, for example -connect portal.corp.example:443\n", 1);
  const target = resolve(state, match[1]);
  if (!target) return say(state, `getaddrinfo: no such host: ${match[1]}\nconnect:errno=0\n`, 1);
  const port = Number(match[2]);
  const reach = tcpReach(state, from, target.device, target.ip, port);
  if (reach !== "open") return say(state, `${reach === "refused" ? "connect:errno=111\n" : "connect:errno=110\n"}${reach === "refused" ? "Connection refused" : "Connection timed out"}\n`, 1);
  const cert = target.device.app?.cert;
  if (port !== 443 || !cert) return say(state, "CONNECTED(00000003)\nThis lab simulates certificates only for the web portal on port 443.\n", 0);
  const sends = cert.chainSent;
  const trusted = sends || from.app?.trustsIntermediate === true;
  const piped = segments.find((tokens) => tokens[0]?.toLowerCase() === "openssl" && tokens[1]?.toLowerCase() === "x509");
  const outcome = sends ? "ok" : "missing";
  const next = addProbe(state, `openssl|${from.id}|${target.device.id}|${outcome}`);
  if (piped) {
    const out = [`subject=CN = ${cert.subject}`, `issuer=CN = ${cert.issuer}`, `notBefore=${cert.notBefore}`, `notAfter=${cert.notAfter}`, "X509v3 Subject Alternative Name:", ...cert.san.map((name) => `    DNS:${name}`)];
    return { state: next, output: `${out.join("\n")}\n`, code: 0 };
  }
  const lines = ["CONNECTED(00000003)", `depth=0 CN = ${cert.subject}`];
  if (!trusted) lines.push("verify error:num=20:unable to get local issuer certificate");
  else lines.push("verify return:1");
  lines.push("---", "Certificate chain", ` 0 s:CN = ${cert.subject}`, `   i:CN = ${cert.issuer}`);
  if (sends) lines.push(` 1 s:CN = ${cert.issuer}`, "   i:CN = Corp Root CA");
  lines.push("---", "Server certificate", "-----BEGIN CERTIFICATE-----", "(certificate text not shown in the simulation)", "-----END CERTIFICATE-----", "---");
  lines.push("SSL handshake has read 1431 bytes and written 392 bytes", "Verification: " + (trusted ? "OK" : "FAILED"));
  lines.push(trusted ? "Verify return code: 0 (ok)" : "Verification error: unable to get local issuer certificate");
  return { state: next, output: `${lines.join("\n")}\n`, code: 0 };
}

// ------------------------------------------------------------ server tools

function serviceName(app: NonNullable<BDevice["app"]>, text: string): string | null {
  const wanted = text.toLowerCase();
  return Object.keys(app.services).find((name) => name === wanted || app.services[name].display.toLowerCase() === wanted) ?? null;
}

const stateLine = (service: ServiceState, transition?: "stopping" | "starting") =>
  transition === "stopping" ? "3  STOP_PENDING" : transition === "starting" ? "2  START_PENDING" : service.state === "running" ? "4  RUNNING" : "1  STOPPED";

function block(name: string, service: ServiceState, transition?: "stopping" | "starting") {
  const flags = service.state === "running" || transition ? "(STOPPABLE, NOT_PAUSABLE, ACCEPTS_SHUTDOWN)" : "(NOT_STOPPABLE, NOT_PAUSABLE, IGNORES_SHUTDOWN)";
  return `SERVICE_NAME: ${name}\n        TYPE               : 10  WIN32_OWN_PROCESS\n        STATE              : ${stateLine(service, transition)}\n                                ${flags}\n        WIN32_EXIT_CODE    : 0  (0x0)\n        SERVICE_EXIT_CODE  : 0  (0x0)\n        CHECKPOINT         : 0x0\n        WAIT_HINT          : 0x0\n`;
}

const missingService = "[SC] OpenService FAILED 1060:\n\nThe specified service does not exist as an installed service.\n";

function setService(state: BuilderState, device: BDevice, name: string, change: Partial<ServiceState>): BuilderState {
  const app = device.app!;
  return withDevice(state, { ...device, app: { ...app, services: { ...app.services, [name]: { ...app.services[name], ...change } } } });
}

function sc(state: BuilderState, device: BDevice, tokens: string[]): CommandResult {
  const app = device.app;
  const verb = (tokens[1] ?? "").toLowerCase();
  if (verb === "query" || verb === "queryex") {
    const rest = tokens.slice(2).join(" ").toLowerCase().replace(/\s*=\s*/g, "= ");
    const all = rest.includes("state= all");
    if (!tokens[2] || rest.startsWith("state=")) {
      const list = Object.entries(app?.services ?? {}).filter(([, service]) => all || service.state === "running");
      return say(state, `${list.map(([name, service]) => `SERVICE_NAME: ${name}\nDISPLAY_NAME: ${service.display}\n        STATE              : ${stateLine(service)}\n`).join("\n")}`);
    }
    const name = app ? serviceName(app, tokens[2]) : null;
    return name ? say(state, `\n${block(name, app!.services[name])}`) : say(state, missingService, 1060);
  }
  if (verb === "stop" || verb === "start") {
    const name = app && tokens[2] ? serviceName(app, tokens[2]) : null;
    if (!app || !name) return say(state, missingService, 1060);
    const service = app.services[name];
    if (verb === "stop") {
      if (service.state === "stopped") return say(state, "[SC] ControlService FAILED 1062:\n\nThe service has not been started.\n", 1062);
      return { state: setService(state, device, name, { state: "stopped" }), output: `\n${block(name, service, "stopping")}`, code: 0 };
    }
    if (service.state === "running") return say(state, "[SC] StartService FAILED 1056:\n\nAn instance of the service is already running.\n", 1056);
    if (service.start === "disabled") return say(state, "[SC] StartService FAILED 1058:\n\nThe service cannot be started, either because it is disabled or because it has no enabled devices associated with it.\n", 1058);
    return { state: setService(state, device, name, { state: "running" }), output: `\n${block(name, service, "starting")}`, code: 0 };
  }
  if (verb === "config") {
    const name = app && tokens[2] ? serviceName(app, tokens[2]) : null;
    if (!app || !name) return say(state, missingService, 1060);
    const rest = tokens.slice(3).join(" ").toLowerCase().replace(/\s*=\s*/g, "= ").trim();
    const mode = /^start= (auto|demand|disabled)$/.exec(rest)?.[1];
    if (!mode) return say(state, "[SC] ChangeServiceConfig FAILED 87:\n\nThe parameter is incorrect.\n", 87);
    return { state: setService(state, device, name, { start: mode === "demand" ? "manual" : (mode as ServiceState["start"]) }), output: "[SC] ChangeServiceConfig SUCCESS\n", code: 0 };
  }
  return say(state, "DESCRIPTION:\n        SC is a command line program used for communicating with the\n        Service Control Manager and services.\nUSAGE:\n        sc <server> [command] [service name] <option1> <option2>...\n", 0);
}

function net(state: BuilderState, device: BDevice, tokens: string[]): CommandResult {
  const verb = (tokens[1] ?? "").toLowerCase();
  const app = device.app;
  if (verb !== "start" && verb !== "stop") return say(state, "The syntax of this command is:\n\nNET START [service]\nNET STOP service\n", 1);
  const name = app && tokens[2] ? serviceName(app, tokens.slice(2).join(" ")) : null;
  if (!app || !name) return say(state, `\nThe service name is invalid.\n\nMore help is available by typing NET HELPMSG 2185.\n`, 2185);
  const service = app.services[name];
  if (verb === "stop") {
    if (service.state === "stopped") return say(state, `\nThe ${service.display} service is not started.\n\nMore help is available by typing NET HELPMSG 3521.\n`, 3521);
    return { state: setService(state, device, name, { state: "stopped" }), output: `The ${service.display} service is stopping.\nThe ${service.display} service was stopped successfully.\n\n`, code: 0 };
  }
  if (service.state === "running") return say(state, `\nThe requested service has already been started.\n\nMore help is available by typing NET HELPMSG 2182.\n`, 2182);
  if (service.start === "disabled") return say(state, `\nSystem error 1058 has occurred.\n\nThe service cannot be started, either because it is disabled or because it has no enabled devices associated with it.\n`, 1058);
  return { state: setService(state, device, name, { state: "running" }), output: `The ${service.display} service is starting.\nThe ${service.display} service was started successfully.\n\n`, code: 0 };
}

function certutil(state: BuilderState, device: BDevice, tokens: string[]): CommandResult {
  const verb = (tokens[1] ?? "").toLowerCase();
  const cert = device.app?.cert;
  const store = (tokens[2] ?? "").toLowerCase();
  if (verb === "-store") {
    if (store !== "ca") return say(state, `CertUtil: -store command completed successfully.\n`);
    const lines = ['CA "Intermediate Certification Authorities"'];
    if (cert?.intermediateStored) lines.push("================ Certificate 0 ================", "Serial Number: 4d2f9a10c37e", `Issuer: CN=Corp Root CA`, " NotBefore: 1/5/2026 8:00 AM", " NotAfter: 1/5/2036 8:00 AM", `Subject: CN=${cert.issuer}`);
    lines.push("CertUtil: -store command completed successfully.");
    return say(state, `${lines.join("\n")}\n`);
  }
  if (verb === "-addstore") {
    const file = (tokens[3] ?? "").toLowerCase();
    if (store !== "ca") return say(state, "This lab accepts the CA store (intermediate certificates) only.\nCertUtil: -addstore command FAILED: 0x80070057 (WIN32: 87 ERROR_INVALID_PARAMETER)\n", 1);
    if (!cert || file !== INTERMEDIATE_FILE) return say(state, "CertUtil: -addstore command FAILED: 0x80070002 (WIN32: 2 ERROR_FILE_NOT_FOUND)\nCertUtil: The system cannot find the file specified.\n", 1);
    if (cert.intermediateStored) return say(state, 'CA "Intermediate Certification Authorities"\nCertificate "Corp Issuing CA 1" already in store.\nCertUtil: -addstore command completed successfully.\n');
    return { state: withDevice(state, { ...device, app: { ...device.app!, cert: { ...cert, intermediateStored: true } } }), output: 'CA "Intermediate Certification Authorities"\nCertificate "Corp Issuing CA 1" added to store.\nCertUtil: -addstore command completed successfully.\n', code: 0 };
  }
  return say(state, "Usage:\n  CertUtil [Options] -store [CertificateStoreName [CertId [OutputFile]]]\n  CertUtil [Options] -addstore StoreName InFile\n", 0);
}

function iisreset(state: BuilderState, device: BDevice): CommandResult {
  const app = device.app;
  if (!app?.cert || !app.services.w3svc) return say(state, "'iisreset' is not recognized as an internal or external command,\noperable program or batch file.\n", 1);
  const next = setService(state, device, "w3svc", { state: "running" });
  const fresh = next.devices.find((item) => item.id === device.id)!;
  const done = withDevice(next, { ...fresh, app: { ...fresh.app!, cert: { ...app.cert, chainSent: app.cert.intermediateStored } } });
  return { state: done, output: "\nAttempting stop...\nInternet services successfully stopped\nAttempting start...\nInternet services successfully restarted\n", code: 0 };
}

/** Application commands for hosts, or null when the line is not one. */
export function runAppCommand(state: BuilderState, device: BDevice, line: string): CommandResult | null {
  const segments = line.split("|").map((part) => words(part.trim())).filter((tokens) => tokens.length > 0);
  if (!segments.length) return null;
  const last = segments[segments.length - 1];
  let tokens = segments.length === 1 ? segments[0] : last;
  if (segments.length > 1 && !segments.some((tokens) => tokens[0]?.toLowerCase() === "openssl")) return null;
  if (tokens[0]?.toLowerCase() === "powershell" || tokens[0]?.toLowerCase() === "pwsh") tokens = tokens.slice(1).filter((token) => token !== "-command" && token !== "-c");
  const word = (tokens[0] ?? "").toLowerCase();
  if (segments.length > 1 || word === "openssl") {
    const sclient = segments.find((tokens) => tokens[0]?.toLowerCase() === "openssl" && tokens[1]?.toLowerCase() === "s_client");
    if (!sclient) return null;
    return opensslClient(state, device, segments);
  }
  if (word === "test-netconnection" || word === "tnc") return testNetConnection(state, device, tokens);
  if (word === "curl" || word === "curl.exe") return curl(state, device, tokens);
  if (word === "sc" || word === "sc.exe") return sc(state, device, tokens);
  if (word === "net") return net(state, device, tokens);
  if (word === "certutil") return certutil(state, device, tokens);
  if (word === "iisreset") return iisreset(state, device);
  return null;
}
