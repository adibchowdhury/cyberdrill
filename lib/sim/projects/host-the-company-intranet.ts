import { INTRANET_HOST, intranetServer } from "../machines/intranet-server";
import { iisInstalled, serveRequest } from "../iis";
import { lookup, normalizePath } from "../fs";
import type { MachineState } from "../types";
import type { SimProject } from "./types";

const eq = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
const trimPath = (path: string) => path.replace(/\\+$/, "").toLowerCase();

function site(state: MachineState) {
  return state.iis?.sites.find((item) => eq(item.name, "Intranet"));
}

function installOk(state: MachineState) {
  return iisInstalled(state);
}

function siteOk(state: MachineState) {
  const item = site(state);
  if (!item || !iisInstalled(state)) return false;
  return trimPath(item.physicalPath) === "c:\\inetpub\\intranet" && item.state === "Started" && Boolean(lookup(state.fs, normalizePath("C:\\inetpub\\intranet", "C:\\")).node);
}

// IntranetPool exists, is running, and only the Intranet site uses it.
function poolOk(state: MachineState) {
  const item = site(state);
  const pool = state.iis?.pools.find((entry) => eq(entry.name, "IntranetPool"));
  if (!item || !pool || pool.state !== "Started" || !eq(item.appPool, "IntranetPool")) return false;
  return state.iis!.sites.every((other) => other === item || !eq(other.appPool, "IntranetPool"));
}

// HTTPS on the host name, with the certificate whose name matches and which has not expired. A plain request must work over HTTPS.
function httpsOk(state: MachineState) {
  const item = site(state);
  if (!item || !iisInstalled(state)) return false;
  const binding = item.bindings.find((entry) => entry.protocol === "https" && entry.port === 443 && eq(entry.hostHeader, INTRANET_HOST));
  const cert = state.iis!.certificates.find((entry) => entry.thumbprint === binding?.thumbprint);
  if (!binding || !cert) return false;
  const served = serveRequest(state, `https://${INTRANET_HOST}/`);
  return typeof served !== "string" && served.status === 200;
}

// A request to http://intranet.harborline.local ends on the HTTPS address: the redirect lives on its own site, not on Intranet.
function redirectOk(state: MachineState) {
  const item = site(state);
  if (!item || !iisInstalled(state) || item.redirect?.enabled) return false;
  if (item.bindings.some((entry) => entry.protocol === "http" && eq(entry.hostHeader, INTRANET_HOST))) return false;
  const redirect = state.iis!.sites.find(
    (other) => other !== item && other.state === "Started" && other.redirect?.enabled && /^https:\/\/intranet\.harborline\.local\/?/i.test(other.redirect.destination) && other.bindings.some((entry) => entry.protocol === "http" && entry.port === 80 && eq(entry.hostHeader, INTRANET_HOST)),
  );
  if (!redirect) return false;
  const served = serveRequest(state, `http://${INTRANET_HOST}/`);
  return typeof served !== "string" && served.status === 200;
}

function logsOk(state: MachineState) {
  const item = site(state);
  if (!item) return false;
  return trimPath(item.logDirectory) === "d:\\iislogs" && Boolean(lookup(state.fs, "D:\\IISLogs").node);
}

export const hostTheCompanyIntranet: SimProject = {
  path: "windows-administration",
  phase: "windows-server-infrastructure",
  module: "iis-administration",
  slug: "host-the-company-intranet",
  machine: intranetServer,
  ticket: {
    id: "REQ-2032",
    priority: "Normal",
    from: "Priya Raman, IT Director",
    title: "Publish the new intranet site on HQ-APP01 over HTTPS with its own application pool",
    request: `Publish the new intranet site on HQ-APP01 over HTTPS with its own application pool. You are signed in to HQ-APP01. Install the Web Server (IIS) role with its management tools and then the HTTP Redirection role service (Install-WindowsFeature Web-Server -IncludeManagementTools, then Install-WindowsFeature Web-Http-Redirect). Create the folder C:\\inetpub\\intranet with a home page (index.html), then create a site named Intranet there for intranet.harborline.local with New-Website. Give it its own application pool called IntranetPool (New-WebAppPool, then Set-ItemProperty IIS:\\Sites\\Intranet -Name applicationPool -Value IntranetPool); no other site should use it. The internal CA has already issued this server certificates, so find the one for intranet.harborline.local that has not expired in Cert:\\LocalMachine\\My. Add an HTTPS binding on port 443 for the host name with SNI (New-WebBinding -Protocol https -Port 443 -HostHeader ... -SslFlags 1) and attach that certificate to it. People who type http:// must end up on the HTTPS address: IIS applies a redirect to a whole site, so do not turn it on for Intranet. Give the HTTP binding for the host name to a second site that only redirects to https://intranet.harborline.local/ (the Web-Http-Redirect role service, set with Set-WebConfigurationProperty on system.webServer/httpRedirect), and remove that binding from Intranet so the two sites do not clash. Finally write the site's logs to D:\\IISLogs (create the folder, then set logFile.directory on the site). Check your work with Invoke-WebRequest. (The simulator has no IIS Manager window and no URL Rewrite module; use PowerShell. The DNS record for the name already exists.)`,
    access: { username: "Administrator", password: intranetServer.administratorPassword },
    requirements: [
      "Site 'Intranet' at C:\\inetpub\\intranet",
      "Binding https://intranet.harborline.local:443 with the internal certificate",
      "HTTP redirects to HTTPS",
      "Dedicated app pool IntranetPool",
      "Logs written to D:\\IISLogs",
    ],
  },
  tasks: [
    { id: "install", title: "Install the Web Server (IIS) role", lessonSlug: "lesson-1", check: installOk },
    { id: "site", title: "Create the Intranet site at C:\\inetpub\\intranet", lessonSlug: "lesson-2", check: siteOk },
    { id: "pool", title: "Give the site its own application pool, IntranetPool", lessonSlug: "lesson-3", check: poolOk },
    { id: "https", title: "Bind https://intranet.harborline.local:443 with the internal certificate", lessonSlug: "lesson-4", check: httpsOk },
    { id: "redirect", title: "Redirect HTTP to HTTPS from a separate site", lessonSlug: "lesson-4", check: redirectOk },
    { id: "logs", title: "Write the site's logs to D:\\IISLogs", lessonSlug: "lesson-5", check: logsOk },
  ],
};
