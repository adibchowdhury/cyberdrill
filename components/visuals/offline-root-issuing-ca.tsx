"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// Windows module 33, lessons 2, 4 and 5: a server enrolls with an issuing CA under an offline root, then a client checks revocation before trusting the certificate.
const nodes: MapNode[] = [
  { id: "root", glyph: "server", label: "Offline root CA", detail: "powered off", wide: { x: 90, y: 100 }, narrow: { x: 80, y: 55 } },
  { id: "issuing", glyph: "server", label: "Issuing CA", detail: "online", wide: { x: 310, y: 100 }, narrow: { x: 170, y: 175 } },
  { id: "crl", glyph: "server", label: "CRL / OCSP", detail: "revocation info", wide: { x: 520, y: 100 }, narrow: { x: 270, y: 290 } },
  { id: "web", glyph: "server", label: "Web server", detail: "needs a certificate", wide: { x: 310, y: 270 }, narrow: { x: 70, y: 290 } },
  { id: "client", glyph: "laptop", label: "Client", detail: "trusts the root", wide: { x: 600, y: 270 }, narrow: { x: 170, y: 410 } },
];

const links: MapLink[] = [
  { from: "root", to: "issuing" },
  { from: "issuing", to: "web" },
  { from: "issuing", to: "crl" },
  { from: "web", to: "client" },
  { from: "client", to: "crl" },
];

const zones: MapZone[] = [
  { label: "Safe", tone: "closet", wide: { x: 14, y: 30, w: 150, h: 160 }, narrow: { x: 8, y: 8, w: 324, h: 112 } },
  { label: "Corporate network", tone: "lan", wide: { x: 190, y: 30, w: 496, h: 300 }, narrow: { x: 8, y: 132, w: 324, h: 232 } },
];

const flows: MapFlow[] = [
  { path: ["web", "issuing"], at: 0, speed: 170, text: "1", color: COLORS.amber, label: "Certificate request (CSR)" },
  { path: ["issuing", "web"], at: 2.4, speed: 170, text: "2", color: COLORS.green, label: "Signed certificate returns" },
  { path: ["client", "web"], at: 6, speed: 170, text: "3", roundTrip: true, color: COLORS.blue, label: "HTTPS: certificate presented" },
  { path: ["client", "crl"], at: 9.5, speed: 170, text: "4", roundTrip: true, color: COLORS.violet, label: "Revoked? CRL or OCSP check" },
];

const tags: MapTag[] = [
  { node: "root", text: "Signed the issuing CA, then off", color: COLORS.amber, place: "below", from: 0, to: 15.5, only: "wide" },
  { node: "root", text: "Shut down after signing", color: COLORS.amber, place: "right", from: 0, to: 15.5, only: "narrow" },
  { node: "issuing", text: "Checks template, signs", color: COLORS.amber, place: "above", from: 1.2, to: 3.4, narrowShift: { x: 0, y: 0 } },
  { node: "web", text: "Installs certificate", color: COLORS.green, place: "below", from: 4.4, to: 6.4, narrowShift: { x: 0, y: 0 } },
  { node: "crl", text: "Serial not on the list", color: COLORS.violet, place: "above", from: 11.4, to: 15.5, narrowShift: { x: 0, y: 0 } },
  { node: "client", text: "Not revoked: trusted", color: COLORS.green, place: "below", from: 12.4, to: 15.5, narrowShift: { x: 0, y: 0 } },
];

export function OfflineRootIssuingCa() {
  return (
    <NetworkMap
      title="Offline root, issuing CA and revocation checks"
      description="An offline root CA signed the issuing CA once and was then powered off and stored in a safe. A web server sends the online issuing CA a certificate request and gets a signed certificate back. A client then connects to the web server over HTTPS and checks the certificate revocation list or OCSP responder, which does not list it, so the client trusts the certificate."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={15.8}
      size={{ wide: [700, 360], narrow: [340, 500] }}
    />
  );
}
