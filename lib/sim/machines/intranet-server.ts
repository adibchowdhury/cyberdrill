import { lookup } from "../fs";
import { defaultIis } from "../iis";
import { aclTemplate, P } from "../security";
import type { MachineState } from "../types";
import { child, createNode } from "./file-server";
import { createWindowsServer2025, windowsServer2025 } from "./windows-server-2025";

export const INTRANET_SERVER_HOSTNAME = "HQ-APP01";
export const INTRANET_SERVER_MACHINE_ID = "intranet-server";
export const INTRANET_HOST = "intranet.harborline.local";
// The certificate the internal CA issued from the Harborline Web template, and two that must not be used.
export const INTRANET_THUMBPRINT = "3F9A2C71B84D05E6A1C7D2F4098B3E6A5D1C8F70";
export const EXPIRED_THUMBPRINT = "7C41E0B5D93A28F6140BC7A9E52D8F3160B4A9C2";
export const SERVER_THUMBPRINT = "B20D6F8A41C97E35D0A8B6C1F47293E5A80D1B64";
const GIB = 1024 ** 3;

const WEB_FEATURES: Array<[string, string, number]> = [
  ["Web-Server", "Web Server (IIS)", 0],
  ["Web-Mgmt-Console", "IIS Management Console", 1],
  ["Web-Http-Redirect", "HTTP Redirection", 1],
  ["Web-Windows-Auth", "Windows Authentication", 1],
];

// HQ-APP01: a harborline.local member server with a data volume D:. IIS is not installed yet. The internal CA has already issued the
// computer a certificate for intranet.harborline.local (and an older, expired one for the same name), the DNS record for the name exists,
// and nobody has created the site, its folder, its application pool or its log folder.
export function createIntranetServer(): MachineState {
  const state = createWindowsServer2025();
  state.hostname = INTRANET_SERVER_HOSTNAME;
  state.env.COMPUTERNAME = INTRANET_SERVER_HOSTNAME;
  state.domain = "harborline.local";
  const adapter = state.adapters[0];
  adapter.dhcp = false;
  adapter.dnsFromDhcp = false;
  adapter.ipv4 = "10.20.30.50";
  adapter.gateway = "10.20.30.1";
  adapter.dns = ["10.20.30.10"];
  adapter.lease = { ipv4: "10.20.30.50", prefix: 24, gateway: "10.20.30.1", dns: ["10.20.30.10"] };
  state.lan = { peers: ["10.20.30.1", "10.20.30.10"] };
  for (const [name, displayName, depth] of WEB_FEATURES) {
    const existing = state.features.find((feature) => feature.name === name);
    if (existing) existing.installed = false;
    else state.features.push({ name, displayName, installed: false, depth });
  }
  const root = createNode(state, null, "D:\\", "directory", { acl: aclTemplate("root").filter((item) => item.principal !== P.creatorOwner), inherit: false });
  state.fs.volumes.push({ letter: "D", fileSystem: "NTFS", label: "Data", total: 200 * GIB, used: 0, rootId: root.id });
  const drive = lookup(state.fs, "C:\\").node;
  if (drive) {
    const inetpub = child(state, drive, "C:\\inetpub", "directory");
    const wwwroot = child(state, inetpub, "C:\\inetpub\\wwwroot", "directory");
    child(state, wwwroot, "C:\\inetpub\\wwwroot\\iisstart.htm", "file", { content: "<html><title>IIS Windows Server</title></html>" });
  }
  const iis = defaultIis();
  iis.dnsNames = [INTRANET_HOST];
  iis.certificates = [
    { thumbprint: EXPIRED_THUMBPRINT, subject: `CN=${INTRANET_HOST}`, dns: [INTRANET_HOST], issuer: "CN=Harborline Issuing CA, DC=harborline, DC=local", notAfter: "2025-11-02 09:14:51", expired: true },
    { thumbprint: SERVER_THUMBPRINT, subject: "CN=HQ-APP01.harborline.local", dns: ["HQ-APP01.harborline.local"], issuer: "CN=Harborline Issuing CA, DC=harborline, DC=local", notAfter: "2028-06-21 16:40:12", expired: false },
    { thumbprint: INTRANET_THUMBPRINT, subject: `CN=${INTRANET_HOST}`, dns: [INTRANET_HOST], issuer: "CN=Harborline Issuing CA, DC=harborline, DC=local", notAfter: "2028-03-14 10:21:08", expired: false },
  ];
  state.iis = iis;
  return state;
}

export const intranetServer = {
  id: INTRANET_SERVER_MACHINE_ID,
  wallpaper: windowsServer2025.wallpaper,
  administratorPassword: windowsServer2025.administratorPassword,
  create: createIntranetServer,
};
