const appNames: Record<string, string> = {
  powershell: "Windows PowerShell",
  gpmc: "Group Policy Management",
  "disk-management": "Disk Management",
  "hyperv-manager": "Hyper-V Manager",
  "ad-users-computers": "Active Directory Users and Computers",
  "ad-sites-services": "Active Directory Sites and Services",
  "ad-admin-center": "Active Directory Administrative Center",
  cmd: "Command Prompt",
  "dfs-management": "DFS Management",
  "dhcp-manager": "DHCP Manager",
  "dns-manager": "DNS Manager",
  "iis-manager": "IIS Manager",
  "iscsi-initiator": "iSCSI Initiator",
  mmc: "Microsoft Management Console",
  "m365-admin-console": "Microsoft 365 admin center",
  "rds-manager": "Remote Desktop Services",
  wds: "Windows Deployment Services",
  windbg: "WinDbg",
  "wsus-console": "WSUS",
  fsrm: "File Server Resource Manager",
  bitlocker: "BitLocker",
  git: "Git",
};

export function appLabel(id: string) {
  return (
    appNames[id] ??
    id
      .split("-")
      .map((word) => (word.length > 0 ? word.charAt(0).toUpperCase() + word.slice(1) : word))
      .join(" ")
  );
}

export function ticketTypeLabel(type: string) {
  if (type === "REQ") return "Request";
  if (type === "INC") return "Incident";
  if (type === "CHG") return "Change";
  return type;
}
