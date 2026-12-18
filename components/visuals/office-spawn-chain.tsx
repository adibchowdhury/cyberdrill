"use client";

import { COLORS, NetworkMap, type MapFlow, type MapLink, type MapNode, type MapTable, type MapTag, type MapZone } from "@/components/visuals/network-map";

// An Outlook attachment opens in Word, Word starts PowerShell, and PowerShell connects out.
// Sysmon writes an event as each step happens: process created (ID 1) twice, then a network connection (ID 3).
const nodes: MapNode[] = [
  { id: "outlook", glyph: "laptop", label: "Outlook", detail: "OUTLOOK.EXE", mono: true, wide: { x: 90, y: 110 }, narrow: { x: 70, y: 60 } },
  { id: "word", glyph: "laptop", label: "Word", detail: "WINWORD.EXE", mono: true, wide: { x: 260, y: 110 }, narrow: { x: 170, y: 60 } },
  { id: "ps", glyph: "laptop", label: "PowerShell", detail: "powershell.exe", mono: true, wide: { x: 430, y: 110 }, narrow: { x: 270, y: 60 } },
  { id: "remote", glyph: "cloud", label: "Remote host", detail: "203.0.113.25", mono: true, wide: { x: 633, y: 110 }, narrow: { x: 261, y: 190 } },
  { id: "log", glyph: "controller", label: "Sysmon log", wide: { x: 150, y: 324 }, narrow: { x: 90, y: 190 } },
];

const links: MapLink[] = [
  { from: "outlook", to: "word" },
  { from: "word", to: "ps" },
  { from: "ps", to: "remote", kind: "wan" },
  { from: "word", to: "log" },
  { from: "ps", to: "log" },
];

const zones: MapZone[] = [
  { label: "Workstation", tone: "lan", wide: { x: 14, y: 14, w: 540, h: 230 }, narrow: { x: 8, y: 8, w: 324, h: 120 } },
  { label: "Internet", tone: "internet", wide: { x: 580, y: 14, w: 106, h: 230 }, narrow: { x: 190, y: 140, w: 142, h: 118 } },
  { label: "Sysmon", tone: "lan2", wide: { x: 14, y: 262, w: 672, h: 124 }, narrow: { x: 8, y: 140, w: 170, h: 118 } },
];

const flows: MapFlow[] = [
  { path: ["outlook", "word"], at: 0.5, speed: 170, color: COLORS.amber, label: "Attachment opens in Word" },
  { path: ["word", "ps"], at: 3.5, speed: 170, color: COLORS.orange, label: "Word starts PowerShell" },
  { path: ["ps", "remote"], at: 6.5, speed: 170, color: COLORS.blue, label: "PowerShell connects out" },
  { path: ["word", "log"], at: 1.8, speed: 170, color: COLORS.green, label: "Sysmon event written", quiet: true },
  { path: ["ps", "log"], at: 4.8, speed: 170, color: COLORS.green, label: "Sysmon event written", quiet: true },
  { path: ["ps", "log"], at: 8, speed: 170, color: COLORS.green, label: "Sysmon event written", quiet: true },
];

const tables: MapTable[] = [
  {
    node: "log",
    title: "Sysmon events",
    place: "right",
    width: 250,
    shift: { x: 20, y: 0 },
    only: "wide",
    rows: [
      { text: "1 WINWORD.EXE parent OUTLOOK", from: 3.1 },
      { text: "1 powershell.exe parent WINWORD", from: 6.1 },
      { text: "3 powershell.exe to 203.0.113.25", from: 9.3 },
    ],
  },
  {
    node: "log",
    title: "Sysmon events",
    place: "below",
    width: 250,
    narrowShift: { x: 80, y: 24 },
    only: "narrow",
    rows: [
      { text: "1 WINWORD.EXE parent OUTLOOK", from: 3.1 },
      { text: "1 powershell.exe parent WINWORD", from: 6.1 },
      { text: "3 powershell.exe to 203.0.113.25", from: 9.3 },
    ],
  },
];

const tags: MapTag[] = [
  { node: "ps", text: "Unusual chain", color: COLORS.red, place: "above", from: 10.5, to: 14 },
];

export function OfficeSpawnChain() {
  return (
    <NetworkMap
      title="An Office document that starts PowerShell"
      description="An attachment opens in Word from Outlook, Word starts PowerShell, and PowerShell makes an outbound connection to a remote host. At each step Sysmon writes an event, two process-created events with their parent process and then a network-connection event, and the chain is flagged as unusual."
      nodes={nodes}
      links={links}
      zones={zones}
      flows={flows}
      tables={tables}
      tags={tags}
      loop={14}
      size={{ wide: [700, 400], narrow: [340, 365] }}
    />
  );
}
