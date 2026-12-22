import type { PhysicalState, SpotId } from "./types";

export type Option = { id: string; label: string };
export type Setting = { id: string; spot: SpotId; label: string; initial: string; options: Option[] };

export const SPOTS: { id: SpotId; label: string; blurb: string }[] = [
  { id: "front-door", label: "Front door", blurb: "Main entrance with a badge reader. Couriers come and go all day." },
  { id: "lobby", label: "Lobby and staff entry", blurb: "Where staff and anyone behind them walk in." },
  { id: "reception", label: "Reception desk", blurb: "Visitor sign-in and the front-desk PC." },
  { id: "rear-door", label: "Rear fire door", blurb: "Fire exit onto the car park." },
  { id: "meeting-room", label: "Meeting room 2", blurb: "Open room with a network wall port." },
  { id: "server-cupboard", label: "Server cupboard", blurb: "Switches, the file server and the backup box." },
  { id: "storeroom", label: "Storeroom", blurb: "Old equipment waiting for disposal." },
];

const yesNo = (off: string, on: string): Option[] => [
  { id: "off", label: off },
  { id: "on", label: on },
];

export const SETTINGS: Setting[] = [
  { id: "door.wedge", spot: "front-door", label: "Door wedge", initial: "wedge", options: [{ id: "wedge", label: "Wedge in place during deliveries" }, { id: "removed", label: "Wedge removed, door closes and latches" }] },
  { id: "door.deliveries", spot: "front-door", label: "Courier deliveries", initial: "door", options: [{ id: "door", label: "Couriers come through the main door" }, { id: "reception", label: "Couriers hand over at reception, door stays shut" }] },
  { id: "door.alarm", spot: "front-door", label: "Door-held-open alarm", initial: "off", options: yesNo("Off", "On: alerts reception when the door is held open") },
  { id: "door.camera", spot: "front-door", label: "Camera on the door", initial: "off", options: yesNo("No camera", "Camera covering the door") },
  { id: "tail.rule", spot: "lobby", label: "Entry rule", initial: "polite", options: [{ id: "polite", label: "Hold the door for anyone who looks like they belong" }, { id: "badge", label: "Everyone badges in, every time, no exceptions" }] },
  { id: "tail.challenge", spot: "lobby", label: "Challenging strangers", initial: "unsupported", options: [{ id: "unsupported", label: "Left to individual staff" }, { id: "backed", label: "Staff trained and told leaders back a polite challenge" }] },
  { id: "tail.antipassback", spot: "lobby", label: "Anti-passback on badges", initial: "off", options: yesNo("Off", "On: a badge cannot enter twice without exiting") },
  { id: "visitor.id", spot: "reception", label: "Visitor identity", initial: "none", options: [{ id: "none", label: "Name in the book only" }, { id: "photo", label: "Check photo ID against the expected visit" }] },
  { id: "visitor.badge", spot: "reception", label: "Visitor badge", initial: "staff-like", options: [{ id: "staff-like", label: "Same style as a staff badge" }, { id: "distinct", label: "Clearly different visitor badge" }] },
  { id: "visitor.escort", spot: "reception", label: "Escort rule", initial: "none", options: [{ id: "none", label: "Visitors walk themselves" }, { id: "always", label: "Staff escort at all times" }] },
  { id: "visitor.log", spot: "reception", label: "Visitor log", initial: "in", options: [{ id: "in", label: "Time in only" }, { id: "inout", label: "Time in and out, badge collected on leaving" }] },
  { id: "desk.screen", spot: "reception", label: "Front-desk screen", initial: "open", options: [{ id: "open", label: "Faces the waiting area, no filter" }, { id: "filter", label: "Privacy filter, angled away from visitors" }] },
  { id: "desk.lock", spot: "reception", label: "Screen lock timeout", initial: "never", options: [{ id: "never", label: "Never" }, { id: "60", label: "60 minutes" }, { id: "10", label: "10 minutes, password on wake" }] },
  { id: "desk.clean", spot: "reception", label: "Clean desk policy", initial: "none", options: [{ id: "none", label: "No policy; notes with passwords stay out" }, { id: "policy", label: "Written, explained and spot-checked" }] },
  { id: "fire.silence", spot: "rear-door", label: "Silencing the alarm", initial: "staff", options: [{ id: "staff", label: "Staff can silence it" }, { id: "locked", label: "Staff cannot silence it" }] },
  { id: "fire.alert", spot: "rear-door", label: "Alert when opened", initial: "off", options: yesNo("No alert", "Alert to reception and facilities") },
  { id: "fire.camera", spot: "rear-door", label: "Camera", initial: "off", options: yesNo("No camera", "Camera covering the door") },
  { id: "port.state", spot: "meeting-room", label: "Wall port", initial: "live", options: [{ id: "live", label: "Live for anyone who plugs in" }, { id: "disabled", label: "Disabled on the switch" }, { id: "dot1x", label: "802.1X port authentication" }] },
  { id: "port.sticker", spot: "meeting-room", label: "Sticker above the port", initial: "off", options: yesNo("None", "A \"No devices\" sticker") },
  { id: "port.walk", spot: "meeting-room", label: "Walkthrough for unknown devices", initial: "never", options: [{ id: "never", label: "Never" }, { id: "monthly", label: "Monthly, recorded" }] },
  { id: "srv.access", spot: "server-cupboard", label: "Who can enter", initial: "key", options: [{ id: "key", label: "Key kept in the reception drawer" }, { id: "badge", label: "Badge access for named staff only" }] },
  { id: "srv.log", spot: "server-cupboard", label: "Entry log", initial: "none", options: [{ id: "none", label: "No log" }, { id: "reviewed", label: "Logged and reviewed monthly" }] },
  { id: "srv.rack", spot: "server-cupboard", label: "Rack", initial: "open", options: [{ id: "open", label: "Unlocked" }, { id: "locked", label: "Locked, keys signed out" }] },
  { id: "srv.storage", spot: "server-cupboard", label: "Storage", initial: "boxes", options: [{ id: "boxes", label: "Cardboard boxes stacked inside" }, { id: "cleared", label: "Cleared; nothing combustible stored" }] },
  { id: "srv.ups", spot: "server-cupboard", label: "Power", initial: "none", options: [{ id: "none", label: "Straight from the wall" }, { id: "ups", label: "UPS fitted" }] },
  { id: "srv.sensors", spot: "server-cupboard", label: "Sensors", initial: "none", options: [{ id: "none", label: "None" }, { id: "temp-leak", label: "Temperature and leak sensors with alerts" }] },
  { id: "srv.test", spot: "server-cupboard", label: "Testing", initial: "never", options: [{ id: "never", label: "Never tested" }, { id: "recorded", label: "UPS self-test and alert test run and recorded" }] },
  { id: "disp.pc", spot: "storeroom", label: "Old reception PC (rotational disk, unencrypted, to be donated)", initial: "none", options: disposalOptions() },
  { id: "disp.laptop", spot: "storeroom", label: "Accounts laptop (SSD, BitLocker on, to be resold)", initial: "none", options: disposalOptions() },
  { id: "disp.drive", spot: "storeroom", label: "Failed external drive (patient billing data, will not power on)", initial: "none", options: disposalOptions() },
  { id: "disp.record", spot: "storeroom", label: "Record of disposal", initial: "none", options: [{ id: "none", label: "No record" }, { id: "register", label: "Asset register entry: device, method, date, person, evidence" }] },
];

function disposalOptions(): Option[] {
  return [
    { id: "none", label: "Not chosen yet" },
    { id: "delete", label: "Delete the files and empty the recycle bin" },
    { id: "clear", label: "Clear: overwrite with standard tools" },
    { id: "purge", label: "Purge: cryptographic erase or firmware secure erase" },
    { id: "destroy", label: "Destroy: physical destruction with a certificate" },
  ];
}

export const settingById = (id: string) => SETTINGS.find((setting) => setting.id === id);

export const QUESTIONS: { id: string; prompt: string; options: Option[]; answer: string; explanation: string }[] = [
  {
    id: "kind",
    prompt: "The door-held-open alarm tells reception that something is wrong. What type of control is it?",
    options: [{ id: "deterrent", label: "Deterrent" }, { id: "preventive", label: "Preventive" }, { id: "detective", label: "Detective" }, { id: "corrective", label: "Corrective" }],
    answer: "detective",
    explanation: "Lesson 1: alarms, CCTV and door sensors notice an event. Locks and badge readers prevent; signs deter.",
  },
  {
    id: "ssd",
    prompt: "Why is overwriting not enough for the accounts laptop's SSD?",
    options: [{ id: "wear", label: "Wear levelling means overwriting may not reach every cell, so use cryptographic erase or secure erase" }, { id: "slow", label: "Overwriting an SSD is too slow to be allowed" }, { id: "bitlocker", label: "BitLocker stops any erasure" }],
    answer: "wear",
    explanation: "Lesson 4: an SSD's wear levelling hides cells from overwrite tools. Destroying the encryption key or using the drive's sanitise command is the reliable route.",
  },
  {
    id: "suppression",
    prompt: "The cupboard becomes a server room. Which fire protection is the modern choice over the racks?",
    options: [{ id: "wet", label: "Ordinary wet sprinklers directly over the racks" }, { id: "clean", label: "A clean-agent gas system or pre-action sprinklers" }, { id: "halon", label: "Halon" }],
    answer: "clean",
    explanation: "Lesson 5: clean-agent gas and pre-action sprinklers protect equipment. Plain wet sprinklers over racks and halon (banned in most places) are not the modern choice.",
  },
];

/** What the learner sees on an inspected area, from the current settings. */
export function observe(state: PhysicalState, spot: SpotId): string[] {
  const v = (id: string) => state.settings[id];
  switch (spot) {
    case "front-door":
      return [
        v("door.wedge") === "wedge" ? "A rubber wedge holds the door open; the badge reader is bypassed while it is there." : "The door closes and latches by itself; the badge reader is used.",
        v("door.deliveries") === "door" ? "Couriers walk in through this door during deliveries." : "Couriers hand parcels over at reception.",
        v("door.alarm") === "on" ? "A held-open sensor alerts reception." : "No sensor: nobody is told when the door is held open.",
        v("door.camera") === "on" ? "A camera covers the doorway." : "No camera covers this door.",
      ];
    case "lobby":
      return [
        v("tail.rule") === "badge" ? "Notice: everyone badges in, every time." : "Staff hold the door for anyone carrying boxes. Last Tuesday an unbadged man followed Aisha in at 09:12 and nobody challenged him.",
        v("tail.challenge") === "backed" ? "Staff were trained and told leaders back a polite \"Can I see your badge?\"." : "Staff say challenging a stranger feels rude.",
        v("tail.antipassback") === "on" ? "Anti-passback is on." : "Anti-passback is off.",
      ];
    case "reception":
      return [
        v("visitor.id") === "photo" ? "Photo ID is checked against the expected visit." : "Visitors write a name in a paper book; no ID check.",
        v("visitor.badge") === "distinct" ? "Visitor badges are a clearly different colour." : "The visitor badge looks like a staff badge.",
        v("visitor.escort") === "always" ? "Visitors are escorted at all times." : "No escort rule: visitors walk themselves.",
        v("visitor.log") === "inout" ? "Time in and out are recorded and badges collected." : "Only the time in is written down.",
        v("desk.screen") === "filter" ? "The front-desk screen has a privacy filter and faces away from the waiting area." : "The front-desk screen faces the waiting area and shows the payroll portal.",
        v("desk.lock") === "10" ? "The PC locks after 10 minutes and asks for a password." : v("desk.lock") === "60" ? "The PC locks after 60 minutes." : "The PC never locks.",
        v("desk.clean") === "policy" ? "A clean desk policy is written, explained and spot-checked." : "A sticky note with the Wi-Fi password is stuck to the monitor.",
      ];
    case "rear-door":
      return [
        v("fire.silence") === "locked" ? "Staff cannot silence the door alarm." : "Staff have silenced the alarm so they can smoke outside.",
        v("fire.alert") === "on" ? "Opening the door alerts reception and facilities." : "Opening the door alerts nobody.",
        v("fire.camera") === "on" ? "A camera covers the door." : "No camera covers the door.",
      ];
    case "meeting-room":
      return [
        v("port.state") === "live" ? "The wall port is live: a laptop plugged in gets an address on the office network." : v("port.state") === "disabled" ? "The switch port is shut down." : "The port needs 802.1X authentication before it passes traffic.",
        v("port.sticker") === "on" ? "A \"No devices\" sticker is above the port." : "No sticker.",
        v("port.walk") === "monthly" ? "A monthly walkthrough for unknown devices is recorded." : "Nobody walks the office looking for unknown devices.",
      ];
    case "server-cupboard":
      return [
        v("srv.access") === "badge" ? "Only named staff can badge in." : "The key is kept in the reception drawer.",
        v("srv.log") === "reviewed" ? "Entries are logged and reviewed monthly." : "Nobody records who goes in.",
        v("srv.rack") === "locked" ? "The rack is locked and keys are signed out." : "The rack is unlocked.",
        v("srv.storage") === "cleared" ? "The cupboard is clear of boxes." : "Cardboard boxes are stacked against the rack.",
        v("srv.ups") === "ups" ? "A UPS powers the equipment." : "The equipment is plugged straight into the wall.",
        v("srv.sensors") === "temp-leak" ? "Temperature and leak sensors raise alerts." : "No temperature or leak sensors.",
        v("srv.test") === "recorded" ? "UPS self-test and alert test are recorded." : "Nothing has ever been tested.",
      ];
    case "storeroom":
      return [
        "Old reception PC: staff documents on an unencrypted rotational disk, still works.",
        "Accounts laptop: payroll files on an SSD with BitLocker on, retired but working.",
        "Failed external drive: unencrypted patient billing data, will not power on.",
        v("disp.record") === "register" ? "An asset register entry will be kept." : "Nobody records what leaves the building.",
      ];
  }
}
