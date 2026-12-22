/** The invented sales team for the BYOD and USB project. No real people, products' artwork or addresses. */

export const COMPANY = "Northwind Accounts";

export type Platform = "ios" | "android";
export type Phone = { id: string; owner: string; platform: Platform; os: number; passcode: number; encrypted: boolean; rooted: boolean };

/** The 12 personal phones from the device survey. Passcode 0 means no passcode. Ayo Bello's phone is p1. */
export const PHONES: Phone[] = [
  { id: "p1", owner: "Ayo Bello", platform: "android", os: 13, passcode: 4, encrypted: true, rooted: false },
  { id: "p2", owner: "Bisi Adeyemi", platform: "ios", os: 18, passcode: 6, encrypted: true, rooted: false },
  { id: "p3", owner: "Chike Okafor", platform: "ios", os: 17, passcode: 6, encrypted: true, rooted: false },
  { id: "p4", owner: "Dayo Alade", platform: "android", os: 14, passcode: 6, encrypted: true, rooted: false },
  { id: "p5", owner: "Efe Umeh", platform: "android", os: 11, passcode: 6, encrypted: true, rooted: false },
  { id: "p6", owner: "Funmi Lawal", platform: "ios", os: 16, passcode: 6, encrypted: true, rooted: false },
  { id: "p7", owner: "Gbenga Idowu", platform: "android", os: 12, passcode: 6, encrypted: true, rooted: false },
  { id: "p8", owner: "Halima Musa", platform: "android", os: 9, passcode: 4, encrypted: false, rooted: false },
  { id: "p9", owner: "Ife Nwosu", platform: "ios", os: 18, passcode: 8, encrypted: true, rooted: false },
  { id: "p10", owner: "Jide Ogun", platform: "android", os: 13, passcode: 6, encrypted: true, rooted: true },
  { id: "p11", owner: "Kemi Bassey", platform: "android", os: 14, passcode: 0, encrypted: true, rooted: false },
  { id: "p12", owner: "Lanre Coker", platform: "ios", os: 17, passcode: 6, encrypted: true, rooted: false },
];
export const LOST_PHONE = "p1";

export const APPS = [
  { id: "email", label: "Work email" },
  { id: "crm", label: "Customer CRM" },
];

/** The baseline from lesson 2: iOS current minus 1, Android current minus 2, six digits, encryption, no rooted devices. */
export const CURRENT = { ios: 18, android: 14 };
export const BASELINE = { minPasscode: 6, minIos: CURRENT.ios - 1, minAndroid: CURRENT.android - 2 };

export type UsbDevice = { id: string; label: string; kind: "storage" | "hid"; encrypted: boolean; source: "personal" | "it" | "unknown"; serial: string };

export const USB_DEVICES: UsbDevice[] = [
  ...["Ayo", "Bisi", "Chike", "Dayo", "Efe", "Funmi", "Gbenga", "Halima", "Ife"].map(
    (name, index): UsbDevice => ({ id: `s${index + 1}`, label: `${name}'s personal stick`, kind: "storage", encrypted: false, source: "personal", serial: `PS-${4100 + index * 7}` }),
  ),
  ...[1, 2, 3].map((n): UsbDevice => ({ id: `i${n}`, label: `IT loan drive ${n} (hardware-encrypted)`, kind: "storage", encrypted: true, source: "it", serial: `NW-ENC-0${n}` })),
  { id: "h1", label: "Conference giveaway cable (acts as a keyboard)", kind: "hid", encrypted: false, source: "unknown", serial: "NONE" },
];

export const QUESTIONS = [
  {
    id: "sms",
    prompt: "Why is requiring an authenticator app better than SMS codes for the conditional access rule?",
    options: [
      { id: "swap", label: "An attacker can move a phone number to their own SIM and receive the SMS codes" },
      { id: "cost", label: "Authenticator apps are cheaper for the company" },
      { id: "speed", label: "SMS codes take too long to arrive" },
    ],
    answer: "swap",
  },
  {
    id: "ban",
    prompt: "What usually happens if USB is banned and staff are given no alternative?",
    options: [
      { id: "work", label: "Staff find workarounds, such as personal email or unapproved sticks" },
      { id: "stop", label: "Nobody ever moves a file again" },
      { id: "faster", label: "Laptops run faster" },
    ],
    answer: "work",
  },
  {
    id: "privacy",
    prompt: "On a personal phone, what should the company be able to see and do?",
    options: [
      { id: "work", label: "Manage work apps and wipe work data, but not read personal messages or photos" },
      { id: "all", label: "Read everything so a lost phone can be investigated" },
      { id: "none", label: "Nothing at all, not even require a passcode" },
    ],
    answer: "work",
  },
];
