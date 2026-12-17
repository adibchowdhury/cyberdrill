import type { ScenarioProject } from "../types";

/** Scenario labs of the linux-administration path. */
export const scenarioProjects: ScenarioProject[] = [
  {
    path: "linux-administration",
    module: "what-linux-is-and-where-it-runs",
    slug: "pick-a-distribution-for-a-small-office-server",
    ticket: {
      id: "REQ-3001",
      title: "Pick a Distribution for a Small Office Server",
      priority: "Normal",
      from: "Priya Nair, Operations Lead",
      request:
        "We are moving a small web and file server from an old appliance to Linux. Recommend a distribution and release and explain the choice, so the whole team understands what we are running and why.",
      requirements: [
        "Use the evidence on this page: Priya's note, the candidate list and the first-look output from the test machine.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Priya's note",
        kind: "email",
        body:
          "Subject: New Linux server\n\nHi,\nThe old appliance that hosts our intranet site and shared files is going away next quarter. We have no Linux experience on the team yet, the server must run for at least five years without a rebuild, and we cannot pay for expensive licences. Someone told me \"Linux is just a free operating system from one company\" and someone else said \"containers are small virtual machines\". Please set me straight before I sign anything.\nThanks, Priya",
      },
      {
        id: "candidates",
        title: "Candidate releases",
        kind: "table",
        body:
          "Candidate | Family | Release type | Standard support | Cost\nUbuntu Server LTS | Debian | Long-term support | About five years | Free (paid Ubuntu Pro optional)\nRocky Linux | Red Hat | Stable, RHEL-compatible | About ten years | Free\nFedora Server | Red Hat | Interim, new release every few months | Short, months | Free",
      },
      {
        id: "testbox",
        title: "First look at the test machine",
        kind: "log",
        body:
          "$ cat /etc/os-release\nNAME=\"Ubuntu\"\nVERSION_ID=\"24.04\"\nID=ubuntu\nID_LIKE=debian\n\n$ uname -r\n6.8.0-31-generic\n\n$ systemd-detect-virt\nkvm",
      },
    ],
    parts: [
      {
        id: "kernel",
        kind: "single",
        lesson: 1,
        prompt:
          "The test machine reports kernel 6.8.0 while the release is Ubuntu 24.04. What does the kernel do on this server?",
        options: [
          { id: "a", label: "It controls access to the CPU, memory, disks and network on behalf of programs, which ask it through system calls." },
          { id: "b", label: "It is the shell where the administrator types commands." },
          { id: "c", label: "It is another name for the Ubuntu release, so 6.8.0 and 24.04 mean the same thing." },
          { id: "d", label: "It is the set of applications, such as the web server, that run on the machine." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: programs never touch hardware directly. They ask the kernel through system calls, and it shares the CPU, memory, disks and network between them. The kernel version is separate from the distribution version.",
      },
      {
        id: "licence",
        kind: "single",
        lesson: 2,
        prompt:
          "Priya was told Linux is \"just a free operating system from one company\". Which correction is right?",
        options: [
          { id: "a", label: "The Linux kernel is open source under the GPLv2, built by many contributors. Vendors such as Canonical and Red Hat sell support rather than the kernel itself." },
          { id: "b", label: "Linux is owned and sold by one vendor, and everyone else pays it a licence fee." },
          { id: "c", label: "Open source means no one is responsible for security fixes, so a business cannot rely on it." },
          { id: "d", label: "Free means anyone may keep their changes to the kernel secret when they distribute it." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: the kernel is released under the copyleft GPLv2, so changes that are distributed must share their source. Companies earn money from support subscriptions, certified hardware and long-term updates.",
      },
      {
        id: "family",
        kind: "table",
        lesson: 3,
        prompt:
          "Fill in the table so the team knows which family each candidate belongs to and which package manager they will use every day.",
        columns: ["Family", "Everyday package manager"],
        rows: [
          {
            id: "ubuntu",
            label: "Ubuntu Server LTS",
            cells: [
              { id: "ubuntu-family", column: "Family" },
              { id: "ubuntu-pm", column: "Everyday package manager" },
            ],
          },
          {
            id: "rocky",
            label: "Rocky Linux",
            cells: [
              { id: "rocky-family", column: "Family" },
              { id: "rocky-pm", column: "Everyday package manager" },
            ],
          },
          {
            id: "sles",
            label: "SUSE Linux Enterprise Server",
            cells: [
              { id: "sles-family", column: "Family" },
              { id: "sles-pm", column: "Everyday package manager" },
            ],
          },
        ],
        options: [
          { id: "debian", label: "Debian" },
          { id: "redhat", label: "Red Hat" },
          { id: "suse", label: "SUSE" },
          { id: "apt", label: "apt" },
          { id: "dnf", label: "dnf" },
          { id: "zypper", label: "zypper" },
        ],
        answer: {
          "ubuntu-family": "debian",
          "ubuntu-pm": "apt",
          "rocky-family": "redhat",
          "rocky-pm": "dnf",
          "sles-family": "suse",
          "sles-pm": "zypper",
        },
        explanation:
          "Lesson 3: Ubuntu is in the Debian family and uses apt, Rocky Linux is a RHEL-compatible rebuild in the Red Hat family and uses dnf, and SLES is in the SUSE family and uses zypper. Reading ID and ID_LIKE in /etc/os-release tells you which applies on a machine you have never seen.",
      },
      {
        id: "where",
        kind: "multi",
        lesson: 4,
        prompt:
          "Priya was also told that \"containers are small virtual machines\". The test machine reported kvm. Select every statement that is true.",
        options: [
          { id: "a", label: "The kvm result means the test machine is itself a virtual machine with its own kernel." },
          { id: "b", label: "A container is an isolated process group that shares the host's kernel." },
          { id: "c", label: "A container is a whole emulated computer that boots its own kernel." },
          { id: "d", label: "A Linux server normally needs a monitor and a mouse connected to be administered." },
          { id: "e", label: "Most Linux servers are headless and are managed through a text terminal, often over SSH." },
        ],
        answer: ["a", "b", "e"],
        explanation:
          "Lesson 4: systemd-detect-virt prints a type such as kvm for a virtual machine, which has its own kernel. A container shares the host's kernel, so it is lighter than a VM. Servers are normally headless and managed from the terminal.",
      },
      {
        id: "choose",
        kind: "single",
        lesson: 5,
        prompt:
          "The server must run for at least five years without a rebuild, nobody on the team knows Linux yet, and the budget is small. Which release should you recommend?",
        options: [
          { id: "a", label: "Ubuntu Server LTS. Free, with about five years of standard security maintenance, the apt tools to learn, and optional paid support." },
          { id: "b", label: "Fedora Server. It has the newest features and costs nothing." },
          { id: "c", label: "Any rolling release, because it never needs a rebuild." },
          { id: "d", label: "Whichever distribution a team member likes best, since they are all the same." },
        ],
        answer: "a",
        explanation:
          "Lesson 5: for servers choose a long-term support or stable release whose support life covers the time you need, and confirm the dates on the vendor's life cycle page. Fedora's interim releases would force upgrades within months, and personal preference is not a business reason. Rocky Linux would also meet the need; the pick must fit the budget and the team.",
      },
      {
        id: "method",
        kind: "order",
        lesson: 5,
        prompt: "Put the steps of the recommendation in the order you would do them.",
        items: [
          { id: "record", label: "Record what was chosen and why for the next administrator" },
          { id: "compare", label: "List the candidates in a table: family, package manager, support life, subscription and licence" },
          { id: "eol", label: "Check each candidate's end-of-life date on the vendor's life cycle page" },
          { id: "pick", label: "Pick the long-term support release whose support covers the five years needed" },
        ],
        answer: ["compare", "eol", "pick", "record"],
        explanation:
          "Lesson 5: compare candidates in a short table, check the dates on the vendor's page rather than from memory, choose a stable or LTS release that covers the needed life, then record the decision so the next administrator knows why.",
      },
    ],
  },
  {
    path: "linux-administration",
    module: "build-a-linux-lab",
    slug: "stand-up-a-training-lab-vm",
    ticket: {
      id: "REQ-3002",
      title: "Stand Up a Training Lab VM",
      priority: "Normal",
      from: "Tom Reyes, Service Desk Lead",
      request:
        "New hires need a disposable Linux machine to practise on. Build a training VM with Ubuntu Server, fully updated, with a named admin account and a clean snapshot. Your colleague Sam started the build; please check the notes and finish it properly.",
      requirements: [
        "Use the evidence on this page: Tom's request, Sam's build log and the download folder listing.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "request",
        title: "Tom's request",
        kind: "email",
        body:
          "Subject: Training VM for new hires\n\nHi,\nEach new starter gets one lab VM on their own laptop. It should be Ubuntu Server LTS, 2 CPUs, 2 GB memory and 25 GB disk, patched, with a named administrator account (not a shared one) and a snapshot called clean-install they can return to. Laptops sit on the office Wi-Fi, where we may not add extra devices to the network.\nThanks, Tom",
      },
      {
        id: "download",
        title: "Sam's download folder",
        kind: "log",
        body:
          "$ ls\nSHA256SUMS  SHA256SUMS.gpg  ubuntu-24.04.x-live-server-amd64.iso\n\n$ sha256sum -c SHA256SUMS --ignore-missing\nubuntu-24.04.x-live-server-amd64.iso: FAILED\nsha256sum: WARNING: 1 computed checksum did NOT match",
      },
      {
        id: "buildlog",
        title: "Sam's build log after first boot",
        kind: "log",
        body:
          "$ whoami\nroot\n\n$ apt upgrade\nReading package lists... Done\n0 upgraded, 0 newly installed, 0 to remove and 0 not upgraded.\n\n$ ls /var/run/reboot-required\n/var/run/reboot-required\n\n$ systemctl status ssh\nUnit ssh.service could not be found.",
      },
    ],
    parts: [
      {
        id: "network",
        kind: "single",
        lesson: 1,
        prompt:
          "The laptops sit on the office Wi-Fi where extra devices may not be added to the network, and the VM only needs to reach the internet. Which virtual network mode should the lab VM use?",
        options: [
          { id: "a", label: "NAT. The VM can reach the internet but is hidden from the office network." },
          { id: "b", label: "Bridged. The VM gets its own address on the office network." },
          { id: "c", label: "Host-only. The VM can reach the laptop and nothing else, so it cannot download updates." },
          { id: "d", label: "No networking at all." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: NAT lets the VM reach the internet while hiding it from your network, and bridged on a network where you may not add devices is a listed mistake. Host-only would block the updates the VM needs.",
      },
      {
        id: "image",
        kind: "single",
        lesson: 2,
        prompt:
          "Sam's check printed FAILED for the ISO. What should happen next?",
        options: [
          { id: "a", label: "Do not install from it. Download the ISO again from the official Ubuntu site over HTTPS and check it again." },
          { id: "b", label: "Install anyway, because a failed check usually does not matter." },
          { id: "c", label: "Compare only the first few characters of the hash and carry on if they match." },
          { id: "d", label: "Take the checksum from the page of a mirror you found on a forum instead." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: a different checksum means the file is corrupted or altered, and a bad ISO often fails halfway through the install. Download again from the official site and let sha256sum -c compare the whole value. A checksum must come from the vendor, not an untrusted page.",
      },
      {
        id: "install",
        kind: "table",
        lesson: 3,
        prompt:
          "Match each installer setting to the value Tom's request and the lesson call for.",
        columns: ["Value"],
        rows: [
          { id: "cpu", label: "Virtual CPUs", cells: [{ id: "cpu-v", column: "Value" }] },
          { id: "mem", label: "Memory", cells: [{ id: "mem-v", column: "Value" }] },
          { id: "disk", label: "Virtual disk", cells: [{ id: "disk-v", column: "Value" }] },
          { id: "ssh", label: "OpenSSH server option", cells: [{ id: "ssh-v", column: "Value" }] },
        ],
        options: [
          { id: "two", label: "2" },
          { id: "twogb", label: "2 GB" },
          { id: "twentyfive", label: "25 GB" },
          { id: "ticked", label: "Ticked (install it)" },
        ],
        answer: { "cpu-v": "two", "mem-v": "twogb", "disk-v": "twentyfive", "ssh-v": "ticked" },
        explanation:
          "Lesson 3: a lab server gets 2 CPUs, 2 GB of memory and a 25 GB thin-provisioned disk, and you tick Install OpenSSH server so you can log in remotely, as real servers are managed.",
      },
      {
        id: "problems",
        kind: "multi",
        lesson: 4,
        prompt: "Read Sam's build log. Select every problem you must fix.",
        options: [
          { id: "a", label: "Sam is working as root instead of a named administrator account using sudo." },
          { id: "b", label: "apt upgrade ran without apt update first, so the package list was stale." },
          { id: "c", label: "/var/run/reboot-required exists, so the server needs a reboot." },
          { id: "d", label: "The SSH service is not installed, so it cannot be managed remotely." },
          { id: "e", label: "The hostname is too short." },
        ],
        answer: ["a", "b", "c", "d"],
        explanation:
          "Lesson 4: work as a normal user with sudo, run apt update before upgrading, reboot when /var/run/reboot-required exists, and make sure the ssh service is present and running. Nothing in the log is wrong with the hostname.",
      },
      {
        id: "order",
        kind: "order",
        lesson: 4,
        prompt: "Put the steps to patch the server in the right order.",
        items: [
          { id: "reboot", label: "sudo reboot" },
          { id: "full", label: "sudo apt full-upgrade" },
          { id: "update", label: "sudo apt update" },
          { id: "check", label: "ls /var/run/reboot-required" },
        ],
        answer: ["update", "full", "check", "reboot"],
        explanation:
          "Lesson 4: apt update refreshes the package list, apt full-upgrade installs the updates, the reboot-required file says whether a new kernel or library needs a restart, and the reboot applies it.",
      },
      {
        id: "snapshot",
        kind: "multi",
        lesson: 5,
        prompt:
          "Tom wants each new starter to be able to return to a clean machine. Select every statement that is true about the clean-install snapshot.",
        options: [
          { id: "a", label: "Take it after the install, updates and SSH setup are finished and the VM is shut down, not before." },
          { id: "b", label: "Reverting to it undoes everything done since it was taken." },
          { id: "c", label: "It is a backup, so it protects the lab if the disk file is lost." },
          { id: "d", label: "A clone made from the VM keeps the same hostname and SSH host keys until they are changed." },
        ],
        answer: ["a", "b", "d"],
        explanation:
          "Lesson 5: snapshot the finished, patched machine and name it clean-install; reverting undoes later changes. A snapshot is not a backup because it depends on the same disk file. A clone starts as an exact duplicate, so change its hostname and regenerate SSH host keys.",
      },
    ],
  },
];
