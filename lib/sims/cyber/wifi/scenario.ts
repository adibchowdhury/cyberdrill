/** The invented office for the Wi-Fi project. Documentation addresses only; no real people or networks. */

export const COMPANY = "Northwind Accounts";

export type ScanRow = { bssid: string; ssid: string; channel: number; signal: string; approved: boolean; wired: string; answer: "approved" | "twin" | "rogue" | "neighbour" };

/** The controller scan of the building. */
export const SCAN: ScanRow[] = [
  { bssid: "00:00:5E:00:53:11", ssid: "OfficeWiFi", channel: 36, signal: "-48 dBm", approved: true, wired: "Managed AP on Gi1/0/2", answer: "approved" },
  { bssid: "00:00:5E:00:53:A7", ssid: "OfficeWiFi", channel: 36, signal: "-41 dBm (meeting room)", approved: false, wired: "Not seen on the wired network", answer: "twin" },
  { bssid: "00:00:5E:00:53:C3", ssid: "Meet-Room-Net", channel: 6, signal: "-52 dBm (meeting room)", approved: false, wired: "MAC in the switch table, port Gi1/0/14", answer: "rogue" },
  { bssid: "00:00:5E:00:53:E0", ssid: "CafeNextDoor", channel: 11, signal: "-83 dBm", approved: false, wired: "Not seen on the wired network", answer: "neighbour" },
];

export const CLASS_LABELS: Record<string, string> = { "": "Not classified", approved: "Approved access point", twin: "Possible evil twin", rogue: "Rogue access point", neighbour: "Neighbouring network" };

export type SwitchPort = { port: string; mac: string; device: string; rogue: boolean };

/** The wired switch table. Only Gi1/0/14 is the rogue device; the others must stay up. */
export const PORTS: SwitchPort[] = [
  { port: "Gi1/0/2", mac: "00:00:5E:00:53:11", device: "OfficeWiFi access point (managed)", rogue: false },
  { port: "Gi1/0/9", mac: "00:00:5E:00:53:5A", device: "Meeting-room printer", rogue: false },
  { port: "Gi1/0/14", mac: "00:00:5E:00:53:C3", device: "Unknown device, wall port in the meeting room", rogue: true },
  { port: "Gi1/0/20", mac: "00:00:5E:00:53:7B", device: "Finance file server", rogue: false },
];
export const ROGUE_PORT = "Gi1/0/14";

export type RogueClient = { id: string; label: string; connected: boolean };

/** Controller and DHCP logs: who joined the rogue access point. */
export const ROGUE_CLIENTS: RogueClient[] = [
  { id: "imran", label: "Imran Qureshi (laptop) joined Meet-Room-Net at 09:12 and typed a login", connected: true },
  { id: "tariq", label: "Tariq Hale (phone) joined Meet-Room-Net at 10:40", connected: true },
  { id: "rita", label: "Rita Gomez (laptop) saw Meet-Room-Net in the list but never joined it", connected: false },
  { id: "ola", label: "Ola Bright (tablet) is on OfficeWiFi on the approved AP only", connected: false },
];

export type Alert = { id: string; label: string; wanted: boolean };

export const ALERTS: Alert[] = [
  { id: "newbssid", label: "A new BSSID broadcasting the OfficeWiFi SSID", wanted: true },
  { id: "failed", label: "Many failed 802.1X logins for one account", wanted: true },
  { id: "deauth", label: "A spike in disconnect (deauthentication) frames", wanted: true },
  { id: "guestinternal", label: "A guest client trying to reach internal addresses", wanted: true },
  { id: "lease", label: "Every ordinary guest DHCP lease", wanted: false },
  { id: "visitor", label: "A visitor's phone joining Guest-WiFi in the lobby", wanted: false },
];

export const RADIUS_SERVERS = [
  { id: "nps1", label: "NPS-01 (192.0.2.10)" },
  { id: "nps2", label: "NPS-02 (192.0.2.11)" },
];

/** Things a guest device can try to reach, for the connection test. */
export const TARGETS = [
  { id: "internet", label: "Internet (www.example.com)", kind: "internet" },
  { id: "server", label: "Finance file server (192.0.2.50)", kind: "internal" },
  { id: "printer", label: "Meeting-room printer (192.0.2.60)", kind: "internal" },
  { id: "ap", label: "Access point management page (192.0.2.5)", kind: "mgmt" },
  { id: "guest", label: "Another guest's laptop", kind: "guest" },
] as const;

export const QUESTIONS = [
  {
    id: "hide",
    prompt: "Why is hiding the SSID or using a MAC allow list not real security?",
    options: [
      { id: "visible", label: "Names and MAC addresses are visible in the air and are easily copied" },
      { id: "slow", label: "They make the Wi-Fi slower for staff" },
      { id: "law", label: "They are against Wi-Fi regulations" },
    ],
    answer: "visible",
  },
  {
    id: "anycert",
    prompt: "What goes wrong if staff laptops may accept any RADIUS server certificate?",
    options: [
      { id: "fake", label: "A fake access point with its own RADIUS server can collect their credentials" },
      { id: "fast", label: "Nothing, the connection is simply faster" },
      { id: "block", label: "The real RADIUS server stops working" },
    ],
    answer: "fake",
  },
  {
    id: "guestname",
    prompt: "A new SSID called Guest on the staff VLAN is not a guest network. What makes one?",
    options: [
      { id: "vlan", label: "Its own VLAN and IP range, with firewall rules that allow only the internet" },
      { id: "name", label: "A different name and passphrase" },
      { id: "hide", label: "Hiding the SSID so visitors cannot see the staff one" },
    ],
    answer: "vlan",
  },
];
