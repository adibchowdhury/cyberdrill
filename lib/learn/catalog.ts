export const levels = ["Beginner", "Intermediate", "Advanced"] as const;

export type Level = (typeof levels)[number];

export type LessonStatus = "published" | "coming-soon";

export type LessonIconName =
  | "Network"
  | "Layers"
  | "Plug"
  | "Calculator"
  | "Split"
  | "Globe"
  | "List"
  | "Router"
  | "ShieldCheck"
  | "Shield"
  | "FolderLock"
  | "Cog"
  | "Database"
  | "BadgeCheck"
  | "Users"
  | "ListChecks"
  | "Terminal"
  | "Server"
  | "Mail"
  | "KeyRound"
  | "Smartphone"
  | "Lock"
  | "FileSearch"
  | "Fingerprint"
  | "Bug";

export type Track = {
  slug: string;
  name: string;
};

export type Category = {
  slug: string;
  name: string;
  track: string;
};

export type Lesson = {
  slug: string;
  title: string;
  description: string;
  track: string;
  category: string;
  level: Level;
  minutes: number;
  icon: LessonIconName;
  status: LessonStatus;
};

export const tracks: Track[] = [
  { slug: "networking", name: "Networking" },
  { slug: "system-administration", name: "System Administration" },
  { slug: "cybersecurity", name: "Cybersecurity" },
];

export const categories: Category[] = [
  { slug: "networking-fundamentals", name: "Networking Fundamentals", track: "networking" },
  { slug: "dns-dhcp", name: "DNS & DHCP", track: "networking" },
  { slug: "firewalls", name: "Firewalls", track: "networking" },
  { slug: "windows-administration", name: "Windows Administration", track: "system-administration" },
  { slug: "active-directory", name: "Active Directory", track: "system-administration" },
  { slug: "linux-administration", name: "Linux Administration", track: "system-administration" },
  { slug: "security-fundamentals", name: "Security Fundamentals", track: "cybersecurity" },
  { slug: "threat-detection", name: "Threat Detection", track: "cybersecurity" },
];

function slugify(title: string) {
  return title
    .toLowerCase()
    .replace(/&/g, " ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function lesson(input: Omit<Lesson, "slug" | "status">): Lesson {
  return { ...input, slug: slugify(input.title), status: "coming-soon" };
}

export const lessons: Lesson[] = [
  lesson({
    title: "IP Addresses and Subnet Masks",
    description: "How devices are addressed and how a subnet mask splits an address.",
    track: "networking",
    category: "networking-fundamentals",
    level: "Beginner",
    minutes: 10,
    icon: "Network",
  }),
  lesson({
    title: "The OSI Model in Practice",
    description: "The seven layers, and how they help you troubleshoot.",
    track: "networking",
    category: "networking-fundamentals",
    level: "Beginner",
    minutes: 10,
    icon: "Layers",
  }),
  lesson({
    title: "Ports and Protocols You Should Know",
    description: "The ports behind web, email, file sharing and remote access.",
    track: "networking",
    category: "networking-fundamentals",
    level: "Beginner",
    minutes: 8,
    icon: "Plug",
  }),
  lesson({
    title: "Subnetting Without the Headache",
    description: "Split a network into subnets step by step.",
    track: "networking",
    category: "networking-fundamentals",
    level: "Intermediate",
    minutes: 15,
    icon: "Calculator",
  }),
  lesson({
    title: "VLANs and Network Segmentation",
    description: "Why networks are divided, and how VLANs do it.",
    track: "networking",
    category: "networking-fundamentals",
    level: "Intermediate",
    minutes: 12,
    icon: "Split",
  }),
  lesson({
    title: "How DNS Works",
    description: "What happens between typing a name and reaching a website.",
    track: "networking",
    category: "dns-dhcp",
    level: "Beginner",
    minutes: 10,
    icon: "Globe",
  }),
  lesson({
    title: "DNS Record Types Explained",
    description: "A, AAAA, CNAME, MX, PTR and TXT records, and when each is used.",
    track: "networking",
    category: "dns-dhcp",
    level: "Beginner",
    minutes: 8,
    icon: "List",
  }),
  lesson({
    title: "How DHCP Hands Out IP Addresses",
    description: "The four-step exchange that gives every device its address.",
    track: "networking",
    category: "dns-dhcp",
    level: "Beginner",
    minutes: 8,
    icon: "Router",
  }),
  lesson({
    title: "How Firewalls Decide What Gets Through",
    description: "Rules, order and the default deny.",
    track: "networking",
    category: "firewalls",
    level: "Beginner",
    minutes: 10,
    icon: "ShieldCheck",
  }),
  lesson({
    title: "Stateful vs Stateless Firewalls",
    description: "Why tracking connections changes everything.",
    track: "networking",
    category: "firewalls",
    level: "Intermediate",
    minutes: 10,
    icon: "Shield",
  }),
  lesson({
    title: "NTFS Permissions Explained",
    description: "Who can open, change or delete a file, and why.",
    track: "system-administration",
    category: "windows-administration",
    level: "Beginner",
    minutes: 12,
    icon: "FolderLock",
  }),
  lesson({
    title: "Windows Services 101",
    description: "What runs in the background and how to manage it.",
    track: "system-administration",
    category: "windows-administration",
    level: "Beginner",
    minutes: 8,
    icon: "Cog",
  }),
  lesson({
    title: "The Windows Registry Explained",
    description: "Where Windows keeps its settings, and how to change them safely.",
    track: "system-administration",
    category: "windows-administration",
    level: "Beginner",
    minutes: 10,
    icon: "Database",
  }),
  lesson({
    title: "How Certificates Work in Windows",
    description: "Certificate stores, trust chains and why browsers show warnings.",
    track: "system-administration",
    category: "windows-administration",
    level: "Intermediate",
    minutes: 15,
    icon: "BadgeCheck",
  }),
  lesson({
    title: "Users, Groups and OUs",
    description: "How Active Directory organizes people and computers.",
    track: "system-administration",
    category: "active-directory",
    level: "Beginner",
    minutes: 10,
    icon: "Users",
  }),
  lesson({
    title: "How Group Policy Is Applied",
    description: "Order, inheritance and why some settings win.",
    track: "system-administration",
    category: "active-directory",
    level: "Intermediate",
    minutes: 12,
    icon: "ListChecks",
  }),
  lesson({
    title: "Linux File Permissions",
    description: "Read, write and execute for owner, group and others.",
    track: "system-administration",
    category: "linux-administration",
    level: "Beginner",
    minutes: 10,
    icon: "Terminal",
  }),
  lesson({
    title: "Managing Services with systemd",
    description: "Start, stop, enable and troubleshoot services.",
    track: "system-administration",
    category: "linux-administration",
    level: "Beginner",
    minutes: 10,
    icon: "Server",
  }),
  lesson({
    title: "How Phishing Attacks Work",
    description: "How attackers trick people, and the signs to look for.",
    track: "cybersecurity",
    category: "security-fundamentals",
    level: "Beginner",
    minutes: 8,
    icon: "Mail",
  }),
  lesson({
    title: "Passwords, Hashing and Salting",
    description: "How passwords are stored, and why some storage fails.",
    track: "cybersecurity",
    category: "security-fundamentals",
    level: "Beginner",
    minutes: 10,
    icon: "KeyRound",
  }),
  lesson({
    title: "What Is Multi-Factor Authentication?",
    description: "Why a second factor stops most account takeovers.",
    track: "cybersecurity",
    category: "security-fundamentals",
    level: "Beginner",
    minutes: 8,
    icon: "Smartphone",
  }),
  lesson({
    title: "How TLS Keeps Connections Private",
    description: "The handshake behind every HTTPS padlock.",
    track: "cybersecurity",
    category: "security-fundamentals",
    level: "Intermediate",
    minutes: 12,
    icon: "Lock",
  }),
  lesson({
    title: "Reading Windows Security Logs",
    description: "The event IDs that matter when investigating a login.",
    track: "cybersecurity",
    category: "threat-detection",
    level: "Intermediate",
    minutes: 12,
    icon: "FileSearch",
  }),
  lesson({
    title: "Brute Force vs Password Spraying",
    description: "Two attacks that look similar, and how to tell them apart.",
    track: "cybersecurity",
    category: "threat-detection",
    level: "Intermediate",
    minutes: 10,
    icon: "Fingerprint",
  }),
  lesson({
    title: "How Ransomware Spreads",
    description: "From the first click to encrypted file shares.",
    track: "cybersecurity",
    category: "threat-detection",
    level: "Intermediate",
    minutes: 12,
    icon: "Bug",
  }),
];

const lessonSlugs = new Set<string>();
for (const item of lessons) {
  if (lessonSlugs.has(item.slug)) throw new Error(`Duplicate lesson slug: ${item.slug}`);
  lessonSlugs.add(item.slug);
}
