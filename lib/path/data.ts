import contentFile from "./content.json";

const content = contentFile as Record<string, { scenario: string; lessons: string[] }>;

export type IconName =
  | "AlertTriangle"
  | "ClipboardList"
  | "Cloud"
  | "Code"
  | "Cpu"
  | "Download"
  | "Folder"
  | "HardDrive"
  | "Key"
  | "LayoutGrid"
  | "Lock"
  | "Mail"
  | "Monitor"
  | "Network"
  | "RefreshCw"
  | "Search"
  | "Server"
  | "Shield"
  | "Terminal"
  | "Users"
  | "Wifi"
  | "Wrench";

export type Lesson = {
  number: number;
  title: string;
  slug: string;
};

export type Project = {
  slug: string;
  number: string;
  name: string;
  icon: IconName;
  scenario: string;
  lessons: Lesson[];
  lessonCount: number;
};

export type Domain = {
  slug: string;
  number: number;
  name: string;
  shortName: string;
  description: string;
  icon: IconName;
  comingSoon: boolean;
  projects: Project[];
};

export function toSlug(name: string) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function domain(input: {
  number: number;
  name: string;
  shortName: string;
  description: string;
  icon: IconName;
  comingSoon?: boolean;
  projects: Array<[number: string, name: string, icon: IconName]>;
}): Domain {
  return {
    slug: toSlug(input.name),
    number: input.number,
    name: input.name,
    shortName: input.shortName,
    description: input.description,
    icon: input.icon,
    comingSoon: input.comingSoon ?? false,
    projects: input.projects.map(([number, name, icon]) => {
      const entry = content[number];
      if (!entry) {
        throw new Error(`Missing path content for project ${number}.`);
      }
      const lessons = entry.lessons.map((title, index) => {
        const lessonNumber = index + 1;
        return { number: lessonNumber, title, slug: `lesson-${lessonNumber}` };
      });
      return {
        slug: toSlug(name),
        number,
        name,
        icon,
        scenario: entry.scenario,
        lessons,
        lessonCount: lessons.length,
      };
    }),
  };
}

export const domains: Domain[] = [
  domain({
    number: 1,
    name: "IT Fundamentals",
    shortName: "IT Fundamentals",
    description: "Build the foundations of an IT professional.",
    icon: "Monitor",
    projects: [
      ["1.1", "Identify and Upgrade a Desktop", "Cpu"],
      ["1.2", "Repair a Laptop That Will Not Boot", "Wrench"],
      ["1.3", "Prepare a PC for Windows 11", "Monitor"],
      ["1.4", "Install and Configure Windows", "Download"],
      ["1.5", "Set Up Users and Permissions", "Users"],
      ["1.6", "Connect a Workstation to the Office Network", "Network"],
      ["1.7", "Secure a Workstation", "Shield"],
      ["1.8", "Deploy a Workstation for a New Employee", "ClipboardList"],
      ["1.9", "Clear the Help Desk Queue", "AlertTriangle"],
    ],
  }),
  domain({
    number: 2,
    name: "Windows Administration",
    shortName: "Windows",
    description: "Run Windows servers for a small organization.",
    icon: "LayoutGrid",
    projects: [
      ["2.1", "Build a Windows Server", "Server"],
      ["2.2", "Automate Admin Tasks with PowerShell", "Code"],
      ["2.3", "Manage Users and Groups at Scale", "Users"],
      ["2.4", "Set Up a File Server", "Folder"],
      ["2.5", "Fix the Company File Share", "Lock"],
      ["2.6", "Manage Updates and Maintenance", "RefreshCw"],
      ["2.7", "Back Up and Restore a Server", "Download"],
      ["2.8", "Troubleshoot a Failing Server", "AlertTriangle"],
      ["2.9", "Harden a Windows Server", "Shield"],
    ],
  }),
  domain({
    number: 3,
    name: "Linux Administration",
    shortName: "Linux",
    description: "Run, troubleshoot and secure Linux servers.",
    icon: "Terminal",
    projects: [
      ["3.1", "Get Around a Linux Server", "Terminal"],
      ["3.2", "Organize Files for a Team", "Folder"],
      ["3.3", "Set Up User Accounts", "Users"],
      ["3.4", "Fix Permission Problems", "Lock"],
      ["3.5", "Set Up a Linux Web Server", "Server"],
      ["3.6", "The Website Is Down", "AlertTriangle"],
      ["3.7", "Automate Server Tasks with Bash", "Code"],
      ["3.8", "Harden a Linux Server", "Shield"],
      ["3.9", "Manage Storage on a Linux Server", "HardDrive"],
    ],
  }),
  domain({
    number: 4,
    name: "Networking",
    shortName: "Networking",
    description: "Connect, segment and troubleshoot networks.",
    icon: "Network",
    projects: [
      ["4.1", "Map a Small Office Network", "Network"],
      ["4.2", "Plan IP Addressing for a Growing Company", "ClipboardList"],
      ["4.3", "Set Up DHCP and DNS", "Server"],
      ["4.4", "Connect Two Offices", "Network"],
      ["4.5", "Segment the Network with VLANs", "Network"],
      ["4.6", "Set Up a Secure Wireless Network", "Wifi"],
      ["4.7", "Configure Firewall Rules", "Shield"],
      ["4.8", "Troubleshoot Network Outages", "AlertTriangle"],
      ["4.9", "Analyze Network Traffic", "Search"],
    ],
  }),
  domain({
    number: 5,
    name: "Identity and Active Directory",
    shortName: "Identity",
    description: "Control who can access what across an organization.",
    icon: "Users",
    projects: [
      ["5.1", "Build an Active Directory Domain", "Server"],
      ["5.2", "Onboard and Offboard Employees", "Users"],
      ["5.3", "Manage Workstations with Group Policy", "Monitor"],
      ["5.4", "Fix Policies That Are Not Applying", "AlertTriangle"],
      ["5.5", "Secure Accounts and Passwords", "Key"],
      ["5.6", "Trace Account Lockouts", "Lock"],
      ["5.7", "Delegate Admin Rights Safely", "Users"],
      ["5.8", "Audit Active Directory Security", "Search"],
      ["5.9", "Connect On-Premises AD to the Cloud", "Cloud"],
    ],
  }),
  domain({
    number: 6,
    name: "Security Operations",
    shortName: "Security Ops",
    description: "Detect, investigate and respond to threats.",
    icon: "Shield",
    projects: [
      ["6.1", "Investigate Suspicious Logins", "Search"],
      ["6.2", "Search Logs with a SIEM", "ClipboardList"],
      ["6.3", "Build Detections for the SOC", "Code"],
      ["6.4", "Work the SOC Alert Queue", "AlertTriangle"],
      ["6.5", "Investigate a Phishing Campaign", "Mail"],
      ["6.6", "Investigate a Malware Alert", "Shield"],
      ["6.7", "Run a Vulnerability Scan", "Search"],
      ["6.8", "Prioritize and Remediate Vulnerabilities", "ClipboardList"],
      ["6.9", "Secure Cloud Resources", "Cloud"],
      ["6.10", "Hunt for Threats", "Search"],
    ],
  }),
  domain({
    number: 7,
    name: "Advanced",
    shortName: "Advanced",
    description: "Handle senior-level work across many systems.",
    icon: "Lock",
    comingSoon: true,
    projects: [
      ["7.1", "Respond to a Compromised Server", "AlertTriangle"],
      ["7.2", "Respond to Ransomware", "Lock"],
      ["7.3", "Bring an Environment Up to Baseline", "Shield"],
      ["7.4", "Remove Excess Privilege Across the Company", "Key"],
      ["7.5", "Build Logging and Monitoring Coverage", "ClipboardList"],
      ["7.6", "Design Backup and Disaster Recovery", "RefreshCw"],
      ["7.7", "Plan and Roll Back a Risky Change", "Code"],
      ["7.8", "Resolve the Monday Morning Outage", "Server"],
    ],
  }),
];

function assertPathContent() {
  const numbers = domains.flatMap((item) => item.projects.map((project) => project.number));
  const keys = Object.keys(content);
  const missing = numbers.filter((number) => !keys.includes(number));
  const extra = keys.filter((key) => !numbers.includes(key));
  if (missing.length > 0 || extra.length > 0) {
    throw new Error(
      `Path content mismatch. Missing: ${missing.join(", ") || "none"}. Extra: ${extra.join(", ") || "none"}.`,
    );
  }
}

assertPathContent();

export function findProject(domainSlug: string, projectSlug: string) {
  const domain = domains.find((item) => item.slug === domainSlug);
  const project = domain?.projects.find((item) => item.slug === projectSlug);
  if (!domain || !project) return null;
  return { domain, project };
}

export function findLesson(domainSlug: string, projectSlug: string, lessonSlug: string) {
  const found = findProject(domainSlug, projectSlug);
  if (!found) return null;
  const lesson = found.project.lessons.find((item) => item.slug === lessonSlug);
  if (!lesson) return null;
  return { ...found, lesson };
}
