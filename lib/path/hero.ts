/** What the first screen of /path says and shows for each path. Commands and output are real formats with example names and addresses. */
export type HeroLine = { prompt?: string; command?: string; rest?: string; text?: string; ok?: boolean };

export type HeroPath = {
  title: [string, string];
  text: string;
  window: { title: string; look: "powershell" | "terminal"; lines: HeroLine[] };
};

const blank: HeroLine = {};

export const heroPaths: Record<string, HeroPath> = {
  "windows-administration": {
    title: ["Windows", "Administration."],
    text: "Set up Windows Server, manage users in Active Directory, and automate everyday tasks with PowerShell.",
    window: {
      title: "Windows PowerShell",
      look: "powershell",
      lines: [
        { text: "Windows PowerShell" },
        blank,
        { prompt: "PS C:\\Users\\Administrator>", command: "Install-WindowsFeature", rest: "FS-FileServer" },
        blank,
        { text: "Success Restart Needed Exit Code      Feature Result" },
        { text: "------- -------------- ---------      --------------" },
        { text: "True    No             Success        {File Server}", ok: true },
        blank,
        { prompt: "PS C:\\Users\\Administrator>" },
      ],
    },
  },
  "linux-administration": {
    title: ["Linux", "Administration."],
    text: "Work at the command line, keep services running, manage storage, and automate routine jobs.",
    window: {
      title: "admin@web01: ~",
      look: "terminal",
      lines: [
        { prompt: "admin@web01:~$", command: "systemctl", rest: "is-active nginx" },
        { text: "active", ok: true },
        blank,
        { prompt: "admin@web01:~$", command: "df", rest: "-h /" },
        { text: "Filesystem      Size  Used Avail Use% Mounted on" },
        { text: "/dev/sda2        40G   12G   26G  32% /" },
        blank,
        { prompt: "admin@web01:~$" },
      ],
    },
  },
  "network-engineering": {
    title: ["Network", "Engineering."],
    text: "Plan subnets, set up switches and routers, and find out why traffic is not getting through.",
    window: {
      title: "SW1 console",
      look: "terminal",
      lines: [
        { prompt: "SW1#", command: "show vlan brief" },
        blank,
        { text: "VLAN Name                 Status    Ports" },
        { text: "---- -------------------- --------- ------------------" },
        { text: "10   STAFF                active    Gi1/0/1, Gi1/0/2" },
        { text: "20   SERVERS              active    Gi1/0/3, Gi1/0/4" },
        { text: "30   GUEST                active    Gi1/0/5" },
        blank,
        { prompt: "SW1#" },
      ],
    },
  },
  cybersecurity: {
    title: ["Cyber", "security."],
    text: "Spot attacks in the logs, investigate what happened, and lock systems down.",
    window: {
      title: "analyst@web01: ~",
      look: "terminal",
      lines: [
        { prompt: "analyst@web01:~$", command: "sudo grep", rest: '-c "Failed password" /var/log/auth.log' },
        { text: "248" },
        blank,
        { prompt: "analyst@web01:~$", command: "sudo ufw", rest: "insert 1 deny from 203.0.113.24" },
        { text: "Rule inserted", ok: true },
        blank,
        { prompt: "analyst@web01:~$" },
      ],
    },
  },
  "cloud-administration": {
    title: ["Cloud", "Administration."],
    text: "Run servers, networks and identity in the cloud, and keep the bill under control.",
    window: {
      title: "Azure Cloud Shell",
      look: "terminal",
      lines: [
        { prompt: "admin@Azure:~$", command: "az group list", rest: "--output table" },
        { text: "Name       Location    Status" },
        { text: "---------  ----------  ---------" },
        { text: "rg-web     eastus      Succeeded" },
        { text: "rg-data    eastus      Succeeded" },
        blank,
        { prompt: "admin@Azure:~$" },
      ],
    },
  },
};
