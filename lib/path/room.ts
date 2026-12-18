import { getCurriculum, pathHref } from "@/lib/path/data";
import { learningPaths } from "@/lib/path/paths";
import { curriculumStats } from "@/lib/path/stats";

/** One rack in the /path server room. Everything here comes from the curriculum except tools and careers. */
export type RoomPath = {
  slug: string;
  title: string;
  /** One word for the small rack labels on phones. */
  shortTitle: string;
  description: string;
  color: string;
  href: string;
  phases: { number: number; title: string; modules: number; free: boolean }[];
  modules: number;
  lessons: number;
  published: number;
  projects: number;
  projectsLive: number;
  firstProject: { title: string; scenario: string; moduleTitle: string } | null;
  tools: string[];
  careers: string[];
};

/** One-word rack labels for phones. */
const shortTitles: Record<string, string> = {
  "windows-administration": "Windows",
  "linux-administration": "Linux",
  "network-engineering": "Network",
  cybersecurity: "Security",
  "cloud-administration": "Cloud",
};

/**
 * Tools named in each path's module titles, and the roles each path is aimed at.
 * Keep the tools to things the curriculum actually teaches.
 */
const extras: Record<string, { tools: string[]; careers: string[] }> = {
  "windows-administration": {
    tools: ["PowerShell", "Active Directory", "Group Policy", "DNS and DHCP", "Hyper-V", "Microsoft Intune", "Sysinternals"],
    careers: ["Help desk technician", "Windows systems administrator", "Infrastructure engineer"],
  },
  "linux-administration": {
    tools: ["Bash", "systemd", "SSH", "LVM", "SELinux and AppArmor", "Ansible", "Podman and Docker"],
    careers: ["Linux systems administrator", "DevOps engineer"],
  },
  "network-engineering": {
    tools: ["Subnetting", "VLANs and trunking", "OSPF and BGP", "Access control lists", "VPNs", "Packet analysis", "Python automation"],
    careers: ["Network technician", "Network administrator", "Network engineer"],
  },
  cybersecurity: {
    tools: ["Sysmon and auditd", "Windows event logs", "SIEM", "MITRE ATT&CK", "Vulnerability scanning", "EDR", "Digital forensics"],
    careers: ["SOC analyst", "Security analyst", "Incident responder"],
  },
  "cloud-administration": {
    tools: ["Azure portal and CLI", "Microsoft Entra ID", "Azure RBAC and AWS IAM", "Bicep and CloudFormation", "Terraform", "Azure Monitor and CloudWatch", "Key Vault"],
    careers: ["Cloud administrator", "Cloud engineer"],
  },
};

/** The paths in rack order (A-01 to A-05). Paths without a curriculum are left out. */
export function roomPaths(): RoomPath[] {
  return learningPaths.flatMap((path) => {
    const curriculum = path.status === "available" ? getCurriculum(path.slug) : null;
    if (!curriculum) return [];
    const stats = curriculumStats(path.slug);
    const modules = curriculum.phases.flatMap((phase) => phase.modules);
    const first = modules[0];
    return [
      {
        slug: path.slug,
        title: path.title,
        shortTitle: shortTitles[path.slug] ?? path.title.split(" ")[0],
        description: path.description,
        color: path.color,
        href: pathHref(path.slug),
        phases: curriculum.phases.map((phase) => ({
          number: phase.number,
          title: phase.title,
          modules: phase.modules.length,
          free: phase.modules.length > 0 && phase.modules.every((pathModule) => pathModule.tier === "free"),
        })),
        modules: stats.modules,
        lessons: stats.lessons,
        published: stats.published,
        projects: modules.length,
        projectsLive: modules.filter((pathModule) => pathModule.project.status === "available").length,
        firstProject: first ? { title: first.project.title, scenario: first.project.scenario, moduleTitle: first.title } : null,
        tools: extras[path.slug]?.tools ?? path.topics,
        careers: extras[path.slug]?.careers ?? [],
      },
    ];
  });
}
