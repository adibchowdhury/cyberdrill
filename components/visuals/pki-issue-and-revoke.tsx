"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTag, type MapZone } from "@/components/visuals/network-map";

// A two-tier PKI: the offline root signed the issuing CA once. A server sends a certificate request to the issuing CA,
// gets its certificate back, and a client that connects to the server checks the CRL or OCSP responder before trusting it.
const nodes: MapNode[] = [
  { id: "root", glyph: "server", label: "Root CA", detail: "offline", wide: { x: 110, y: 90 }, narrow: { x: 90, y: 62 } },
  { id: "ca", glyph: "server", label: "Issuing CA", detail: "ca01.corp.example.com", wide: { x: 340, y: 100 }, narrow: { x: 90, y: 190 } },
  { id: "crl", glyph: "server", label: "CRL / OCSP", detail: "pki.corp.example.com", wide: { x: 590, y: 100 }, narrow: { x: 250, y: 190 } },
  { id: "web", glyph: "server", label: "Web server", detail: "app.corp.example.com", wide: { x: 340, y: 265 }, narrow: { x: 90, y: 370 } },
  { id: "client", glyph: "laptop", label: "Client", detail: "trusts the root", wide: { x: 590, y: 265 }, narrow: { x: 250, y: 370 } },
];

const links: MapLink[] = [
  { from: "root", to: "ca", kind: "wan" },
  { from: "ca", to: "web" },
  { from: "web", to: "client" },
  { from: "client", to: "crl" },
];

const zones: MapZone[] = [
  { label: "Locked away", tone: "closet", wide: { x: 14, y: 14, w: 190, h: 150 }, narrow: { x: 8, y: 8, w: 324, h: 104 } },
  { label: "Corporate network", tone: "lan", wide: { x: 240, y: 14, w: 446, h: 332 }, narrow: { x: 8, y: 124, w: 324, h: 340 } },
];

const flows: MapFlow[] = [
  { path: ["web", "ca"], at: 0.5, speed: 200, text: "1", color: COLORS.amber, label: "Certificate request (CSR)" },
  { path: ["ca", "web"], at: 3, speed: 200, text: "2", color: COLORS.green, label: "Signed certificate" },
  { path: ["client", "web"], at: 6, speed: 200, roundTrip: true, text: "3", color: COLORS.blue, label: "HTTPS connection" },
  { path: ["client", "crl"], at: 9, speed: 200, roundTrip: true, text: "4", color: COLORS.violet, label: "Revocation check" },
];

const tags: MapTag[] = [
  { node: "root", text: "Powered off", color: COLORS.red, place: "below" },
  { node: "ca", text: "Signs with its key", color: COLORS.amber, place: "above", from: 1.6, to: 4.6, narrowShift: { x: 40, y: 0 } },
  { node: "client", text: "Chain valid, not revoked", color: COLORS.green, place: "below", from: 11, to: 15, narrowShift: { x: -10, y: 0 } },
];

export function PkiIssueAndRevoke() {
  return (
    <NetworkMap
      title="Issuing a certificate and checking revocation"
      description="A web server sends a certificate request to the issuing CA, which signs it and sends the certificate back. The root CA stays powered off. A client that connects to the web server then asks the CRL or OCSP responder whether the certificate has been revoked before trusting it."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tags={tags}
      loop={15}
      size={{ wide: [700, 360], narrow: [340, 480] }}
    />
  );
}
