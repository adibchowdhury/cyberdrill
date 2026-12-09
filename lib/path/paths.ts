export type PathIconName = "Monitor" | "Terminal" | "Network" | "ShieldCheck" | "Cloud";

export type PathProject = {
  phaseNumber: number;
  phaseTitle: string;
  phaseSlug: string;
  moduleNumber: number;
  moduleTitle: string;
  moduleSlug: string;
  slug: string;
  title: string;
  scenario: string;
  lessonCount: number;
  status: "available" | "coming-soon";
  href: string | null;
};

export type Path = {
  slug: string;
  title: string;
  description: string;
  icon: PathIconName;
  status: "available" | "coming-soon";
  projects?: PathProject[];
};

export const learningPaths: Path[] = [
  {
    slug: "windows-administration",
    title: "Windows Administration",
    description:
      "Install, configure, secure and troubleshoot Windows clients and servers, Active Directory and the tools businesses run on.",
    icon: "Monitor",
    status: "available",
  },
  {
    slug: "linux-administration",
    title: "Linux Administration",
    description: "Manage Linux servers: the command line, users and permissions, services, storage and automation.",
    icon: "Terminal",
    status: "coming-soon",
  },
  {
    slug: "network-engineering",
    title: "Network Engineering",
    description: "Design, configure and troubleshoot networks: addressing, routing, switching, VLANs and firewalls.",
    icon: "Network",
    status: "available",
  },
  {
    slug: "cybersecurity",
    title: "Cybersecurity",
    description: "Detect, investigate and respond to threats, and harden systems against attacks.",
    icon: "ShieldCheck",
    status: "coming-soon",
  },
  {
    slug: "cloud-administration",
    title: "Cloud Administration",
    description: "Run infrastructure in the cloud: identity, virtual machines, networking, backup and cost.",
    icon: "Cloud",
    status: "coming-soon",
  },
];
