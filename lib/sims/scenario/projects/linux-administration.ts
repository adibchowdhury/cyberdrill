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
  {
    path: "linux-administration",
    module: "filesystems-and-mounting",
    slug: "mount-the-new-data-disk-permanently",
    ticket: {
      id: "REQ-3019",
      title: "Mount the New Data Disk Permanently",
      priority: "Normal",
      from: "Dana Fisher, Application Owner",
      request:
        "The new 50 GB disk on lab01 is partitioned, but the application cannot use it yet. Format the new partition and mount it at /data so it is still there after a reboot. The application runs as appuser. Sam drafted an /etc/fstab line; please check it before anything is added to the file.",
      requirements: [
        "Use the evidence on this page: Dana's note, the lsblk output, the blkid output and Sam's draft line.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Dana's note",
        kind: "email",
        body:
          "Subject: /data for the new application\n\nHi,\nThe vendor wants the application's files on a separate volume mounted at /data, and it must come back by itself after a reboot, because lab01 patches itself on Sundays. The app runs as appuser and must be able to write there. The archive disk must not be touched, and if the new disk is ever missing I would rather the server still came up than sat at an emergency prompt.\nThanks, Dana",
      },
      {
        id: "lsblk",
        title: "lsblk -f on lab01",
        kind: "log",
        body:
          "$ lsblk -f\nNAME   FSTYPE FSVER LABEL   UUID                                 FSAVAIL FSUSE% MOUNTPOINTS\nsda\n├─sda1 vfat   FAT32         6A3B-1F02                             505.9M     1% /boot/efi\n└─sda2 ext4   1.0           9d4e0c7a-52b1-4e6f-8a13-b7c2d1f08e45   31.2G    18% /\nsdb\n└─sdb1 ext4   1.0   archive e1a7c3b4-0d59-4f2a-96c8-2b4f7a1d3e60   88.4G    42% /srv/archive\nsdc\n└─sdc1",
      },
      {
        id: "blkid",
        title: "blkid /dev/sdc1 after the filesystem was created",
        kind: "log",
        body:
          "$ sudo blkid /dev/sdc1\n/dev/sdc1: LABEL=\"appdata\" UUID=\"3c7a5b2e-1f4d-4a0e-9b6c-8d2e5a1f7c90\" BLOCK_SIZE=\"4096\" TYPE=\"ext4\" PARTUUID=\"7f2c9a41-01\"",
      },
      {
        id: "draft",
        title: "Sam's draft line for /etc/fstab",
        kind: "note",
        body: "/dev/sdc1  /data  ext4  defaults, nofail  0  2",
      },
    ],
    parts: [
      {
        id: "target",
        kind: "single",
        lesson: 2,
        prompt:
          "Before anything is formatted, which device should the new filesystem be created on, and how do you know?",
        options: [
          { id: "a", label: "/dev/sdc1. It is the new partition and lsblk -f shows no filesystem and no mount point on it." },
          { id: "b", label: "/dev/sdb1. It is the second disk, and it already has a label." },
          { id: "c", label: "/dev/sdc, the whole disk, because that is the disk that was added." },
          { id: "d", label: "/dev/sda2, because it has the most free space." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: run mkfs on the partition, not the whole disk, and read lsblk -f first. A device that already shows a filesystem or a mount point (sda2, sdb1) holds data and must not be formatted; sdc1 is empty.",
      },
      {
        id: "mkfs",
        kind: "single",
        lesson: 2,
        prompt: "Which command creates an ext4 filesystem named appdata on the new partition?",
        options: [
          { id: "a", label: "sudo mkfs.ext4 -L appdata /dev/sdc1" },
          { id: "b", label: "sudo mkfs.ext4 -L appdata /dev/sdc" },
          { id: "c", label: "sudo mount -L appdata /dev/sdc1" },
          { id: "d", label: "sudo mkfs.xfs -L appdata /dev/sdc1" },
        ],
        answer: "a",
        explanation:
          "Lesson 2: mkfs.ext4 -L sets the label, and the device is the partition. mount does not create a filesystem, and mkfs.xfs would create XFS, not the ext4 that Sam's draft line and the other disks use.",
      },
      {
        id: "draft",
        kind: "multi",
        lesson: 4,
        prompt: "Sam's draft line has problems. Select every one that would cause trouble.",
        options: [
          { id: "a", label: "It names the device as /dev/sdc1, and device names can change between boots; the line should use UUID=." },
          { id: "b", label: "The space after the comma splits the options field in two, so nofail is read as the dump field and the line is wrong." },
          { id: "c", label: "A pass value of 2 is wrong for a data disk; it must be 1." },
          { id: "d", label: "The type ext4 does not match the filesystem that was created." },
          { id: "e", label: "A dump value of 0 means the disk will never be mounted." },
        ],
        answer: ["a", "b"],
        explanation:
          "Lesson 4: identify the device by UUID rather than /dev/sdc1, and separate options with commas and no spaces (lesson 6 repeats this). A pass of 2 is correct for a non-root ext4 filesystem, the type matches, and dump is almost always 0.",
      },
      {
        id: "line",
        kind: "table",
        lesson: 4,
        prompt: "Fill in the corrected /etc/fstab line, one field at a time, for the evidence above.",
        columns: ["Value"],
        rows: [
          { id: "device", label: "Device (field 1)", cells: [{ id: "device-v", column: "Value" }] },
          { id: "mount", label: "Mount point (field 2)", cells: [{ id: "mount-v", column: "Value" }] },
          { id: "type", label: "Type (field 3)", cells: [{ id: "type-v", column: "Value" }] },
          { id: "options", label: "Options (field 4)", cells: [{ id: "options-v", column: "Value" }] },
          { id: "dump", label: "dump (field 5)", cells: [{ id: "dump-v", column: "Value" }] },
          { id: "pass", label: "pass (field 6)", cells: [{ id: "pass-v", column: "Value" }] },
        ],
        options: [
          { id: "uuid", label: "UUID=3c7a5b2e-1f4d-4a0e-9b6c-8d2e5a1f7c90" },
          { id: "devname", label: "/dev/sdc1" },
          { id: "data", label: "/data" },
          { id: "archive", label: "/srv/archive" },
          { id: "ext4", label: "ext4" },
          { id: "xfs", label: "xfs" },
          { id: "nofail", label: "defaults,nofail" },
          { id: "spaced", label: "defaults, nofail" },
          { id: "zero", label: "0" },
          { id: "one", label: "1" },
          { id: "two", label: "2" },
        ],
        answer: {
          "device-v": "uuid",
          "mount-v": "data",
          "type-v": "ext4",
          "options-v": "nofail",
          "dump-v": "zero",
          "pass-v": "two",
        },
        explanation:
          "Lesson 4: the six fields are device, mount point, type, options, dump and pass. Use the UUID from blkid, defaults,nofail so a missing disk does not drop the server into emergency mode (Dana's request), dump 0, and pass 2 because only the root filesystem gets 1.",
      },
      {
        id: "order",
        kind: "order",
        lesson: 4,
        prompt: "Put the work in a safe order, from looking at the disks to proving it survives a reboot.",
        items: [
          { id: "reboot", label: "Reboot, then check findmnt /data" },
          { id: "chown", label: "sudo chown appuser:appuser /data" },
          { id: "mkfs", label: "sudo mkfs.ext4 -L appdata /dev/sdc1" },
          { id: "mountall", label: "sudo systemctl daemon-reload, then sudo mount -a" },
          { id: "lsblk", label: "lsblk -f to confirm sdc1 is the empty partition" },
          { id: "fstab", label: "sudo cp /etc/fstab /etc/fstab.bak, then add the UUID line to /etc/fstab" },
          { id: "mkdir", label: "sudo mkdir -p /data" },
          { id: "blkid", label: "sudo blkid /dev/sdc1 and note the UUID" },
        ],
        answer: ["lsblk", "mkfs", "mkdir", "blkid", "fstab", "mountall", "chown", "reboot"],
        explanation:
          "Lessons 2 to 4: check the device, create the filesystem, make the mount point, read the UUID, back up and edit fstab, test with mount -a while still logged in, set ownership once the filesystem is mounted (a new filesystem's top directory belongs to root), and only then reboot to prove it.",
      },
      {
        id: "mounta",
        kind: "single",
        lesson: 4,
        prompt:
          "After the line is added, sudo mount -a prints: mount: /data: can't find UUID=3c7a5b2e-1f4d-4a0e-9b6c-8d2e5a1f7c9. What is the right next step?",
        options: [
          { id: "a", label: "Compare the UUID in /etc/fstab with the blkid output, correct the typo, and run mount -a again before any reboot." },
          { id: "b", label: "Reboot anyway; the system will find the disk during boot." },
          { id: "c", label: "Replace the UUID with /dev/sdc1 so the error goes away." },
          { id: "d", label: "Run mkfs.ext4 on /dev/sdc1 again to create a new UUID." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: the point of mount -a is that a typo shows up while you are still logged in. This UUID is one character short. Rebooting with a bad line risks emergency mode, device names are the weakness the UUID fixes, and running mkfs again would erase the filesystem for no reason.",
      },
      {
        id: "busy",
        kind: "single",
        lesson: 3,
        prompt:
          "Later Dana asks you to unmount /data for a check, and sudo umount /data prints: target is busy. What should you do?",
        options: [
          { id: "a", label: "Find what is using it with sudo fuser -vm /data or sudo lsof +f -- /data, ask the owner to leave or stop it, then unmount." },
          { id: "b", label: "Run sudo umount -l /data and carry on, since the error goes away." },
          { id: "c", label: "Reboot the server to clear it." },
          { id: "d", label: "Delete the files in /data so nothing is left to be busy." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: a filesystem is busy when a process has a file open or its working directory inside it. Find the cause with fuser or lsof. Forcing a lazy unmount leaves processes with broken files, and deleting data to make a command work is never the answer.",
      },
    ],
  },
  {
    path: "linux-administration",
    module: "kernel-crash-and-boot-debugging",
    slug: "capture-evidence-from-a-server-that-will-not-boot-after-patching",
    ticket: {
      id: "INC-3023",
      title: "Server Will Not Boot After Patching",
      priority: "Critical",
      from: "Dana Fisher, Application Owner",
      request:
        "app02 hung on boot after last night's kernel update and is sitting at a prompt in the data centre console. Get it back up, and capture what the vendor will ask for if it happens again.",
      requirements: [
        "Use the evidence on this page: Dana's note, the console output and the checks from the working server.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Dana's note",
        kind: "email",
        body:
          "Subject: app02 down since the patch window\n\nHi,\nThe patch window installed a new kernel on app02 and it has not come back. The console shows a prompt, not a login. The older kernel is still in the GRUB menu. The vendor says that if it crashes again they want a memory dump, not a photo of the screen. app02 has 64 GB of RAM and /var has 40 GB free.\nThanks, Dana",
      },
      {
        id: "console",
        title: "Console output on app02",
        kind: "log",
        body:
          "dracut-initqueue[512]: Warning: dracut-initqueue: timeout, still waiting for following initqueue hooks:\ndracut-initqueue[512]: Warning: /dev/disk/by-uuid/9f3c1e5a-2b7d-4c88-a1d0-6e4b72c5f301 does not exist\ndracut: FATAL: Cannot find root device\nDropping to debug shell.\n\ndracut:/# lsmod | grep -E 'virtio|nvme|dm_mod'\ndracut:/#",
      },
      {
        id: "workingbox",
        title: "Checks on the old kernel (after booting it from the GRUB menu)",
        kind: "log",
        body:
          "$ uname -r\n5.14.0-362.el9.x86_64\n$ df -h /boot\nFilesystem      Size  Used Avail Use% Mounted on\n/dev/vda1       960M  958M  2.0M 100% /boot\n$ ls -l /boot | grep initramfs\n-rw------- 1 root root 31M Dec 12 initramfs-5.14.0-362.el9.x86_64.img\n-rw------- 1 root root 1.1M Dec 18 initramfs-5.14.0-427.el9.x86_64.img\n$ lsmod | grep virtio_blk\nvirtio_blk             20480  3\n$ cat /proc/cmdline\nBOOT_IMAGE=(hd0,msdos1)/vmlinuz-5.14.0-362.el9.x86_64 root=/dev/mapper/vg0-root ro rhgb quiet",
      },
    ],
    parts: [
      {
        id: "read",
        kind: "single",
        lesson: 3,
        prompt:
          "The console says dracut cannot find the root device and dropped to a debug shell, and lsmod shows no virtio or dm_mod modules. What does that point to?",
        options: [
          { id: "a", label: "The new kernel's initramfs is missing the storage drivers it needs to find the root filesystem." },
          { id: "b", label: "A kernel oops caused by a faulty application running as root." },
          { id: "c", label: "A soft lockup on one CPU, which the watchdog reports after a few seconds." },
          { id: "d", label: "The root password has been locked, so emergency mode cannot start." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: the initramfs carries the drivers that find the real root. When dracut reports Cannot find root device and no storage modules are loaded, the image is broken or incomplete. This is not an oops or a lockup, which print a call trace or a BUG line.",
      },
      {
        id: "cause",
        kind: "single",
        lesson: 3,
        prompt:
          "Look at the checks from the old kernel. Why is the new initramfs only 1.1 MB when the old one is 31 MB?",
        options: [
          { id: "a", label: "/boot was 100 percent full, so the image written during the update was truncated." },
          { id: "b", label: "The new kernel compresses images better, so a small file is normal." },
          { id: "c", label: "kdump stripped the drivers to save space for the capture kernel." },
          { id: "d", label: "The crashkernel parameter reserved the memory, so the image shrank." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: a full /boot during a kernel update leaves a truncated or missing initramfs. Check df -h /boot before you rebuild, and make room first or the new image will be truncated again.",
      },
      {
        id: "order",
        kind: "order",
        lesson: 3,
        prompt: "Put the recovery in a safe order, from the working old kernel to the new kernel booting.",
        items: [
          { id: "reboot", label: "Reboot and choose the new kernel, then confirm with uname -r" },
          { id: "lsinitrd", label: "Check the new image with lsinitrd for virtio_blk and dm-mod" },
          { id: "free", label: "Free space on /boot, for example by removing an unneeded old kernel with the package manager (not the one you booted)" },
          { id: "boot", label: "Boot the old kernel from the GRUB menu" },
          { id: "dracut", label: "sudo dracut --force /boot/initramfs-5.14.0-427.el9.x86_64.img 5.14.0-427.el9.x86_64" },
          { id: "df", label: "df -h /boot to see how much space there is" },
        ],
        answer: ["boot", "df", "free", "dracut", "lsinitrd", "reboot"],
        explanation:
          "Lesson 3: boot the older kernel, which keeps its own initramfs; check space on /boot; make room; rebuild naming the new kernel's version explicitly (not uname -r, which is the old one); verify the contents; and only then reboot into the new kernel.",
      },
      {
        id: "dracut",
        kind: "single",
        lesson: 3,
        prompt: "While the old kernel is running, which command rebuilds the broken image for the new kernel?",
        options: [
          { id: "a", label: "sudo dracut --force /boot/initramfs-5.14.0-427.el9.x86_64.img 5.14.0-427.el9.x86_64" },
          { id: "b", label: "sudo dracut --force /boot/initramfs-$(uname -r).img $(uname -r)" },
          { id: "c", label: "sudo update-initramfs -u -k 5.14.0-427.el9.x86_64" },
          { id: "d", label: "sudo grubby --update-kernel=ALL --args=\"crashkernel=256M\"" },
        ],
        answer: "a",
        explanation:
          "Lesson 3: name the kernel version explicitly. uname -r is the old kernel here, so b would overwrite the working image. update-initramfs is the Ubuntu tool, and grubby edits kernel parameters, which does not rebuild anything.",
      },
      {
        id: "kdump",
        kind: "table",
        lesson: 2,
        prompt:
          "Set up kdump on app02 (RHEL family) so the vendor gets a memory dump next time. Pick the right value for each setting.",
        columns: ["Value"],
        rows: [
          { id: "pkg", label: "Package to install", cells: [{ id: "pkg-v", column: "Value" }] },
          { id: "param", label: "Kernel parameter that reserves memory", cells: [{ id: "param-v", column: "Value" }] },
          { id: "svc", label: "Service to enable", cells: [{ id: "svc-v", column: "Value" }] },
          { id: "verify", label: "Command that shows kdump is ready (after a reboot)", cells: [{ id: "verify-v", column: "Value" }] },
        ],
        options: [
          { id: "kexec", label: "kexec-tools" },
          { id: "crashdump", label: "linux-crashdump" },
          { id: "crashkernel", label: "crashkernel=256M" },
          { id: "panic", label: "panic=30" },
          { id: "kdump", label: "kdump" },
          { id: "getty", label: "serial-getty@ttyS0" },
          { id: "kdumpctl", label: "kdumpctl status" },
          { id: "kdumpconfig", label: "kdump-config show" },
        ],
        answer: {
          "pkg-v": "kexec",
          "param-v": "crashkernel",
          "svc-v": "kdump",
          "verify-v": "kdumpctl",
        },
        explanation:
          "Lesson 2: on RHEL-family systems install kexec-tools, reserve memory with crashkernel=, enable the kdump service and check kdumpctl status after the reboot. linux-crashdump and kdump-config are the Ubuntu equivalents, and panic= only sets the reboot delay.",
      },
      {
        id: "space",
        kind: "multi",
        lesson: 2,
        prompt: "Before Dana relies on kdump, which of these must be true? Select every one.",
        options: [
          { id: "a", label: "The server is rebooted after crashkernel= is added, because the reservation only takes effect at boot." },
          { id: "b", label: "The dump directory (for example /var/crash) has enough free space for a filtered dump of 64 GB of RAM." },
          { id: "c", label: "A matching kernel debuginfo package is available, so the crash utility can open the vmcore." },
          { id: "d", label: "It has been tested on a test machine with the sysrq trigger, not left untried." },
          { id: "e", label: "The vmcore is sent to the vendor unchecked, because it only contains the kernel." },
        ],
        answer: ["a", "b", "c", "d"],
        explanation:
          "Lesson 2: the reservation needs a reboot, a full /var means no dump, crash needs debug symbols matching the exact kernel, and an untested kdump often fails at the real crash. A vmcore holds everything that was in memory, including secrets, so it must not go to a vendor unchecked.",
      },
      {
        id: "oops",
        kind: "single",
        lesson: 1,
        prompt:
          "So that the next crash is captured rather than ignored, which setting makes every kernel oops trigger a panic, and so a kdump?",
        options: [
          { id: "a", label: "kernel.panic_on_oops=1" },
          { id: "b", label: "kernel.panic=30" },
          { id: "c", label: "nomodeset" },
          { id: "d", label: "systemd.unit=emergency.target" },
        ],
        answer: "a",
        explanation:
          "Lesson 1: kernel.panic_on_oops makes an oops a panic, which is what kdump needs. kernel.panic only sets how many seconds pass before the reboot after a panic. nomodeset and the emergency target do not change how oopses are handled.",
      },
    ],
  },
  {
    path: "linux-administration",
    module: "software-raid-and-swap",
    slug: "recover-from-a-failed-disk-in-a-mirror",
    ticket: {
      id: "INC-3021",
      title: "Recover From a Failed Disk in a Mirror",
      priority: "Critical",
      from: "Sam Okafor, Senior Sysadmin",
      request:
        "Monitoring says the application mirror on lab01 is degraded. Work out what failed, replace the disk without touching the healthy one, and make sure the array is protected again. Also find out why nobody was told, and write down what you found for the incident note.",
      requirements: [
        "Use the evidence on this page: Sam's note, the array status, the kernel log, the disk list and the memory figures.",
        "Complete all eight parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Sam's note",
        kind: "email",
        body:
          "Subject: lab01 mirror\n\nThe monitoring page turned red this morning, Saturday 19 December. As far as I can tell the array has been like this since Thursday night, but nobody got an email. The data centre can swap a drive today. They will pull whichever drive we name by serial number, so please name the right one: they have said they will not guess. The healthy member has to stay in the machine.\nSam",
      },
      {
        id: "mdstat",
        title: "cat /proc/mdstat",
        kind: "log",
        body:
          "$ cat /proc/mdstat\nPersonalities : [raid1]\nmd0 : active raid1 sdb1[0] sdc1[1](F)\n      52395008 blocks super 1.2 [2/1] [U_]\n      bitmap: 1/1 pages [4KB], 65536KB chunk\n\nunused devices: <none>",
      },
      {
        id: "kernel",
        title: "Kernel log from Thursday night",
        kind: "log",
        body:
          "$ sudo journalctl -k | grep -E 'md0|sdc'\nDec 17 02:14:09 lab01 kernel: blk_update_request: I/O error, dev sdc, sector 41943040\nDec 17 02:14:09 lab01 kernel: md/raid1:md0: Disk failure on sdc1, disabling device.\nDec 17 02:14:09 lab01 kernel: md/raid1:md0: Operation continuing on 1 devices.",
      },
      {
        id: "disks",
        title: "Disks and mdadm settings",
        kind: "log",
        body:
          "$ lsblk -o NAME,SIZE,SERIAL,TYPE\nNAME     SIZE SERIAL      TYPE\nsda       40G OS-DISK-01  disk\nsdb       50G WX41-7702   disk\n└─sdb1    50G             part\n  └─md0   50G             raid1\nsdc       50G WX41-7731   disk\n└─sdc1    50G             part\n\n$ grep -v '^#' /etc/mdadm/mdadm.conf\nDEVICE partitions\nARRAY /dev/md0 metadata=1.2 name=lab01:0 UUID=5b0e8c21:9d3a47f6:a1c2e8b0:3f6d7e94",
      },
      {
        id: "memory",
        title: "Memory on lab01 while the mirror was degraded",
        kind: "log",
        body:
          "$ free -h\n               total   used   free  shared  buff/cache  available\nMem:           3.8Gi  3.6Gi   90Mi   12Mi       140Mi      110Mi\nSwap:          2.0Gi  1.9Gi  100Mi\n\n$ vmstat 2 3\nprocs -----------memory---------- ---swap-- -----io---- -system-- ------cpu-----\n r  b   swpd   free   buff  cache   si   so    bi    bo   in   cs us sy id wa st\n 4  2 1992400  92160   8192 143360  420  610   880   930  420  980 12  9 20 59  0\n 3  3 1996800  90112   8192 141312  390  580   860   900  410  970 11  9 18 62  0\n 4  2 2001000  88064   8192 140288  430  640   890   940  430  990 13  8 19 60  0",
      },
    ],
    parts: [
      {
        id: "read",
        kind: "single",
        lesson: 3,
        prompt: "What do /proc/mdstat and the kernel log tell you about the array?",
        options: [
          { id: "a", label: "md0 is a degraded RAID 1: sdc1 is marked (F) and failed on Thursday, [U_] shows one member missing, and the data is still being served from sdb1." },
          { id: "b", label: "md0 is a healthy RAID 1; [U_] means both members are up." },
          { id: "c", label: "sdb1 failed and sdc1 is the survivor, because sdb1 is listed first." },
          { id: "d", label: "The array has been lost and the data must be restored from backup straight away." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: in /proc/mdstat, [UU] means both members are up and [U_] means one is missing, and (F) marks the failed member. The kernel log names sdc1 and says the array continues on one device, so the data is safe on sdb1 but the redundancy is gone.",
      },
      {
        id: "serial",
        kind: "single",
        lesson: 3,
        prompt: "The data centre will pull a drive by serial number. Which one do you name?",
        options: [
          { id: "a", label: "WX41-7731, the serial of sdc, the disk with the failed member." },
          { id: "b", label: "WX41-7702, the serial of sdb, because the failed array sits on md0." },
          { id: "c", label: "OS-DISK-01, the system disk, so the server can be rebuilt cleanly." },
          { id: "d", label: "Either one; the data is mirrored so it does not matter." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: confirm the serial number with lsblk -o NAME,SERIAL before anyone pulls a drive. Pulling the wrong half of a degraded mirror removes the only good copy of the data.",
      },
      {
        id: "order",
        kind: "order",
        lesson: 3,
        prompt: "Put the replacement work in the right order.",
        items: [
          { id: "watch", label: "watch cat /proc/mdstat until the rebuild finishes" },
          { id: "add", label: "sudo mdadm /dev/md0 --add /dev/sdc1" },
          { id: "serial", label: "lsblk -o NAME,SERIAL to confirm which drive to pull" },
          { id: "guid", label: "sudo sgdisk -G /dev/sdc to give the copied table new unique GUIDs" },
          { id: "remove", label: "sudo mdadm /dev/md0 --remove /dev/sdc1, then have the drive replaced" },
          { id: "detail", label: "sudo mdadm --detail /dev/md0 to read the state and the failed member" },
          { id: "copy", label: "sudo sgdisk -R /dev/sdc /dev/sdb to copy the partition layout from the healthy disk" },
          { id: "fail", label: "sudo mdadm /dev/md0 --fail /dev/sdc1 (marks the member failed if the kernel has not already)" },
        ],
        answer: ["detail", "serial", "fail", "remove", "copy", "guid", "add", "watch"],
        explanation:
          "Lesson 3: read the state, confirm the drive by serial, mark the member failed, remove it and swap the drive, copy the partition layout from the healthy disk and give it new GUIDs, add the new partition so the rebuild starts, and watch it finish. The rebuild is the dangerous part, so you do not walk away from it.",
      },
      {
        id: "sgdisk",
        kind: "single",
        lesson: 3,
        prompt: "The new drive appears as /dev/sdc and is blank. Which commands give it the same layout as the healthy disk?",
        options: [
          { id: "a", label: "sudo sgdisk -R /dev/sdc /dev/sdb, then sudo sgdisk -G /dev/sdc" },
          { id: "b", label: "sudo sgdisk -R /dev/sdb /dev/sdc, then sudo sgdisk -G /dev/sdb" },
          { id: "c", label: "sudo mkfs.ext4 /dev/sdc, because a mirror member needs a filesystem" },
          { id: "d", label: "Nothing; mdadm --add copies the partition table by itself." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: with sgdisk the target comes after -R, so sgdisk -R /dev/sdc /dev/sdb copies sdb's table onto sdc, and -G /dev/sdc gives the copy new GUIDs. Reversing the arguments would overwrite the healthy disk's table. The filesystem lives on md0, never on a member (lesson 2).",
      },
      {
        id: "rebuild",
        kind: "multi",
        lesson: 3,
        prompt: "After the add, /proc/mdstat shows the array recovering. Select every statement that is true.",
        options: [
          { id: "a", label: "The server stays usable during the rebuild, but it may be slower." },
          { id: "b", label: "Until the rebuild finishes the array has no redundancy, so a failure of sdb during that time could lose the data." },
          { id: "c", label: "The ticket is finished once the add command returns with no error." },
          { id: "d", label: "The final check is mdadm --detail /dev/md0 showing State : clean and zero failed devices." },
          { id: "e", label: "Because the data is mirrored, backups are no longer needed." },
        ],
        answer: ["a", "b", "d"],
        explanation:
          "Lesson 3: the rebuild runs in the background and the system stays usable but slower. A second failure during the resync can lose data, so watch it, then confirm the array is clean with zero failed devices. Lesson 1: RAID is not a backup.",
      },
      {
        id: "alert",
        kind: "single",
        lesson: 6,
        prompt:
          "The array was degraded from Thursday night and nobody was told. What is the cause in the evidence, and what is the fix?",
        options: [
          { id: "a", label: "mdadm.conf has no MAILADDR line. Add MAILADDR with a monitored address, restart the monitor, and prove it with sudo mdadm --monitor --scan --test --oneshot." },
          { id: "b", label: "The array has no bitmap, so mdadm cannot send mail; add one with --grow --bitmap=internal." },
          { id: "c", label: "Nothing is wrong; mdadm only sends mail after a rebuild finishes." },
          { id: "d", label: "Swap is full, which stops alert mail being sent; add more swap." },
        ],
        answer: "a",
        explanation:
          "Lesson 6: a MAILADDR line in the config file makes mdadm send mail on failure events, and --test --oneshot sends a test message for each array so you know the alert really arrives. The bitmap only makes resyncs short.",
      },
      {
        id: "swap",
        kind: "single",
        lesson: 5,
        prompt:
          "While you were in the logs you noticed the memory figures. What do they show, and what is the right response?",
        options: [
          { id: "a", label: "Steady si and so with 1.9 GiB of swap in use and high wait time mean memory pressure. Find the top users with ps aux --sort=-%mem, fix or tune the application, or add RAM; adding swap only delays the problem." },
          { id: "b", label: "Small, normal swap use. No action is needed." },
          { id: "c", label: "Set vm.swappiness to 0 so the kernel switches swap off." },
          { id: "d", label: "Add a larger swap file and the slowness will be solved." },
        ],
        answer: "a",
        explanation:
          "Lesson 5: sustained si and so, nearly full swap and a slow server mean the machine is short of memory. Find what is using it before changing anything. Swappiness 0 does not disable swap, and extra swap hides a leak rather than fixing it. The swap churn also competes with the rebuild for the disks.",
      },
      {
        id: "healthy",
        kind: "multi",
        lesson: 6,
        prompt: "To keep the array honest after this incident, select every sound practice.",
        options: [
          { id: "a", label: "Run a monthly check with echo check | sudo tee /sys/block/md0/md/sync_action and look at mismatch_cnt, to find bad sectors while the other copy is still good." },
          { id: "b", label: "Record the array with mdadm --detail --scan in the config file and rebuild the initramfs, so it assembles by name at boot." },
          { id: "c", label: "Keep the internal write-intent bitmap, so a short outage resyncs in minutes rather than hours." },
          { id: "d", label: "Run echo repair first on every mismatch, because a mirror always knows which copy is right." },
          { id: "e", label: "Treat the mirror as the backup and stop the nightly backup job." },
        ],
        answer: ["a", "b", "c"],
        explanation:
          "Lesson 6: scrubs find unreadable sectors early, the config file and initramfs make the array assemble by name, and the bitmap keeps resyncs short. A RAID 1 mismatch cannot say which copy is right, so run check first and think before repair, and a mirror copies mistakes to both disks, so it is never the backup.",
      },
    ],
  },
  {
    path: "linux-administration",
    module: "the-boot-process-and-grub",
    slug: "recover-a-server-that-will-not-boot-to-multi-user",
    ticket: {
      id: "INC-3022",
      title: "Recover a Server That Will Not Boot to Multi-User",
      priority: "Critical",
      from: "Jo Alvarez, Support Lead",
      request:
        "After last night's change, lab01 stops at an emergency prompt instead of reaching the login screen. Work out which stage of the boot failed, bring the server back to its normal target by fixing the cause rather than bypassing it, and leave a root cause note that the next person can use.",
      requirements: [
        "Use the evidence on this page: Jo's note, the console screen, the boot log, /etc/fstab and the blkid output.",
        "Complete all eight parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Jo's note and the change record",
        kind: "email",
        body:
          "Subject: lab01 down\n\nlab01 did not come back after the Friday patch window. The console shows text, not a login screen, and the application team cannot reach anything. The change record from Thursday says: \"Alex added a line for the new data disk to /etc/fstab and let the patch reboot pick it up. No test, no backup copy of the file.\" Please get it back. The new data disk is not needed for the server itself to run.\nJo",
      },
      {
        id: "console",
        title: "What the console shows",
        kind: "log",
        body:
          "[  OK  ] Reached target Initrd Root File System.\n[  OK  ] Mounted /boot/efi.\n[ TIME ] Timed out waiting for device /dev/disk/by-uuid/3c7a5b2e-1f4d-4a0e-9b6c-8d2e5a1f7c9.\n[DEPEND] Dependency failed for /data.\n[DEPEND] Dependency failed for Local File Systems.\n\nYou are in emergency mode. After logging in, type \"journalctl -xb\" to view\nsystem logs, \"systemctl reboot\" to reboot, \"systemctl default\" or \"exit\"\nto boot into default mode.\nGive root password for maintenance\n(or press Control-D to continue):",
      },
      {
        id: "fstab",
        title: "/etc/fstab as it is now",
        kind: "note",
        body:
          "UUID=9d4e0c7a-52b1-4e6f-8a13-b7c2d1f08e45  /          ext4  defaults       0  1\nUUID=6A3B-1F02                             /boot/efi  vfat  umask=0077     0  1\nUUID=3c7a5b2e-1f4d-4a0e-9b6c-8d2e5a1f7c9   /data      ext4  defaults       0  2",
      },
      {
        id: "blkid",
        title: "blkid, run from the emergency shell",
        kind: "log",
        body:
          "# blkid\n/dev/sda1: UUID=\"6A3B-1F02\" TYPE=\"vfat\" PARTUUID=\"2f0b6c11-01\"\n/dev/sda2: UUID=\"9d4e0c7a-52b1-4e6f-8a13-b7c2d1f08e45\" TYPE=\"ext4\" PARTUUID=\"2f0b6c11-02\"\n/dev/sdc1: LABEL=\"appdata\" UUID=\"3c7a5b2e-1f4d-4a0e-9b6c-8d2e5a1f7c90\" TYPE=\"ext4\" PARTUUID=\"7f2c9a41-01\"",
      },
    ],
    parts: [
      {
        id: "stage",
        kind: "single",
        lesson: 1,
        prompt: "Which stage of the boot chain failed, judging from the console?",
        options: [
          { id: "a", label: "systemd: the firmware, GRUB, kernel and initramfs all worked, and it failed while mounting the filesystems in /etc/fstab, so it could not reach local-fs.target." },
          { id: "b", label: "The firmware, because the server shows text instead of a login screen." },
          { id: "c", label: "The kernel, because the system is in a shell with no network." },
          { id: "d", label: "GRUB, because the boot menu did not appear." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: where it stops tells you what broke. The root filesystem and the EFI partition mounted, so the firmware, bootloader, kernel and initramfs did their jobs. An emergency shell that follows a failed mount is a systemd problem with a mount.",
      },
      {
        id: "symptoms",
        kind: "table",
        lesson: 1,
        prompt: "Three other servers show different symptoms. Match each to the stage that most likely failed.",
        columns: ["Stage that failed"],
        rows: [
          { id: "nodev", label: "The screen says \"No bootable device\" and never loads anything", cells: [{ id: "nodev-s", column: "Stage that failed" }] },
          { id: "panic", label: "\"VFS: Unable to mount root fs\" then a kernel panic", cells: [{ id: "panic-s", column: "Stage that failed" }] },
          { id: "emerg", label: "An emergency shell after \"Dependency failed for Local File Systems\"", cells: [{ id: "emerg-s", column: "Stage that failed" }] },
        ],
        options: [
          { id: "firmware", label: "Firmware or bootloader" },
          { id: "kernel", label: "Kernel or initramfs" },
          { id: "systemd", label: "systemd and a mount" },
          { id: "login", label: "Login or application" },
        ],
        answer: { "nodev-s": "firmware", "panic-s": "kernel", "emerg-s": "systemd" },
        explanation:
          "Lessons 1 and 3: no boot device points at firmware or the bootloader, a panic about the root filesystem points at the kernel or initramfs, and an emergency shell after a failed mount points at systemd. A login prompt that appears means boot worked.",
      },
      {
        id: "cause",
        kind: "single",
        lesson: 4,
        prompt: "What is the cause in the evidence?",
        options: [
          { id: "a", label: "The UUID in the /data line has lost its last character, so no device matches it and the mount unit fails; the disk's real UUID ends in 90." },
          { id: "b", label: "The root filesystem is damaged and needs fsck." },
          { id: "c", label: "ext4 is the wrong type for /data, since the disk is vfat." },
          { id: "d", label: "The initramfs is missing a driver for the new disk." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: a mount in /etc/fstab becomes a .mount unit, and if a required mount fails systemd cannot reach local-fs.target and drops to the emergency shell. Comparing the fstab line with blkid shows the UUID is one character short. This is exactly the typo that mount -a would have shown while Alex was still logged in.",
      },
      {
        id: "mode",
        kind: "multi",
        lesson: 5,
        prompt: "You are at the emergency prompt and have entered the root password. Select every statement that is true.",
        options: [
          { id: "a", label: "The root filesystem is mounted read-only, so you must run mount -o remount,rw / before editing /etc/fstab." },
          { id: "b", label: "emergency.target is a minimal shell, while rescue.target is single-user with the basic system running." },
          { id: "c", label: "journalctl -xb, or journalctl -b -p err, shows why the mount failed." },
          { id: "d", label: "Editing the kernel line in the GRUB menu would save the repair for the next boot." },
          { id: "e", label: "fsck should be run on the mounted root filesystem to be safe." },
        ],
        answer: ["a", "b", "c"],
        explanation:
          "Lessons 4 and 5: emergency mode mounts root read-only, rescue mode is a fuller single-user system, and the journal says why a mount failed. A change typed into the GRUB menu is for one boot only, and a filesystem must be unmounted before it is checked.",
      },
      {
        id: "order",
        kind: "order",
        lesson: 5,
        prompt: "Put the repair in order, from the emergency prompt to proving the server is back.",
        items: [
          { id: "verify", label: "findmnt --verify, then mount -a to test the line" },
          { id: "default", label: "systemctl daemon-reload, then systemctl default (or reboot) and check you reach the login prompt" },
          { id: "journal", label: "journalctl -b -u data.mount to read why the mount failed" },
          { id: "remount", label: "mount -o remount,rw / so the root filesystem can be edited" },
          { id: "fix", label: "cp /etc/fstab /etc/fstab.bak, then correct the UUID in the /data line to match blkid" },
          { id: "blkid", label: "blkid /dev/sdc1 and compare its UUID with the fstab line" },
        ],
        answer: ["journal", "remount", "blkid", "fix", "verify", "default"],
        explanation:
          "Lessons 4 and 5: read the log first, make root writable, compare the UUID with blkid, keep a backup copy before editing, test the line with findmnt --verify and mount -a while you are still in the shell, then reload systemd and continue to the default target.",
      },
      {
        id: "fix",
        kind: "single",
        lesson: 4,
        prompt: "Jo wants the cause fixed, not just bypassed. Which edit of the /data line is right?",
        options: [
          { id: "a", label: "Correct the UUID to the one blkid shows, and add nofail, since the new disk is not needed for the server to run and a missing disk should not stop boot." },
          { id: "b", label: "Comment the /data line out so the boot continues, and close the ticket." },
          { id: "c", label: "Keep the wrong UUID and add nofail, so the server boots and nobody sees an error." },
          { id: "d", label: "Replace the UUID with the whole-disk name /dev/sdc." },
        ],
        answer: "a",
        explanation:
          "Lesson 5 says never bypass a broken mount by commenting it out and then forget to fix it. Lesson 4 says nofail lets boot continue for a non-essential disk, but it is a safety net added to a correct line, not a way to hide a wrong one. A device name is the weakness the UUID removes.",
      },
      {
        id: "grub",
        kind: "single",
        lesson: 2,
        prompt:
          "After the incident Jo asks that the GRUB menu stay visible for 10 seconds on every boot, so the team can choose an older kernel next time. What is the right way?",
        options: [
          { id: "a", label: "Set GRUB_TIMEOUT=10 in /etc/default/grub, then regenerate the config with sudo update-grub (Debian and Ubuntu) or grub2-mkconfig on RHEL-family systems." },
          { id: "b", label: "Edit /boot/grub/grub.cfg by hand; it is the file GRUB reads." },
          { id: "c", label: "Press e in the GRUB menu and change the timeout; it is saved when you boot." },
          { id: "d", label: "Run grub-install on every boot." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: grub.cfg is generated and the next kernel update overwrites any hand edit, so change /etc/default/grub and regenerate. Lesson 5: an edit made at the GRUB menu applies to that one boot and is not saved.",
      },
      {
        id: "note",
        kind: "multi",
        lesson: 5,
        prompt: "Select every statement that belongs in the root cause note.",
        options: [
          { id: "a", label: "Cause: the /data line in /etc/fstab had a UUID one character short, so the mount failed and systemd dropped to emergency mode." },
          { id: "b", label: "Fix: UUID corrected from blkid, nofail added, tested with findmnt --verify and mount -a, then booted to multi-user.target." },
          { id: "c", label: "Prevention: back up /etc/fstab before editing and always run mount -a before a reboot." },
          { id: "d", label: "Cause: the kernel on lab01 is faulty and should be replaced." },
          { id: "e", label: "Fix: the root password was reset and the problem went away." },
        ],
        answer: ["a", "b", "c"],
        explanation:
          "Lesson 5: record the cause and the fix before closing the ticket. A useful note says what failed, how it was repaired and tested, and what stops it happening again. The kernel and root password were not the problem, so they would mislead the next reader.",
      },
    ],
  },
  {
    path: "linux-administration",
    module: "storage-monitoring-and-capacity",
    slug: "find-what-filled-the-disk",
    ticket: {
      id: "INC-3025",
      title: "Find What Filled the Disk",
      priority: "Critical",
      from: "Jo Alvarez, Support Lead",
      request:
        "Services on app03 are failing with no space left on device. Free space safely and tell me what caused it, so it does not happen again.",
      requirements: [
        "Use the evidence on this page: Jo's note and the output from app03.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Jo's note",
        kind: "email",
        body:
          "Subject: app03 is full\n\nHi,\nThe order importer and the web app on app03 both started failing with 'No space left on device' about an hour ago. Nobody changed anything today. Last week the importer team turned on debug logging to chase a bug. Please do not delete anything the app needs. We also have a shared upload area, /srv/uploads, where one team keeps filling the disk with exports.\nThanks, Jo",
      },
      {
        id: "df",
        title: "df output on app03",
        kind: "log",
        body:
          "$ df -h /\nFilesystem               Size  Used Avail Use% Mounted on\n/dev/mapper/vg0-root      50G   48G     0 100% /\n\n$ df -i /\nFilesystem              Inodes  IUsed   IFree IUse% Mounted on\n/dev/mapper/vg0-root   3276800 184220 3092580    6% /",
      },
      {
        id: "du",
        title: "du output (sudo du -xh --max-depth=1 | sort -h | tail)",
        kind: "log",
        body:
          "$ sudo du -xh --max-depth=1 / | sort -h | tail -4\n3.1G    /usr\n28G     /var\n31G     /\n\n$ sudo du -xh --max-depth=1 /var | sort -h | tail -4\n1.1G    /var/cache\n3.0G    /var/lib\n24G     /var/log\n28G     /var\n\n$ sudo du -xh --max-depth=1 /var/log | sort -h | tail -3\n1.2G    /var/log/journal\n21G     /var/log/app\n24G     /var/log",
      },
      {
        id: "lsof",
        title: "Open files that were deleted",
        kind: "log",
        body:
          "$ sudo lsof +L1\nCOMMAND  PID  USER     FD  TYPE DEVICE SIZE/OFF      NLINK NODE    NAME\njava    2210  appuser  4w  REG  253,0  18253611008      0 1048977 /var/log/app/import.log (deleted)\n\n$ sudo ls -lh /var/log/app\n-rw-r----- 1 appuser appuser  21G Dec 19 14:02 debug.log\n-rw-r----- 1 appuser appuser 1.4M Dec 19 14:02 app.log",
      },
    ],
    parts: [
      {
        id: "dfi",
        kind: "single",
        lesson: 3,
        prompt:
          "df -h shows the root filesystem at 100 percent. What does df -i add?",
        options: [
          { id: "a", label: "Inodes are only 6 percent used, so this is a block problem, not inode exhaustion from millions of tiny files." },
          { id: "b", label: "Inodes are the real problem, because IFree is a large number." },
          { id: "c", label: "It shows the sizes of the biggest directories." },
          { id: "d", label: "It proves the filesystem has a quota set on it." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: a filesystem can be full of blocks or full of inodes. df -i shows IUse% at 6, so the blocks are the problem and the next step is to find what is using them. A high IUse% with free blocks would point at millions of tiny files instead.",
      },
      {
        id: "dudrill",
        kind: "single",
        lesson: 2,
        prompt: "Which command ranks the top-level directories of the root filesystem without crossing into other mounts?",
        options: [
          { id: "a", label: "sudo du -xh --max-depth=1 / | sort -h | tail" },
          { id: "b", label: "sudo du -h / | tail" },
          { id: "c", label: "df -h | sort -h" },
          { id: "d", label: "sudo find / -type f -delete" },
        ],
        answer: "a",
        explanation:
          "Lesson 1 and 2: -x keeps du on one filesystem, --max-depth=1 gives one line per directory, and sort -h puts the largest last. Lesson 2 then follows the biggest entry one level at a time: /var, /var/log, /var/log/app. The last command would destroy data.",
      },
      {
        id: "gap",
        kind: "single",
        lesson: 1,
        prompt:
          "df says 48G is used, but du adds up to only 31G. Which explanation fits the evidence?",
        options: [
          { id: "a", label: "A deleted file is still held open by a running process (java, PID 2210), so du cannot see it but the space is not freed." },
          { id: "b", label: "du is wrong and should be ignored." },
          { id: "c", label: "The 5 percent of blocks reserved for root accounts for the whole 17G." },
          { id: "d", label: "tmpfs mounts are using the disk." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: the usual cause of a df and du mismatch is a deleted file held open by a process. lsof +L1 lists exactly that: an 18 GB import.log marked (deleted) with a link count of 0. Reserved blocks are a few percent, and tmpfs lives in memory, not on this disk.",
      },
      {
        id: "safe",
        kind: "multi",
        lesson: 2,
        prompt: "Which actions free space safely here? Select every one.",
        options: [
          { id: "a", label: "Restart the importer service that holds import.log open, so the deleted file's space is released." },
          { id: "b", label: "Trim the journal with sudo journalctl --vacuum-time=14d." },
          { id: "c", label: "Clear the package cache with sudo dnf clean all." },
          { id: "d", label: "Compress or move the old part of debug.log once you have confirmed with the importer team that it is not needed, or truncate it in place with truncate -s 0 while it is open." },
          { id: "e", label: "Run sudo rm -rf /var/lib/* because it is the third largest directory." },
          { id: "f", label: "Delete import.log again with rm, which will free the space." },
        ],
        answer: ["a", "b", "c", "d"],
        explanation:
          "Lesson 2: restart the holder to release a deleted file, vacuum the journal, clear the package cache, and rotate, compress or truncate a log you understand. rm on a file that is already deleted does nothing, and /var/lib holds service data that must never be removed to make space.",
      },
      {
        id: "order",
        kind: "order",
        lesson: 2,
        prompt: "Put the work in the right order, from first look to a verified fix.",
        items: [
          { id: "verify", label: "Run df -h / again and confirm Use% has dropped and the services recover" },
          { id: "lsof", label: "Run sudo lsof +L1 to find open-but-deleted files" },
          { id: "df", label: "Run df -h and df -i on the full filesystem" },
          { id: "free", label: "Free space: restart the holder, vacuum the journal, handle debug.log" },
          { id: "du", label: "Drill down with du -xh --max-depth=1, following the biggest entry" },
        ],
        answer: ["df", "du", "lsof", "free", "verify"],
        explanation:
          "Lessons 1 to 3: measure blocks and inodes first, drill down with du, explain any gap to df with lsof +L1, free space in ways you understand, then check df again to prove the fix instead of assuming it.",
      },
      {
        id: "quota",
        kind: "table",
        lesson: 4,
        prompt:
          "To stop one team filling /srv/uploads (an ext4 filesystem on its own volume) again, set a per-user quota. Pick the right value for each step.",
        columns: ["Value"],
        rows: [
          { id: "opt", label: "Mount option to add in /etc/fstab", cells: [{ id: "opt-v", column: "Value" }] },
          { id: "build", label: "Command that builds the quota files", cells: [{ id: "build-v", column: "Value" }] },
          { id: "on", label: "Command that starts enforcing quotas", cells: [{ id: "on-v", column: "Value" }] },
          { id: "set", label: "Command that sets limits for a user from a script", cells: [{ id: "set-v", column: "Value" }] },
          { id: "report", label: "Command that reports usage for the filesystem", cells: [{ id: "report-v", column: "Value" }] },
        ],
        options: [
          { id: "usrquota", label: "usrquota" },
          { id: "uquota", label: "uquota" },
          { id: "quotacheck", label: "quotacheck -cum /srv/uploads" },
          { id: "quotaon", label: "quotaon /srv/uploads" },
          { id: "setquota", label: "setquota -u hana 5000000 6000000 0 0 /srv/uploads" },
          { id: "xfsquota", label: "xfs_quota -x -c report" },
          { id: "repquota", label: "repquota -s /srv/uploads" },
          { id: "du", label: "du -sh /srv/uploads" },
        ],
        answer: {
          "opt-v": "usrquota",
          "build-v": "quotacheck",
          "on-v": "quotaon",
          "set-v": "setquota",
          "report-v": "repquota",
        },
        explanation:
          "Lesson 4: on ext4 add usrquota, run quotacheck to build the files, quotaon to enforce, setquota to set soft and hard limits and repquota to report. uquota and xfs_quota are the XFS way, and a quota only limits a user, so tell the team before enforcing it.",
      },
      {
        id: "report",
        kind: "single",
        lesson: 5,
        prompt:
          "Jo asked what caused it and how to stop a repeat. Which cause report is right and complete?",
        options: [
          { id: "a", label: "Debug logging was left on with no rotation, so debug.log reached 21G, and the import.log that was deleted but still held open by java kept another 17G. Fix: turn debug off or rotate the log with logrotate, restart the holder when logs are removed, and alert on Use% at 80 percent." },
          { id: "b", label: "The disk was too small. Fix: buy a bigger disk and do nothing else." },
          { id: "c", label: "Inodes ran out because of tiny files. Fix: run mkfs.ext4 -N with a higher number on the root filesystem." },
          { id: "d", label: "An unknown cause; the space was freed, so close the ticket." },
        ],
        answer: "a",
        explanation:
          "Lesson 5: fixing the symptom is not enough. Name the cause (unrotated debug logging and a deleted file held open), change what stops it recurring (log level, logrotate, restart after removal) and alert early at 80 percent, before there is no time left to act. The inode answer contradicts df -i, and reformatting the root filesystem is never the fix.",
      },
    ],
  },
  {
    path: "linux-administration",
    module: "name-resolution-and-hostnames",
    slug: "fix-an-application-that-cannot-resolve-a-name",
    ticket: {
      id: "INC-3027",
      title: "Fix an Application That Cannot Resolve a Name",
      priority: "High",
      from: "Dana Fisher, Application Owner",
      request:
        "The orders app on app01 says it cannot reach its database host db01 and times out. The database team says db01 is up and was moved to a new address last month. Find out why, fix it at the right layer and prove it.",
      requirements: [
        "Use the evidence on this page: Dana's note and the output from app01.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Dana's note",
        kind: "email",
        body:
          "Subject: orders app cannot reach db01\n\nHi,\nSince last week the orders app on app01 times out when it connects to db01. Other servers connect fine. The database team moved db01 to a new server last month and updated DNS. I do not want anyone changing DNS or the database. Please fix app01 and show me it works.\nThanks, Dana",
      },
      {
        id: "lookups",
        title: "Lookups from app01",
        kind: "log",
        body:
          "$ getent hosts db01\n192.168.10.30   db01.corp.example.com db01\n\n$ dig +short db01.corp.example.com\n192.168.10.40\n\n$ dig @192.168.10.2 db01.corp.example.com +short\n192.168.10.40\n\n$ ping -c1 -W2 192.168.10.30\n1 packets transmitted, 0 received, 100% packet loss",
      },
      {
        id: "files",
        title: "Name resolution files on app01",
        kind: "log",
        body:
          "$ grep '^hosts' /etc/nsswitch.conf\nhosts:      files dns\n\n$ cat /etc/hosts\n127.0.0.1   localhost\n192.168.10.20  app01.corp.example.com app01\n192.168.10.30  db01.corp.example.com db01   # old db server\n\n$ ls -l /etc/resolv.conf\nlrwxrwxrwx 1 root root 39 Nov  3 /etc/resolv.conf -> ../run/systemd/resolve/stub-resolv.conf\n\n$ resolvectl status | grep -E 'DNS Servers|DNS Domain'\n     DNS Servers: 192.168.10.2 192.168.10.3\n      DNS Domain: corp.example.com",
      },
    ],
    parts: [
      {
        id: "disagree",
        kind: "single",
        lesson: 1,
        prompt:
          "getent hosts db01 answers 192.168.10.30 but dig answers 192.168.10.40. What does the disagreement tell you?",
        options: [
          { id: "a", label: "The application is being given an answer that does not come from DNS, because getent follows nsswitch and dig talks to DNS directly. DNS is correct." },
          { id: "b", label: "DNS is down, because dig and getent should always match." },
          { id: "c", label: "dig is wrong, because applications never use DNS." },
          { id: "d", label: "The DNS record has a very long TTL and will fix itself in time." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: getent hosts resolves the way applications do, through nsswitch, while dig asks DNS and ignores /etc/hosts. When they disagree, a local source is overriding DNS. Both DNS servers return the new address, so DNS is not the fault.",
      },
      {
        id: "tools",
        kind: "table",
        lesson: 4,
        prompt: "For each command, does it read /etc/hosts when it resolves db01?",
        columns: ["Reads /etc/hosts?"],
        rows: [
          { id: "getent", label: "getent hosts db01", cells: [{ id: "getent-v", column: "Reads /etc/hosts?" }] },
          { id: "dig", label: "dig +short db01.corp.example.com", cells: [{ id: "dig-v", column: "Reads /etc/hosts?" }] },
          { id: "digat", label: "dig @192.168.10.2 db01.corp.example.com", cells: [{ id: "digat-v", column: "Reads /etc/hosts?" }] },
          { id: "app", label: "The orders app calling getaddrinfo()", cells: [{ id: "app-v", column: "Reads /etc/hosts?" }] },
        ],
        options: [
          { id: "yes", label: "Yes, through nsswitch" },
          { id: "no", label: "No, it queries DNS directly" },
          { id: "short", label: "Only for short names with no dots" },
          { id: "root", label: "Only when run as root" },
        ],
        answer: {
          "getent-v": "yes",
          "dig-v": "no",
          "digat-v": "no",
          "app-v": "yes",
        },
        explanation:
          "Lessons 1 and 4: applications and getent follow nsswitch, which checks files before dns. dig never reads /etc/hosts and uses only the server in resolv.conf or the one you name with @server, which is why testing with dig alone hid the problem.",
      },
      {
        id: "why",
        kind: "single",
        lesson: 2,
        prompt: "Why does the old address win over DNS on app01?",
        options: [
          { id: "a", label: "nsswitch.conf says hosts: files dns, so /etc/hosts is checked first and its stale db01 line is returned before DNS is asked." },
          { id: "b", label: "resolv.conf lists the DNS servers in the wrong order." },
          { id: "c", label: "systemd-resolved is caching the old answer from last month." },
          { id: "d", label: "The search domain makes db01 resolve to a different host." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: with hosts: files dns the local file is consulted first, so a stale entry for a server that moved overrides the correct DNS record. Both nameservers return .40, and the cache is not what produced .30.",
      },
      {
        id: "layer",
        kind: "single",
        lesson: 2,
        prompt: "Where should the fix be made, given Dana's request?",
        options: [
          { id: "a", label: "On app01: remove the stale db01 line from /etc/hosts (or correct it to 192.168.10.40) and let DNS answer." },
          { id: "b", label: "On the DNS servers: change the db01 record back to 192.168.10.30." },
          { id: "c", label: "On the database server: give it the old address 192.168.10.30 again." },
          { id: "d", label: "In /etc/resolv.conf: edit it and change the nameserver order." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: the fault is local config, so fix it at that layer. Removing the entry lets DNS answer, which keeps one source of truth if db01 moves again; pinning the new address in the hosts file would repeat the problem. Changing DNS or the database would break every server that already works.",
      },
      {
        id: "resolvconf",
        kind: "multi",
        lesson: 3,
        prompt: "Which statements about this machine's resolver setup are true? Select every one.",
        options: [
          { id: "a", label: "/etc/resolv.conf is a symlink managed by systemd-resolved, so hand edits would be overwritten." },
          { id: "b", label: "127.0.0.53 in resolv.conf is the local stub; the real servers (192.168.10.2 and .3) are configured per link and shown by resolvectl status." },
          { id: "c", label: "resolvectl flush-caches clears the resolver cache after a DNS fix, but it would not have changed the /etc/hosts answer." },
          { id: "d", label: "The resolv.conf file is the first place to look for a stale db01 address." },
          { id: "e", label: "Pointing /etc/resolv.conf at a static file is the recommended way to fix split DNS." },
        ],
        answer: ["a", "b", "c"],
        explanation:
          "Lesson 3: with systemd-resolved, resolv.conf is generated and points at the 127.0.0.53 stub, servers are per link, and flushing the cache affects DNS answers, not /etc/hosts. A stale address lives in /etc/hosts, and bypassing the stub with a static file breaks split DNS.",
      },
      {
        id: "verify",
        kind: "order",
        lesson: 4,
        prompt: "Put the work in a sensible order, from reproducing the fault to proving the fix.",
        items: [
          { id: "verify", label: "Run getent hosts db01 and dig +short again; both must give 192.168.10.40, then have the app reconnect" },
          { id: "fix", label: "Remove the stale db01 line from /etc/hosts (keep a copy of the file first)" },
          { id: "reproduce", label: "Reproduce: run getent hosts db01 and dig +short db01.corp.example.com" },
          { id: "check", label: "Read /etc/nsswitch.conf and /etc/hosts to see which source returned the old address" },
          { id: "dns", label: "Ask the DNS servers directly with dig @192.168.10.2 to rule out DNS" },
        ],
        answer: ["reproduce", "dns", "check", "fix", "verify"],
        explanation:
          "Lessons 1 to 4: reproduce the way the app resolves and the way DNS answers, confirm DNS is right, find the source that overrides it, change the one faulty entry, and verify with the same two commands, since only both agreeing proves the app now gets the DNS answer.",
      },
    ],
  },
  {
    path: "linux-administration",
    module: "network-storage-iscsi-multipath-nfs",
    slug: "recover-nfs-clients-that-hang-on-ls",
    ticket: {
      id: "INC-3030",
      title: "NFS Clients Hang on ls",
      priority: "High",
      from: "Tomasz Kowal, Finance Systems",
      request:
        "Since this morning, anyone who runs ls on /mnt/reports on the finance servers freezes, and so do the nightly jobs. The NFS server nfs1.example.com was rebooted for a disk swap and has not come back yet. Find out why the clients hang, recover them without a reboot, and make sure we choose the right mount behaviour for next time.",
      requirements: [
        "Use the evidence on this page: Tomasz's note, the client's mount options and the process list from fin-app1.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Tomasz's note",
        kind: "email",
        body:
          "Subject: ls hangs on /mnt/reports\n\nHi,\nOn fin-app1 and fin-app2 any command that touches /mnt/reports never returns. Ctrl+C does nothing. Someone suggested we just remount everything with soft so this never freezes again, but the month-end export job writes its totals to that share, so I want to be sure that is safe. The server nfs1 is being repaired and will be back this afternoon.\nThanks, Tomasz",
      },
      {
        id: "mounts",
        title: "Mount options on fin-app1 (nfsstat -m)",
        kind: "log",
        body:
          "/mnt/reports from nfs1.example.com:/export/reports\n Flags: rw,relatime,vers=4.2,rsize=1048576,wsize=1048576,namlen=255,hard,proto=tcp,timeo=600,retrans=2,sec=sys,clientaddr=192.0.2.21,local_lock=none,addr=192.0.2.10",
      },
      {
        id: "procs",
        title: "Processes on fin-app1 (ps -eo pid,stat,wchan:20,cmd | awk '$2 ~ /D/')",
        kind: "log",
        body:
          "  PID STAT WCHAN                CMD\n 4120 D    nfs_wait_bit_killable ls --color=auto /mnt/reports\n 4388 D    nfs_wait_bit_killable /opt/finance/bin/export-totals\n 4391 D    nfs_wait_bit_killable ls /mnt/reports/2026",
      },
      {
        id: "probe",
        title: "Probing the server from fin-app1",
        kind: "log",
        body:
          "$ rpcinfo -p nfs1.example.com\nrpcinfo: can't contact portmapper: RPC: Remote system error - Connection refused\n\n$ showmount -e nfs1.example.com\nclnt_create: RPC: Port mapper failure - Unable to receive: errno 111 (Connection refused)\n\n$ ping -c 2 nfs1.example.com\nPING nfs1.example.com (192.0.2.10) 56(84) bytes of data.\n64 bytes from 192.0.2.10: icmp_seq=1 ttl=64 time=0.41 ms\n64 bytes from 192.0.2.10: icmp_seq=2 ttl=64 time=0.38 ms",
      },
    ],
    parts: [
      {
        id: "why",
        kind: "single",
        lesson: 3,
        prompt: "Why do ls and the export job freeze instead of returning an error?",
        options: [
          { id: "a", label: "The mount is hard, so the client keeps retrying the request forever while the server does not answer." },
          { id: "b", label: "The mount is soft, so the client waits for the server to come back." },
          { id: "c", label: "Kerberos tickets have expired, which makes every NFS request wait." },
          { id: "d", label: "The network is down, which is why ping to nfs1 fails." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: a hard mount, the default, retries a failed request forever, so applications wait. The options show hard, sec=sys means there is no Kerberos, and ping still works, so the network is up.",
      },
      {
        id: "state",
        kind: "single",
        lesson: 5,
        prompt: "What does state D with the wait channel nfs_wait_bit_killable tell you about those processes?",
        options: [
          { id: "a", label: "They are in uninterruptible I/O wait, blocked on an NFS request that the server has not answered." },
          { id: "b", label: "They are zombies that have already finished and are waiting to be reaped." },
          { id: "c", label: "They are stopped by a signal and need kill -CONT to continue." },
          { id: "d", label: "They are running normally and using a lot of CPU." },
        ],
        answer: "a",
        explanation:
          "Lesson 5: processes stuck waiting for I/O show state D. The wait channel names the NFS wait. Lesson 3 notes that processes waiting on a hard mount can be ended with a kill signal.",
      },
      {
        id: "probe",
        kind: "single",
        lesson: 3,
        prompt: "What do the rpcinfo and showmount results, together with the successful ping, show?",
        options: [
          { id: "a", label: "The host nfs1 is reachable, but its RPC and NFS services are not running yet, so the problem is the NFS service, not the network." },
          { id: "b", label: "The export /export/reports was removed from /etc/exports on the server." },
          { id: "c", label: "The client firewall blocks port 2049, so only NFSv3 can work." },
          { id: "d", label: "The DNS name of nfs1 does not resolve, so the client cannot find the server." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: rpcinfo -p lists registered RPC services and showmount -e lists exports. Connection refused from a host that answers ping means nothing is listening yet. DNS resolved the name to 192.0.2.10, and a missing export would still let the portmapper answer.",
      },
      {
        id: "soft",
        kind: "multi",
        lesson: 3,
        prompt: "Someone suggests remounting with soft so ls never freezes. Select every statement that is true.",
        options: [
          { id: "a", label: "A soft mount gives up after retrans retries and returns an I/O error to the application." },
          { id: "b", label: "An application that does not check write errors can lose data or leave a corrupt file without noticing." },
          { id: "c", label: "The month-end export writes totals to the share, so it should stay on a hard mount." },
          { id: "d", label: "Soft makes the mount safer because writes are always kept in a local cache until the server returns." },
          { id: "e", label: "The intr option is what makes soft mounts safe on modern kernels." },
        ],
        answer: ["a", "b", "c"],
        explanation:
          "Lesson 3: soft returns an error after the retries, which can mean silent data loss in programs that do not check errors, so it is only for data you can afford to lose. There is no local write cache, and intr is obsolete and ignored on modern kernels.",
      },
      {
        id: "recover",
        kind: "order",
        lesson: 3,
        prompt: "The server will not be back for hours and the clients must be freed without a reboot. Put the steps in order.",
        items: [
          { id: "lazy", label: "If the forced unmount still fails, use umount -l /mnt/reports as a last resort" },
          { id: "stop", label: "Stop or end the stuck jobs that use /mnt/reports (a kill signal ends a process waiting on a hard mount)" },
          { id: "force", label: "Run umount -f /mnt/reports to force the unmount" },
          { id: "remount", label: "When nfs1 answers again, mount /mnt/reports with the same hard options and confirm with nfsstat -m" },
          { id: "find", label: "Confirm which processes are stuck with ps and the D state" },
        ],
        answer: ["find", "stop", "force", "lazy", "remount"],
        explanation:
          "Lesson 3: find what is stuck, end it, then try the forced unmount and keep the lazy unmount for last. Remount only when the server answers, and check the options in effect with nfsstat -m.",
      },
      {
        id: "future",
        kind: "table",
        lesson: 3,
        prompt: "Choose the setting for each need so the next outage is handled safely. Pick one value per row.",
        columns: ["Setting"],
        rows: [
          { id: "writes", label: "Share the export-totals job writes to", cells: [{ id: "writes-v", column: "Setting" }] },
          { id: "fw", label: "Port to allow on the server firewall for NFSv4", cells: [{ id: "fw-v", column: "Setting" }] },
          { id: "reload", label: "Command to run on the server after editing /etc/exports", cells: [{ id: "reload-v", column: "Setting" }] },
          { id: "auth", label: "Option for real authentication with integrity checks", cells: [{ id: "auth-v", column: "Setting" }] },
        ],
        options: [
          { id: "hard", label: "hard" },
          { id: "soft", label: "soft" },
          { id: "p2049", label: "2049/TCP" },
          { id: "p111", label: "111/UDP only" },
          { id: "exportfs", label: "exportfs -ra" },
          { id: "showmount", label: "showmount -e" },
          { id: "krb5i", label: "sec=krb5i" },
          { id: "sys", label: "sec=sys" },
        ],
        answer: {
          "writes-v": "hard",
          "fw-v": "p2049",
          "reload-v": "exportfs",
          "auth-v": "krb5i",
        },
        explanation:
          "Lesson 3: keep writes on a hard mount, NFSv4 needs only 2049/TCP, exportfs -ra re-reads /etc/exports, and sec=krb5i adds Kerberos authentication and integrity checks. sec=sys only trusts the client's user IDs.",
      },
    ],
  },
  {
    path: "linux-administration",
    module: "ssh-keys-and-hardening",
    slug: "move-ssh-to-key-only-access",
    ticket: {
      id: "CHG-3029",
      title: "Move SSH to Key-Only Access",
      priority: "High",
      from: "Rosa Delgado, Security Analyst",
      request:
        "Password logins to SSH are being attacked. Disable password login and root login over SSH on web01, keeping admins able to connect with keys, and do not lock anyone out.",
      requirements: [
        "Use the evidence on this page: Rosa's note, the failed-login excerpt and the effective sshd settings.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Rosa's note",
        kind: "email",
        body:
          "Subject: CHG-3029 SSH on web01\n\nHi,\nweb01 (192.168.10.20) is on a network that bots can reach and its auth log is full of guesses. Two admins, Priya and Sam, log in as themselves and use sudo. I want passwords and direct root login off, but I do not want to find out at 2 a.m. that nobody can get in. Please plan the change and tell me how you will prove it worked.\nRosa",
      },
      {
        id: "authlog",
        title: "Failed logins (journalctl -u ssh)",
        kind: "log",
        body:
          "Dec 19 02:11:07 web01 sshd[1881]: Failed password for root from 203.0.113.44 port 51022 ssh2\nDec 19 02:11:09 web01 sshd[1883]: Failed password for invalid user admin from 203.0.113.44 port 51030 ssh2\nDec 19 02:11:12 web01 sshd[1885]: Failed password for invalid user test from 203.0.113.44 port 51044 ssh2\nDec 19 02:11:15 web01 sshd[1887]: Failed password for root from 203.0.113.44 port 51058 ssh2\nDec 19 09:40:02 web01 sshd[2410]: Accepted password for priya from 192.168.10.55 port 49812 ssh2",
      },
      {
        id: "sshd-T",
        title: "Effective settings (sudo sshd -T | grep -Ei 'passwordauth|permitroot|kbdinteractive')",
        kind: "log",
        body:
          "$ ls /etc/ssh/sshd_config.d/\n50-cloud-init.conf\n\n$ cat /etc/ssh/sshd_config.d/50-cloud-init.conf\nPasswordAuthentication yes\n\n$ sudo sshd -T | grep -Ei 'passwordauth|permitroot|kbdinteractive'\npermitrootlogin without-password\npasswordauthentication yes\nkbdinteractiveauthentication no",
      },
      {
        id: "perms",
        title: "Sam's key test (ssh -v from his laptop)",
        kind: "log",
        body:
          "$ ssh -v -o PreferredAuthentications=publickey sam@192.168.10.20\ndebug1: Offering public key: /home/sam/.ssh/id_ed25519 ED25519 SHA256:Kx2...\ndebug1: Authentications that can continue: publickey,password\n(key not accepted; falls back)\n\n[on web01]\n$ ls -ld /home/sam /home/sam/.ssh /home/sam/.ssh/authorized_keys\ndrwxrwxrwx 5 sam sam 4096 Dec 18 16:20 /home/sam\ndrwxr-xr-x 2 sam sam 4096 Dec 18 16:21 /home/sam/.ssh\n-rw-rw-rw- 1 sam sam  101 Dec 18 16:21 /home/sam/.ssh/authorized_keys",
      },
    ],
    parts: [
      {
        id: "why",
        kind: "single",
        lesson: 1,
        prompt: "Why is key login a better answer to these attacks than a stronger password rule?",
        options: [
          { id: "a", label: "The server checks a challenge only the holder of the private key can answer; the private key never crosses the network, so there is nothing to guess." },
          { id: "b", label: "The public key is secret, so it must be copied to the server over a secure channel only." },
          { id: "c", label: "A key lets the whole team share one login, which is easier to audit." },
          { id: "d", label: "A key removes the need to turn off password login." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: the private key stays on the admin's machine and proves itself through a challenge, so bots guessing passwords have nothing to guess. The public key is the shareable half, each admin should have their own key so one person can be removed cleanly, and keys only help once password login is also turned off.",
      },
      {
        id: "keys",
        kind: "order",
        lesson: 2,
        prompt: "Put the steps in the order that cannot lock anyone out.",
        items: [
          { id: "close", label: "Close the first session once the second login has worked" },
          { id: "test", label: "From a new terminal, test key-only login with ssh -v -o PreferredAuthentications=publickey" },
          { id: "reload", label: "Run sudo sshd -t, then reload the ssh service" },
          { id: "edit", label: "Change the sshd settings, keeping the first session open" },
          { id: "install", label: "Each admin generates a key with ssh-keygen -t ed25519 and installs it with ssh-copy-id" },
          { id: "second", label: "Open a second session to prove you can still get in" },
        ],
        answer: ["install", "test", "edit", "reload", "second", "close"],
        explanation:
          "Lessons 2 and 4: install and test keys first, while passwords still work as a fallback. Then change the config with a session left open, check the syntax with sshd -t, reload (existing sessions stay connected) and prove login in a second session before closing the first.",
      },
      {
        id: "perms",
        kind: "single",
        lesson: 2,
        prompt:
          "Sam's key is offered but not accepted. Using the permissions in the evidence, what is the cause and fix?",
        options: [
          { id: "a", label: "StrictModes ignores the key because /home/sam and authorized_keys are writable by others. Fix: chmod go-w /home/sam, chmod 700 ~/.ssh and chmod 600 ~/.ssh/authorized_keys." },
          { id: "b", label: "The key type is obsolete. Fix: generate a DSA key." },
          { id: "c", label: "PubkeyAuthentication is off. Fix: set it to no." },
          { id: "d", label: "The private key must be copied to the server so it can compare the two halves." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: sshd is strict about permissions by default (StrictModes yes). A world-writable home directory and authorized_keys make it skip the key, and ssh -v shows it falling back to the next method. Never copy a private key to a server, and DSA keys are obsolete.",
      },
      {
        id: "effective",
        kind: "single",
        lesson: 4,
        prompt:
          "Rosa's team edits the PasswordAuthentication line in the main sshd_config, but sshd -T still reports passwordauthentication yes. What is the most likely reason?",
        options: [
          { id: "a", label: "50-cloud-init.conf in sshd_config.d is read first and, as the first value wins, it keeps passwords on. Change that file, or put the setting in an earlier-named drop-in." },
          { id: "b", label: "sshd needs a full reboot before any setting applies." },
          { id: "c", label: "sshd -T shows only the defaults, never the real settings." },
          { id: "d", label: "KbdInteractiveAuthentication overrides it and must be set to yes." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: for most keywords the first value read wins, and drop-ins in /etc/ssh/sshd_config.d are included near the top of the main file. sshd -T prints the effective configuration after every file is read, so it is the way to prove a setting took effect. A reload, not a reboot, applies changes.",
      },
      {
        id: "settings",
        kind: "table",
        lesson: 4,
        prompt: "Pick the right line for each part of Rosa's request in the hardening drop-in file.",
        columns: ["Setting"],
        rows: [
          { id: "pw", label: "Turn off password login", cells: [{ id: "pw-v", column: "Setting" }] },
          { id: "kbd", label: "Turn off keyboard-interactive (a second way to type a password)", cells: [{ id: "kbd-v", column: "Setting" }] },
          { id: "root", label: "Block direct root login", cells: [{ id: "root-v", column: "Setting" }] },
          { id: "tries", label: "Limit attempts per connection to three", cells: [{ id: "tries-v", column: "Setting" }] },
          { id: "check", label: "Check the syntax before reloading", cells: [{ id: "check-v", column: "Setting" }] },
        ],
        options: [
          { id: "pw-no", label: "PasswordAuthentication no" },
          { id: "pw-yes", label: "PasswordAuthentication yes" },
          { id: "kbd-no", label: "KbdInteractiveAuthentication no" },
          { id: "root-no", label: "PermitRootLogin no" },
          { id: "root-yes", label: "PermitRootLogin yes" },
          { id: "tries3", label: "MaxAuthTries 3" },
          { id: "sshdt", label: "sudo sshd -t" },
          { id: "sshdT", label: "sudo sshd -T" },
        ],
        answer: {
          "pw-v": "pw-no",
          "kbd-v": "kbd-no",
          "root-v": "root-no",
          "tries-v": "tries3",
          "check-v": "sshdt",
        },
        explanation:
          "Lesson 4: PasswordAuthentication no and KbdInteractiveAuthentication no close both password paths, PermitRootLogin no forces admins to log in as themselves and use sudo, and MaxAuthTries 3 limits guesses per connection. sshd -t checks syntax; sshd -T (capital T) prints the effective configuration, so it proves the result after the reload.",
      },
      {
        id: "layers",
        kind: "multi",
        lesson: 5,
        prompt:
          "Bots will keep knocking even after passwords are off. Which extra measures fit the lessons? Select every one.",
        options: [
          { id: "a", label: "Install fail2ban and set maxretry, findtime and bantime for the sshd jail in /etc/fail2ban/jail.local." },
          { id: "b", label: "Add the office network to ignoreip so testing from 192.168.10.55 cannot get an admin banned." },
          { id: "c", label: "Restrict SSH to the admin network at the firewall." },
          { id: "d", label: "Check fail2ban-client status sshd to see banned addresses, and unban a mistake with fail2ban-client set sshd unbanip." },
          { id: "e", label: "Edit jail.conf directly so the changes are easy to find." },
          { id: "f", label: "Move SSH to another port and consider the matter closed." },
        ],
        answer: ["a", "b", "c", "d"],
        explanation:
          "Lesson 5: fail2ban settings belong in jail.local, which survives upgrades, ignoreip stops you banning yourself, and a firewall restriction is another layer. A changed port only hides noise and does not stop a targeted attacker, and jail.conf is overwritten on package upgrades.",
      },
    ],
  },
  {
    path: "linux-administration",
    module: "remote-administration-with-ssh",
    slug: "enable-secure-remote-access",
    ticket: {
      id: "REQ-3028",
      title: "Enable Secure Remote Access",
      priority: "Normal",
      from: "Sam Okafor, Senior Sysadmin",
      request:
        "app01 is a new Ubuntu server and Priya will manage it from her laptop. Make SSH work, make sure she is talking to the real server, and show that she can copy files and reach the internal dashboard that only app01 can see.",
      requirements: [
        "Use the evidence on this page: Sam's note, the status output from app01 and the errors Priya saw.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Sam's note",
        kind: "email",
        body:
          "Subject: REQ-3028 SSH to app01\n\nHi,\napp01 is at 192.168.10.20 on Ubuntu. I built it from the template, but I never installed an SSH server, and I want Priya to check the fingerprint on first connect rather than just typing yes. She also needs to push the release folder to it, and open the monitoring dashboard on 10.0.1.20 port 3000, which only app01 can reach.\nSam",
      },
      {
        id: "errors",
        title: "What Priya saw from her laptop",
        kind: "log",
        body:
          "$ ssh priya@192.168.10.20\nssh: connect to host 192.168.10.20 port 22: Connection refused\n\n[later, after Sam fixed the server and then rebuilt it from the template]\n$ ssh priya@192.168.10.20\n@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@\n@    WARNING: REMOTE HOST IDENTIFICATION HAS CHANGED!     @\n@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@\nHost key verification failed.",
      },
      {
        id: "status",
        title: "On app01 (console)",
        kind: "log",
        body:
          "$ systemctl status ssh\nUnit ssh.service could not be found.\n\n$ ss -tlnp | grep ':22'\n(no output)\n\n$ ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub\nssh-keygen: /etc/ssh/ssh_host_ed25519_key.pub: No such file or directory",
      },
    ],
    parts: [
      {
        id: "refused",
        kind: "single",
        lesson: 5,
        prompt: "Priya's first error was \"Connection refused\". What does it tell you, using Sam's console output?",
        options: [
          { id: "a", label: "The host answered but nothing listens on port 22, because openssh-server is not installed. Install it and start the ssh service." },
          { id: "b", label: "There was no reply at all, so the router is dropping packets and the server is fine." },
          { id: "c", label: "The password was wrong, so reset Priya's password." },
          { id: "d", label: "The host key changed, so remove the line from known_hosts." },
        ],
        answer: "a",
        explanation:
          "Lesson 5: refused means the host replied but no service listens on that port, while a timeout means no reply at all. The console shows no ssh unit and nothing on port 22, so the server package is missing. A wrong password reads Permission denied.",
      },
      {
        id: "install",
        kind: "order",
        lesson: 1,
        prompt: "Put the steps in the order that brings SSH up on app01 safely.",
        items: [
          { id: "ss", label: "Confirm it is listening with ss -tlnp | grep ':22'" },
          { id: "fw", label: "Allow SSH through the firewall, for example sudo ufw allow ssh" },
          { id: "enable", label: "Run sudo systemctl enable --now ssh" },
          { id: "install", label: "Run sudo apt install openssh-server" },
          { id: "test", label: "Run sudo sshd -t to check the configuration" },
        ],
        answer: ["install", "test", "enable", "fw", "ss"],
        explanation:
          "Lesson 1: install openssh-server, check the configuration with sshd -t, enable and start the service (named ssh on Ubuntu, sshd on Red Hat systems), allow the port in the firewall, then confirm that something listens on port 22.",
      },
      {
        id: "fingerprint",
        kind: "single",
        lesson: 2,
        prompt: "How should Priya verify the host key on her first connection?",
        options: [
          { id: "a", label: "Run ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub on the server console, and compare that fingerprint with the one in the prompt before typing yes." },
          { id: "b", label: "Type yes, since the prompt only appears when something is wrong." },
          { id: "c", label: "Set StrictHostKeyChecking no so the prompt never appears." },
          { id: "d", label: "Copy the server's private host key to her laptop." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: the first-contact prompt is the protection. Get the fingerprint from a trusted source (the console or the builder) and compare. Turning checking off removes protection against impersonation, and a private host key never leaves the server.",
      },
      {
        id: "changed",
        kind: "single",
        lesson: 2,
        prompt:
          "After the rebuild Priya sees REMOTE HOST IDENTIFICATION HAS CHANGED. Sam confirms the server was rebuilt and shows the new fingerprint. What is the right fix?",
        options: [
          { id: "a", label: "Remove only the stale entry with ssh-keygen -R 192.168.10.20, then connect and verify the new fingerprint." },
          { id: "b", label: "Delete the whole ~/.ssh/known_hosts file." },
          { id: "c", label: "Set StrictHostKeyChecking no in ~/.ssh/config." },
          { id: "d", label: "Ignore the warning, since it always appears after a reboot." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: the warning means the server was rebuilt or someone is impersonating it. Once the rebuild is confirmed, remove just that host's line with ssh-keygen -R and accept the new key after checking it. Deleting everything or disabling checking throws away protection for every other host.",
      },
      {
        id: "copy",
        kind: "table",
        lesson: 3,
        prompt: "Pick the command for each file-copy job (Priya is user priya on 192.168.10.20; the SSH port is 22).",
        columns: ["Command"],
        rows: [
          { id: "one", label: "Copy one file, notes.txt, to /tmp on app01", cells: [{ id: "one-v", column: "Command" }] },
          { id: "dir", label: "Copy the whole /var/log/app directory from app01 to her laptop", cells: [{ id: "dir-v", column: "Command" }] },
          { id: "dry", label: "Preview what a release-folder synchronisation would change, without changing anything", cells: [{ id: "dry-v", column: "Command" }] },
          { id: "sync", label: "Synchronise the contents of release/ into /srv/app/ on app01", cells: [{ id: "sync-v", column: "Command" }] },
        ],
        options: [
          { id: "scp-file", label: "scp notes.txt priya@192.168.10.20:/tmp/" },
          { id: "scp-nocolon", label: "scp notes.txt priya@192.168.10.20" },
          { id: "scp-r", label: "scp -r priya@192.168.10.20:/var/log/app ./app-logs" },
          { id: "rsync-n", label: "rsync -avzn release/ priya@192.168.10.20:/srv/app/" },
          { id: "rsync", label: "rsync -avz release/ priya@192.168.10.20:/srv/app/" },
          { id: "rsync-del", label: "rsync -avz --delete release/ priya@192.168.10.20:/srv/app/" },
        ],
        answer: {
          "one-v": "scp-file",
          "dir-v": "scp-r",
          "dry-v": "rsync-n",
          "sync-v": "rsync",
        },
        explanation:
          "Lesson 3: scp needs the colon to mean a remote path (without it you create a local file named priya@192.168.10.20), -r copies directories, and rsync -n is a dry run. The trailing slash on release/ copies its contents. --delete would remove extra files on the destination, which Sam did not ask for and which should be tested with -n first.",
      },
      {
        id: "tunnel",
        kind: "single",
        lesson: 4,
        prompt:
          "The monitoring dashboard is on 10.0.1.20 port 3000, reachable only from app01. Which command lets Priya open it at http://localhost:8080 in her browser?",
        options: [
          { id: "a", label: "ssh -N -L 8080:10.0.1.20:3000 priya@192.168.10.20" },
          { id: "b", label: "ssh -N -L 3000:10.0.1.20:8080 priya@192.168.10.20" },
          { id: "c", label: "ssh -N -R 8080:10.0.1.20:3000 priya@192.168.10.20" },
          { id: "d", label: "scp -P 3000 priya@192.168.10.20:10.0.1.20 ./" },
        ],
        answer: "a",
        explanation:
          "Lesson 4: -L takes the local port first, then the destination host and port, and the destination is resolved from the server (app01), which is why 10.0.1.20 works. Swapping the two sides opens the wrong port, and -R is the reverse direction, exposing a port on the server.",
      },
    ],
  },
  {
    path: "linux-administration",
    module: "linux-firewalls",
    slug: "open-only-what-the-web-server-needs",
    ticket: {
      id: "CHG-3030",
      title: "Open Only What the Web Server Needs",
      priority: "High",
      from: "Rosa Delgado, Security Analyst",
      request:
        "web02 has no firewall and answers on more ports than it should. Allow only SSH from the admin network (192.168.10.0/24) and HTTP and HTTPS from anywhere, block the rest, keep the rules after a reboot, and prove it from outside.",
      requirements: [
        "Use the evidence on this page: Rosa's note, what is listening on web02 and the scan from a laptop.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Rosa's note",
        kind: "email",
        body:
          "Subject: CHG-3030 web02 firewall\n\nHi,\nweb02 is an Ubuntu server at 192.168.10.30. Admins connect over SSH from 192.168.10.0/24 only. The public site is on 80 and 443. Please make the change, but remember that you are working over SSH. If you lock yourself out, the data centre needs an hour to get to the console.\nRosa",
      },
      {
        id: "listening",
        title: "On web02 (sudo ss -tlnp; sudo ufw status)",
        kind: "log",
        body:
          "State  Local Address:Port  Process\nLISTEN 0.0.0.0:22          sshd\nLISTEN 0.0.0.0:80          nginx\nLISTEN 0.0.0.0:443         nginx\nLISTEN 0.0.0.0:3306        mysqld\nLISTEN 0.0.0.0:8080        node\nLISTEN 127.0.0.1:5432      postgres\n\nStatus: inactive",
      },
      {
        id: "scan",
        title: "From a laptop at 198.51.100.17 (outside the admin network)",
        kind: "log",
        body:
          "$ nc -zv -w 3 192.168.10.30 22\nConnection to 192.168.10.30 22 port [tcp/ssh] succeeded!\n$ nc -zv -w 3 192.168.10.30 3306\nConnection to 192.168.10.30 3306 port [tcp/mysql] succeeded!\n$ nc -zv -w 3 192.168.10.30 5432\nnc: connect to 192.168.10.30 port 5432 (tcp) failed: Connection refused",
      },
    ],
    parts: [
      {
        id: "listening",
        kind: "multi",
        lesson: 1,
        prompt:
          "Using the ss output and the scan, which statements are true? Select every one.",
        options: [
          { id: "a", label: "mysqld on port 3306 listens on every address and is reachable from outside, because no firewall is active." },
          { id: "b", label: "postgres on 127.0.0.1:5432 is reachable only from the machine itself, so the outside scan was refused." },
          { id: "c", label: "SSH is reachable from the outside laptop, which breaks Rosa's rule that only the admin network may connect." },
          { id: "d", label: "Closing port 3306 in the firewall would also stop mysqld running." },
          { id: "e", label: "A firewall rule is enough on its own, so there is no need to check what is listening." },
        ],
        answer: ["a", "b", "c"],
        explanation:
          "Lesson 1: a service on 0.0.0.0 is reachable from the network unless the firewall blocks it, while one bound to 127.0.0.1 is local only (the scan was refused because nothing listens on that address). An open port needs a listener and an allowing firewall, and closing the port in the firewall does not stop the program.",
      },
      {
        id: "default",
        kind: "single",
        lesson: 1,
        prompt: "Which approach to the policy matches the request?",
        options: [
          { id: "a", label: "Default deny incoming and allow outgoing, then allow only SSH from the admin network and ports 80 and 443." },
          { id: "b", label: "Default allow incoming, then add a deny rule for each unwanted port, starting with 3306." },
          { id: "c", label: "Default deny in both directions, so outgoing updates also have to be allowed one by one." },
          { id: "d", label: "No default policy; only the rules matter." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: the safe choice for a server is default deny incoming, which blocks everything not needed, including the port you forgot about. Outgoing is usually allowed, and every rule set has a default policy whether you set it or not.",
      },
      {
        id: "order",
        kind: "order",
        lesson: 2,
        prompt: "Put the ufw steps in the order that cannot cut off your SSH session.",
        items: [
          { id: "enable", label: "sudo ufw enable" },
          { id: "web", label: "sudo ufw allow 80/tcp and sudo ufw allow 443/tcp" },
          { id: "ssh", label: "sudo ufw allow from 192.168.10.0/24 to any port 22 proto tcp" },
          { id: "default", label: "sudo ufw default deny incoming and sudo ufw default allow outgoing" },
          { id: "status", label: "sudo ufw status verbose" },
        ],
        answer: ["default", "ssh", "web", "enable", "status"],
        explanation:
          "Lesson 2: set the policy, add the SSH rule before enabling (a new session will not connect without it), add the web rules, then enable, which also starts it at boot, and review with status verbose.",
      },
      {
        id: "commands",
        kind: "table",
        lesson: 2,
        prompt: "Pick the ufw command for each job on web02.",
        columns: ["Command"],
        rows: [
          { id: "ssh", label: "Let only the admin network reach SSH", cells: [{ id: "ssh-v", column: "Command" }] },
          { id: "https", label: "Allow HTTPS from anywhere, TCP only", cells: [{ id: "https-v", column: "Command" }] },
          { id: "list", label: "List the rules with numbers", cells: [{ id: "list-v", column: "Command" }] },
          { id: "drop", label: "Remove the rule that Rosa later decides is wrong, after listing the numbers", cells: [{ id: "drop-v", column: "Command" }] },
        ],
        options: [
          { id: "ssh-net", label: "sudo ufw allow from 192.168.10.0/24 to any port 22 proto tcp" },
          { id: "ssh-all", label: "sudo ufw allow 22" },
          { id: "https-tcp", label: "sudo ufw allow 443/tcp" },
          { id: "https-bare", label: "sudo ufw allow 443" },
          { id: "numbered", label: "sudo ufw status numbered" },
          { id: "verbose", label: "sudo ufw status verbose" },
          { id: "delete", label: "sudo ufw delete 3" },
          { id: "reset", label: "sudo ufw reset" },
        ],
        answer: {
          "ssh-v": "ssh-net",
          "https-v": "https-tcp",
          "list-v": "numbered",
          "drop-v": "delete",
        },
        explanation:
          "Lesson 2: from limits a rule by source, 443/tcp opens only TCP (a bare port opens TCP and UDP), status numbered shows rule numbers and delete N removes by number. List first, because numbers shift after each delete.",
      },
      {
        id: "safety",
        kind: "multi",
        lesson: 5,
        prompt:
          "Rosa is worried about a lockout. Which safeguards fit the lessons? Select every one.",
        options: [
          { id: "a", label: "Keep the working SSH session open and prove access from a second one before closing the first." },
          { id: "b", label: "Schedule a rollback before the change, for example echo \"ufw disable\" | sudo at now + 5 minutes, and remove it with atrm once all is proven." },
          { id: "c", label: "Ask the data centre to confirm console access is available." },
          { id: "d", label: "Leave the rollback timer running so the change is always reversible." },
          { id: "e", label: "Test only from web02 itself with curl localhost, since that is quickest." },
        ],
        answer: ["a", "b", "c"],
        explanation:
          "Lesson 5: keep a second way in, use a rollback timer and have out-of-band access where possible. A timer left running switches the firewall off five minutes after you finish, and a test from the server itself travels over loopback and skips the rules.",
      },
      {
        id: "proof",
        kind: "table",
        lesson: 5,
        prompt: "From the outside laptop (198.51.100.17), what should each test show once the change is correct? Pick the result for each.",
        columns: ["Expected"],
        rows: [
          { id: "http", label: "nc -zv -w 3 192.168.10.30 443", cells: [{ id: "http-v", column: "Expected" }] },
          { id: "ssh", label: "nc -zv -w 3 192.168.10.30 22", cells: [{ id: "ssh-v", column: "Expected" }] },
          { id: "mysql", label: "nc -zv -w 3 192.168.10.30 3306", cells: [{ id: "mysql-v", column: "Expected" }] },
        ],
        options: [
          { id: "ok", label: "Succeeds" },
          { id: "timeout", label: "Times out (packets dropped by the default policy)" },
          { id: "refused", label: "Connection refused because nothing listens" },
        ],
        answer: {
          "http-v": "ok",
          "ssh-v": "timeout",
          "mysql-v": "timeout",
        },
        explanation:
          "Lesson 5: test both directions of the policy from outside. Web is allowed from anywhere. SSH from an address outside 192.168.10.0/24 and MySQL have no allow rule, so ufw drops them and the test times out. Mysqld is still listening, so a timeout (not refused) is the sign of a drop rule.",
      },
    ],
  },
  {
    path: "linux-administration",
    module: "linux-firewalls",
    slug: "open-only-what-the-web-server-needs",
    ticket: {
      id: "CHG-3030",
      title: "Open Only What the Web Server Needs",
      priority: "High",
      from: "Rosa Delgado, Security Analyst",
      request:
        "web02 has no firewall and answers on more ports than it should. Allow only SSH from the admin network (192.168.10.0/24) and HTTP and HTTPS from anywhere, block the rest, keep the rules after a reboot, and prove it from outside.",
      requirements: [
        "Use the evidence on this page: Rosa's note, what is listening on web02 and the scan from a laptop.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Rosa's note",
        kind: "email",
        body:
          "Subject: CHG-3030 web02 firewall\n\nHi,\nweb02 is an Ubuntu server at 192.168.10.30. Admins connect over SSH from 192.168.10.0/24 only. The public site is on 80 and 443. Please make the change, but remember that you are working over SSH. If you lock yourself out, the data centre needs an hour to get to the console.\nRosa",
      },
      {
        id: "listening",
        title: "On web02 (sudo ss -tlnp; sudo ufw status)",
        kind: "log",
        body:
          "State  Local Address:Port  Process\nLISTEN 0.0.0.0:22          sshd\nLISTEN 0.0.0.0:80          nginx\nLISTEN 0.0.0.0:443         nginx\nLISTEN 0.0.0.0:3306        mysqld\nLISTEN 0.0.0.0:8080        node\nLISTEN 127.0.0.1:5432      postgres\n\nStatus: inactive",
      },
      {
        id: "scan",
        title: "From a laptop at 198.51.100.17 (outside the admin network)",
        kind: "log",
        body:
          "$ nc -zv -w 3 192.168.10.30 22\nConnection to 192.168.10.30 22 port [tcp/ssh] succeeded!\n$ nc -zv -w 3 192.168.10.30 3306\nConnection to 192.168.10.30 3306 port [tcp/mysql] succeeded!\n$ nc -zv -w 3 192.168.10.30 5432\nnc: connect to 192.168.10.30 port 5432 (tcp) failed: Connection refused",
      },
    ],
    parts: [
      {
        id: "listening",
        kind: "multi",
        lesson: 1,
        prompt:
          "Using the ss output and the scan, which statements are true? Select every one.",
        options: [
          { id: "a", label: "mysqld on port 3306 listens on every address and is reachable from outside, because no firewall is active." },
          { id: "b", label: "postgres on 127.0.0.1:5432 is reachable only from the machine itself, so the outside scan was refused." },
          { id: "c", label: "SSH is reachable from the outside laptop, which breaks Rosa's rule that only the admin network may connect." },
          { id: "d", label: "Closing port 3306 in the firewall would also stop mysqld running." },
          { id: "e", label: "A firewall rule is enough on its own, so there is no need to check what is listening." },
        ],
        answer: ["a", "b", "c"],
        explanation:
          "Lesson 1: a service on 0.0.0.0 is reachable from the network unless the firewall blocks it, while one bound to 127.0.0.1 is local only (the scan was refused because nothing listens on that address). An open port needs a listener and an allowing firewall, and closing the port in the firewall does not stop the program.",
      },
      {
        id: "default",
        kind: "single",
        lesson: 1,
        prompt: "Which approach to the policy matches the request?",
        options: [
          { id: "a", label: "Default deny incoming and allow outgoing, then allow only SSH from the admin network and ports 80 and 443." },
          { id: "b", label: "Default allow incoming, then add a deny rule for each unwanted port, starting with 3306." },
          { id: "c", label: "Default deny in both directions, so outgoing updates also have to be allowed one by one." },
          { id: "d", label: "No default policy; only the rules matter." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: the safe choice for a server is default deny incoming, which blocks everything not needed, including the port you forgot about. Outgoing is usually allowed, and every rule set has a default policy whether you set it or not.",
      },
      {
        id: "order",
        kind: "order",
        lesson: 2,
        prompt: "Put the ufw steps in the order that cannot cut off your SSH session.",
        items: [
          { id: "enable", label: "sudo ufw enable" },
          { id: "web", label: "sudo ufw allow 80/tcp and sudo ufw allow 443/tcp" },
          { id: "ssh", label: "sudo ufw allow from 192.168.10.0/24 to any port 22 proto tcp" },
          { id: "default", label: "sudo ufw default deny incoming and sudo ufw default allow outgoing" },
          { id: "status", label: "sudo ufw status verbose" },
        ],
        answer: ["default", "ssh", "web", "enable", "status"],
        explanation:
          "Lesson 2: set the policy, add the SSH rule before enabling (a new session will not connect without it), add the web rules, then enable, which also starts it at boot, and review with status verbose.",
      },
      {
        id: "commands",
        kind: "table",
        lesson: 2,
        prompt: "Pick the ufw command for each job on web02.",
        columns: ["Command"],
        rows: [
          { id: "ssh", label: "Let only the admin network reach SSH", cells: [{ id: "ssh-v", column: "Command" }] },
          { id: "https", label: "Allow HTTPS from anywhere, TCP only", cells: [{ id: "https-v", column: "Command" }] },
          { id: "list", label: "List the rules with numbers", cells: [{ id: "list-v", column: "Command" }] },
          { id: "drop", label: "Remove the rule that Rosa later decides is wrong, after listing the numbers", cells: [{ id: "drop-v", column: "Command" }] },
        ],
        options: [
          { id: "ssh-net", label: "sudo ufw allow from 192.168.10.0/24 to any port 22 proto tcp" },
          { id: "ssh-all", label: "sudo ufw allow 22" },
          { id: "https-tcp", label: "sudo ufw allow 443/tcp" },
          { id: "https-bare", label: "sudo ufw allow 443" },
          { id: "numbered", label: "sudo ufw status numbered" },
          { id: "verbose", label: "sudo ufw status verbose" },
          { id: "delete", label: "sudo ufw delete 3" },
          { id: "reset", label: "sudo ufw reset" },
        ],
        answer: {
          "ssh-v": "ssh-net",
          "https-v": "https-tcp",
          "list-v": "numbered",
          "drop-v": "delete",
        },
        explanation:
          "Lesson 2: from limits a rule by source, 443/tcp opens only TCP (a bare port opens TCP and UDP), status numbered shows rule numbers and delete N removes by number. List first, because numbers shift after each delete.",
      },
      {
        id: "safety",
        kind: "multi",
        lesson: 5,
        prompt:
          "Rosa is worried about a lockout. Which safeguards fit the lessons? Select every one.",
        options: [
          { id: "a", label: "Keep the working SSH session open and prove access from a second one before closing the first." },
          { id: "b", label: "Schedule a rollback before the change, for example echo \"ufw disable\" | sudo at now + 5 minutes, and remove it with atrm once all is proven." },
          { id: "c", label: "Ask the data centre to confirm console access is available." },
          { id: "d", label: "Leave the rollback timer running so the change is always reversible." },
          { id: "e", label: "Test only from web02 itself with curl localhost, since that is quickest." },
        ],
        answer: ["a", "b", "c"],
        explanation:
          "Lesson 5: keep a second way in, use a rollback timer and have out-of-band access where possible. A timer left running switches the firewall off five minutes after you finish, and a test from the server itself travels over loopback and skips the rules.",
      },
      {
        id: "proof",
        kind: "table",
        lesson: 5,
        prompt: "From the outside laptop (198.51.100.17), what should each test show once the change is correct? Pick the result for each.",
        columns: ["Expected"],
        rows: [
          { id: "http", label: "nc -zv -w 3 192.168.10.30 443", cells: [{ id: "http-v", column: "Expected" }] },
          { id: "ssh", label: "nc -zv -w 3 192.168.10.30 22", cells: [{ id: "ssh-v", column: "Expected" }] },
          { id: "mysql", label: "nc -zv -w 3 192.168.10.30 3306", cells: [{ id: "mysql-v", column: "Expected" }] },
        ],
        options: [
          { id: "ok", label: "Succeeds" },
          { id: "timeout", label: "Times out (packets dropped by the default policy)" },
          { id: "refused", label: "Connection refused because nothing listens" },
        ],
        answer: {
          "http-v": "ok",
          "ssh-v": "timeout",
          "mysql-v": "timeout",
        },
        explanation:
          "Lesson 5: test both directions of the policy from outside. Web is allowed from anywhere. SSH from an address outside 192.168.10.0/24 and MySQL have no allow rule, so ufw drops them and the test times out. Mysqld is still listening, so a timeout (not refused) is the sign of a drop rule.",
      },
    ],
  },
  {
    path: "linux-administration",
    module: "dhcp-and-time-synchronisation",
    slug: "fix-clock-drift-across-servers",
    ticket: {
      id: "INC-3031",
      title: "Fix Clock Drift Across Servers",
      priority: "Normal",
      from: "Rosa Delgado, Security Analyst",
      request:
        "Logs from web01, web02 and db01 do not line up and some HTTPS checks report expired certificates that are not expired. Find out why the clocks are apart, bring them back to our time source and prove every server is in step.",
      requirements: [
        "Use the evidence on this page: Rosa's note, the clock comparison and the chrony output from web02.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Rosa's note",
        kind: "email",
        body:
          "Subject: INC-3031 clocks\n\nHi,\nDuring last night's incident the web and database logs seemed to describe different hours. Our internal time server is ntp1.example.com (192.168.10.2). The servers are Ubuntu, and web02 is a virtual machine that was restored from a snapshot on Friday. I need to know why, and I need proof that it is fixed everywhere, not just on one box.\nRosa",
      },
      {
        id: "clocks",
        title: "Comparing the clocks (for h in web01 web02 db01; do ...; ssh $h date -u +%T)",
        kind: "log",
        body:
          "web01 09:14:03\nweb02 09:21:48\ndb01  09:14:02",
      },
      {
        id: "chrony",
        title: "On web02",
        kind: "log",
        body:
          "$ timedatectl\n               Local time: Sat 2026-12-19 09:21:50 UTC\n           Universal time: Sat 2026-12-19 09:21:50 UTC\n                Time zone: Etc/UTC (UTC, +0000)\nSystem clock synchronized: no\n              NTP service: active\n\n$ chronyc sources -v\nMS Name/IP address         Stratum Poll Reach LastRx Last sample\n^? ntp1.example.com              0   10     0     -     +0ns[   +0ns] +/-    0ns\n\n$ chronyc tracking\nReference ID    : 00000000 ()\nStratum         : 0\nLeap status     : Not synchronised",
      },
      {
        id: "fw",
        title: "Firewall on web02",
        kind: "log",
        body:
          "$ sudo ufw status verbose\nStatus: active\nDefault: deny (incoming), deny (outgoing), disabled (routed)\nTo                         Action      From\n22/tcp                     ALLOW IN    192.168.10.0/24\n\n$ getent hosts ntp1.example.com\n192.168.10.2    ntp1.example.com",
      },
    ],
    parts: [
      {
        id: "impact",
        kind: "multi",
        lesson: 3,
        prompt: "Why do the wrong clocks cause the symptoms Rosa reported? Select every statement that is true.",
        options: [
          { id: "a", label: "Logs from different servers are merged by time, so a clock seven minutes ahead puts events in the wrong order." },
          { id: "b", label: "A clock that is wrong can make a valid certificate look expired or not yet valid, so replacing the certificate is the wrong first step." },
          { id: "c", label: "Kerberos rejects tickets when clocks differ by more than the limit, five minutes by default." },
          { id: "d", label: "Clock drift only affects the time shown on the screen, never other services." },
          { id: "e", label: "Setting the time by hand with date -s is a lasting fix." },
        ],
        answer: ["a", "b", "c"],
        explanation:
          "Lesson 3: logs, certificates, Kerberos, one-time codes and scheduled jobs all depend on agreed time. A hand-set clock drifts again, so a time service is the fix, not date -s.",
      },
      {
        id: "cause",
        kind: "single",
        lesson: 5,
        prompt:
          "web02's chrony shows Reach 0, Reference ID 00000000 and the name resolves. Using the firewall output, what is the most likely cause?",
        options: [
          { id: "a", label: "The default outgoing policy is deny and there is no rule for outgoing UDP 123, so chrony's requests never leave." },
          { id: "b", label: "The time zone is wrong." },
          { id: "c", label: "ntp1.example.com has no DNS record." },
          { id: "d", label: "chrony is not installed." },
        ],
        answer: "a",
        explanation:
          "Lesson 5: Reach 0 means no reply, and with the name resolving and the service active the usual cause is blocked UDP 123. Lesson 4 notes that outgoing UDP 123 is normally allowed, but here the host firewall denies outgoing traffic. A wrong zone changes only the display, and chronyc output proves chrony is running.",
      },
      {
        id: "fix",
        kind: "order",
        lesson: 5,
        prompt: "Put the repair on web02 in a sensible order.",
        items: [
          { id: "verify", label: "Check chronyc tracking and chronyc sources -v show a selected source and a small offset" },
          { id: "step", label: "Run sudo chronyc makestep once to correct the large offset" },
          { id: "allow", label: "Allow outgoing UDP 123 to 192.168.10.2, for example sudo ufw allow out to 192.168.10.2 port 123 proto udp" },
          { id: "diagnose", label: "Run timedatectl, chronyc tracking and chronyc sources -v to find the symptom" },
          { id: "others", label: "Compare chronyc tracking on web01 and db01 as well" },
        ],
        answer: ["diagnose", "allow", "step", "verify", "others"],
        explanation:
          "Lesson 5: work from symptom to cause, fix the cause (the blocked port) rather than only the clock, correct the large offset once with makestep, verify on this server, then check every other server before closing the ticket.",
      },
      {
        id: "config",
        kind: "table",
        lesson: 4,
        prompt: "Pick the right item for each part of chrony on Ubuntu.",
        columns: ["Answer"],
        rows: [
          { id: "svc", label: "Service name on Ubuntu", cells: [{ id: "svc-v", column: "Answer" }] },
          { id: "file", label: "Configuration file", cells: [{ id: "file-v", column: "Answer" }] },
          { id: "src", label: "Line naming the internal source for a fast first sync", cells: [{ id: "src-v", column: "Answer" }] },
          { id: "step", label: "Setting that lets chrony jump a large error early on", cells: [{ id: "step-v", column: "Answer" }] },
        ],
        options: [
          { id: "chrony", label: "chrony" },
          { id: "chronyd", label: "chronyd" },
          { id: "conf-d", label: "/etc/chrony/chrony.conf" },
          { id: "conf-r", label: "/etc/chrony.conf" },
          { id: "server", label: "server 192.168.10.2 iburst" },
          { id: "pool", label: "allow 192.168.10.0/24" },
          { id: "makestep", label: "makestep 1.0 3" },
          { id: "slew", label: "rtcsync" },
        ],
        answer: {
          "svc-v": "chrony",
          "file-v": "conf-d",
          "src-v": "server",
          "step-v": "makestep",
        },
        explanation:
          "Lesson 4: on Debian and Ubuntu the service is chrony and the file /etc/chrony/chrony.conf (chronyd and /etc/chrony.conf on Red Hat systems). server ... iburst names a source, and makestep 1.0 3 allows stepping in the first three updates. allow is for serving time to others.",
      },
      {
        id: "timedatectl",
        kind: "single",
        lesson: 4,
        prompt:
          "web02 also runs systemd-timesyncd, which came with Ubuntu. What should you do?",
        options: [
          { id: "a", label: "Run only one time service: chrony takes over when installed, so check that systemd-timesyncd is not also active, and use timedatectl to confirm System clock synchronized: yes." },
          { id: "b", label: "Run both so each covers the other's failures." },
          { id: "c", label: "Disable NTP and use cron to run date -s every hour." },
          { id: "d", label: "Change the time zone to match the other servers' offset." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: two time services fight each other. Ubuntu's default is systemd-timesyncd, chrony replaces it when installed, and timedatectl shows the result. A cron job setting the time by hand and a changed zone do not fix drift.",
      },
      {
        id: "done",
        kind: "multi",
        lesson: 5,
        prompt: "Which checks show the ticket is really finished? Select every one.",
        options: [
          { id: "a", label: "chronyc tracking on web02 shows a selected Reference ID and a small System time offset." },
          { id: "b", label: "timedatectl on each server reports System clock synchronized: yes." },
          { id: "c", label: "The loop that prints date -u +%T on web01, web02 and db01 shows matching times." },
          { id: "d", label: "date on web02 once looks right, so the ticket can close." },
          { id: "e", label: "A VM restored from a snapshot or paused again can jump the clock, so note it for Rosa and consider offset monitoring." },
        ],
        answer: ["a", "b", "c", "e"],
        explanation:
          "Lesson 5: verify on every server with chronyc tracking and timedatectl, not date once. Snapshot restores and paused VMs are a known cause of jumps, and a site that monitors clock offset hears about drift before certificates and logins fail.",
      },
    ],
  },
  {
    path: "linux-administration",
    module: "advanced-networking-bonding-vlans-bridges-nftables",
    slug: "bond-two-nics-for-the-database-server",
    ticket: {
      id: "REQ-3030",
      title: "Bond Two NICs for the Database Server",
      priority: "Normal",
      from: "Dana Ortiz, Infrastructure Lead",
      request:
        "db01 has one live network cable and a single point of failure. Last week a bad cable took the payroll database offline for forty minutes. Two ports are cabled to two ordinary switches. Join them into one resilient interface, and prove it survives a dead link before we call it done.",
      requirements: [
        "Use the evidence on this page: Dana's note, the interface list on db01 and the status file from the first attempt.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Dana's note",
        kind: "email",
        body:
          "Subject: REQ-3030 db01 bonding\n\nHi,\ndb01 runs a RHEL-family system with NetworkManager. ens33 goes to switch A and ens34 to switch B. Both are ordinary access ports: the network team has not set up any port-channel and will not this quarter. The address for the database is 192.168.10.30/24 with gateway 192.168.10.1. The reporting VLAN (20) will come later over the same cabling. Please do not use teaming.\nDana",
      },
      {
        id: "links",
        title: "On db01 (console)",
        kind: "log",
        body:
          "$ ip -br link\nlo      UNKNOWN  00:00:00:00:00:00\nens33   UP       00:50:56:aa:10:01\nens34   UP       00:50:56:aa:10:02\n\n$ nmcli -t -f NAME,DEVICE connection show\nens33:ens33",
      },
      {
        id: "trial",
        title: "/proc/net/bonding/bond0 after the first attempt",
        kind: "log",
        body:
          "Bonding Mode: IEEE 802.3ad Dynamic link aggregation\nMII Status: up\nMII Polling Interval (ms): 0\n\nSlave Interface: ens33\nMII Status: up\nSlave Interface: ens34\nMII Status: up\n\nPartner Mac Address: 00:00:00:00:00:00",
      },
    ],
    parts: [
      {
        id: "mode",
        kind: "single",
        lesson: 1,
        prompt: "Which bonding mode fits db01, given Dana's note?",
        options: [
          { id: "a", label: "active-backup: one port works and the other waits, with no switch configuration needed." },
          { id: "b", label: "802.3ad (LACP): both ports carry traffic, so it is always the better choice." },
          { id: "c", label: "balance-rr: it uses both links, so it is fastest for a database." },
          { id: "d", label: "No bond: add a second address on ens34 instead." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: active-backup needs no switch configuration, so it is the safe choice on two ordinary switch ports. LACP needs a matching port-channel on the switch, which the network team will not build, and round-robin can reorder packets, which is rarely right for TCP.",
      },
      {
        id: "trial-fault",
        kind: "multi",
        lesson: 1,
        prompt: "Read the status file from the first attempt. Which problems does it show? Choose all that apply.",
        options: [
          { id: "lacp", label: "It was built as 802.3ad, but the switch ports are not in a port-channel." },
          { id: "partner", label: "The partner MAC address is all zeros, so the switch never negotiated LACP." },
          { id: "miimon", label: "The polling interval is 0, so no link monitoring (miimon) is set." },
          { id: "ports", label: "Both ports are down." },
          { id: "noports", label: "The bond has no ports." },
        ],
        answer: ["lacp", "partner", "miimon"],
        explanation:
          "Lesson 1: an all-zero partner MAC means LACP never negotiated, which is what happens with no matching port-channel, and a polling interval of 0 means failures may never be noticed. Both ports show MII Status up and both are listed, so those options are wrong.",
      },
      {
        id: "build",
        kind: "order",
        lesson: 1,
        prompt: "Put the steps in the order that builds the bond with NetworkManager.",
        items: [
          { id: "up", label: "Run sudo nmcli connection up bond0" },
          { id: "port2", label: "Add ens34 as a port with nmcli connection add type ethernet slave-type bond ... master bond0" },
          { id: "bond", label: "Create bond0 with nmcli connection add type bond ... bond.options \"mode=active-backup,miimon=100\" and the static address" },
          { id: "port1", label: "Add ens33 as a port with nmcli connection add type ethernet slave-type bond ... master bond0" },
          { id: "read", label: "Read cat /proc/net/bonding/bond0" },
        ],
        answer: ["bond", "port1", "port2", "up", "read"],
        explanation:
          "Lesson 1: create the bond with its mode, miimon and address, add each NIC as a port that names the bond as its master, bring the bond up, then read /proc/net/bonding/bond0 to confirm the mode and the status of each port.",
      },
      {
        id: "options",
        kind: "table",
        lesson: 1,
        prompt: "Pick the setting for each line of the bond configuration.",
        columns: ["Setting"],
        rows: [
          { id: "r-mode", label: "Bond options: how the ports work together", cells: [{ id: "c-mode", column: "Setting" }] },
          { id: "r-link", label: "Bond options: how quickly a dead link is noticed", cells: [{ id: "c-link", column: "Setting" }] },
          { id: "r-addr", label: "Where the IP address 192.168.10.30/24 is set", cells: [{ id: "c-addr", column: "Setting" }] },
        ],
        options: [
          { id: "ab", label: "mode=active-backup" },
          { id: "lacp", label: "mode=802.3ad" },
          { id: "mii100", label: "miimon=100" },
          { id: "mii0", label: "miimon=0" },
          { id: "bond", label: "On bond0 only" },
          { id: "both", label: "On bond0 and on ens33 and ens34 as well" },
        ],
        answer: { "c-mode": "ab", "c-link": "mii100", "c-addr": "bond" },
        explanation:
          "Lesson 1: use active-backup here, set miimon=100 so the driver checks link state every 100 ms, and put the address on the bond only. An address on a port as well as the bond is a common mistake, because applications and the address belong to bond0.",
      },
      {
        id: "failover",
        kind: "single",
        lesson: 1,
        prompt:
          "Dana wants proof that the bond survives a dead link. Which test and evidence does the lesson give?",
        options: [
          { id: "a", label: "Run ping to the gateway, take ens33 down with ip link set ens33 down, and check /proc/net/bonding/bond0: the Currently Active Slave should change to ens34 and pings should continue." },
          { id: "b", label: "Run nmcli connection show and confirm bond0 is listed." },
          { id: "c", label: "Reboot db01 and see whether it comes up." },
          { id: "d", label: "Check that both ports show MII Status up and stop there." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: failover is proven by taking a link down while traffic flows, then reading the active port in /proc/net/bonding/bond0. A healthy-looking status with no failure test proves nothing, and the bond should switch within the miimon interval.",
      },
      {
        id: "vlan",
        kind: "single",
        lesson: 2,
        prompt: "The reporting VLAN 20 will come later over the same two cables. How is it added to db01?",
        options: [
          { id: "a", label: "Create a VLAN subinterface on the bond, bond0.20, once the switch ports are set up as trunks that allow VLAN 20." },
          { id: "b", label: "Put the VLAN address on ens33 so it is separate from the bond." },
          { id: "c", label: "Create bond0.20 now, because an access port will carry VLAN 20 automatically." },
          { id: "d", label: "Create a second bond named vlan20 with the same ports." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: a VLAN on top of a bond works the same way as on a NIC and is named bond0.20. The switch port must be a trunk that allows that VLAN; on an access port nothing works and nothing reports an error.",
      },
    ],
  },
  {
    path: "linux-administration",
    module: "web-servers",
    slug: "host-the-company-website",
    ticket: {
      id: "REQ-3032",
      title: "Host the Company Website",
      priority: "Normal",
      from: "Ken Walsh, Marketing Manager",
      request:
        "Marketing has a finished static site. Publish it at www.example.test over HTTPS on web01, and make sure anyone who types the plain http address ends up on the secure one.",
      requirements: [
        "Use the evidence on this page: Ken's note, the files on web01 and the first curl tests.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Ken's note",
        kind: "email",
        body:
          "Subject: REQ-3032 new website\n\nHi,\nThe site files are in /home/ken/site. web01 runs Ubuntu. We have a certificate for www.example.test from the lab CA, installed as fullchain.pem and privkey.pem in /etc/ssl/example/. DNS for this lab name is not set up yet, so use /etc/hosts or curl --resolve to test. Please do not change anything on the other site that already runs on this server.\nKen",
      },
      {
        id: "state",
        title: "On web01 (console)",
        kind: "log",
        body:
          "$ systemctl is-active nginx\nactive\n\n$ ls /etc/nginx/sites-enabled/\ndefault  legacy\n\n$ ls -ld /var/www /var/www/example\nls: cannot access '/var/www/example': No such file or directory\ndrwxr-xr-x 3 root root 4096 Dec 10 09:12 /var/www\n\n$ ls -l /etc/ssl/example/\n-rw-r--r-- 1 root root 1944 Dec 14 10:02 fullchain.pem\n-rw-r--r-- 1 root root 1704 Dec 14 10:02 privkey.pem",
      },
      {
        id: "tests",
        title: "First curl tests from web01",
        kind: "log",
        body:
          "$ curl -I http://localhost/\nHTTP/1.1 200 OK\nServer: nginx/1.24.0 (Ubuntu)\n\n$ curl -I --resolve www.example.test:80:127.0.0.1 http://www.example.test/\nHTTP/1.1 200 OK\n(the page is the stock \"Welcome to nginx\" page, not Marketing's site)",
      },
    ],
    parts: [
      {
        id: "default",
        kind: "single",
        lesson: 3,
        prompt:
          "The name www.example.test returns the stock page. What does the test tell you, and what is the fix?",
        options: [
          { id: "a", label: "No server block matches the name, so the default site answers. Add a server block with server_name www.example.test and enable it." },
          { id: "b", label: "nginx is not running, so reinstall it." },
          { id: "c", label: "The document root of the default site is wrong, so copy Ken's files over /var/www/html." },
          { id: "d", label: "Delete the legacy site so the default site stops answering." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: when no name matches, the default site answers. Give the new site its own server block and name. Overwriting the default site or deleting the legacy site would disturb sites Ken said to leave alone.",
      },
      {
        id: "build",
        kind: "order",
        lesson: 2,
        prompt: "Put the steps in the order that publishes the files safely over plain HTTP first.",
        items: [
          { id: "reload", label: "Run sudo systemctl reload nginx" },
          { id: "link", label: "Link the file into /etc/nginx/sites-enabled/" },
          { id: "files", label: "Create /var/www/example, copy the site into it and make it readable by the web server" },
          { id: "test", label: "Run sudo nginx -t" },
          { id: "write", label: "Write the server block in /etc/nginx/sites-available/example" },
          { id: "curl", label: "Check with curl --resolve www.example.test:80:127.0.0.1 http://www.example.test/" },
        ],
        answer: ["files", "write", "link", "test", "reload", "curl"],
        explanation:
          "Lessons 2 and 3: create the document root and make it readable, write the server block, enable it with a link, test the configuration before reloading, reload (which keeps connections), and then check with a request that names the site.",
      },
      {
        id: "block",
        kind: "table",
        lesson: 4,
        prompt: "Pick the value for each setting of the two server blocks.",
        columns: ["Value"],
        rows: [
          { id: "r-redir", label: "Port 80 block: what it does with every request", cells: [{ id: "c-redir", column: "Value" }] },
          { id: "r-listen", label: "The HTTPS block listens on", cells: [{ id: "c-listen", column: "Value" }] },
          { id: "r-cert", label: "ssl_certificate points at", cells: [{ id: "c-cert", column: "Value" }] },
          { id: "r-root", label: "root points at", cells: [{ id: "c-root", column: "Value" }] },
        ],
        options: [
          { id: "ret301", label: "return 301 https://$host$request_uri;" },
          { id: "serve", label: "Serves the site again, without a redirect" },
          { id: "l443", label: "listen 443 ssl;" },
          { id: "l80ssl", label: "listen 80 ssl;" },
          { id: "full", label: "/etc/ssl/example/fullchain.pem" },
          { id: "key", label: "/etc/ssl/example/privkey.pem" },
          { id: "docroot", label: "/var/www/example" },
          { id: "home", label: "/home/ken/site" },
        ],
        answer: { "c-redir": "ret301", "c-listen": "l443", "c-cert": "full", "c-root": "docroot" },
        explanation:
          "Lesson 4: port 80 answers with a permanent redirect so users stay on HTTPS, the TLS block listens on 443 with ssl, the certificate directive uses the full chain file (the key goes in ssl_certificate_key), and the root is the document root you created, not a home folder.",
      },
      {
        id: "key",
        kind: "single",
        lesson: 4,
        prompt:
          "The listing shows privkey.pem with permissions -rw-r--r--. What should you do?",
        options: [
          { id: "a", label: "Restrict it, for example sudo chmod 600 /etc/ssl/example/privkey.pem, because the private key must stay secret." },
          { id: "b", label: "Leave it, because the certificate is public anyway." },
          { id: "c", label: "Paste the key into the ticket so Ken can check it." },
          { id: "d", label: "Make it writable by everyone so certbot can renew it." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: the private key must stay secret, so it should be readable only by root (mode 600). Making it world-readable, or putting it in a ticket or repository, is a common mistake.",
      },
      {
        id: "verify",
        kind: "table",
        lesson: 4,
        prompt: "Pick the result you expect from each check once the site is finished.",
        columns: ["Result"],
        rows: [
          { id: "r-http", label: "curl -I --resolve www.example.test:80:127.0.0.1 http://www.example.test/", cells: [{ id: "c-http", column: "Result" }] },
          { id: "r-https", label: "curl -kI --resolve www.example.test:443:127.0.0.1 https://www.example.test/", cells: [{ id: "c-https", column: "Result" }] },
          { id: "r-ss", label: "sudo ss -tlnp | grep -E ':(80|443)\\b'", cells: [{ id: "c-ss", column: "Result" }] },
        ],
        options: [
          { id: "r301", label: "301 Moved Permanently with Location: https://www.example.test/" },
          { id: "r200", label: "200 OK serving Marketing's page" },
          { id: "r404", label: "404 Not Found" },
          { id: "both", label: "nginx listening on both port 80 and port 443" },
          { id: "only80", label: "nginx listening on port 80 only" },
        ],
        answer: { "c-http": "r301", "c-https": "r200", "c-ss": "both" },
        explanation:
          "Lessons 1 and 4: the plain address should return a permanent redirect to HTTPS, the TLS request should return 200 with the new page, and ss should show the server listening on both web ports. Note that -k is acceptable only because this is a lab certificate.",
      },
      {
        id: "errors",
        kind: "single",
        lesson: 5,
        prompt:
          "After launch, a visitor reports 403 Forbidden for the new site. Where do you look first, and what is the common cause?",
        options: [
          { id: "a", label: "The error log (/var/log/nginx/error.log): the web server user cannot read the files or enter a folder, so check ownership and the execute bit on the folders above." },
          { id: "b", label: "The access log only, because it records permission problems." },
          { id: "c", label: "The certificate dates, because an expired certificate returns 403." },
          { id: "d", label: "Reinstall nginx, because 403 means a broken package." },
        ],
        answer: "a",
        explanation:
          "Lessons 2 and 5: the error log records permission failures and missing files, and 403 usually means the web server user cannot read the files. The access log shows the request and its status code but not the reason.",
      },
    ],
  },
  {
    path: "linux-administration",
    module: "linux-network-troubleshooting",
    slug: "find-why-a-service-is-unreachable",
    ticket: {
      id: "INC-3034",
      title: "Find Why a Service Is Unreachable",
      priority: "High",
      from: "Jo Alvarez, Support Lead",
      request:
        "Nobody in the office can open the internal app at app01:8080 since this morning. Find which layer is failing, show the evidence and tell me what fixed it. Please do not guess.",
      requirements: [
        "Use the evidence on this page: Jo's note, the tests from a client and the tests on app01.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Jo's note",
        kind: "email",
        body:
          "Subject: INC-3034 app01 down?\n\nHi,\nThe app on app01 (192.0.2.10) port 8080 times out for everyone in the office (192.0.2.50 is my desk). Patching ran on app01 last night. The monitoring dashboard says the app process is up. Please find the cause and tell me what fixed it.\nJo",
      },
      {
        id: "client",
        title: "From Jo's desk (192.0.2.50)",
        kind: "log",
        body:
          "$ ip -br addr\neth0  UP  192.0.2.50/24\n$ ip route\ndefault via 192.0.2.1 dev eth0\n$ ping -c 2 192.0.2.10\n2 packets transmitted, 2 received, 0% packet loss\n$ getent hosts app01\n192.0.2.10      app01\n$ nc -vz -w 5 app01 8080\nnc: connect to app01 (192.0.2.10) port 8080 (tcp) timed out: Operation now in progress\n$ nc -vz -w 5 app01 22\nConnection to app01 (192.0.2.10) 22 port [tcp/ssh] succeeded!",
      },
      {
        id: "server",
        title: "On app01 (console)",
        kind: "log",
        body:
          "$ sudo ss -tlnp | grep ':8080'\nLISTEN 0 511 0.0.0.0:8080 0.0.0.0:* users:((\"node\",pid=2214,fd=19))\n\n$ curl -s -o /dev/null -w '%{http_code}\\n' http://127.0.0.1:8080/\n200\n\n$ sudo tcpdump -ni any -nn 'tcp port 8080 and host 192.0.2.50'\nIP 192.0.2.50.51514 > 192.0.2.10.8080: Flags [S], seq 1000, length 0\nIP 192.0.2.50.51514 > 192.0.2.10.8080: Flags [S], seq 1000, length 0\nIP 192.0.2.50.51514 > 192.0.2.10.8080: Flags [S], seq 1000, length 0\n\n$ sudo nft list ruleset\ntable inet filter {\n  chain input {\n    type filter hook input priority filter; policy drop;\n    ct state established,related accept\n    iif \"lo\" accept\n    tcp dport 22 accept\n    icmp type echo-request accept\n  }\n}",
      },
    ],
    parts: [
      {
        id: "layers",
        kind: "table",
        lesson: 1,
        prompt: "Work up the layers using Jo's desk output. Pick what each test proves.",
        columns: ["Proves"],
        rows: [
          { id: "r-addr", label: "ip -br addr and ip route", cells: [{ id: "c-addr", column: "Proves" }] },
          { id: "r-ping", label: "ping -c 2 192.0.2.10 succeeded", cells: [{ id: "c-ping", column: "Proves" }] },
          { id: "r-name", label: "getent hosts app01 returned 192.0.2.10", cells: [{ id: "c-name", column: "Proves" }] },
          { id: "r-port", label: "nc -vz -w 5 app01 8080 timed out", cells: [{ id: "c-port", column: "Proves" }] },
        ],
        options: [
          { id: "addr", label: "The client has an address and a gateway" },
          { id: "reach", label: "The path to app01 works in both directions" },
          { id: "dns", label: "The name resolves correctly" },
          { id: "port", label: "The first failing layer is the port: a firewall or path is dropping the connection" },
          { id: "down", label: "app01 is down" },
        ],
        answer: { "c-addr": "addr", "c-ping": "reach", "c-name": "dns", "c-port": "port" },
        explanation:
          "Lessons 1 to 3: each test proves or rules out one layer. The link, address, reachability and name layers pass, so the first failure is the port. A timeout, unlike a refusal, points at a drop or an unreachable path, and the host clearly is not down.",
      },
      {
        id: "timeout",
        kind: "single",
        lesson: 3,
        prompt:
          "The same test on port 22 succeeds, and port 8080 times out. What does a timeout, rather than \"Connection refused\", suggest?",
        options: [
          { id: "a", label: "Packets are being dropped silently (for example by a firewall); a refusal would mean a host replied that nothing listens." },
          { id: "b", label: "Nothing listens on port 8080, because a timeout and a refusal mean the same." },
          { id: "c", label: "DNS is broken." },
          { id: "d", label: "The cable is unplugged, so port 22 should fail as well." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: connection refused means the host replied that nothing listens on the port, while a timeout usually means a firewall dropped the packets or the route is unreachable. Port 22 working on the same host rules out a dead cable.",
      },
      {
        id: "service",
        kind: "single",
        lesson: 3,
        prompt: "What do the ss and curl results on app01 prove?",
        options: [
          { id: "a", label: "The service runs and listens on all IPv4 addresses on port 8080 and answers locally, so the application is healthy." },
          { id: "b", label: "The service listens only on 127.0.0.1, so it must be reconfigured." },
          { id: "c", label: "The service is not running." },
          { id: "d", label: "The clients are using the wrong port." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: 0.0.0.0:8080 accepts connections on every IPv4 address, and a local 200 shows the application answers. A service bound only to 127.0.0.1 would show that address in ss, and a local success separates a service problem from a network one.",
      },
      {
        id: "capture",
        kind: "single",
        lesson: 6,
        prompt:
          "The capture on app01 shows the same [S] repeated three times and no reply. What does it prove?",
        options: [
          { id: "a", label: "The SYNs reach app01 but nothing answers: a drop on the server, because a reset [R.] would mean nothing listens and a SYN-ACK [S.] would mean it worked." },
          { id: "b", label: "No packets arrive at app01, so the problem is a router before the server." },
          { id: "c", label: "The server rejected the connection with a reset." },
          { id: "d", label: "The handshake completed normally." },
        ],
        answer: "a",
        explanation:
          "Lessons 4 and 6: repeated SYNs with no reply, with the packets visible on the server, mean they arrived and were dropped. A capture on the server only proves what arrived, and here the SYNs did arrive. Nothing arriving at all would point before the server.",
      },
      {
        id: "cause",
        kind: "single",
        lesson: 3,
        prompt: "Read the nft ruleset. What is the cause, and what fixes it without opening more than needed?",
        options: [
          { id: "a", label: "The input chain has policy drop and no rule for tcp dport 8080 (the patch reloaded a ruleset without it). Add a rule for tcp dport 8080, test it and save it." },
          { id: "b", label: "Change the policy to accept for the whole input chain." },
          { id: "c", label: "Run nft flush ruleset to clear the firewall." },
          { id: "d", label: "Restart the node application." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: when a service listens locally but clients time out, check the firewall. The policy drop chain allows only SSH and ping, so the port needs its own rule. Accepting everything or flushing the ruleset removes the protection, and restarting a healthy application changes nothing.",
      },
      {
        id: "proof",
        kind: "order",
        lesson: 5,
        prompt: "Put the steps in the order that fixes it and proves it for the report.",
        items: [
          { id: "report", label: "Write the cause and the fix, with the before and after evidence, in the ticket" },
          { id: "add", label: "Add the rule for tcp dport 8080 to the input chain and save it in the firewall configuration" },
          { id: "client", label: "Retest from Jo's desk: nc -vz app01 8080, then curl -I http://app01:8080/" },
          { id: "read", label: "Read the ruleset with sudo nft list ruleset and note that 8080 is missing" },
          { id: "other", label: "Check that the other services (port 22) still work" },
        ],
        answer: ["read", "add", "client", "other", "report"],
        explanation:
          "Lessons 1 and 5: make one change on the evidence, then test from the client side (a success from the server proves nothing about clients), check you did not break anything else, and document the cause and fix in the ticket.",
      },
    ],
  },
  {
    path: "linux-administration",
    module: "file-sharing-with-nfs-and-samba",
    slug: "share-a-folder-with-mixed-clients",
    ticket: {
      id: "REQ-3033",
      title: "Share a Folder With Mixed Clients",
      priority: "Normal",
      from: "Hana Cho, HR Coordinator",
      request:
        "Share /srv/hr with Windows staff by name and let Linux servers mount it too. Only the HR group, and only from the office network, should get in.",
      requirements: [
        "Use the evidence on this page: Hana's note, the first draft of the two configurations and the error from the first test.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Hana's note",
        kind: "email",
        body:
          "Subject: REQ-3033 HR shared folder\n\nHi,\nThe HR team uses Windows laptops and opens the folder as \\\\files01\\hr. Our two reporting servers run Linux and need the same files under /mnt/hr. The office network is 192.168.10.0/24. Only people in the hr group should be able to read or change anything. files01 runs Ubuntu 24.04 with a firewall already in place.\nHana",
      },
      {
        id: "draft",
        title: "First draft on files01",
        kind: "log",
        body:
          "$ cat /etc/exports\n/srv/hr 192.168.10.0/24 (rw,sync,no_subtree_check)\n\n$ sudo exportfs -v\n/srv/hr  \t<world>(sync,wdelay,hide,no_subtree_check,sec=sys,ro,secure,root_squash,no_all_squash)\n/srv/hr  \t192.168.10.0/24()\n\n$ ls -ld /srv/hr\ndrwxr-xr-x 2 root root 4096 Dec 19 09:12 /srv/hr",
      },
      {
        id: "error",
        title: "From a Windows laptop and from reports01",
        kind: "log",
        body:
          "Windows: \\\\files01\\hr -> The network path was not found / logon failure\n\nreports01$ sudo mount -t nfs4 files01:/srv/hr /mnt/hr\nmount.nfs4: access denied by server while mounting files01:/srv/hr\n\nfiles01$ id alice\nuid=1001(alice) gid=1001(alice) groups=1001(alice)\nfiles01$ sudo smbpasswd -e alice\nFailed to find entry for user alice.",
      },
    ],
    parts: [
      {
        id: "protocols",
        kind: "table",
        lesson: 1,
        prompt: "Pick the protocol and TCP port that serve each group of clients.",
        columns: ["Protocol", "TCP port"],
        rows: [
          { id: "r-win", label: "Windows laptops opening \\\\files01\\hr", cells: [{ id: "c-win-p", column: "Protocol" }, { id: "c-win-t", column: "TCP port" }] },
          { id: "r-lin", label: "Linux reporting servers mounting /mnt/hr", cells: [{ id: "c-lin-p", column: "Protocol" }, { id: "c-lin-t", column: "TCP port" }] },
        ],
        options: [
          { id: "smb", label: "SMB (served by Samba)" },
          { id: "nfs", label: "NFS" },
          { id: "p445", label: "445" },
          { id: "p2049", label: "2049" },
          { id: "p22", label: "22" },
        ],
        answer: { "c-win-p": "smb", "c-win-t": "p445", "c-lin-p": "nfs", "c-lin-t": "p2049" },
        explanation:
          "Lesson 1: Windows clients speak SMB, which Samba serves on TCP 445, and Linux to Linux uses NFS, where NFSv4 needs only TCP 2049. One folder can be shared both ways at once.",
      },
      {
        id: "exports-fault",
        kind: "single",
        lesson: 2,
        prompt: "Read the exportfs output. Why does it show <world> read-only and the subnet with empty options?",
        options: [
          { id: "a", label: "The space before the opening bracket in /etc/exports: the subnet gets no options and the options apply to everyone." },
          { id: "b", label: "NFS does not allow a subnet in CIDR form." },
          { id: "c", label: "exportfs -ra was run too many times." },
          { id: "d", label: "The nfs-server service needs a reboot first." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: there must be no space between the client and the bracket. With the space, the subnet is exported with default options and (rw,sync,no_subtree_check) applies to the world, which is exactly the over-sharing Hana does not want.",
      },
      {
        id: "exports-fix",
        kind: "single",
        lesson: 2,
        prompt: "Which line and follow-up give Linux servers on the office network a safe, read-write export?",
        options: [
          { id: "a", label: "/srv/hr 192.168.10.0/24(rw,sync,no_subtree_check), then sudo exportfs -ra and check with sudo exportfs -v." },
          { id: "b", label: "/srv/hr *(rw,sync,no_root_squash), then restart the server." },
          { id: "c", label: "/srv/hr 192.168.10.0/24 (rw,no_root_squash), then sudo exportfs -ra." },
          { id: "d", label: "/srv/hr 192.168.10.0/24(rw,sync,no_subtree_check) and nothing else, because exports apply on their own." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: one subnet, no space, root_squash left at its default, and exportfs -ra to apply the change followed by exportfs -v to see the options really in effect. no_root_squash and * are the mistakes the lesson warns about.",
      },
      {
        id: "samba-order",
        kind: "order",
        lesson: 4,
        prompt: "Put the steps in the order that makes the Samba share work for Alice.",
        items: [
          { id: "restart", label: "Run sudo systemctl enable --now smbd, then restart it" },
          { id: "smbpasswd", label: "Add her Samba password with sudo smbpasswd -a alice" },
          { id: "folder", label: "Create group hr, set /srv/hr to group hr with mode 2770, and add alice to hr" },
          { id: "conf", label: "Add an [hr] section to /etc/samba/smb.conf" },
          { id: "testparm", label: "Check the file with testparm" },
        ],
        answer: ["folder", "conf", "testparm", "smbpasswd", "restart"],
        explanation:
          "Lesson 4: prepare the group and folder first, define the share, run testparm before a restart, add the Samba password for a user who already exists as a Linux account, then enable and restart the service. smbpasswd -e failing with \"Failed to find entry\" means that step was missed.",
      },
      {
        id: "restrict",
        kind: "table",
        lesson: 5,
        prompt: "Pick the setting that restricts access in each place.",
        columns: ["Setting"],
        rows: [
          { id: "r-who", label: "Samba: who may connect to the share", cells: [{ id: "c-who", column: "Setting" }] },
          { id: "r-where", label: "Samba: which addresses may connect", cells: [{ id: "c-where", column: "Setting" }] },
          { id: "r-folder", label: "Linux: the folder permissions behind both shares", cells: [{ id: "c-folder", column: "Setting" }] },
        ],
        options: [
          { id: "valid", label: "valid users = @hr" },
          { id: "hosts", label: "hosts allow = 192.168.10.0/24" },
          { id: "mode", label: "chgrp hr /srv/hr and chmod 2770 /srv/hr" },
          { id: "ro", label: "read only = yes" },
          { id: "o777", label: "chmod 777 /srv/hr" },
        ],
        answer: { "c-who": "valid", "c-where": "hosts", "c-folder": "mode" },
        explanation:
          "Lesson 5: valid users limits who, hosts allow limits from where, and the folder's own permissions apply to every request whatever the protocol. chmod 777 would undo the group restriction for both shares.",
      },
      {
        id: "client-and-proof",
        kind: "multi",
        lesson: 3,
        prompt: "Which steps finish the Linux side and prove the ticket is really done? Select every one.",
        options: [
          { id: "a", label: "Put nfs4 in /etc/fstab for /mnt/hr with rw,_netdev,nofail so a missing server cannot hang the boot." },
          { id: "b", label: "Mount it from reports01 with mount -t nfs4 files01:/srv/hr /mnt/hr and check it with df -h /mnt/hr." },
          { id: "c", label: "Open a file from a Windows laptop at \\\\files01\\hr as an hr member and as someone outside hr, and see the second one refused." },
          { id: "d", label: "Test only from files01 itself, because that is where the files are." },
          { id: "e", label: "Check the NFS port is open to the office subnet only, and the Samba port likewise, rather than to everyone." },
        ],
        answer: ["a", "b", "c", "e"],
        explanation:
          "Lessons 3 and 5: mount by hand first, then make it permanent with _netdev and nofail, and prove the result from real clients on the right network, including a refused user. Testing from the server itself proves nothing about the network or the firewall.",
      },
    ],
  },
  {
    path: "linux-administration",
    module: "authentication-pam-and-password-policy",
    slug: "enforce-a-password-and-lockout-policy",
    ticket: {
      id: "CHG-3038",
      title: "Enforce a Password and Lockout Policy",
      priority: "Normal",
      from: "Rosa Delgado, Security Analyst",
      request:
        "The audit found weak password rules on app01 (Ubuntu). Require 12-character passwords, expire passwords after 90 days and lock an account after five failed attempts. Do not lock out the admins while doing it.",
      requirements: [
        "Use the evidence on this page: Rosa's requirement, the current settings and the PAM extract.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "req",
        title: "Rosa's requirement",
        kind: "email",
        body:
          "Subject: CHG-3038 audit finding\n\nHi,\nThe policy is: at least 12 characters with at least one digit, passwords expire after 90 days, five failed logins within 15 minutes lock the account for 15 minutes. It applies to every human account, which starts at UID 1000. Service accounts are excluded. Please test on a throwaway user, never on a real person's account.\nRosa",
      },
      {
        id: "now",
        title: "Current state (console)",
        kind: "log",
        body:
          "$ grep -E '^PASS_(MAX|MIN|WARN)' /etc/login.defs\nPASS_MAX_DAYS   99999\nPASS_MIN_DAYS   0\nPASS_WARN_AGE   7\n\n$ sudo chage -l alice\nMaximum number of days between password change\t\t: 99999\n\n$ echo 'Summer2024' | pwscore\nPassword quality check failed:\n The password is shorter than 12 characters",
      },
      {
        id: "pam",
        title: "Planned /etc/pam.d/common-auth (extract)",
        kind: "log",
        body:
          "auth    [success=1 default=ignore]      pam_unix.so nullok\nauth    requisite                       pam_deny.so\nauth    required                        pam_permit.so\n\n(the faillock lines are not in the file yet)",
      },
    ],
    parts: [
      {
        id: "safe",
        kind: "single",
        lesson: 1,
        prompt: "Before editing anything in /etc/pam.d, what should you do?",
        options: [
          { id: "a", label: "Open a second root session and leave it open, back up the file, make one change and test with a new login." },
          { id: "b", label: "Edit the file from your only session, then log out to test it." },
          { id: "c", label: "Restart the server first so the change is fresh." },
          { id: "d", label: "Edit /etc/pam.d/common-password without a backup, since PAM is forgiving." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: a mistake in PAM can lock out every user including you. A spare root session, a backup and a test through a new login are the safeguards.",
      },
      {
        id: "quality",
        kind: "table",
        lesson: 2,
        prompt: "Pick the pwquality setting that meets each requirement.",
        columns: ["Setting"],
        rows: [
          { id: "r-len", label: "At least 12 characters", cells: [{ id: "c-len", column: "Setting" }] },
          { id: "r-dig", label: "At least one digit", cells: [{ id: "c-dig", column: "Setting" }] },
          { id: "r-root", label: "Apply the rules to root as well", cells: [{ id: "c-root", column: "Setting" }] },
        ],
        options: [
          { id: "minlen", label: "minlen = 12" },
          { id: "dcredit", label: "dcredit = -1" },
          { id: "enforce", label: "enforce_for_root" },
          { id: "difok", label: "difok = 12" },
          { id: "retry", label: "retry = 12" },
        ],
        answer: { "c-len": "minlen", "c-dig": "dcredit", "c-root": "enforce" },
        explanation:
          "Lesson 2: minlen sets the length, a negative dcredit requires digits, and enforce_for_root applies the rules to root, which otherwise only sees a warning. Test the policy with pwscore first.",
      },
      {
        id: "age",
        kind: "multi",
        lesson: 2,
        prompt:
          "Alice and the other existing users must expire after 90 days. Which actions are correct? Choose all that apply.",
        options: [
          { id: "a", label: "Set PASS_MAX_DAYS 90 in /etc/login.defs for accounts created from now on." },
          { id: "b", label: "Run sudo chage -M 90 on each existing human account (UID 1000 and up)." },
          { id: "c", label: "Rely on login.defs alone, because it updates existing accounts." },
          { id: "d", label: "Run chage -M 90 on service accounts too, whatever they run." },
        ],
        answer: ["a", "b"],
        explanation:
          "Lesson 2: login.defs only sets defaults for new accounts, so existing ones need chage. Service accounts with hard-coded passwords can break when they expire, so read the list and exclude them.",
      },
      {
        id: "order",
        kind: "order",
        lesson: 3,
        prompt:
          "Put the faillock lines in the order they must appear in the auth stack.",
        items: [
          { id: "fail", label: "auth [default=die] pam_faillock.so authfail" },
          { id: "unix", label: "auth [success=1 default=ignore] pam_unix.so nullok" },
          { id: "pre", label: "auth required pam_faillock.so preauth" },
        ],
        answer: ["pre", "unix", "fail"],
        explanation:
          "Lesson 3: preauth runs before the password check so the lock is checked first, pam_unix checks the password, and authfail runs after it to record the failure.",
      },
      {
        id: "lock",
        kind: "table",
        lesson: 3,
        prompt: "Pick the faillock.conf setting for each part of the policy.",
        columns: ["Setting"],
        rows: [
          { id: "r-deny", label: "Five failures lock the account", cells: [{ id: "c-deny", column: "Setting" }] },
          { id: "r-win", label: "Failures counted within 15 minutes", cells: [{ id: "c-win", column: "Setting" }] },
          { id: "r-unlock", label: "Lock lasts 15 minutes", cells: [{ id: "c-unlock", column: "Setting" }] },
        ],
        options: [
          { id: "deny", label: "deny = 5" },
          { id: "fi", label: "fail_interval = 900" },
          { id: "ut", label: "unlock_time = 900" },
          { id: "ut0", label: "unlock_time = 0" },
          { id: "deny15", label: "deny = 15" },
        ],
        answer: { "c-deny": "deny", "c-win": "fi", "c-unlock": "ut" },
        explanation:
          "Lesson 3: deny is the number of failures, fail_interval the counting window in seconds and unlock_time the lock length in seconds. unlock_time = 0 would lock until an administrator resets the account.",
      },
      {
        id: "test",
        kind: "single",
        lesson: 5,
        prompt:
          "A throwaway user has failed five times from a second terminal. How do you confirm the policy worked and then unlock them?",
        options: [
          { id: "a", label: "Check sudo faillock --user testuser and the Failed password lines in /var/log/auth.log, then run sudo faillock --user testuser --reset." },
          { id: "b", label: "Read /var/log/secure on Ubuntu, then reboot to clear the lock." },
          { id: "c", label: "Lock a real user's account to be certain, then reset it." },
          { id: "d", label: "Delete /etc/pam.d/common-auth to remove the lock." },
        ],
        answer: "a",
        explanation:
          "Lessons 3 and 5: faillock shows the counter and --reset clears it, and Ubuntu records authentication events in /var/log/auth.log (RHEL uses /var/log/secure). Test on a throwaway account only.",
      },
    ],
  },
  {
    path: "linux-administration",
    module: "auditing-and-intrusion-prevention",
    slug: "detect-changes-to-sensitive-files",
    ticket: {
      id: "REQ-3039",
      title: "Detect Changes to Sensitive Files",
      priority: "High",
      from: "Rosa Delgado, Security Analyst",
      request:
        "Record every change to /etc/passwd and /etc/sudoers, and ban addresses with repeated failed SSH logins. Show a sample event so I can see it works.",
      requirements: [
        "Use the evidence on this page: Rosa's note, the rules file, the fail2ban settings and the log excerpts.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Rosa's note",
        kind: "email",
        body:
          "Subject: REQ-3039 audit and bans\n\nHi,\nThe server is Ubuntu 24.04 (web01). Our management network is 192.0.2.0/24 and it logs SSH to the journal. I want a record of who changes /etc/passwd and the sudoers files, a label that makes the events easy to find, and repeated SSH password failures banned for an hour. Keep the rules across reboots, and do not lock us out.\nRosa",
      },
      {
        id: "rules",
        title: "What was tried first",
        kind: "log",
        body:
          "$ sudo auditctl -w /etc/passwd -p wa\n$ sudo auditctl -w /etc/sudoers -p wa\n$ sudo auditctl -l\n-w /etc/passwd -p wa\n-w /etc/sudoers -p wa\n\n(after a reboot)\n$ sudo auditctl -l\nNo rules",
      },
      {
        id: "event",
        title: "Sample ausearch output (raw, abridged)",
        kind: "log",
        body:
          "$ sudo useradd audittest\n$ sudo ausearch -k identity -ts recent\ntype=SYSCALL msg=audit(1766200000.101:412): arch=c000003e syscall=257 success=yes exit=5 auid=1001 uid=0 comm=\"useradd\" exe=\"/usr/sbin/useradd\" key=\"identity\"\ntype=PATH msg=audit(1766200000.101:412): item=0 name=\"/etc/passwd\" nametype=NORMAL\n\nauid=1001 uid=0",
      },
      {
        id: "f2b",
        title: "/etc/fail2ban/jail.conf (edited) and status",
        kind: "log",
        body:
          "[sshd]\nenabled  = true\nmaxretry = 3\nbantime  = 1h\n\n$ sudo fail2ban-client status sshd\nStatus for the jail: sshd\n|- Filter\n|  |- Currently failed: 0\n|  |- Total failed:     0\n`- Actions\n   |- Currently banned: 0\n\nMeanwhile: journalctl -u ssh shows 40 'Failed password' lines since morning.",
      },
    ],
    parts: [
      {
        id: "persist",
        kind: "single",
        lesson: 2,
        prompt: "Why did the watches disappear after the reboot, and what is the fix?",
        options: [
          { id: "a", label: "They were added only with auditctl. Put them in a .rules file under /etc/audit/rules.d/, run augenrules --load and check with auditctl -l." },
          { id: "b", label: "auditd deletes watch rules when the log rotates. Increase max_log_file." },
          { id: "c", label: "Watches only work on directories, so use /etc instead." },
          { id: "d", label: "They need -e 2 to survive a reboot." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: a rule added only with auditctl is lost at reboot. Rules kept under /etc/audit/rules.d/ are merged and loaded by augenrules --load. -e 2 only locks the configuration; it does not save rules.",
      },
      {
        id: "rule-lines",
        kind: "multi",
        lesson: 2,
        prompt: "Which lines belong in /etc/audit/rules.d/50-identity.rules to meet Rosa's request? Select every one.",
        options: [
          { id: "a", label: "-w /etc/passwd -p wa -k identity" },
          { id: "b", label: "-w /etc/sudoers -p wa -k sudoers" },
          { id: "c", label: "-w /etc/sudoers.d/ -p wa -k sudoers" },
          { id: "d", label: "-w / -p rwxa -k everything" },
          { id: "e", label: "-w /etc/passwd -p r" },
        ],
        answer: ["a", "b", "c"],
        explanation:
          "Lessons 1 and 2: watch writes and attribute changes (wa) on the identity file and on sudoers, include the sudoers.d directory, and give each rule a key. Watching the whole filesystem for every access is noise that fills the disk, and a rule with no key is hard to find.",
      },
      {
        id: "who",
        kind: "single",
        lesson: 1,
        prompt: "In the sample event, uid=0 and auid=1001. Who made the change?",
        options: [
          { id: "a", label: "The login identity with auid 1001, who then used sudo. auid stays the original login, so uid=0 only shows the privilege used." },
          { id: "b", label: "root, because uid=0 is the user who ran useradd." },
          { id: "c", label: "Nobody can tell, because sudo hides the user." },
          { id: "d", label: "The useradd package, because comm=\"useradd\"." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: the audit user id keeps the original login through su and sudo. That is why audit records identify a person where a shell history or the effective uid cannot.",
      },
      {
        id: "search",
        kind: "table",
        lesson: 2,
        prompt: "Match each job to the command that does it.",
        columns: ["Command"],
        rows: [
          { id: "r-key", label: "Show events with the key identity since a short time ago, with names instead of numbers", cells: [{ id: "c-key", column: "Command" }] },
          { id: "r-list", label: "List the rules now loaded in the kernel", cells: [{ id: "c-list", column: "Command" }] },
          { id: "r-fail", label: "Summarise failed events", cells: [{ id: "c-fail", column: "Command" }] },
        ],
        options: [
          { id: "ausearch", label: "sudo ausearch -k identity -ts recent -i" },
          { id: "auditctl", label: "sudo auditctl -l" },
          { id: "aureport", label: "sudo aureport --failed" },
        ],
        answer: { "c-key": "ausearch", "c-list": "auditctl", "c-fail": "aureport" },
        explanation:
          "Lesson 2: ausearch finds events (-k for the key, -ts for the time, -i for names), auditctl -l lists what is loaded, and aureport summarises.",
      },
      {
        id: "f2b-fault",
        kind: "multi",
        lesson: 3,
        prompt: "The jail shows 0 failures although the journal has 40 failed logins. What must change? Select every one.",
        options: [
          { id: "a", label: "Move the settings out of jail.conf into /etc/fail2ban/jail.d/sshd.local (or jail.local) so an upgrade does not replace them." },
          { id: "b", label: "Add backend = systemd, because the server logs SSH to the journal." },
          { id: "c", label: "Add ignoreip = 127.0.0.1/8 192.0.2.0/24 so the management network is never banned." },
          { id: "d", label: "Set maxretry = 1 so every failure bans at once." },
          { id: "e", label: "Run fail2ban-client set sshd unbanip on every address." },
        ],
        answer: ["a", "b", "c"],
        explanation:
          "Lesson 3: put settings in jail.local or jail.d, use the systemd backend when logs are in the journal so the jail can see failures, and list the management network in ignoreip so a typo cannot lock the team out. maxretry = 1 would ban honest typing mistakes.",
      },
      {
        id: "aide-next",
        kind: "order",
        lesson: 4,
        prompt: "Rosa also asks for file integrity checking with AIDE. Put the steps in the right order.",
        items: [
          { id: "daily", label: "Schedule a daily check and mail the report to administrators" },
          { id: "copy", label: "Copy the database (and configuration) to read-only or remote storage" },
          { id: "init", label: "Initialise the database while the server is in a known good state" },
          { id: "excl", label: "Exclude noisy paths such as /var/log and /tmp in the configuration" },
          { id: "review", label: "Review a check after planned changes, then update the database" },
        ],
        answer: ["excl", "init", "copy", "daily", "review"],
        explanation:
          "Lesson 4: set exclusions first so reports are readable, build the baseline while the system is known good, keep a copy an intruder with root cannot edit, check on a schedule, and update the database only after reading the report, never to approve changes unseen.",
      },
    ],
  },
  {
    path: "linux-administration",
    module: "patching-and-fleet-management-at-scale",
    slug: "roll-a-kernel-security-patch-to-200-servers",
    ticket: {
      id: "CHG-3045",
      title: "Roll a Kernel Security Patch to 200 Servers",
      priority: "High",
      from: "Rosa Delgado, Security Analyst",
      request:
        "A high-severity kernel vulnerability is being exploited. Plan how the fix reaches our 200 servers safely, then work out from the compliance report which machines are still exposed.",
      requirements: [
        "Use the evidence on this page: Rosa's note, the fleet layout, the vendor advisory excerpt and the compliance report.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Rosa's note",
        kind: "email",
        body:
          "Subject: CHG-3045 urgent kernel fix\n\nHi,\nThe advisory says the flaw is being used in the wild. Policy: critical security updates within 7 days. Our servers pull packages from the internal mirror, which was last synced yesterday. We have a Livepatch/kpatch subscription. The fleet is listed in the next item. I want it fixed fast, but not at the price of an outage.\nRosa",
      },
      {
        id: "fleet",
        title: "Fleet layout (Ansible inventory groups)",
        kind: "table",
        body:
          "lab01-lab03        3 servers   test lab, run no real workload\ncanary            4 servers   2 web, 1 app, 1 db: low-risk but representative of production\nwave2            36 servers   web and app tiers\nwave3           140 servers   web and app tiers, in pairs behind load balancers\ncritical         17 servers   payroll and billing database pairs\n\nA tested rollback exists: the previous kernel stays installed and selectable at boot, and the mirror keeps the previous snapshot.",
      },
      {
        id: "advisory",
        title: "Vendor advisory (excerpt)",
        kind: "note",
        body:
          "A fixed kernel package is available. A live patch for the running kernel is available for the supported kernel versions and fixes this issue. Systems should install the updated kernel and reboot at the next opportunity.",
      },
      {
        id: "report",
        title: "Compliance report after wave 3 (excerpt)",
        kind: "table",
        body:
          "host        running kernel     installed kernel   pending security   last patched\nweb14       5.14.0-570.12.1    5.14.0-570.12.1    0                  2026-12-17\nweb22       5.14.0-503.40.1    5.14.0-570.12.1    0                  2026-12-17\napp09       5.14.0-503.40.1    5.14.0-503.40.1    3                  2026-11-02\ndb07        (no data: unreachable since 2026-12-10)\nlb02        5.14.0-570.12.1    5.14.0-570.12.1    0                  2026-12-17",
      },
    ],
    parts: [
      {
        id: "waves",
        kind: "order",
        lesson: 1,
        prompt: "Put the rollout in the order that limits the damage of a bad update.",
        items: [
          { id: "critical", label: "Patch the 17 critical database servers, one node of each pair at a time" },
          { id: "wave3", label: "Patch the 140 servers in wave 3, in batches, after wave 2's health check passes" },
          { id: "canary", label: "Patch the 4 canary servers and watch them against an agreed health check" },
          { id: "wave2", label: "Patch the 36 servers in wave 2 once the canaries pass" },
        ],
        answer: ["canary", "wave2", "wave3", "critical"],
        explanation:
          "Lesson 1: start with a small representative canary group, move on only when a health check passes, and leave production-critical systems for last. An urgent patch shortens the time between waves; it does not remove the waves.",
      },
      {
        id: "canaries",
        kind: "single",
        lesson: 1,
        prompt: "Which group makes the better canary, and why?",
        options: [
          { id: "a", label: "The 4 canary servers: low risk, but they run the real web, app and database workloads." },
          { id: "b", label: "The 3 lab servers: nothing can break there, so the result is the safest to rely on." },
          { id: "c", label: "The 17 critical servers: they matter most, so test there first." },
          { id: "d", label: "Any 4 servers chosen at random each time." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: a canary must be representative. Lab servers that run none of the real workload prove little, and critical servers are the last place to find a problem.",
      },
      {
        id: "pairs",
        kind: "single",
        lesson: 1,
        prompt: "Wave 3 servers sit in pairs behind load balancers. How should the playbook run?",
        options: [
          { id: "a", label: "In batches (for example serial: 5) so that no pair loses both nodes in the same step." },
          { id: "b", label: "On all 140 at once to finish within the window." },
          { id: "c", label: "With the mirror switched off so servers take the update from the internet." },
          { id: "d", label: "On a timer, moving on after one hour whatever the health check shows." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: patch redundant services one node at a time, limit how many machines change together, and move on only when a health check passes, not on a timer.",
      },
      {
        id: "mirror-live",
        kind: "table",
        lesson: 3,
        prompt: "For each statement about the fix, choose whether it is true of the package update, the live patch, or both.",
        columns: ["Applies to"],
        rows: [
          { id: "r-run", label: "Fixes the flaw in the running kernel without a reboot", cells: [{ id: "c-run", column: "Applies to" }] },
          { id: "r-reboot", label: "Still needs a reboot to be the running kernel", cells: [{ id: "c-reboot", column: "Applies to" }] },
          { id: "r-fleet", label: "Should be recorded in the compliance report as installed and running", cells: [{ id: "c-fleet", column: "Applies to" }] },
        ],
        options: [
          { id: "live", label: "Live patch" },
          { id: "pkg", label: "Package update" },
          { id: "both", label: "Both" },
        ],
        answer: { "c-run": "live", "c-reboot": "pkg", "c-fleet": "both" },
        explanation:
          "Lesson 3: a live patch fixes the running kernel until you can reboot, while the installed package is the lasting fix and only becomes the running kernel at the next reboot. The report must show which of the two is actually in effect on each host.",
      },
      {
        id: "report-read",
        kind: "table",
        lesson: 5,
        prompt: "Read the compliance report. Decide the status of each host.",
        columns: ["Status"],
        rows: [
          { id: "r-web14", label: "web14", cells: [{ id: "c-web14", column: "Status" }] },
          { id: "r-web22", label: "web22", cells: [{ id: "c-web22", column: "Status" }] },
          { id: "r-app09", label: "app09", cells: [{ id: "c-app09", column: "Status" }] },
          { id: "r-db07", label: "db07", cells: [{ id: "c-db07", column: "Status" }] },
        ],
        options: [
          { id: "ok", label: "Compliant" },
          { id: "reboot", label: "Package installed, running kernel still old: needs a reboot" },
          { id: "behind", label: "Behind: updates pending" },
          { id: "straggler", label: "Straggler: cannot tell, needs an owner and a date" },
        ],
        answer: { "c-web14": "ok", "c-web22": "reboot", "c-app09": "behind", "c-db07": "straggler" },
        explanation:
          "Lessons 3 and 5: the installed kernel and the running kernel differ until a reboot, so web22 is not yet fixed. app09 has pending security updates. A host with no data must not be dropped from the numbers; it is a straggler that needs a reason, an owner and a date.",
      },
      {
        id: "report-actions",
        kind: "multi",
        lesson: 5,
        prompt: "What should the report to Rosa include? Select every one.",
        options: [
          { id: "a", label: "Compliance counted from machine state (running kernel and pending updates), not from \"the patch job succeeded\"." },
          { id: "b", label: "db07 listed as a straggler with an owner and a date, not dropped from the percentage." },
          { id: "c", label: "Any exception written down, approved and given an expiry date." },
          { id: "d", label: "A statement that live patching means no reboots are needed any more." },
          { id: "e", label: "A note that the mirror makes gpgcheck unnecessary, so it can be turned off." },
        ],
        answer: ["a", "b", "c"],
        explanation:
          "Lesson 5: report real machine state, keep unreachable hosts in the numbers with an owner, and give every exception an end date. Lesson 3 says live patches buy time but do not replace reboots, and lesson 2 says clients keep verifying package signatures even with a local mirror.",
      },
    ],
  },
  {
    path: "linux-administration",
    module: "compliance-and-hardening-benchmarks",
    slug: "scan-a-server-and-fix-the-top-findings",
    ticket: {
      id: "REQ-3042",
      title: "Scan a Server and Fix the Top Findings",
      priority: "Normal",
      from: "Rosa Delgado, Security Analyst",
      request:
        "An audit needs a scan and a remediation plan. Scan web02 against a benchmark and fix the five highest-risk findings, with a before and after record.",
      requirements: [
        "Use the evidence on this page: Rosa's note, the first scan results and the planned changes.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Rosa's note",
        kind: "email",
        body:
          "Subject: REQ-3042 web02 audit\n\nHi,\nweb02 is a public web server running Ubuntu 24.04. The auditor expects a stated baseline, a before and after score, and a plan for what we do not fix. Management reads the summary only. Do not break the shop: it is open all day, and SSH is the only way in.\nRosa",
      },
      {
        id: "scan",
        title: "Lynis findings on web02 (excerpt, illustrative)",
        kind: "table",
        body:
          "Hardening index: 61 / 100 (2026-12-14)\n\nID          Finding                         Exposure   Effort\nSSH-7412    Root login over SSH allowed     Internet   5 min\nAUTH-9328   Default umask too open          Local      5 min\nFIRE-4513   Unused port 8080 listening      LAN        10 min\nAUTH-9286   Password ageing not set         Local      10 min\nFILE-6310   /tmp not a separate partition   Local      2 hrs, reboot\nKRNL-6000   Sysctl hardening values         Local      30 min\nTOOL-5002   Automation tool not found       Local      n/a\n\nNote: SSH-7412 and FIRE-4513 are reachable from outside the server; the other findings need a local login.",
      },
      {
        id: "plan",
        title: "Draft plan from a colleague",
        kind: "note",
        body:
          "1. Run sudo oscap with automatic remediation straight on web02 and be done.\n2. Edit sshd_config over the only open SSH session and restart sshd.\n3. After the fixes, run Lynis again and report only the new score.\n4. Mark TOOL-5002 as accepted.",
      },
    ],
    parts: [
      {
        id: "baseline",
        kind: "single",
        lesson: 1,
        prompt: "Before any scan, what should be written down so every report refers to the same thing?",
        options: [
          { id: "a", label: "The target baseline, such as CIS Level 1 Server for Ubuntu 24.04, with the benchmark version used." },
          { id: "b", label: "Only the Lynis score the team hopes to reach, such as 100." },
          { id: "c", label: "The list of changes, decided before the scan." },
          { id: "d", label: "The name of any benchmark, since all benchmarks are interchangeable." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: choose the benchmark and profile in writing for the right distribution and release, and record the version used. Benchmarks are written per operating system version, and a score alone is not a baseline.",
      },
      {
        id: "scan-run",
        kind: "single",
        lesson: 2,
        prompt: "How do you take the \"before\" scan on web02 so it is complete and kept as evidence?",
        options: [
          { id: "a", label: "sudo lynis audit system | tee ~/lynis-before.txt, then copy /var/log/lynis-report.dat under a dated name." },
          { id: "b", label: "lynis audit system as a normal user, which gives the same result." },
          { id: "c", label: "Run the scan only after the fixes so there is one clean result." },
          { id: "d", label: "Take a screenshot of the score and delete the log files." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: run Lynis as root so it can read everything, keep the output, and copy the report under a dated name. Without a saved first report there is no \"before\" to compare.",
      },
      {
        id: "top-five",
        kind: "multi",
        lesson: 4,
        prompt: "Which five findings are the highest-risk to fix first (serious or exposed, and quick)? Select the five.",
        options: [
          { id: "a", label: "SSH-7412 Root login over SSH allowed" },
          { id: "b", label: "FIRE-4513 Unused port 8080 listening" },
          { id: "c", label: "AUTH-9328 Default umask too open" },
          { id: "d", label: "AUTH-9286 Password ageing not set" },
          { id: "e", label: "KRNL-6000 Sysctl hardening values" },
          { id: "f", label: "FILE-6310 /tmp not a separate partition" },
          { id: "g", label: "TOOL-5002 Automation tool not found" },
        ],
        answer: ["a", "b", "c", "d", "e"],
        explanation:
          "Lesson 4: rank by severity, exposure, effort and risk of change. The exposed and quick ones come first, plus the quick local fixes. FILE-6310 needs a reboot and re-partitioning, so it waits for a maintenance window, and TOOL-5002 is not a weakness on this server.",
      },
      {
        id: "plan-faults",
        kind: "table",
        lesson: 4,
        prompt: "Review the colleague's draft plan. Decide what each step needs.",
        columns: ["Verdict"],
        rows: [
          { id: "r-oscap", label: "1. Run oscap with automatic remediation straight on web02", cells: [{ id: "c-oscap", column: "Verdict" }] },
          { id: "r-sshd", label: "2. Edit sshd_config over the only SSH session and restart", cells: [{ id: "c-sshd", column: "Verdict" }] },
          { id: "r-score", label: "3. Report only the new score", cells: [{ id: "c-score", column: "Verdict" }] },
          { id: "r-accept", label: "4. Mark TOOL-5002 as accepted", cells: [{ id: "c-accept", column: "Verdict" }] },
        ],
        options: [
          { id: "review", label: "Unsafe: review the script, test on a copy or snapshot first" },
          { id: "session", label: "Unsafe: keep a second session open, test with sshd -t, then reload" },
          { id: "both", label: "Incomplete: show before and after, with the same tool and profile" },
          { id: "reason", label: "Incomplete: needs a reason, an owner and a review date" },
        ],
        answer: { "c-oscap": "review", "c-sshd": "session", "c-score": "both", "c-accept": "reason" },
        explanation:
          "Lessons 3 to 5: automatic remediation changes the system and must be reviewed and tested first. SSH changes risk a lockout, so keep a second session and check the syntax. A report needs the before as well as the after, and an accepted finding needs a reason, an owner and a review date.",
      },
      {
        id: "fix-order",
        kind: "order",
        lesson: 4,
        prompt: "Put the safe way to fix the SSH root login finding in order.",
        items: [
          { id: "reload", label: "Reload sshd, then confirm a new login still works" },
          { id: "snapshot", label: "Take a snapshot or backup and open a second SSH session" },
          { id: "check", label: "Check the current value with sudo sshd -T | grep -i permitrootlogin" },
          { id: "test", label: "Set PermitRootLogin no and test with sudo sshd -t" },
          { id: "record", label: "Record the change in the ticket and the automation, then verify with a re-scan" },
        ],
        answer: ["check", "snapshot", "test", "reload", "record"],
        explanation:
          "Lesson 4: confirm the finding by hand, take a snapshot and keep a second session, change one thing and check the syntax, reload and test, then make the fix repeatable and verified.",
      },
      {
        id: "report",
        kind: "multi",
        lesson: 5,
        prompt: "What belongs in the report to Rosa and the auditor? Select every one.",
        options: [
          { id: "a", label: "The server, baseline and version, tool, and the before and after scores with dates." },
          { id: "b", label: "The findings fixed with the ticket, and the open ones with a plan and date (FILE-6310 in a maintenance window)." },
          { id: "c", label: "The saved raw report files for both scans, with dates in their names." },
          { id: "d", label: "A statement that web02 is now CIS compliant because the Lynis score went up." },
          { id: "e", label: "A plan to re-scan on a schedule to catch drift." },
        ],
        answer: ["a", "b", "c", "e"],
        explanation:
          "Lesson 5: show before and after, keep the evidence, track open findings with owners and dates, and re-scan to catch drift. Lesson 2 warns that a Lynis score is not CIS compliance, and lesson 1 that compliance is not security.",
      },
    ],
  },
  {
    path: "linux-administration",
    module: "encryption-and-certificates",
    slug: "encrypt-a-data-volume-and-renew-a-certificate",
    ticket: {
      id: "REQ-3041",
      title: "Encrypt a Data Volume and Renew a Certificate",
      priority: "High",
      from: "Rosa Delgado, Security Analyst",
      request:
        "Encrypt the HR data volume and renew the web certificate before it expires Friday. Keep the key safe and verify the certificate dates.",
      requirements: [
        "Use the evidence on this page: Rosa's note, the disk layout and the certificate check on web01.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Rosa's note",
        kind: "email",
        body:
          "Subject: REQ-3041 HR volume and certificate\n\nHi,\nThe new 200 GB disk on hr01 is empty and will hold HR files. If the disk or a snapshot of it ever leaves our hands, the files must stay unreadable. Separately, the certificate for portal.example.com ends on Friday and the portal is on web01 behind nginx. Please do not put any passphrase in a ticket or a script.\nRosa",
      },
      {
        id: "lsblk",
        title: "Disks on hr01",
        kind: "log",
        body:
          "$ lsblk -o NAME,TYPE,FSTYPE,SIZE,MOUNTPOINTS\nNAME   TYPE FSTYPE SIZE MOUNTPOINTS\nvda    disk        40G\n├─vda1 part ext4     39G /\n└─vda2 part swap      1G [SWAP]\nvdb    disk       200G\n└─vdb1 part       200G",
      },
      {
        id: "cert",
        title: "Certificate check on web01",
        kind: "log",
        body:
          "$ openssl x509 -in /etc/ssl/certs/portal.crt -noout -subject -issuer -dates\nsubject=CN = portal.example.com\nissuer=CN = Example Issuing CA\nnotBefore=Dec 20 09:00:00 2025 GMT\nnotAfter=Dec 25 09:00:00 2026 GMT\n\n$ openssl x509 -in /etc/ssl/certs/portal.crt -noout -ext subjectAltName\nX509v3 Subject Alternative Name:\n    DNS:portal.example.com, DNS:www.portal.example.com",
      },
    ],
    parts: [
      {
        id: "problem",
        kind: "single",
        lesson: 1,
        prompt: "Which protection does Rosa's HR disk requirement call for?",
        options: [
          { id: "a", label: "Encryption at rest, because the risk is a copied or removed disk or snapshot." },
          { id: "b", label: "Encryption in transit only, because the data travels over the network." },
          { id: "c", label: "A hash of each file, because a hash hides the contents." },
          { id: "d", label: "Base64 encoding of each file." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: encryption at rest protects stored data if a disk or image is copied. A hash is a fingerprint, not encryption, and Base64 is an encoding that gives no secrecy.",
      },
      {
        id: "order",
        kind: "order",
        lesson: 2,
        prompt: "Put the steps in order to make the HR volume usable. Assume /dev/vdb1 is confirmed as the empty new partition.",
        items: [
          { id: "mount", label: "sudo mount /dev/mapper/hrdata /srv/hr" },
          { id: "mkfs", label: "sudo mkfs.ext4 /dev/mapper/hrdata" },
          { id: "format", label: "sudo cryptsetup luksFormat /dev/vdb1" },
          { id: "open", label: "sudo cryptsetup open /dev/vdb1 hrdata" },
        ],
        answer: ["format", "open", "mkfs", "mount"],
        explanation:
          "Lesson 2: luksFormat writes the LUKS header, open creates the decrypted mapping, the filesystem goes on the mapping and not on the raw device, and then you mount the mapping.",
      },
      {
        id: "safe",
        kind: "multi",
        lesson: 2,
        prompt: "Which actions keep the volume recoverable and the key safe? Choose all that apply.",
        options: [
          { id: "a", label: "Back up the LUKS header with luksHeaderBackup and store the copy away from hr01." },
          { id: "b", label: "Add a recovery passphrase in a second keyslot and keep it in the team's password manager." },
          { id: "c", label: "Write the passphrase in the ticket so the next admin can find it." },
          { id: "d", label: "Keep the only header backup on the encrypted volume itself." },
        ],
        answer: ["a", "b"],
        explanation:
          "Lessons 2 and 5: a damaged header with no copy loses the data for good, and a second keyslot is a recovery path. Passphrases belong in a vault, not a ticket, and a header copy on the volume it protects is no use when the volume will not open.",
      },
      {
        id: "boot",
        kind: "table",
        lesson: 2,
        prompt: "The volume must be available after a reboot. Pick what each file should contain.",
        columns: ["Content"],
        rows: [
          { id: "r-tab", label: "/etc/crypttab", cells: [{ id: "c-tab", column: "Content" }] },
          { id: "r-fstab", label: "/etc/fstab", cells: [{ id: "c-fstab", column: "Content" }] },
        ],
        options: [
          { id: "crypt", label: "hrdata  UUID=<uuid-of-/dev/vdb1>  none  luks" },
          { id: "fstab", label: "/dev/mapper/hrdata  /srv/hr  ext4  defaults  0  2" },
          { id: "raw", label: "/dev/vdb1  /srv/hr  ext4  defaults  0  2" },
          { id: "pass", label: "hrdata  /dev/vdb1  MyPassphrase  luks" },
        ],
        answer: { "c-tab": "crypt", "c-fstab": "fstab" },
        explanation:
          "Lesson 2: crypttab names the mapping and the LUKS device, with none so the passphrase is asked at the console, and fstab mounts the mapping like any other filesystem. Mounting the raw device would try to read ciphertext, and a passphrase in a world-readable file defeats the point.",
      },
      {
        id: "dates",
        kind: "single",
        lesson: 4,
        prompt:
          "Today is Sunday 20 December 2026. What does the check on web01 show about portal.crt?",
        options: [
          { id: "a", label: "It is valid now but its notAfter date, 25 December 2026, is days away, so it must be renewed and the SAN names kept." },
          { id: "b", label: "It has already expired, because notBefore is in the past." },
          { id: "c", label: "It is valid for another year, because it was issued in December 2025." },
          { id: "d", label: "It covers only portal.example.com, so the www name needs no entry in the renewal." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: the end date is notAfter, and clients refuse the certificate after it. The SAN list holds both names, so the new request must include both. A routine openssl x509 -checkend would have warned earlier.",
      },
      {
        id: "renew",
        kind: "order",
        lesson: 4,
        prompt: "Put the renewal in order. The same private key stays on web01 and only the certificate is replaced.",
        items: [
          { id: "reload", label: "sudo nginx -t && sudo systemctl reload nginx" },
          { id: "csr", label: "Create a CSR with openssl req, including both SAN names, and send it to the CA" },
          { id: "match", label: "Check the new certificate matches the key and verifies against the chain" },
          { id: "install", label: "Install the signed certificate and chain, with the key readable only by root" },
          { id: "check", label: "Confirm the live site now shows the new notAfter date with openssl s_client" },
        ],
        answer: ["csr", "match", "install", "reload", "check"],
        explanation:
          "Lessons 4 and 5: request with every name in the SAN, check the key match and chain before installing, test the nginx configuration and reload so the old certificate stops being served, then confirm what the live server presents.",
      },
    ],
  },
  {
    path: "linux-administration",
    module: "bash-scripting-basics",
    slug: "automate-a-server-health-check",
    ticket: {
      id: "REQ-3043",
      title: "Automate a Server Health Check",
      priority: "Normal",
      from: "Sam Okafor, Senior Sysadmin",
      request:
        "Turn our morning checklist into one script that prints disk, memory and uptime. It must be executable, readable, and return an exit code.",
      requirements: [
        "Use the evidence on this page: Sam's checklist, the first draft and the error from the first run.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "checklist",
        title: "Sam's morning checklist",
        kind: "note",
        body:
          "Every morning on each server:\n1. Run df -h / and note how full it is.\n2. Run free -m and note free memory.\n3. Run uptime -p.\n4. If / is more than 80% full, tell the team.\nPlan: one script, healthcheck.sh, with the mount point and limit as optional arguments, run by name as healthcheck.",
      },
      {
        id: "draft",
        title: "First draft",
        kind: "log",
        body:
          " #!/bin/bash\nmount = \"/\"\nlimit=80\nsite=Head Office\necho 'Report for $site'\nused=$(df --output=pcent $mount | tail -n 1 | tr -dc '0-9')\necho \"$mount is ${used}% full\"\nif [ \"$used\" -ge \"$limit\" ]; then\n    echo \"WARNING: over the limit\"\nfi\nexit 0",
      },
      {
        id: "run",
        title: "What happened on the first run",
        kind: "log",
        body:
          "$ healthcheck.sh\nbash: healthcheck.sh: command not found\n$ ./healthcheck.sh\nbash: ./healthcheck.sh: Permission denied\n$ bash healthcheck.sh\nhealthcheck.sh: line 2: mount: command not found",
      },
    ],
    parts: [
      {
        id: "start",
        kind: "single",
        lesson: 1,
        prompt:
          "The draft's first line starts with a space before #!/bin/bash. What is the problem, and what is the fix?",
        options: [
          { id: "a", label: "The shebang must be the very first characters of the file, so remove the space. Otherwise the line is just a comment." },
          { id: "b", label: "Nothing, the kernel ignores leading spaces before #!." },
          { id: "c", label: "The shebang should be #!/bin/sh so every Bash feature works." },
          { id: "d", label: "Add a blank line above it so it stands out." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: the kernel reads #! only at the start of the file. With anything before it the line is treated as a comment. #!/bin/sh would be wrong for Bash-only features.",
      },
      {
        id: "errors",
        kind: "table",
        lesson: 2,
        prompt: "Pick the corrected line for each fault in the draft.",
        columns: ["Corrected line"],
        rows: [
          { id: "r-assign", label: "mount = \"/\" (the error 'mount: command not found')", cells: [{ id: "c-assign", column: "Corrected line" }] },
          { id: "r-space", label: "site=Head Office (a value with a space)", cells: [{ id: "c-space", column: "Corrected line" }] },
          { id: "r-echo", label: "echo 'Report for $site' (prints the text $site)", cells: [{ id: "c-echo", column: "Corrected line" }] },
        ],
        options: [
          { id: "assign", label: "mount=\"/\"" },
          { id: "space", label: "site=\"Head Office\"" },
          { id: "echo", label: "echo \"Report for $site\"" },
          { id: "wrongsq", label: "echo 'Report for ${site}'" },
          { id: "wrongsp", label: "site = \"Head Office\"" },
        ],
        answer: { "c-assign": "assign", "c-space": "space", "c-echo": "echo" },
        explanation:
          "Lesson 2: no spaces around = in an assignment (otherwise the shell runs a command named mount), quote a value that contains a space, and use double quotes so the variable expands. Single quotes keep text literally, braces or not.",
      },
      {
        id: "args",
        kind: "single",
        lesson: 3,
        prompt:
          "Sam wants the mount point and limit as optional arguments, defaulting to / and 80. Which lines do that?",
        options: [
          { id: "a", label: "mount=\"${1:-/}\" and limit=\"${2:-80}\"" },
          { id: "b", label: "mount=$# and limit=$@" },
          { id: "c", label: "mount=\"$0\" and limit=\"$1\"" },
          { id: "d", label: "read mount and read limit, because cron can answer the prompts" },
        ],
        answer: "a",
        explanation:
          "Lesson 3: $1 and $2 are the first two arguments and ${n:-default} supplies a default when one is missing. $0 is the script name, and prompts would hang a script run without a person (Lesson 4).",
      },
      {
        id: "exitcode",
        kind: "multi",
        lesson: 3,
        prompt:
          "The draft always ends with exit 0 and prints its warning to normal output. Which changes fix this? Choose all that apply.",
        options: [
          { id: "a", label: "Print the warning with >&2 so it does not mix with normal output." },
          { id: "b", label: "Exit with a non-zero status, such as exit 1, when the disk is over the limit." },
          { id: "c", label: "Keep exit 0 at the end whatever happens, so monitoring never alarms." },
          { id: "d", label: "Save $? after a later command and use that to decide the result." },
        ],
        answer: ["a", "b"],
        explanation:
          "Lesson 3: errors go to standard error and a failing check must end with a non-zero status so ./healthcheck.sh || echo problem, cron and monitoring can see it. $? holds only the last command's status, so reading it later gives the wrong answer.",
      },
      {
        id: "byname",
        kind: "order",
        lesson: 5,
        prompt:
          "Put the steps in order so the whole team can run healthcheck by name.",
        items: [
          { id: "name", label: "Run healthcheck and confirm it works from any directory" },
          { id: "install", label: "sudo install -m 755 healthcheck.sh /usr/local/bin/healthcheck" },
          { id: "type", label: "Run type healthcheck to see how the shell finds it" },
          { id: "test", label: "Run ./healthcheck.sh and check the output and exit status" },
        ],
        answer: ["test", "install", "type", "name"],
        explanation:
          "Lesson 5: test it by path first, install it in /usr/local/bin with mode 755 (not writable by others), check how the name resolves with type, then run it by name. Never add . to PATH to make it work.",
      },
      {
        id: "cron",
        kind: "single",
        lesson: 5,
        prompt:
          "Later, Sam runs the script from cron and sees command not found for a tool that works in a terminal. What should he do?",
        options: [
          { id: "a", label: "Use full paths or set PATH at the top of the script, and test with env -i /bin/bash ./healthcheck.sh." },
          { id: "b", label: "Add . to PATH so cron can find commands in any directory." },
          { id: "c", label: "Rename the script to test so the shell finds it first." },
          { id: "d", label: "Make cron run source ~/.bashrc and never check again." },
        ],
        answer: "a",
        explanation:
          "Lesson 5: cron starts programs with a very small environment, so set PATH explicitly or use full paths and reproduce it with env -i. Adding . to PATH is unsafe, and a script named test collides with the shell built-in.",
      },
    ],
  },
  {
    path: "linux-administration",
    module: "functions-and-robust-scripts",
    slug: "make-a-backup-script-safe-to-run-unattended",
    ticket: {
      id: "INC-3045",
      title: "Make a Backup Script Safe to Run Unattended",
      priority: "High",
      from: "Sam Okafor, Senior Sysadmin",
      request:
        "The nightly backup script sometimes fails and nobody notices. Make it report errors and clean up. It must fail loudly, log with timestamps and pass ShellCheck.",
      requirements: [
        "Use the evidence on this page: Sam's note, the current script and last night's cron mail.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Sam's note",
        kind: "email",
        body:
          "Subject: INC-3045 silent backup failures\n\nHi,\nOn Tuesday the backup disk was full and the script still said it succeeded. Last week a run was killed and left a huge temporary directory in /tmp. I want one fix for each lesson: functions for the repeated bits, strict mode, a cleanup, options for the destination, and a clean ShellCheck run.\nSam",
      },
      {
        id: "script",
        title: "Current backup.sh",
        kind: "log",
        body:
          "#!/bin/bash\ndest=/backups\nworkdir=/tmp/backup-work\nmkdir $workdir\nmysqldump hrdb | gzip > $workdir/hrdb.sql.gz\ntar -czf $dest/hr-$(date +%F).tar.gz $workdir\nrm -rf $workdir/\necho \"backup done\"",
      },
      {
        id: "mail",
        title: "Cron mail from last night",
        kind: "log",
        body:
          "mysqldump: Got error: 1045: Access denied for user 'backup'@'localhost'\ntar: Removing leading `/' from member names\nbackup done\n\n$ echo $?\n0",
      },
    ],
    parts: [
      {
        id: "pipefail",
        kind: "single",
        lesson: 2,
        prompt:
          "mysqldump failed, yet the script printed backup done and exited 0. Which line of strict mode would have caught the pipeline failure?",
        options: [
          { id: "a", label: "set -o pipefail, so the pipeline fails when mysqldump fails and not only when gzip does." },
          { id: "b", label: "set -x, because tracing stops the script on errors." },
          { id: "c", label: "bash -n backup.sh, because it runs the script safely." },
          { id: "d", label: "Nothing can catch it, because gzip succeeded." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: without pipefail a pipeline reports the status of its last command only. set -euo pipefail makes a failure anywhere in it stop the script. set -x only prints commands and bash -n only checks syntax.",
      },
      {
        id: "strict",
        kind: "multi",
        lesson: 2,
        prompt:
          "Which statements about set -euo pipefail are true? Choose all that apply.",
        options: [
          { id: "a", label: "set -u makes a typo such as $BAKCUP_DIR an error instead of an empty string." },
          { id: "b", label: "set -e ignores a failure inside an if condition or in a command before && or ||." },
          { id: "c", label: "set -e catches every kind of error, so no other error handling is needed." },
          { id: "d", label: "With set -u, a script run with no arguments is safe to use $1 without a default." },
        ],
        answer: ["a", "b"],
        explanation:
          "Lesson 2: nounset catches typos and empty variables, and errexit has exceptions for conditions and && or || lists, so it is a safety net and not the only handling. $1 needs a default such as ${1:-} or ${1:?usage}.",
      },
      {
        id: "log",
        kind: "table",
        lesson: 1,
        prompt: "Pick the best helper for each need, so the script logs with timestamps and fails loudly.",
        columns: ["Helper"],
        rows: [
          { id: "r-log", label: "Print a message with the date and time", cells: [{ id: "c-log", column: "Helper" }] },
          { id: "r-die", label: "Print an error to standard error and stop the whole script with a failure", cells: [{ id: "c-die", column: "Helper" }] },
          { id: "r-sub", label: "Hand back a timestamp for another command to use", cells: [{ id: "c-sub", column: "Helper" }] },
        ],
        options: [
          { id: "log", label: "log() { echo \"$(date '+%F %T') $*\"; }" },
          { id: "die", label: "die() { log \"ERROR: $*\" >&2; exit 1; }" },
          { id: "ts", label: "timestamp() { date '+%Y-%m-%d %H:%M:%S'; }  used as $(timestamp)" },
          { id: "ret", label: "die() { return \"ERROR\"; }" },
          { id: "quiet", label: "log() { local x=\"$*\"; }" },
        ],
        answer: { "c-log": "log", "c-die": "die", "c-sub": "ts" },
        explanation:
          "Lesson 1: a function returns a status and not text, so text comes out by printing it and capturing it with command substitution. die uses exit because it must end the script, and its message goes to standard error.",
      },
      {
        id: "cleanup",
        kind: "order",
        lesson: 3,
        prompt:
          "Put the lines in order so the temporary directory is always removed, even when the script fails.",
        items: [
          { id: "trap", label: "trap cleanup EXIT" },
          { id: "func", label: "cleanup() { rm -rf -- \"$workdir\"; }" },
          { id: "work", label: "Do the dump and the tar" },
          { id: "mk", label: "workdir=$(mktemp -d)" },
        ],
        answer: ["mk", "func", "trap", "work"],
        explanation:
          "Lesson 3: create the resource with mktemp, define the cleanup, set the EXIT trap right away, and only then start the risky work, so an early failure still cleans up. A fixed name such as /tmp/backup-work can clash with another run.",
      },
      {
        id: "options",
        kind: "single",
        lesson: 4,
        prompt:
          "Sam wants -d to choose the destination and -v for verbose output. Which getopts setup is right?",
        options: [
          { id: "a", label: "while getopts \":vd:h\" opt; do ... done, then dest=\"$OPTARG\" in the d) case and shift $((OPTIND - 1))." },
          { id: "b", label: "while getopts \":vdh:\" opt; do ... done, because the colon goes after the last letter." },
          { id: "c", label: "getopts \"vd\" opt once, because it reads every option in a single call." },
          { id: "d", label: "getopts with --destination, because it reads long options." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: a colon after a letter (d:) means it takes a value, placed in OPTARG, getopts is called in a while loop, and shift $((OPTIND - 1)) leaves the remaining arguments. getopts reads short options only.",
      },
      {
        id: "lint",
        kind: "multi",
        lesson: 5,
        prompt:
          "ShellCheck flags SC2086 on mkdir $workdir and rm -rf $workdir/. Which actions are right? Choose all that apply.",
        options: [
          { id: "a", label: "Quote the expansions, and use \"${workdir:?}\" so the script stops if the variable is empty." },
          { id: "b", label: "Run bash -n and shellcheck again after the edit, and test with real data." },
          { id: "c", label: "Add a disable comment for SC2086 at the top of the file to clear the output." },
          { id: "d", label: "Treat a clean ShellCheck result as proof that the backup is correct." },
        ],
        answer: ["a", "b"],
        explanation:
          "Lesson 5: SC2086 is behind real incidents, so fix it by quoting (the :? form also guards an empty value), and re-run the checks after editing. Bulk disables hide problems, and ShellCheck cannot see runtime behaviour such as the dump failing.",
      },
    ],
  },
  {
    path: "linux-administration",
    module: "conditionals-and-loops",
    slug: "bulk-create-accounts-from-a-list",
    ticket: {
      id: "REQ-3044",
      title: "Bulk Create Accounts From a List",
      priority: "Normal",
      from: "Hana Cho, HR Coordinator",
      request:
        "HR sends a list of new starters. Create the twenty user accounts from the text file, skip any that already exist, and print a summary so I know what happened.",
      requirements: [
        "Read one name per line",
        "Skip existing users",
        "Print a summary",
        "Use the evidence on this page: Hana's note, the draft script and its test run. Complete all six parts; a part counts only when it is correct, and you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Hana's note",
        kind: "email",
        body:
          "Subject: Twenty new starters on Monday\n\nHi,\nUsers.txt has one username per line, twenty of them. A few already have accounts from last month's pilot, so please do not touch those. Some lines are blank and a few start with # because I left notes for myself. When you are done I need to know how many accounts you created and how many you skipped.\nThanks, Hana",
      },
      {
        id: "draft",
        title: "Draft script from the last admin",
        kind: "log",
        body:
          "#!/bin/bash\ncreated=0\nskipped=0\ncat users.txt | while read name\ndo\n    if grep -q \"^$name:\" /etc/passwd\n    then\n        skipped=$((skipped + 1))\n    else\n        useradd -m \"$name\"\n        created=$((created + 1))\n    fi\ndone\necho \"created=$created skipped=$skipped\"",
      },
      {
        id: "testrun",
        title: "Test run on the staging server",
        kind: "log",
        body:
          "$ sudo ./bulk-users.sh\nuseradd: invalid user name '#'\nuseradd: invalid user name ''\ncreated=0 skipped=0\n\n$ getent passwd | wc -l\n38\n(Before the run: 31 accounts. Seven were created, but the summary says 0 and 0.)",
      },
    ],
    parts: [
      {
        id: "tests",
        kind: "table",
        lesson: 1,
        prompt:
          "The new script will use several tests. Match each test to what it is true for.",
        columns: ["True when"],
        rows: [
          { id: "f", label: "[ -f \"$file\" ]", cells: [{ id: "f-cell", column: "True when" }] },
          { id: "z", label: "[ -z \"$name\" ]", cells: [{ id: "z-cell", column: "True when" }] },
          { id: "ge", label: "[ \"$count\" -ge 20 ]", cells: [{ id: "ge-cell", column: "True when" }] },
          { id: "grep", label: "grep -q \"^$name:\" /etc/passwd", cells: [{ id: "grep-cell", column: "True when" }] },
        ],
        options: [
          { id: "regular", label: "the path is a regular file" },
          { id: "empty", label: "the string is empty" },
          { id: "number", label: "the number is greater than or equal to 20" },
          { id: "matched", label: "grep finds a matching line and exits with status 0" },
          { id: "directory", label: "the path is a directory" },
        ],
        answer: { "f-cell": "regular", "z-cell": "empty", "ge-cell": "number", "grep-cell": "matched" },
        explanation:
          "Lesson 1: a condition is a command, and exit status 0 means true. -f tests for a regular file, -z for an empty string, -ge compares numbers, and grep -q prints nothing but returns 0 when it finds a match. -d is the directory test.",
      },
      {
        id: "exists",
        kind: "single",
        lesson: 2,
        prompt:
          "Hana wants existing users skipped. Which block correctly skips a name that is already in /etc/passwd and creates it otherwise?",
        options: [
          { id: "a", label: "if grep -q \"^$name:\" /etc/passwd; then echo \"skip $name\"; else useradd -m \"$name\"; fi" },
          { id: "b", label: "if grep -q \"^$name:\" /etc/passwd then echo \"skip $name\"; else useradd -m \"$name\"; fi" },
          { id: "c", label: "if [ \"$name\" -eq \"/etc/passwd\" ]; then echo \"skip $name\"; else useradd -m \"$name\"; fi" },
          { id: "d", label: "if [ -f \"$name\" ]; then echo \"skip $name\"; else useradd -m \"$name\"; fi" },
        ],
        answer: "a",
        explanation:
          "Lesson 2: any command can be the condition, so grep -q works directly in an if. Option b misses the semicolon before then and is a syntax error, option c uses a number test on text, and option d tests for a file called after the user.",
      },
      {
        id: "dryrun",
        kind: "multi",
        lesson: 3,
        prompt:
          "Before running the script against twenty real accounts, which practices are right? Select every one.",
        options: [
          { id: "a", label: "Put echo in front of useradd, read the output, then remove the echo." },
          { id: "b", label: "Loop over $(cat users.txt) so each line becomes one item." },
          { id: "c", label: "Quote the variable as \"$name\" whenever it is used." },
          { id: "d", label: "Write {1..$n} to repeat the loop as many times as there are users." },
          { id: "e", label: "Use continue to skip an item and go to the next one." },
        ],
        answer: ["a", "c", "e"],
        explanation:
          "Lesson 3: put echo before a command that changes things and read it first, quote variables, and use continue to skip an item. Looping over $(cat file) splits on every space, and a brace range does not expand a variable.",
      },
      {
        id: "subshell",
        kind: "single",
        lesson: 4,
        prompt:
          "The test run created seven accounts but printed created=0 skipped=0. Why, and what is the fix?",
        options: [
          { id: "a", label: "cat users.txt | while ... runs the loop in a subshell, so the counters change only there. Use done < users.txt instead of the pipe." },
          { id: "b", label: "The counters need to be declared with the keyword declare before the loop, or they stay at 0." },
          { id: "c", label: "$((created + 1)) only works in a for loop, so the script must use for name in $(cat users.txt)." },
          { id: "d", label: "useradd resets every shell variable when it runs, so the counters must be saved to a file." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: piping into a loop runs it in a subshell, and variable changes there do not reach the parent shell. Redirect the file into the loop with < users.txt after done, and the counters survive.",
      },
      {
        id: "loop",
        kind: "order",
        lesson: 4,
        prompt:
          "Put the steps of the corrected script in order, starting from the top of the file.",
        items: [
          { id: "summary", label: "After done, print created and skipped" },
          { id: "decide", label: "Skip a name that already exists; otherwise create it and count it" },
          { id: "counters", label: "Set created=0 and skipped=0 before the loop" },
          { id: "skip", label: "Use continue to ignore blank lines and lines starting with #" },
          { id: "loop", label: "Start while IFS= read -r name and feed it users.txt after done with <" },
        ],
        answer: ["counters", "loop", "skip", "decide", "summary"],
        explanation:
          "Lesson 4: set the counters first, read the file line by line, skip blanks and comments (the invalid user name errors in the test run came from those lines), decide for each name, and print the summary after the loop ends.",
      },
      {
        id: "percent",
        kind: "single",
        lesson: 5,
        prompt:
          "Three of the twenty names were skipped (skipped=3, total=20). Hana wants a whole-number percentage in the summary. Which line prints the right value?",
        options: [
          { id: "a", label: "echo \"$(( skipped * 100 / total ))% skipped\" prints 15% skipped" },
          { id: "b", label: "echo \"$(( skipped / total * 100 ))% skipped\" prints 15% skipped" },
          { id: "c", label: "echo \"$(( skipped / total ))% skipped\" prints 0.15% skipped" },
          { id: "d", label: "echo \"$(( skipped -eq total ))% skipped\" prints 15% skipped" },
        ],
        answer: "a",
        explanation:
          "Lesson 5: Bash arithmetic is integer only and discards the remainder, so 3 / 20 is 0 and multiplying afterwards still gives 0. Multiply first: 3 * 100 / 20 is 15. -eq is a test operator, not arithmetic.",
      },
    ],
  },
  {
    path: "linux-administration",
    module: "regular-expressions-sed-and-awk",
    slug: "summarise-log-data-for-management",
    ticket: {
      id: "REQ-3046",
      title: "Summarise Log Data for Management",
      priority: "Normal",
      from: "Jo Alvarez, Support Lead",
      request:
        "Management wants a table of application errors by hour for yesterday. Produce an errors-per-hour table from the application log that I can open in a spreadsheet.",
      requirements: [
        "Use awk",
        "Sort by hour",
        "Output as CSV",
        "Use the evidence on this page: Jo's note and the log sample. Complete all seven parts; a part counts only when it is correct, and you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Jo's note",
        kind: "email",
        body:
          "Subject: Errors by hour\n\nHi,\nThe director asked how many errors the payment app threw at each hour yesterday. The log is app.log on the app server. I just need a CSV with a header, one row per hour, in time order. I will paste it into the weekly report, so please check the numbers before you send it. We also want to attach a few lines of the log to the report, but customer email addresses must not appear in it.\nThanks, Jo",
      },
      {
        id: "sample",
        title: "Sample of app.log",
        kind: "log",
        body:
          "2026-12-16 13:58:41 INFO  order 8841 accepted\n2026-12-16 14:03:22 ERROR payment failed for amira.khan@example.com\n2026-12-16 14:09:10 INFO  cleared ERROR flag on queue 4\n2026-12-16 14:47:55 ERROR timeout calling card gateway\n2026-12-16 15:01:03 ERROR payment failed for l.ortiz@example.com\n2026-12-16 15:20:36 WARN  slow response 2.4s",
      },
    ],
    parts: [
      {
        id: "regex",
        kind: "table",
        lesson: 1,
        prompt:
          "Match each regular expression piece to what it matches.",
        columns: ["Matches"],
        rows: [
          { id: "caret", label: "^", cells: [{ id: "caret-cell", column: "Matches" }] },
          { id: "dollar", label: "$", cells: [{ id: "dollar-cell", column: "Matches" }] },
          { id: "dot", label: ".", cells: [{ id: "dot-cell", column: "Matches" }] },
          { id: "escdot", label: "\\.", cells: [{ id: "escdot-cell", column: "Matches" }] },
          { id: "digit", label: "[0-9]", cells: [{ id: "digit-cell", column: "Matches" }] },
        ],
        options: [
          { id: "start", label: "the start of a line" },
          { id: "end", label: "the end of a line" },
          { id: "any", label: "any single character" },
          { id: "literal", label: "a real dot" },
          { id: "onedigit", label: "one digit" },
          { id: "many", label: "zero or more of the previous item" },
        ],
        answer: { "caret-cell": "start", "dollar-cell": "end", "dot-cell": "any", "escdot-cell": "literal", "digit-cell": "onedigit" },
        explanation:
          "Lesson 1: ^ and $ anchor to the start and end of a line, an unescaped . matches any single character, \\. matches a real dot, and [0-9] is a bracket expression for one digit. * is the one that means zero or more.",
      },
      {
        id: "select",
        kind: "single",
        lesson: 2,
        prompt:
          "Which command selects only the ERROR-level lines? Look at the sample: line 3 is an INFO line that contains the word ERROR.",
        options: [
          { id: "a", label: "grep -E '^[0-9-]+ [0-9:]+ ERROR ' app.log" },
          { id: "b", label: "grep 'ERROR' app.log" },
          { id: "c", label: "grep '^ERROR' app.log" },
          { id: "d", label: "grep '^[0-9-]+ [0-9:]+ ERROR ' app.log" },
        ],
        answer: "a",
        explanation:
          "Lesson 2: -E turns on extended expressions, so + means one or more, and anchoring to the level field keeps the INFO line out. Option b also matches line 3, option c matches nothing because lines start with a date, and option d is a basic expression, where + is an ordinary character.",
      },
      {
        id: "mask",
        kind: "single",
        lesson: 3,
        prompt:
          "Jo will attach sample lines, but customer addresses must be masked. Which command shows every address replaced by [email] and leaves app.log unchanged?",
        options: [
          { id: "a", label: "sed -E 's/[[:alnum:]._]+@[[:alnum:].]+/[email]/g' app.log | head" },
          { id: "b", label: "sed -E 's/[[:alnum:]._]+@[[:alnum:].]+/[email]/' app.log | head" },
          { id: "c", label: "sed -i -E 's/[[:alnum:]._]+@[[:alnum:].]+/[email]/g' app.log" },
          { id: "d", label: "sed -i.bak -E 's/[[:alnum:]._]+@[[:alnum:].]+/[email]/g' app.log" },
        ],
        answer: "a",
        explanation:
          "Lesson 3: without -i, sed writes to standard output and leaves the file alone, which makes it a safe preview. The g flag replaces every match on a line, not only the first. -i edits the real log, with or without a .bak copy.",
      },
      {
        id: "fields",
        kind: "table",
        lesson: 4,
        prompt:
          "awk splits a line into fields on spaces. For the line 2026-12-16 14:03:22 ERROR payment failed, match each awk expression to its value.",
        columns: ["Value"],
        rows: [
          { id: "f1", label: "$1", cells: [{ id: "f1-cell", column: "Value" }] },
          { id: "f2", label: "$2", cells: [{ id: "f2-cell", column: "Value" }] },
          { id: "f3", label: "$3", cells: [{ id: "f3-cell", column: "Value" }] },
          { id: "nf", label: "$NF", cells: [{ id: "nf-cell", column: "Value" }] },
          { id: "nfc", label: "NF", cells: [{ id: "nfc-cell", column: "Value" }] },
        ],
        options: [
          { id: "date", label: "2026-12-16" },
          { id: "time", label: "14:03:22" },
          { id: "level", label: "ERROR" },
          { id: "failed", label: "failed" },
          { id: "five", label: "5" },
          { id: "payment", label: "payment" },
        ],
        answer: { "f1-cell": "date", "f2-cell": "time", "f3-cell": "level", "nf-cell": "failed", "nfc-cell": "five" },
        explanation:
          "Lesson 4: $1 is the date, $2 the time and $3 the level. $NF is the last field, failed, and NF is the number of fields, which is 5 here. split($2, t, \":\") then gives the hour as t[1].",
      },
      {
        id: "sort",
        kind: "single",
        lesson: 4,
        prompt:
          "The awk program counts with count[$1 \" \" t[1]]++ and prints the array in an END block, but the hours come out in a random order. Jo needs them in time order. What is the fix?",
        options: [
          { id: "a", label: "Pipe the output through sort, because the order of for (h in count) is not defined." },
          { id: "b", label: "Nothing: awk always prints array keys in the order it first saw them." },
          { id: "c", label: "Pipe the output through sort -rn, which puts the largest counts first." },
          { id: "d", label: "Pipe the output through uniq -c, which orders the lines." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: the order of for (key in array) is not defined, so sort the result. Dates and hours written as 2026-12-16 14 sort correctly as text. sort -rn orders by number, and uniq only collapses adjacent duplicates.",
      },
      {
        id: "pipeline",
        kind: "order",
        lesson: 5,
        prompt:
          "Put the stages of the report in the order you would build and run them.",
        items: [
          { id: "csv", label: "Add the header and commas with a final awk" },
          { id: "save", label: "Redirect to errors-per-hour.csv only once the output looks right" },
          { id: "count", label: "Count errors per date and hour with an awk array" },
          { id: "sort", label: "Sort the hours" },
          { id: "grep", label: "Select the ERROR-level lines with grep -E" },
        ],
        answer: ["grep", "count", "sort", "csv", "save"],
        explanation:
          "Lesson 5: build the pipeline one stage at a time, checking each stage's output: select, count, sort, format as CSV, and write the file last.",
      },
      {
        id: "check",
        kind: "multi",
        lesson: 5,
        prompt:
          "Before the CSV goes into the management report, what should you do? Select every one.",
        options: [
          { id: "a", label: "Add up the hourly counts and compare the total with grep -Ec '^[0-9-]+ [0-9:]+ ERROR ' app.log." },
          { id: "b", label: "Run the pipeline on a small sample of the log first." },
          { id: "c", label: "Assume every service logs timestamps in the same layout as this one." },
          { id: "d", label: "Save the working pipeline in a commented script." },
          { id: "e", label: "Use uniq -c without sorting first to save time." },
        ],
        answer: ["a", "b", "d"],
        explanation:
          "Lesson 5: spot-check a total a second, independent way, test on a sample, and keep the pipeline in a commented script. Different services use different timestamp layouts, and uniq only collapses adjacent duplicates, so sort first.",
      },
    ],
  },
  {
    path: "linux-administration",
    module: "git-for-administrators",
    slug: "put-server-configuration-under-version-control",
    ticket: {
      id: "CHG-3048",
      title: "Put Server Configuration Under Version Control",
      priority: "Normal",
      from: "Sam Okafor, Senior Sysadmin",
      request:
        "Config changes on our servers are untracked, so nobody can say who changed what. Track our scripts and config files in git with sensible commits and push them to our git host.",
      requirements: [
        "Exclude secrets",
        "Meaningful commit messages",
        "Push to a remote",
        "Use the evidence on this page: Sam's note, the folder's status and the repository history. Complete all eight parts; a part counts only when it is correct, and you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Sam's note",
        kind: "email",
        body:
          "Subject: Version control for web01\n\nHi,\nI copied the files we change most into /srv/server-config on web01. Please put them in git and push to ops/server-config on our git host. Last week someone edited sshd_config on the server and nobody knows why, and I do not want that again. A teammate says that once it is in git we do not need to worry about backups. Please be careful with db-password.txt.\nThanks, Sam",
      },
      {
        id: "status",
        title: "State of the folder",
        kind: "log",
        body:
          "$ cd /srv/server-config && ls\napp.conf  backup.sh  db-password.txt  sshd_config  web.key\n\n$ git status\nfatal: not a git repository (or any of the parent directories): .git",
      },
      {
        id: "history",
        title: "A colleague's repository history (for comparison)",
        kind: "log",
        body:
          "$ git log --oneline\n9fd21ab update\n4c7e0d3 fix\n1ab88f2 changes\n\n$ git push origin main\nTo git.example.com:ops/server-config.git\n ! [rejected]        main -> main (fetch first)\nerror: failed to push some refs to 'git.example.com:ops/server-config.git'",
      },
    ],
    parts: [
      {
        id: "why",
        kind: "multi",
        lesson: 1,
        prompt:
          "Sam's teammate says that once the files are in git there is no need for backups. Select every statement that is true.",
        options: [
          { id: "a", label: "Every clone of a repository holds the full history, so you can commit and view history offline." },
          { id: "b", label: "Git backs up the whole server, including files you never committed." },
          { id: "c", label: "Deleting the .git folder deletes the history but not the files in the working folder." },
          { id: "d", label: "Large database dumps and logs are a good fit for a repository." },
          { id: "e", label: "Version control suits text such as scripts, unit files and configuration." },
        ],
        answer: ["a", "c", "e"],
        explanation:
          "Lesson 1: git is distributed, keeps its history in .git, and suits text. It is not a backup: it stores only what you commit, and a repository on one disk is lost with that disk. Large binaries, logs and dumps do not belong in it.",
      },
      {
        id: "first-commit",
        kind: "order",
        lesson: 2,
        prompt:
          "Put the steps for the first commit in the order you would do them.",
        items: [
          { id: "commit", label: "Commit with a message that says why" },
          { id: "add", label: "Stage the files with git add sshd_config app.conf backup.sh .gitignore" },
          { id: "ignore", label: "Write a .gitignore that lists db-password.txt and *.key" },
          { id: "staged", label: "Check what is staged with git diff --staged" },
          { id: "init", label: "Run git init inside /srv/server-config" },
          { id: "status", label: "Run git status and read which files are untracked" },
        ],
        answer: ["init", "ignore", "status", "add", "staged", "commit"],
        explanation:
          "Lesson 2: create the repository, keep secrets out with .gitignore before anything is staged, read git status, add named files instead of everything, review the staged change, then commit.",
      },
      {
        id: "message",
        kind: "single",
        lesson: 2,
        prompt:
          "Sam wants commit messages that help the next person. Which message is best for raising a setting in nginx.conf?",
        options: [
          { id: "a", label: "Raise nginx worker_connections to 2048 (CHG-3048)" },
          { id: "b", label: "update" },
          { id: "c", label: "fix" },
          { id: "d", label: "changes to files" },
        ],
        answer: "a",
        explanation:
          "Lessons 2 and 5: a good message says what changed and why, and names the ticket. Messages such as update or fix, like the ones in the colleague's history, tell the next person nothing.",
      },
      {
        id: "undo",
        kind: "table",
        lesson: 2,
        prompt:
          "Match each situation to the command that handles it.",
        columns: ["Command"],
        rows: [
          { id: "discard", label: "Discard an unwanted unstaged edit to backup.sh", cells: [{ id: "discard-cell", column: "Command" }] },
          { id: "unstage", label: "Take backup.sh out of the next commit but keep the edit", cells: [{ id: "unstage-cell", column: "Command" }] },
          { id: "reverse", label: "Undo a commit that was already pushed, keeping history truthful", cells: [{ id: "reverse-cell", column: "Command" }] },
          { id: "untrack", label: "Stop tracking db-password.txt but keep the file on disk", cells: [{ id: "untrack-cell", column: "Command" }] },
        ],
        options: [
          { id: "restore", label: "git restore backup.sh" },
          { id: "restore-staged", label: "git restore --staged backup.sh" },
          { id: "revert", label: "git revert HEAD" },
          { id: "rm-cached", label: "git rm --cached db-password.txt" },
          { id: "force", label: "git push --force" },
          { id: "abort", label: "git merge --abort" },
        ],
        answer: { "discard-cell": "restore", "unstage-cell": "restore-staged", "reverse-cell": "revert", "untrack-cell": "rm-cached" },
        explanation:
          "Lesson 2: git restore discards unstaged edits (they are not stored anywhere), git restore --staged unstages, git revert adds a new commit that reverses an old one, and git rm --cached stops tracking a file without deleting it.",
      },
      {
        id: "conflict",
        kind: "single",
        lesson: 3,
        prompt:
          "Sam changed sshd_config on a branch called harden-sshd while a colleague changed the same lines on main. Merging says CONFLICT (content): Merge conflict in sshd_config. What do you do?",
        options: [
          { id: "a", label: "Edit sshd_config to the correct result and remove the <<<<<<<, ======= and >>>>>>> lines, then git add sshd_config and commit." },
          { id: "b", label: "Commit the file as it is, with the conflict markers, and fix it later." },
          { id: "c", label: "Run git push --force so the remote takes your version." },
          { id: "d", label: "Delete the branch with git branch -D harden-sshd so the conflict goes away." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: a conflict means both branches changed the same lines. Edit the file to the correct result, stage it and commit. You can also run git merge --abort to start again. Committing markers, forcing a push or deleting the branch loses or breaks the work.",
      },
      {
        id: "rejected",
        kind: "single",
        lesson: 4,
        prompt:
          "The colleague's push was rejected with 'fetch first'. What should they do?",
        options: [
          { id: "a", label: "Run git fetch, then merge what others pushed (or run git pull), and push again." },
          { id: "b", label: "Run git push --force so the remote accepts their commits." },
          { id: "c", label: "Delete the repository and clone it again, discarding their commits." },
          { id: "d", label: "Paste an access token into the remote URL so the host trusts them." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: a rejected push means the remote has commits you lack. Fetch and merge first, then push. Forcing overwrites a colleague's commits, and a token in the URL is stored in plain text in .git/config.",
      },
      {
        id: "leak",
        kind: "single",
        lesson: 5,
        prompt:
          "Later, someone commits db-password.txt by mistake and pushes it to the remote. What is the right response?",
        options: [
          { id: "a", label: "Treat the password as exposed: rotate it (issue a new one and revoke the old), then stop tracking the file and ignore it." },
          { id: "b", label: "Run git rm db-password.txt and commit, which removes the secret for good." },
          { id: "c", label: "Run git commit --amend on the pushed commit and push normally." },
          { id: "d", label: "Do nothing, because the host's repository is private." },
        ],
        answer: "a",
        explanation:
          "Lesson 5: deleting a file does not remove it from history, so a pushed secret is exposed and must be rotated. Keep secrets out with .gitignore, an example file with fake values, or a secrets manager.",
      },
      {
        id: "config",
        kind: "multi",
        lesson: 5,
        prompt:
          "Sam also wants /etc tracked with etckeeper. Select every statement that is true.",
        options: [
          { id: "a", label: "Git records file contents and the executable bit, not ownership or ACLs, so a restored configuration may need chown, chmod or restorecon." },
          { id: "b", label: "A repository of /etc holds sensitive files, so its .git directory must be readable only by root and it must not be pushed to a shared or public remote." },
          { id: "c", label: "A template such as app.conf.example with fake values can be committed in place of the real file with its secrets." },
          { id: "d", label: "Making the live edit on the server and committing it later is fine, because the server is the source of truth." },
          { id: "e", label: "A copy of /etc is safe on a public remote as long as the commit messages are clear." },
        ],
        answer: ["a", "b", "c"],
        explanation:
          "Lesson 5: the repository is the source of truth, not the copy on the server, and live edits that are never committed cause drift. /etc contains files such as /etc/shadow, so it never goes to a shared or public remote.",
      },
    ],
  },
  {
    path: "linux-administration",
    module: "python-for-sysadmins",
    slug: "write-a-disk-report-tool",
    ticket: {
      id: "REQ-3047",
      title: "Write a Disk Report Tool",
      priority: "Normal",
      from: "Sam Okafor, Senior Sysadmin",
      request:
        "Replace the fragile shell script that mails us disk usage with a Python tool. It must report file systems over a threshold as valid JSON, take the threshold as an argument, and use a virtual environment for anything it installs.",
      requirements: [
        "Use the evidence on this page: Sam's request, the old shell script and the first Python attempt.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "request",
        title: "Sam's notes",
        kind: "note",
        body:
          "The old script parses df -h with awk and breaks whenever a device name is long.\nWe want: diskreport --threshold 80 prints a JSON list of mounts at or over 80 percent, and exits 1 if there is anything to report so cron can tell us.\nSomeone suggested sudo pip install requests on the server for an API call later. Please do it properly.",
      },
      {
        id: "attempt",
        title: "First Python attempt",
        kind: "log",
        body:
          "#!/usr/bin/env python3\nimport shutil, json, sys\nthreshold = sys.argv[1]\nrows = []\nfor mount in [\"/\", \"/var\"]:\n    u = shutil.disk_usage(mount)\n    pct = round(u.used / u.total * 100, 1)\n    if pct > threshold:\n        rows.append({\"mount\": mount, \"percent\": pct})\n    print(\"checked\", mount)\nprint(json.dumps(rows))",
      },
      {
        id: "run",
        title: "What happened on the first run",
        kind: "log",
        body:
          "$ ./diskreport.py 80\nTraceback (most recent call last):\n  File \"./diskreport.py\", line 8, in <module>\n    if pct > threshold:\nTypeError: '>' not supported between instances of 'float' and 'str'\n\n$ sudo pip install requests\nerror: externally-managed-environment",
      },
    ],
    parts: [
      {
        id: "venv",
        kind: "single",
        lesson: 1,
        prompt:
          "The pip install requests command was refused with externally-managed-environment. What is the right way to get a package for this tool?",
        options: [
          { id: "a", label: "Create a virtual environment with python3 -m venv .venv, activate it and install the package there." },
          { id: "b", label: "Override the refusal and run sudo pip install again so it goes into the system Python." },
          { id: "c", label: "Install it as root with the bare python command, which skips the check." },
          { id: "d", label: "Copy the package files into /usr/lib by hand." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: the system Python belongs to the operating system, and installing into it can break tools such as the package manager. A virtual environment is a private folder with its own Python and packages.",
      },
      {
        id: "setup",
        kind: "order",
        lesson: 1,
        prompt: "Put the steps in order to set up the project folder and use the environment.",
        items: [
          { id: "activate", label: "source .venv/bin/activate" },
          { id: "mkdir", label: "mkdir ~/disk-report && cd ~/disk-report" },
          { id: "pip", label: "python -m pip install requests" },
          { id: "venv", label: "python3 -m venv .venv" },
        ],
        answer: ["mkdir", "venv", "activate", "pip"],
        explanation:
          "Lesson 1: make the folder, create the environment inside it, activate it, and only then install, so the package lands in the environment and not somewhere else. Record it in requirements.txt rather than committing .venv.",
      },
      {
        id: "types",
        kind: "single",
        lesson: 2,
        prompt:
          "The traceback says '>' is not supported between 'float' and 'str'. What causes it and what is the fix?",
        options: [
          { id: "a", label: "sys.argv[1] is text, so convert it with float() or int() before comparing." },
          { id: "b", label: "pct is rounded, so remove round()." },
          { id: "c", label: "Python cannot compare numbers, so use a shell test instead." },
          { id: "d", label: "Wrap the comparison in a bare except: so the error is hidden." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: text and numbers are different types in Python 3, so convert the argument with int() or float(). A bare except hides the error rather than fixing it.",
      },
      {
        id: "json",
        kind: "multi",
        lesson: 3,
        prompt:
          "Sam pipes the output into another program that expects valid JSON. Which problems in the first attempt break that? Choose all that apply.",
        options: [
          { id: "a", label: "print(\"checked\", mount) writes plain text to standard output next to the JSON." },
          { id: "b", label: "Rows are built as Python dictionaries, which json.dumps cannot convert." },
          { id: "c", label: "The threshold test uses > so a mount at exactly 80 percent is skipped, which is not what the request asked for." },
          { id: "d", label: "Using json.dumps at all, because JSON must be written by hand." },
        ],
        answer: ["a", "c"],
        explanation:
          "Lesson 3: results go to standard output and messages for humans go to standard error with print(..., file=sys.stderr), so the output stays valid JSON. And the request says at or over, so use >=. A dictionary becomes a JSON object, and json.dumps is the right tool; hand-built JSON breaks on quotes.",
      },
      {
        id: "usage",
        kind: "table",
        lesson: 4,
        prompt:
          "Sam wants the tool to read usage reliably. For each need, pick the best approach from the lessons.",
        columns: ["Best approach"],
        rows: [
          { id: "r-one", label: "Usage of one mount point", cells: [{ id: "c-one", column: "Best approach" }] },
          { id: "r-cmd", label: "Run an existing command and keep its output", cells: [{ id: "c-cmd", column: "Best approach" }] },
          { id: "r-err", label: "The command might fail", cells: [{ id: "c-err", column: "Best approach" }] },
        ],
        options: [
          { id: "shutil", label: "shutil.disk_usage(path), a Python module instead of parsing df" },
          { id: "run", label: "subprocess.run([...], capture_output=True, text=True) with a list of arguments" },
          { id: "check", label: "Pass check=True and catch subprocess.CalledProcessError" },
          { id: "shell", label: "subprocess.run(f\"df {mount}\", shell=True) with the text built from input" },
          { id: "dfh", label: "Scrape the human-readable df -h output" },
        ],
        answer: { "c-one": "shutil", "c-cmd": "run", "c-err": "check" },
        explanation:
          "Lesson 4: prefer a Python module over a command when one exists, run commands as a list without a shell (shell=True with input is a command injection risk), and use check=True so a non-zero exit raises an error you can report clearly.",
      },
      {
        id: "tool",
        kind: "multi",
        lesson: 5,
        prompt:
          "Which of these make the script a proper tool that cron and monitoring can trust? Choose all that apply.",
        options: [
          { id: "a", label: "Take --threshold with argparse (type=float, default 80) so --help documents it." },
          { id: "b", label: "Exit with a non-zero code when there is something to report or something failed." },
          { id: "c", label: "Keep the logic in functions that return data, and let main() do the printing." },
          { id: "d", label: "Hard-code 80 and always exit 0 so cron never sends mail." },
        ],
        answer: ["a", "b", "c"],
        explanation:
          "Lesson 5: argparse gives options and a free --help, exit codes are what cron and monitors read, and functions that return data are easier to test. Hard-coded values and always exiting 0 hide problems.",
      },
    ],
  },
  {
    path: "linux-administration",
    module: "ansible-basics",
    slug: "configure-three-servers-with-one-playbook",
    ticket: {
      id: "CHG-3049",
      title: "Configure Three Servers With One Playbook",
      priority: "Normal",
      from: "Sam Okafor, Senior Sysadmin",
      request:
        "Use Ansible to install and enable chrony and a standard motd on three servers. Run it in check mode first, and the second real run should change nothing.",
      requirements: [
        "Use the evidence on this page: the change request, the inventory and the first run's output.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "request",
        title: "Change request",
        kind: "note",
        body:
          "Servers: web01 (192.0.2.11), web02 (192.0.2.12) and db01 (192.0.2.21). web01 and web02 run Ubuntu; db01 runs a RHEL-family system.\nEach needs chrony installed, started and enabled, and /etc/motd set to the standard message, owned by root with mode 0644.\nConfiguration must be repeatable and reviewable, not typed by hand on each server.",
      },
      {
        id: "inventory",
        title: "Draft inventory.ini and playbook",
        kind: "log",
        body:
          "[web]\nweb01 ansible_host=192.0.2.11\nweb02 ansible_host=192.0.2.12\n\n[db]\ndb01 ansible_host=192.0.2.21\n\n---\n- name: Baseline\n  hosts: all\n  tasks:\n    - ansible.builtin.package:\n        name: chrony\n        state: present\n    - ansible.builtin.service:\n        name: chrony\n        state: started\n        enabled: true\n    - ansible.builtin.copy:\n        content: \"Authorised use only.\\n\"\n        dest: /etc/motd\n        mode: 0644\n    - ansible.builtin.shell: echo done >> /var/log/baseline.log",
      },
      {
        id: "run",
        title: "What happened on the first real run",
        kind: "log",
        body:
          "TASK [ansible.builtin.package] ****\nfatal: [web01]: FAILED! => {\"msg\": \"This command has to be run under the root user.\"}\nfatal: [db01]: FAILED! => {\"msg\": \"This command has to be run under the root user.\"}\n\n(after fixing that) TASK [ansible.builtin.service] ****\nok: [web01]\nok: [web02]\nfatal: [db01]: FAILED! => {\"msg\": \"Could not find the requested service chrony: host\"}\n\nSecond run recap:\nweb01 : ok=4 changed=1 unreachable=0 failed=0\nweb02 : ok=4 changed=1 unreachable=0 failed=0",
      },
    ],
    parts: [
      {
        id: "concepts",
        kind: "single",
        lesson: 1,
        prompt:
          "A colleague suggests installing Ansible on all three servers so each can configure itself. What is the correct setup?",
        options: [
          { id: "a", label: "Install Ansible on the control node only. It connects to the managed nodes over SSH and they need Python." },
          { id: "b", label: "Install an Ansible agent on every server, because Ansible pulls its configuration from them." },
          { id: "c", label: "Install Ansible on the managed nodes only and run it from the router." },
          { id: "d", label: "Ansible needs no SSH and no Python on managed Linux nodes." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: Ansible is agentless and push-based. It is installed on the control node only, and managed Linux nodes need an SSH login and Python.",
      },
      {
        id: "inventory",
        kind: "order",
        lesson: 2,
        prompt: "Put the steps in order to get the control node ready to reach the three servers.",
        items: [
          { id: "ping", label: "ansible all -m ping" },
          { id: "keygen", label: "ssh-keygen -t ed25519" },
          { id: "inv", label: "Write inventory.ini with the web and db groups and ansible.cfg pointing at it" },
          { id: "copy", label: "ssh-copy-id ansible@192.0.2.11 (and the other two hosts)" },
        ],
        answer: ["keygen", "copy", "inv", "ping"],
        explanation:
          "Lesson 2: create a key, copy it to each server, record the hosts in the inventory, and then ping to check Ansible can log in and find Python. The ping module is not an ICMP ping. Do not disable host key checking to silence a warning.",
      },
      {
        id: "become",
        kind: "single",
        lesson: 3,
        prompt:
          "The first run failed with 'This command has to be run under the root user' on package tasks. What fixes it?",
        options: [
          { id: "a", label: "Add become: true to the play (or -b on an ad-hoc command) so tasks run with sudo, and make sure the ansible user has sudo rights." },
          { id: "b", label: "Put the root password in the inventory." },
          { id: "c", label: "Replace the package task with shell: apt install chrony." },
          { id: "d", label: "Set host_key_checking = False." },
        ],
        answer: "a",
        explanation:
          "Lesson 3 and 4: --become (or become: true) runs the task with elevated privileges. Passwords do not belong in an inventory, and shell tasks lose the module's idempotency.",
      },
      {
        id: "service",
        kind: "table",
        lesson: 3,
        prompt:
          "db01 failed with 'Could not find the requested service chrony'. Match each host to the service name and the condition that fits it.",
        columns: ["Service name", "Condition"],
        rows: [
          { id: "r-web", label: "web01 and web02 (Ubuntu)", cells: [{ id: "c-web-n", column: "Service name" }, { id: "c-web-w", column: "Condition" }] },
          { id: "r-db", label: "db01 (RHEL-family)", cells: [{ id: "c-db-n", column: "Service name" }, { id: "c-db-w", column: "Condition" }] },
        ],
        options: [
          { id: "chrony", label: "chrony" },
          { id: "chronyd", label: "chronyd" },
          { id: "deb", label: "when: ansible_facts['os_family'] == \"Debian\"" },
          { id: "rh", label: "when: ansible_facts['os_family'] == \"RedHat\"" },
          { id: "ntp", label: "ntpdate" },
        ],
        answer: { "c-web-n": "chrony", "c-web-w": "deb", "c-db-n": "chronyd", "c-db-w": "rh" },
        explanation:
          "Lessons 3 and 4: the chrony service is chrony on Debian and Ubuntu and chronyd on RHEL-family systems, so use one task for each family with a when condition on the fact.",
      },
      {
        id: "playbook",
        kind: "multi",
        lesson: 4,
        prompt:
          "Which changes make the draft playbook correct and readable? Choose all that apply.",
        options: [
          { id: "a", label: "Add become: true to the play." },
          { id: "b", label: "Quote the file mode as \"0644\" so YAML does not read it as an octal number." },
          { id: "c", label: "Give every task a name." },
          { id: "d", label: "Remove the module arguments and rely on shell for everything." },
        ],
        answer: ["a", "b", "c"],
        explanation:
          "Lesson 4: become runs tasks with sudo, an unquoted mode can be read as an octal number, and named tasks make the output readable. Use a module where one exists rather than command or shell.",
      },
      {
        id: "idempotent",
        kind: "single",
        lesson: 5,
        prompt:
          "The second run still shows changed=1 on web01 and web02. Which task is the likely cause, and what is the fix?",
        options: [
          { id: "a", label: "The shell task that appends to a log file changes something every run. Remove it, or use creates: or changed_when: so it only reports a change when it really changed something." },
          { id: "b", label: "The package task, because state: present reinstalls chrony every run." },
          { id: "c", label: "check mode, which makes tasks change every time." },
          { id: "d", label: "The inventory groups, which cause tasks to run twice." },
        ],
        answer: "a",
        explanation:
          "Lesson 5: modules with state are idempotent, so a task that reports changed on every run is usually a command or shell task. Use creates:, removes: or changed_when:. Then run --check --diff first, apply, and run again to see changed=0.",
      },
    ],
  },
  {
    path: "linux-administration",
    module: "infrastructure-as-code-and-golden-images",
    slug: "build-a-golden-image-and-provision-hosts-from-it",
    ticket: {
      id: "CHG-3500",
      title: "Build a Golden Image and Provision Hosts From It",
      priority: "Normal",
      from: "Sam Okafor, Senior Sysadmin",
      request:
        "Our hand-built web servers have drifted apart. Build one hardened golden image with Packer and cloud-init, provision three identical web hosts from it with Terraform, and make every future change go through Git.",
      requirements: [
        "Use the evidence on this page: the drift report, the Packer provisioner draft and the Terraform plan.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "drift",
        title: "Drift report",
        kind: "table",
        body:
          "Host  | nginx version | extra packages     | last hand edit\nweb01 | 1.24.0        | none               | 2026-09-02\nweb02 | 1.22.1        | htop, tcpdump      | 2026-11-14\nweb03 | 1.24.0        | a forgotten test dir | 2026-12-01\nBug: the checkout page fails only on web02.",
      },
      {
        id: "packer",
        title: "Packer provisioner draft",
        kind: "log",
        body:
          "provisioner \"shell\" {\n  inline = [\n    \"sudo apt-get update\",\n    \"sudo apt-get -y upgrade\",\n    \"echo 'db_password=Sup3rS3cret' | sudo tee /etc/app.env\",\n    \"echo 'web03' | sudo tee /etc/hostname\"\n  ]\n}\n\n(no cleanup step before the image is saved)",
      },
      {
        id: "plan",
        title: "Terraform plan excerpt after a colleague changed the image ID",
        kind: "log",
        body:
          "  # aws_instance.web[0] must be replaced\n-/+ resource \"aws_instance\" \"web\" {\n      ~ ami = \"ami-0aaa\" -> \"ami-0bbb\" # forces replacement\n    }\n  # aws_instance.web[1] must be replaced\n  # aws_instance.web[2] must be replaced\nPlan: 3 to add, 0 to change, 3 to destroy.",
      },
    ],
    parts: [
      {
        id: "drift",
        kind: "single",
        lesson: 1,
        prompt:
          "web02 has a different nginx version and extra packages, and only web02 shows the bug. What is this called, and what is the immutable-server answer?",
        options: [
          { id: "a", label: "Configuration drift. Build new hosts from one golden image and replace hosts instead of editing them by hand." },
          { id: "b", label: "Normal behaviour. Keep fixing each server by hand and write the changes in a notebook." },
          { id: "c", label: "A Terraform bug. Reinstall Terraform on web02." },
          { id: "d", label: "Immutable servers: keep logging in as root to patch them in place." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: servers that start identical drift apart when they are changed by hand. An immutable server is never changed after it is built; to change it you build a new one from the golden image and retire the old one.",
      },
      {
        id: "image",
        kind: "table",
        lesson: 2,
        prompt:
          "Decide where each item belongs: baked into the golden image, or supplied per host by cloud-init at first boot.",
        columns: ["Belongs in"],
        rows: [
          { id: "r-pkg", label: "Hardening and the nginx package", cells: [{ id: "c-pkg", column: "Belongs in" }] },
          { id: "r-host", label: "The hostname web03", cells: [{ id: "c-host", column: "Belongs in" }] },
          { id: "r-key", label: "The deploy user's SSH key", cells: [{ id: "c-key", column: "Belongs in" }] },
          { id: "r-secret", label: "The database password", cells: [{ id: "c-secret", column: "Belongs in" }] },
        ],
        options: [
          { id: "image", label: "The golden image" },
          { id: "ci", label: "cloud-init user data at first boot (secrets from a secrets store, never in the image)" },
          { id: "state", label: "The Terraform state file committed to Git" },
          { id: "cron", label: "A cron job that edits each server by hand after it boots" },
        ],
        answer: { "c-pkg": "image", "c-host": "ci", "c-key": "ci", "c-secret": "ci" },
        explanation:
          "Lesson 2: slow, common things go in the image; things that differ per host (hostname, keys, join tokens) are applied by cloud-init. Secrets must never be baked into an image, or every clone shares them.",
      },
      {
        id: "clean",
        kind: "multi",
        lesson: 2,
        prompt:
          "The Packer draft saves the image with no cleanup. Which fixes are needed so clones do not share an identity or a secret? Choose all that apply.",
        options: [
          { id: "a", label: "Remove the line that writes the database password into /etc/app.env." },
          { id: "b", label: "Remove the line that fixes the hostname to web03 and set it per host in cloud-init instead." },
          { id: "c", label: "Run cloud-init clean --logs and truncate /etc/machine-id before the image is saved." },
          { id: "d", label: "Leave everything as it is, because clones get new identities automatically." },
        ],
        answer: ["a", "b", "c"],
        explanation:
          "Lesson 2: keep secrets and per-host settings out of the image, and clean cloud-init state and /etc/machine-id so each clone creates its own on first boot. Without that, clones share an identity and may get the same DHCP lease.",
      },
      {
        id: "cloudcfg",
        kind: "single",
        lesson: 2,
        prompt:
          "The cloud-init file for web03 is ignored on boot. The first line reads '# cloud-config' with a space. What is wrong?",
        options: [
          { id: "a", label: "The first line must be exactly #cloud-config, so the file is not treated as cloud-config." },
          { id: "b", label: "cloud-init only accepts JSON." },
          { id: "c", label: "User data can only be applied by Ansible." },
          { id: "d", label: "The hostname key is not allowed in cloud-config." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: user data in the #cloud-config YAML format must start with exactly #cloud-config. You can check what cloud-init did with cloud-init status --long and /var/log/cloud-init-output.log.",
      },
      {
        id: "terraform",
        kind: "order",
        lesson: 3,
        prompt:
          "The plan says three hosts will be destroyed and recreated because the image ID changed. Put the safe Terraform workflow in order.",
        items: [
          { id: "apply", label: "terraform apply tfplan" },
          { id: "read", label: "Read the saved plan and confirm replacing the three hosts is what the change intends" },
          { id: "plan", label: "terraform plan -out=tfplan" },
          { id: "init", label: "terraform init, then terraform validate" },
        ],
        answer: ["init", "plan", "read", "apply"],
        explanation:
          "Lesson 3: the cycle is init, plan, apply, and you always read the plan first. Changing the image ID forces replacement, so make sure that is intended. State holds sensitive values and belongs in a remote backend with locking, not in Git.",
      },
      {
        id: "gitops",
        kind: "multi",
        lesson: 5,
        prompt:
          "Which practices keep the new hosts from drifting again? Choose all that apply.",
        options: [
          { id: "a", label: "Every change is a pull request that CI lints and validates, with the Terraform plan shown for review." },
          { id: "b", label: "A scheduled terraform plan -detailed-exitcode, where exit code 2 means someone changed something by hand." },
          { id: "c", label: "Roll back by reverting the commit and letting the pipeline apply the previous state." },
          { id: "d", label: "Fix production by hand when it is urgent and skip committing the fix." },
        ],
        answer: ["a", "b", "c"],
        explanation:
          "Lesson 5: Git is the single source of truth, a pipeline is the one trusted path to apply, drift detection finds hand changes, and rollback is a Git revert. A hand fix that is not committed creates drift the next apply may overwrite.",
      },
    ],
  },
  {
    path: "linux-administration",
    module: "container-internals",
    slug: "debug-a-container-that-logs-nothing",
    ticket: {
      id: "REQ-3053",
      title: "Debug a Container That Logs Nothing",
      priority: "High",
      from: "Priya Nair, Platform Lead",
      request:
        "The report-worker container keeps exiting a few seconds after it starts and podman logs is empty. Find the cause from the host, using what the kernel and the container engine know, and tell us the smallest change that fixes it.",
      requirements: [
        "Use the evidence on this page: Priya's note and the output of the first host-side checks.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Priya's note",
        kind: "note",
        body:
          "report-worker was started last week with --memory 256m. It has run fine for months on a larger limit. A new release loads the whole monthly dataset into memory when it starts.\nI checked podman logs and it is blank. Nobody changed the image's entrypoint.",
      },
      {
        id: "inspect",
        title: "podman inspect report-worker",
        kind: "log",
        body:
          "$ podman ps -a --filter name=report-worker\nCONTAINER ID  IMAGE                          STATUS                      NAMES\n3f1c0a7d92e1  registry.example.com/ops/rw:2  Exited (137) 9 seconds ago  report-worker\n$ podman inspect report-worker --format '{{.State.ExitCode}} {{.State.OOMKilled}} {{.State.Error}}'\n137 true",
      },
      {
        id: "kernel",
        title: "Host kernel log and cgroup counters",
        kind: "log",
        body:
          "$ journalctl -k --since \"10 minutes ago\" | grep -iE 'oom|killed process'\nmemory cgroup out of memory: Killed process 48211 (rw-worker) total-vm:612340kB, anon-rss:262012kB\n$ cat memory.max\n268435456\n$ cat memory.events\nlow 0\nhigh 0\nmax 41\noom 1\noom_kill 1\n$ sudo ausearch -m avc -ts recent\n<no matches>",
      },
    ],
    parts: [
      {
        id: "exit",
        kind: "single",
        lesson: 5,
        prompt: "What does exit code 137 tell you, before you look at anything else?",
        options: [
          { id: "a", label: "The application finished normally." },
          { id: "b", label: "The process was ended by signal 9 (128 + 9), which is often the out-of-memory killer." },
          { id: "c", label: "The engine could not find the command to run." },
          { id: "d", label: "The process crashed with a segmentation fault." },
        ],
        answer: "b",
        explanation:
          "Lesson 5: codes above 128 mean a signal ended the process, so 137 is 128 + 9, a kill. 0 is normal, 125 to 127 usually means the engine could not run the command, and 139 is a segmentation fault.",
      },
      {
        id: "empty",
        kind: "single",
        lesson: 5,
        prompt: "Why is podman logs empty?",
        options: [
          { id: "a", label: "Logging is switched off in every container by default." },
          { id: "b", label: "The kernel killed the process within seconds, before the application wrote anything to standard output or error." },
          { id: "c", label: "The container's file system is read-only, so logs cannot be written." },
          { id: "d", label: "SELinux hid the logs from the engine." },
        ],
        answer: "b",
        explanation:
          "Lesson 2 and lesson 5: a process killed instantly has no chance to log. The evidence is on the host, in the exit code, the kernel log and the cgroup files, not inside the container. The ausearch output shows no SELinux denial.",
      },
      {
        id: "evidence",
        kind: "multi",
        lesson: 2,
        prompt: "Which pieces of evidence on this page confirm a memory limit was hit? Choose all that apply.",
        options: [
          { id: "a", label: "State.OOMKilled is true in podman inspect." },
          { id: "b", label: "The kernel log line: memory cgroup out of memory: Killed process 48211." },
          { id: "c", label: "memory.events shows oom_kill 1 and max 41 for the container's cgroup." },
          { id: "d", label: "ausearch returned no matches, which proves a memory limit was hit." },
        ],
        answer: ["a", "b", "c"],
        explanation:
          "Lesson 2 and lesson 5: OOMKilled, the kernel's OOM message and the oom_kill counter in memory.events all point to the same cause. An empty ausearch result only rules out an SELinux denial; it does not prove anything about memory.",
      },
      {
        id: "tools",
        kind: "table",
        lesson: 1,
        prompt: "Pick the host-side tool or file that answers each question.",
        columns: ["Tool or file"],
        rows: [
          { id: "r-pid", label: "Run ip addr inside the container's network namespace from the host", cells: [{ id: "c-pid", column: "Tool or file" }] },
          { id: "r-limit", label: "Read the container's hard memory limit", cells: [{ id: "c-limit", column: "Tool or file" }] },
          { id: "r-avc", label: "Look for SELinux denials", cells: [{ id: "c-avc", column: "Tool or file" }] },
          { id: "r-layer", label: "See what files the container changed compared with its image", cells: [{ id: "c-layer", column: "Tool or file" }] },
        ],
        options: [
          { id: "nsenter", label: "nsenter --target <pid> --net ip addr" },
          { id: "memmax", label: "memory.max in the container's cgroup directory" },
          { id: "ausearch", label: "ausearch -m avc -ts recent" },
          { id: "diff", label: "podman diff report-worker" },
          { id: "capsh", label: "capsh --decode" },
        ],
        answer: { "c-pid": "nsenter", "c-limit": "memmax", "c-avc": "ausearch", "c-layer": "diff" },
        explanation:
          "Lessons 1 to 5: nsenter runs a host command inside another process's namespaces, memory.max is the cgroup v2 hard limit (268435456 bytes is 256 MiB here), ausearch -m avc reads SELinux denials from the audit log, and podman diff shows what changed in the writable layer. capsh decodes capability masks, which is not any of these questions.",
      },
      {
        id: "fix",
        kind: "single",
        lesson: 2,
        prompt: "What is the smallest change that fixes this?",
        options: [
          { id: "a", label: "Recreate the container with a higher --memory value that fits the new release's start-up needs, and watch memory.events afterwards." },
          { id: "b", label: "Add --privileged so the container is not subject to limits." },
          { id: "c", label: "Run with --security-opt seccomp=unconfined." },
          { id: "d", label: "Turn off SELinux on the host." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: the limit is too low for what the application needs when it starts. Raising --memory fixes that. Capabilities, seccomp and SELinux are not the cause here, and loosening them would only add risk. Lesson 5 also says to change one thing at a time so you know what fixed it.",
      },
      {
        id: "routine",
        kind: "order",
        lesson: 5,
        prompt: "Put the host-side debugging routine in order, from the outside in.",
        items: [
          { id: "kernel", label: "Check the kernel log and audit log for OOM kills and SELinux denials" },
          { id: "ps", label: "podman ps -a to see the container's status and exit code" },
          { id: "inside", label: "Only then look inside the container with exec, nsenter or strace" },
          { id: "inspect", label: "podman inspect for OOMKilled, Entrypoint, Cmd and User" },
        ],
        answer: ["ps", "inspect", "kernel", "inside"],
        explanation:
          "Lesson 5: work from the outside in. Start with what the engine says (status, exit code), then the full configuration, then the kernel's records, and only then go inside the container, where tools may be missing and evidence may be gone.",
      },
    ],
  },
  {
    path: "linux-administration",
    module: "containers-with-podman-and-docker",
    slug: "run-an-app-in-a-container",
    ticket: {
      id: "REQ-3052",
      title: "Run an App in a Container",
      priority: "Normal",
      from: "Dana Fisher, Application Owner",
      request:
        "Run the web app as a container with a persistent volume and published port. It must use a named image version, keep its data when the container is replaced, and come back after a reboot.",
      requirements: [
        "Use the evidence on this page: Dana's request, the command she tried and the error she got.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "request",
        title: "Dana's notes",
        kind: "note",
        body:
          "The intranet app is built as an image called intranet. It serves pages on port 80 inside the container and keeps uploads in /data.\nI want it on port 8080 of the server app01 (an RHEL-family host with SELinux on), data kept when we upgrade, and starting by itself after a reboot. I would rather not use root for it.",
      },
      {
        id: "attempt",
        title: "What Dana ran",
        kind: "log",
        body:
          "$ podman run -d --name intranet -p 8080:80 -v /srv/intranet:/data registry.example.com/web/intranet\n$ podman logs intranet\n... open /data/uploads: permission denied\n$ podman run -d --name intranet registry.example.com/web/intranet:1.0\nError: creating container storage: the container name \"intranet\" is already in use",
      },
      {
        id: "state",
        title: "State of app01",
        kind: "table",
        body:
          "Item | Value\nImage tags in the registry | 1.0, 1.1, latest\nDirectory /srv/intranet | exists, ordinary permissions fine\nSELinux | enforcing\nLogged-in user | dana (normal user, no root)\nPort 80 on the host | used by another service",
      },
    ],
    parts: [
      {
        id: "tag",
        kind: "single",
        lesson: 3,
        prompt: "Dana's first command named the image without a tag. What should the image reference look like for this deployment?",
        options: [
          { id: "a", label: "registry.example.com/web/intranet:latest, so it always has the newest build." },
          { id: "b", label: "registry.example.com/web/intranet:1.0, a pinned version with the registry included." },
          { id: "c", label: "intranet, and let the engine search every configured registry." },
          { id: "d", label: "Leave the tag off, because no tag always means the safest version." },
        ],
        answer: "b",
        explanation:
          "Lesson 3: with no tag the engine uses latest, which can change without warning. Pin a version tag (or a digest) and use the full name including the registry so a rebuild gets the same image from the expected place.",
      },
      {
        id: "name",
        kind: "single",
        lesson: 2,
        prompt: "The second command failed because the name intranet is already in use. What is the right way forward?",
        options: [
          { id: "a", label: "Run podman rm intranet (stopping it first with podman stop if it is running), then start the new container." },
          { id: "b", label: "Reboot the server so the name is released." },
          { id: "c", label: "Delete the image, which removes every container that uses it automatically." },
          { id: "d", label: "Add -it so the engine ignores the existing name." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: the first attempt created a container that still exists, even if it exited. podman ps -a shows stopped containers, and a stopped container is removed with rm. Names must be unique.",
      },
      {
        id: "denied",
        kind: "single",
        lesson: 4,
        prompt: "The log says permission denied on /data/uploads although /srv/intranet has fine ordinary permissions and SELinux is enforcing. What is the fix?",
        options: [
          { id: "a", label: "Turn SELinux off with setenforce 0 and leave it that way." },
          { id: "b", label: "Run the container with --privileged." },
          { id: "c", label: "Add the :Z label option to the bind mount, as in -v /srv/intranet:/data:Z." },
          { id: "d", label: "Use chmod 777 on /srv/intranet." },
        ],
        answer: "c",
        explanation:
          "Lesson 4: on SELinux systems a bind mount needs a label. :Z relabels the directory privately for this container and :z for sharing. Turning SELinux off or running privileged hides the problem instead of fixing it.",
      },
      {
        id: "storage",
        kind: "table",
        lesson: 4,
        prompt: "For each need, pick the option from the lesson that meets it.",
        columns: ["Option"],
        rows: [
          { id: "r-data", label: "Data must survive replacing the container", cells: [{ id: "c-data", column: "Option" }] },
          { id: "r-port", label: "Reach the app on host port 8080 (container port 80)", cells: [{ id: "c-port", column: "Option" }] },
          { id: "r-local", label: "Reachable only from the server itself", cells: [{ id: "c-local", column: "Option" }] },
        ],
        options: [
          { id: "vol", label: "A named volume or bind mount, such as -v appdata:/data" },
          { id: "pub", label: "-p 8080:80" },
          { id: "loop", label: "-p 127.0.0.1:8080:80" },
          { id: "inside", label: "Write the data into the container's own file system" },
          { id: "nopub", label: "Publish nothing and expect outside machines to reach it" },
        ],
        answer: { "c-data": "vol", "c-port": "pub", "c-local": "loop" },
        explanation:
          "Lesson 4: files written inside the container disappear with it, so use a volume or bind mount. -p host:container publishes a port, and putting 127.0.0.1 in front keeps it on the local machine. Without -p, outside machines cannot reach the service.",
      },
      {
        id: "rootless",
        kind: "multi",
        lesson: 5,
        prompt: "Dana wants to avoid root. Which statements are true for rootless Podman? Choose all that apply.",
        options: [
          { id: "a", label: "Root inside the container is mapped to Dana's own user on the host through a user namespace." },
          { id: "b", label: "Publishing port 8080 works for a normal user, while a port below 1024 is blocked by default." },
          { id: "c", label: "Containers started with sudo podman are the same ones Dana sees without sudo." },
          { id: "d", label: "Dana's images and volumes live under her home directory in ~/.local/share/containers." },
        ],
        answer: ["a", "b", "d"],
        explanation:
          "Lesson 5: user namespaces map container root to the ordinary user, low ports need a sysctl change so a high port such as 8080 is the easy choice, and rootless storage is in the home directory. Containers started with sudo are a separate set from those of the user.",
      },
      {
        id: "boot",
        kind: "order",
        lesson: 6,
        prompt: "Put the steps in order to make the container start at boot as Dana's own service.",
        items: [
          { id: "daemon", label: "systemctl --user daemon-reload, then systemctl --user start intranet.service" },
          { id: "file", label: "Write ~/.config/containers/systemd/intranet.container with an [Install] section" },
          { id: "linger", label: "loginctl enable-linger dana so the service runs without a login session" },
          { id: "check", label: "Check systemctl --user status intranet.service and journalctl --user -u intranet.service" },
        ],
        answer: ["file", "daemon", "linger", "check"],
        explanation:
          "Lesson 6: a Quadlet .container file in the user's directory is turned into a service when systemd reloads, so reload after writing it and use --user. Lingering keeps it running after logout and lets it start at boot. A generated unit gets WantedBy from the [Install] section rather than systemctl enable.",
      },
    ],
  },
  {
    path: "linux-administration",
    module: "centralised-authentication",
    slug: "join-servers-to-the-company-directory",
    ticket: {
      id: "CHG-3051",
      title: "Join Servers to the Company Directory",
      priority: "High",
      from: "Rosa Delgado, Security Analyst",
      request:
        "Join server app02 to the directory so staff log in with company credentials. Keep one local break-glass account, only let the linux-admins group in, and work out why a new hire cannot log in yet.",
      requirements: [
        "Use the evidence on this page: Rosa's note, the failed join output and the SSSD configuration draft.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Rosa's note",
        kind: "email",
        body:
          "Subject: app02 and the directory\n\nHi,\nEvery server keeps its own local accounts and I found three leavers still active on app01. The domain is example.com and its Kerberos realm is EXAMPLE.COM. Please join app02 using SSSD so staff use their company password. Keep one local administrator in case the directory is down, and make sure only the linux-admins group can log in to app02, not all 400 staff.\nThanks, Rosa",
      },
      {
        id: "join",
        title: "First attempt on app02",
        kind: "log",
        body:
          "$ realm discover example.com\n * Couldn't find domain example.com\n\n$ cat /etc/resolv.conf\nnameserver 8.8.8.8\n\n$ chronyc tracking | grep 'System time'\nSystem time     : 412.870011 seconds slow of NTP time",
      },
      {
        id: "sssd",
        title: "Draft /etc/sssd/sssd.conf on app02",
        kind: "log",
        body:
          "[sssd]\nservices = nss, pam\ndomains = example.com\n\n[domain/example.com]\nid_provider = ldap\nauth_provider = ldap\nldap_uri = ldap://ldap.example.com\nldap_search_base = dc=example,dc=com\ncache_credentials = True\n\n$ ls -l /etc/sssd/sssd.conf\n-rw-r--r-- 1 root root 241 Dec 18 09:12 /etc/sssd/sssd.conf\n$ systemctl status sssd\n sssd.service - System Security Services Daemon\n   Active: failed (Result: exit-code)\n sssd[612]: Config file is world readable.",
      },
    ],
    parts: [
      {
        id: "why",
        kind: "multi",
        lesson: 1,
        prompt: "Which are real problems with local accounts on every server that a central directory solves? Choose all that apply.",
        options: [
          { id: "a", label: "Leavers must be removed on every server, and one forgotten account stays a way in." },
          { id: "b", label: "The same person can have different UIDs on different servers, which breaks file ownership on shared storage." },
          { id: "c", label: "Passwords change in one place and apply everywhere, so there is one account to disable." },
          { id: "d", label: "Local accounts cannot have passwords." },
        ],
        answer: ["a", "b", "c"],
        explanation:
          "Lesson 1: with local accounts each server has its own /etc/passwd, so removing a user means touching every server and UIDs can disagree. A directory gives one account, one password and one place to disable access. Local accounts can of course have passwords.",
      },
      {
        id: "first",
        kind: "order",
        lesson: 4,
        prompt: "Put the steps to get app02 ready to join and then join it in a sensible order.",
        items: [
          { id: "join", label: "sudo realm join --user=administrator example.com" },
          { id: "dns", label: "Point the server at the domain's DNS servers so realm discover can find the domain" },
          { id: "time", label: "Fix the clock with chrony so it is within five minutes of the domain controller" },
          { id: "discover", label: "realm discover example.com" },
          { id: "verify", label: "realm list, then id alice@example.com" },
        ],
        answer: ["dns", "time", "discover", "join", "verify"],
        explanation:
          "Lesson 4: realm discover finds the domain through DNS SRV records, so DNS comes first. Kerberos fails when the clock is more than five minutes out (app02 is about 413 seconds slow, over the limit). Then discover, join, and verify with realm list and id.",
      },
      {
        id: "dnsfault",
        kind: "single",
        lesson: 5,
        prompt: "Why did realm discover example.com fail with \"Couldn't find domain\"?",
        options: [
          { id: "a", label: "The server resolves through 8.8.8.8, a public resolver that cannot answer the domain's internal SRV records such as _ldap._tcp.example.com." },
          { id: "b", label: "The realm name must be typed in lower case in Kerberos commands." },
          { id: "c", label: "sssd is stopped, so realm cannot run." },
          { id: "d", label: "LDAP uses port 636 so port 389 is closed." },
        ],
        answer: "a",
        explanation:
          "Lessons 4 and 5: realm discover looks up SRV records in DNS, so the server must use the domain's DNS servers. Check with dig +short SRV _ldap._tcp.example.com before blaming anything else.",
      },
      {
        id: "sssdfix",
        kind: "multi",
        lesson: 3,
        prompt: "SSSD will not start and the draft sends passwords in clear text. Which fixes are needed in the draft? Choose all that apply.",
        options: [
          { id: "a", label: "chmod 600 /etc/sssd/sssd.conf, owned by root, because SSSD refuses a world-readable file." },
          { id: "b", label: "Change ldap_uri to ldaps://ldap.example.com (or use StartTLS) so the password is encrypted." },
          { id: "c", label: "Restart sssd after the change, for example with systemctl restart sssd." },
          { id: "d", label: "Delete cache_credentials so users can never log in offline." },
        ],
        answer: ["a", "b", "c"],
        explanation:
          "Lesson 3: sssd.conf must be root-owned with mode 600, which is what the log says. Lesson 2: a plain ldap:// bind exposes the password, so use LDAPS or StartTLS. Edits only take effect after restarting sssd. cache_credentials is what lets people who logged in before still authenticate offline.",
      },
      {
        id: "access",
        kind: "single",
        lesson: 4,
        prompt: "After the join, all 400 staff can log in to app02. How do you allow only linux-admins?",
        options: [
          { id: "a", label: "sudo realm deny --all, then sudo realm permit --groups 'linux-admins@example.com'." },
          { id: "b", label: "Delete /etc/krb5.keytab so other users cannot use Kerberos." },
          { id: "c", label: "Edit /etc/passwd by hand and remove the other users." },
          { id: "d", label: "Do nothing, because a join already limits logins to administrators." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: by default any domain user may log in after a join. realm deny --all followed by realm permit --groups limits it. Deleting the keytab would break the machine's own trust in the domain, and directory users are not in /etc/passwd anyway.",
      },
      {
        id: "newhire",
        kind: "table",
        lesson: 5,
        prompt: "A new hire, Sam, cannot log in. Match each check result to the layer it points at.",
        columns: ["Layer"],
        rows: [
          { id: "r-id", label: "getent passwd sam@example.com returns nothing", cells: [{ id: "c-id", column: "Layer" }] },
          { id: "r-auth", label: "id sam works but the password is rejected after a password reset today", cells: [{ id: "c-auth", column: "Layer" }] },
          { id: "r-acc", label: "Sam is not in linux-admins and the log says access denied by realm permit", cells: [{ id: "c-acc", column: "Layer" }] },
          { id: "r-cache", label: "Sam was added to linux-admins 10 minutes ago but id sam still shows the old groups", cells: [{ id: "c-cache", column: "Layer" }] },
        ],
        options: [
          { id: "identity", label: "Identity: SSSD cannot find the user (check DNS, the domain status and the search base)" },
          { id: "authn", label: "Authentication: the credential or Kerberos ticket is wrong or expired" },
          { id: "access", label: "Access: a permit or access rule refuses a valid user" },
          { id: "cache", label: "Stale SSSD cache: run sss_cache -E" },
        ],
        answer: { "c-id": "identity", "c-auth": "authn", "c-acc": "access", "c-cache": "cache" },
        explanation:
          "Lesson 5: work from the bottom up. No result from getent means identity, not authentication. A user that exists but fails is authentication. A valid user refused by a permit rule is access. SSSD returns cached data until it expires, so sss_cache -E clears it after a server-side group change.",
      },
    ],
  },
  {
    path: "linux-administration",
    module: "building-images-and-compose",
    slug: "containerise-a-two-tier-app",
    ticket: {
      id: "REQ-3053",
      title: "Containerise a Two-Tier App",
      priority: "Normal",
      from: "Dana Fisher, Application Owner",
      request:
        "Package the app and its database so they start with one command. Write the Containerfile, a compose file, and keep secrets out of both the image and the repository.",
      requirements: [
        "Use the evidence on this page: Dana's note, the first Containerfile draft and the first compose draft.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Dana's note",
        kind: "email",
        body:
          "Subject: Containerising the orders app\n\nHi,\nThe orders app is a small Python web service on port 8000 that talks to PostgreSQL. Right now someone installs both by hand on a VM. I want one command that starts both, data that survives a restart, and nothing sensitive stored in the image or committed to Git.\nThanks, Dana",
      },
      {
        id: "containerfile",
        title: "Containerfile draft",
        kind: "log",
        body:
          "FROM docker.io/library/python:latest\nCOPY . .\nRUN pip install -r requirements.txt\nENV DB_PASSWORD=orders-prod-2026\nEXPOSE 8000\nCMD python3 app.py\n\n(the build context also contains .git and .env)\n(every code change takes 4 minutes because all packages reinstall)",
      },
      {
        id: "compose",
        title: "compose.yaml draft",
        kind: "log",
        body:
          "services:\n  web:\n    build: .\n    ports:\n      - \"8000:8000\"\n    environment:\n      DB_HOST: localhost\n    depends_on:\n      - db\n  db:\n    image: docker.io/library/postgres:16\n    ports:\n      - \"5432:5432\"\n    environment:\n      POSTGRES_PASSWORD: orders-prod-2026\n\n$ docker compose up -d && docker compose logs web\nweb-1  | could not connect to server: Connection refused (localhost:5432)",
      },
    ],
    parts: [
      {
        id: "containerfile",
        kind: "multi",
        lesson: 1,
        prompt: "Which changes fix the Containerfile's build recipe? Choose all that apply.",
        options: [
          { id: "a", label: "Pin the base image to a version tag such as python:3.12-slim instead of latest." },
          { id: "b", label: "Use the exec form, CMD [\"python3\", \"app.py\"], so signals such as SIGTERM reach the program." },
          { id: "c", label: "Add a .containerignore (or .dockerignore) that excludes .git and .env from the build context." },
          { id: "d", label: "Replace EXPOSE 8000 with nothing, because EXPOSE publishes the port to the host." },
        ],
        answer: ["a", "b", "c"],
        explanation:
          "Lesson 1: pin the base tag so a rebuild next month gives the same result, use the exec form so signals reach your program, and use an ignore file to keep .git and local secrets out of the build context. EXPOSE only documents a port; publishing happens at run time with -p, so it is harmless.",
      },
      {
        id: "cache",
        kind: "order",
        lesson: 2,
        prompt: "Every code change reinstalls all packages. Put the instructions in an order that lets the build cache skip the install when only code changes.",
        items: [
          { id: "copyall", label: "COPY . ." },
          { id: "from", label: "FROM docker.io/library/python:3.12-slim" },
          { id: "pip", label: "RUN pip install --no-cache-dir -r requirements.txt" },
          { id: "workdir", label: "WORKDIR /app" },
          { id: "copyreq", label: "COPY requirements.txt ." },
        ],
        answer: ["from", "workdir", "copyreq", "pip", "copyall"],
        explanation:
          "Lesson 2: the builder reuses a cached layer while an instruction and everything before it are unchanged. Copy only requirements.txt, install, and then copy the source, so a code edit rebuilds only the last layer.",
      },
      {
        id: "secret",
        kind: "single",
        lesson: 5,
        prompt: "The draft has ENV DB_PASSWORD=orders-prod-2026. What is wrong and what is the fix?",
        options: [
          { id: "a", label: "ENV is stored in the image and readable from podman history or inspect, so remove it and supply the password at run time, for example from an .env file kept out of Git." },
          { id: "b", label: "Nothing is wrong, because a private registry makes image contents safe." },
          { id: "c", label: "Move it to ARG, because build arguments are not stored in the image." },
          { id: "d", label: "Delete it in a later RUN step, which removes it from the earlier layer." },
        ],
        answer: "a",
        explanation:
          "Lesson 5: anything in ENV, COPY or a build argument can be read from the image's history, and layers are kept even if a later step deletes the file. Lesson 3: read secrets at run time from an .env file that is not committed, or from secrets support.",
      },
      {
        id: "hostname",
        kind: "single",
        lesson: 4,
        prompt: "The web container logs Connection refused on localhost:5432. Why, and what should DB_HOST be?",
        options: [
          { id: "a", label: "Inside a container localhost is the container itself. On the project network compose creates, the database is reached by its service name, so DB_HOST should be db." },
          { id: "b", label: "PostgreSQL needs port 5432 published to the host, and DB_HOST should be the host's address." },
          { id: "c", label: "The web service must be given the database's container IP address, which never changes." },
          { id: "d", label: "Containers cannot talk to each other without --privileged." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: localhost inside a container is itself. Compose creates a network for the project with built-in DNS, so web reaches the database at the host name db. Container IP addresses change when containers are recreated.",
      },
      {
        id: "compose",
        kind: "multi",
        lesson: 3,
        prompt: "Which changes make the compose file correct and safe? Choose all that apply.",
        options: [
          { id: "a", label: "Add a healthcheck to db (for example pg_isready) and use depends_on with condition: service_healthy, because depends_on alone only controls start order." },
          { id: "b", label: "Mount a named volume at /var/lib/postgresql/data so the data survives recreating the containers." },
          { id: "c", label: "Read the password from ${DB_PASSWORD} in an .env file that is not committed, instead of writing it in the file." },
          { id: "d", label: "Run docker compose down -v after every change to start clean." },
        ],
        answer: ["a", "b", "c"],
        explanation:
          "Lesson 3: a database container can be running long before it accepts connections, so use a healthcheck with service_healthy. Named volumes keep database files, and secrets belong in an uncommitted .env file. down -v deletes the data volume, which is a common accident.",
      },
      {
        id: "exposure",
        kind: "table",
        lesson: 5,
        prompt: "Decide for each item whether it should be published to the host, kept internal to the compose network, or hardened for the application container.",
        columns: ["Decision"],
        rows: [
          { id: "r-web", label: "The web service's port 8000, which users reach", cells: [{ id: "c-web", column: "Decision" }] },
          { id: "r-db", label: "PostgreSQL port 5432, used only by the web container", cells: [{ id: "c-db", column: "Decision" }] },
          { id: "r-user", label: "The user the web container runs as", cells: [{ id: "c-user", column: "Decision" }] },
        ],
        options: [
          { id: "publish", label: "Publish it with ports: so users can reach it" },
          { id: "internal", label: "Do not publish it; only containers on the same network can reach it" },
          { id: "nonroot", label: "A non-root user set with USER, with capabilities dropped where the app allows" },
          { id: "root", label: "Root, because it is the default" },
        ],
        answer: { "c-web": "publish", "c-db": "internal", "c-user": "nonroot" },
        explanation:
          "Lessons 4 and 5: publish only what users need. A database reached only by the web container needs no published port. Do not run the application as root; add USER and use options such as --cap-drop=ALL and no-new-privileges where the application allows.",
      },
    ],
  },
  {
    path: "linux-administration",
    module: "virtualisation-with-kvm",
    slug: "host-test-vms-on-a-linux-server",
    ticket: {
      id: "REQ-3054",
      title: "Host Test VMs on a Linux Server",
      priority: "Normal",
      from: "Dana Fisher, Application Owner",
      request:
        "Developers need three identical test VMs. Check that the new server can host them, build one base VM, clone it three times from that template and manage them with virsh.",
      requirements: [
        "Use the evidence on this page: Dana's note, the host check output and the clone attempt.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Dana's note",
        kind: "email",
        body:
          "Subject: Three test VMs\n\nHi,\nThe developers want three Debian 12 test VMs on the new server kvm01. They must be independent, each reachable from the host, and I want the commands written down so anyone can repeat them. Please do not hand-install the OS three times.\nThanks, Dana",
      },
      {
        id: "host",
        title: "Host check on kvm01",
        kind: "log",
        body:
          "$ grep -E -c '(vmx|svm)' /proc/cpuinfo\n0\n$ ls -l /dev/kvm\nls: cannot access '/dev/kvm': No such file or directory\n$ virsh list --all   (run as a normal user)\n Id   Name   State\n--------------------\n\n$ sudo virsh list --all\n Id   Name        State\n------------------------\n -    test-base   shut off",
      },
      {
        id: "clone",
        title: "Clone attempt",
        kind: "log",
        body:
          "$ sudo virt-clone --original test-base --name test-01 --auto-clone\n(works)\n$ sudo virsh start test-01 && ssh dev@192.168.122.57\nhostname: debian\n$ ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub   (on test-01, and again on test-02)\n256 SHA256:Hb3... root@debian   <- same fingerprint on both clones\n\n$ sudo virsh destroy test-01\nDomain 'test-01' destroyed\n(Dana asks: \"did that delete the VM?\")",
      },
    ],
    parts: [
      {
        id: "hardware",
        kind: "single",
        lesson: 1,
        prompt: "The vmx/svm count is 0 and /dev/kvm is missing. What is the most likely cause and the next step?",
        options: [
          { id: "a", label: "The CPU's virtualisation extension (Intel VT-x or AMD-V) is switched off in firmware, or kvm01 is itself a VM without nested virtualisation. Enable it in the BIOS or UEFI (or turn nested virtualisation on) and check again." },
          { id: "b", label: "libvirtd is not installed. Installing it creates /dev/kvm." },
          { id: "c", label: "The user is not in the libvirt group, which hides the CPU flags." },
          { id: "d", label: "KVM needs the vmx flag removed from /proc/cpuinfo." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: KVM uses Intel VT-x (vmx) or AMD-V (svm). Without them, or with them off in firmware, /dev/kvm does not exist. Inside another VM, nested virtualisation must be enabled. Installing libvirt does not add the CPU feature.",
      },
      {
        id: "visible",
        kind: "single",
        lesson: 3,
        prompt: "virsh list --all as a normal user shows nothing, but sudo virsh list --all shows test-base. Why?",
        options: [
          { id: "a", label: "Without sudo, virsh connects to the user session (qemu:///session) instead of the system connection (qemu:///system), so the VMs created as root are in the other one." },
          { id: "b", label: "The VM was destroyed and sudo restored it." },
          { id: "c", label: "virsh list only works as root on every distribution." },
          { id: "d", label: "The VM is hidden until autostart is enabled." },
        ],
        answer: "a",
        explanation:
          "Lessons 1 and 3: the user session and the system connection are separate. Use sudo, or virsh -c qemu:///system, or join the libvirt group so system VMs can be managed without sudo.",
      },
      {
        id: "template",
        kind: "order",
        lesson: 5,
        prompt: "Put the steps to turn test-base into three independent test VMs in a sensible order.",
        items: [
          { id: "clone", label: "virt-clone --original test-base --name test-01 --auto-clone (and again for 02 and 03)" },
          { id: "update", label: "Build test-base once, update it and clean it" },
          { id: "sysprep", label: "sudo virt-sysprep -d test-base" },
          { id: "shutdown", label: "sudo virsh shutdown test-base" },
          { id: "list", label: "sudo virsh list --all" },
        ],
        answer: ["update", "shutdown", "sysprep", "clone", "list"],
        explanation:
          "Lesson 5: build and clean a template once, shut it down (cloning a running VM gives an inconsistent disk), run virt-sysprep so clones do not share a hostname, SSH host keys and machine ID, clone for each request, and then check with virsh list --all.",
      },
      {
        id: "identity",
        kind: "single",
        lesson: 5,
        prompt: "test-01 and test-02 show the same hostname and SSH host key fingerprint. What went wrong?",
        options: [
          { id: "a", label: "The template was cloned without virt-sysprep, so every clone kept the original's hostname, SSH host keys and machine ID." },
          { id: "b", label: "virt-clone does not copy disks, so both machines share one." },
          { id: "c", label: "The VMs are on the NAT network, which copies SSH keys between guests." },
          { id: "d", label: "Snapshots always duplicate host keys." },
        ],
        answer: "a",
        explanation:
          "Lesson 5: virt-clone gives a new name, UUID and MAC address, but the guest's hostname, SSH host keys and machine ID are inside the disk. virt-sysprep (or cloud-init for cloud images) removes them so each clone is unique.",
      },
      {
        id: "destroy",
        kind: "table",
        lesson: 3,
        prompt: "Dana asked whether virsh destroy deleted test-01. Match each command to what it really does.",
        columns: ["What it does"],
        rows: [
          { id: "r-destroy", label: "virsh destroy test-01", cells: [{ id: "c-destroy", column: "What it does" }] },
          { id: "r-shutdown", label: "virsh shutdown test-01", cells: [{ id: "c-shutdown", column: "What it does" }] },
          { id: "r-undefine", label: "virsh undefine test-01 --remove-all-storage", cells: [{ id: "c-undefine", column: "What it does" }] },
          { id: "r-auto", label: "virsh autostart test-01", cells: [{ id: "c-auto", column: "What it does" }] },
        ],
        options: [
          { id: "poweroff", label: "Immediate power-off, like pulling the plug; the VM and its disk remain" },
          { id: "clean", label: "A clean shutdown, like pressing the power button" },
          { id: "remove", label: "Removes the definition and its disk images" },
          { id: "boot", label: "Starts the VM when the host boots" },
        ],
        answer: { "c-destroy": "poweroff", "c-shutdown": "clean", "c-undefine": "remove", "c-auto": "boot" },
        explanation:
          "Lesson 3: destroy only powers a VM off and can corrupt the guest's filesystem, so prefer shutdown. undefine removes the definition, and the disks too only with --remove-all-storage. autostart starts the VM when the host boots.",
      },
      {
        id: "network",
        kind: "multi",
        lesson: 4,
        prompt: "The VMs get 192.168.122.x addresses. Which statements are true about this setup? Choose all that apply.",
        options: [
          { id: "a", label: "The default network is NAT behind the virbr0 bridge, with its own DHCP and DNS, so the host and guests can reach each other and guests reach out." },
          { id: "b", label: "Machines elsewhere on the LAN cannot reach these VMs unless ports are forwarded or the VM is attached to a bridge that includes the host's physical interface." },
          { id: "c", label: "virsh domifaddr test-01 shows the address to use with ssh from the host." },
          { id: "d", label: "qcow2 images take their full virtual size on disk immediately." },
        ],
        answer: ["a", "b", "c"],
        explanation:
          "Lesson 4: the default network is NAT on virbr0, usually 192.168.122.0/24, so outside machines cannot reach in without a bridge such as --network bridge=br0. Lesson 3: virsh domifaddr shows addresses. qcow2 grows as data is written (thin provisioning), which is why host disk space needs watching.",
      },
    ],
  },
  {
    path: "linux-administration",
    module: "linux-in-the-cloud",
    slug: "launch-and-secure-a-cloud-linux-instance",
    ticket: {
      id: "REQ-3055",
      title: "Launch and Secure a Cloud Linux Instance",
      priority: "Normal",
      from: "Elena Park, IT Director",
      request:
        "Launch a Linux instance configured by cloud-init, reachable only on SSH from the office. Login must be by key, and the test instance must be gone, with nothing left billing, when we are done.",
      requirements: [
        "Use the evidence on this page: Elena's note, the image list and the first launch attempts.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Elena's note",
        kind: "note",
        body:
          "We need a small web test server in the cloud for the intranet team. It should set itself up on first boot, so nobody has to log in and make hand-made changes. Only the office (public range 203.0.113.0/24) may reach it, and only to log in over SSH. No passwords anywhere. When the test is over, I do not want a forgotten server or disk on the bill.",
      },
      {
        id: "images",
        title: "Images and size on offer",
        kind: "table",
        body:
          "Image | Publisher | Architecture\nubuntu-24-x86 | Distribution's official images | x86_64\nubuntu-24-arm | Distribution's official images | arm64\nubuntu-custom-web | Unknown uploader | x86_64\nInstance type t3.micro | | x86_64",
      },
      {
        id: "attempts",
        title: "First attempts",
        kind: "log",
        body:
          "$ ssh -i ~/.ssh/office-key ubuntu@198.51.100.20\nssh: connect to host 198.51.100.20 port 22: Connection timed out\n$ ssh -i ~/.ssh/office-key ec2-user@198.51.100.21\nec2-user@198.51.100.21: Permission denied (publickey).\n$ ssh -i ~/.ssh/office-key.pem ubuntu@198.51.100.22\nWARNING: UNPROTECTED PRIVATE KEY FILE!\nPermissions 0644 for 'office-key.pem' are too open.",
      },
    ],
    parts: [
      {
        id: "image",
        kind: "single",
        lesson: 2,
        prompt: "Which image should the launch use with instance type t3.micro?",
        options: [
          { id: "a", label: "ubuntu-24-x86, an official image whose architecture matches the instance type." },
          { id: "b", label: "ubuntu-24-arm, because the newest architecture is always cheapest." },
          { id: "c", label: "ubuntu-custom-web, because it already contains a web server." },
          { id: "d", label: "Any image; the architecture is chosen automatically to match." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: pick an image from a trusted publisher, such as the distribution's official images, and check that its architecture (x86_64 or arm64) matches the instance type. A mismatch makes the launch fail.",
      },
      {
        id: "userdata",
        kind: "single",
        lesson: 3,
        prompt: "Which user data will cloud-init accept and apply on first boot, without putting a secret in it?",
        options: [
          { id: "a", label: "A file whose first line is #cloud-config, indented with spaces, installing nginx and adding admin with an ssh_authorized_keys public key." },
          { id: "b", label: "The same YAML, but with a blank first line and the heading # cloud config." },
          { id: "c", label: "The same YAML, indented with tabs so the keys line up neatly." },
          { id: "d", label: "The same YAML, with the admin password and private key written in for convenience." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: the first line must be exactly #cloud-config and YAML must use spaces, not tabs. User data is not secret, since anyone who can log in can read it, so use a public key and never passwords or private keys.",
      },
      {
        id: "errors",
        kind: "table",
        lesson: 4,
        prompt: "Match each of Elena's first attempts to what it tells you.",
        columns: ["Meaning"],
        rows: [
          { id: "r-timeout", label: "Connection timed out on port 22", cells: [{ id: "c-timeout", column: "Meaning" }] },
          { id: "r-denied", label: "Permission denied (publickey) on ec2-user", cells: [{ id: "c-denied", column: "Meaning" }] },
          { id: "r-unprot", label: "UNPROTECTED PRIVATE KEY FILE", cells: [{ id: "c-unprot", column: "Meaning" }] },
        ],
        options: [
          { id: "path", label: "The network path is blocked, for example by a security group or routing" },
          { id: "login", label: "The network works; the key or the login user name is wrong" },
          { id: "perm", label: "The key file is readable by others; run chmod 600 on it" },
          { id: "down", label: "The instance has been terminated" },
          { id: "tls", label: "The server's certificate has expired" },
        ],
        answer: { "c-timeout": "path", "c-denied": "login", "c-unprot": "perm" },
        explanation:
          "Lesson 4: a time-out means the network path is blocked, while Permission denied means the network works and the key or user name is wrong (Ubuntu images use ubuntu, not ec2-user). ssh refuses a private key that others can read, so chmod 600 it.",
      },
      {
        id: "access",
        kind: "multi",
        lesson: 4,
        prompt: "Which choices meet Elena's access requirements? Choose all that apply.",
        options: [
          { id: "a", label: "Make your own key with ssh-keygen -t ed25519 and upload only the public key." },
          { id: "b", label: "Add a security group rule allowing tcp port 22 from 203.0.113.0/24 only." },
          { id: "c", label: "Allow tcp port 22 from 0.0.0.0/0 for now, and tighten it later." },
          { id: "d", label: "Require IMDSv2 on the new instance." },
          { id: "e", label: "Upload the private key so the provider can install it for you." },
        ],
        answer: ["a", "b", "d"],
        explanation:
          "Lesson 4: the private key stays with you and only the public half is uploaded, and a rule with a specific CIDR range keeps SSH off the open internet. Lesson 6 adds that new instances should require the token-based IMDSv2. Opening port 22 to the world is the classic mistake.",
      },
      {
        id: "sequence",
        kind: "order",
        lesson: 3,
        prompt: "Put the launch, test and cleanup steps in order.",
        items: [
          { id: "launch", label: "Launch with aws ec2 run-instances, passing --user-data file://cloud-init.yaml" },
          { id: "check", label: "Check the file with cloud-init schema --config-file cloud-init.yaml" },
          { id: "wait", label: "Run cloud-init status --wait on the instance and read /var/log/cloud-init-output.log" },
          { id: "ssh", label: "Log in from the office with ssh -i ~/.ssh/office-key ubuntu@<public-ip> and confirm the web server runs" },
          { id: "tear", label: "Terminate the instance, then check describe-instances, describe-volumes and describe-addresses" },
        ],
        answer: ["check", "launch", "wait", "ssh", "tear"],
        explanation:
          "Lessons 3 and 5: user data is read at first boot, so check it before launching because a fix later means a new instance. Then watch cloud-init finish, test access, and clean up by confirming that no instance, disk or address is left.",
      },
      {
        id: "cleanup",
        kind: "single",
        lesson: 5,
        prompt: "The test is finished. What leaves nothing behind that bills?",
        options: [
          { id: "a", label: "Stop the instance. A stopped instance costs nothing." },
          { id: "b", label: "Terminate it, then confirm no volumes or addresses remain and delete the test security group and key pair if not needed." },
          { id: "c", label: "Reboot it so the test state is cleared." },
          { id: "d", label: "Remove its tags so it drops out of the billing report." },
        ],
        answer: "b",
        explanation:
          "Lesson 5: a stopped instance stops compute charges but its disks still cost money, and a public address may remain. Terminating deletes the instance and, by default, its root volume. Check volumes and addresses and delete what the test created. Terminating cannot be undone, so check the instance ID and name first.",
      },
    ],
  },
  {
    path: "linux-administration",
    module: "selinux",
    slug: "fix-a-web-app-blocked-by-selinux",
    ticket: {
      id: "INC-3036",
      title: "Fix a Web App Blocked by SELinux",
      priority: "High",
      from: "Dana Fisher, Application Owner",
      request:
        "The intranet web app on app01 (Rocky Linux) returns 403 Forbidden, but only when SELinux is enforcing. A colleague says it works with SELinux off and wants to leave it off. Fix it properly and keep SELinux enforcing.",
      requirements: [
        "Use the evidence on this page: Dana's note, the file listing and the audit log excerpt.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Dana's note",
        kind: "email",
        body:
          "Subject: INC-3036 403 on the new report pages\n\nHi,\nWe moved the report pages to /srv/reports with mv from my home folder because the disk there is bigger. Apache is configured to serve /srv/reports and the permissions are fine (I even tried chmod 755). It works if Sam runs setenforce 0, so he wants to set SELINUX=disabled and move on. Please do not do that.\nDana",
      },
      {
        id: "listing",
        title: "On app01 (console)",
        kind: "log",
        body:
          "$ getenforce\nEnforcing\n\n$ ls -ldZ /srv/reports /var/www/html\ndrwxr-xr-x. root root unconfined_u:object_r:user_home_t:s0 /srv/reports\ndrwxr-xr-x. root root system_u:object_r:httpd_sys_content_t:s0 /var/www/html\n\n$ ls -Z /srv/reports\nunconfined_u:object_r:user_home_t:s0 index.html",
      },
      {
        id: "avc",
        title: "Audit log excerpt",
        kind: "log",
        body:
          "$ sudo ausearch -m AVC -ts recent\ntype=AVC msg=audit(1765897200.123:412): avc:  denied  { read } for  pid=1423 comm=\"httpd\" name=\"index.html\" scontext=system_u:system_r:httpd_t:s0 tcontext=unconfined_u:object_r:user_home_t:s0 tclass=file permissive=0",
      },
    ],
    parts: [
      {
        id: "cause",
        kind: "single",
        lesson: 1,
        prompt:
          "Standard permissions are fine and the page works in permissive mode. What does that tell you?",
        options: [
          { id: "a", label: "SELinux policy, the second check on top of standard permissions, is refusing the access. The cause is a label, boolean or port, not the mode bits." },
          { id: "b", label: "The permissions are wrong, so run chmod 777 on the folder." },
          { id: "c", label: "Apache is broken, so reinstall it." },
          { id: "d", label: "SELinux is a bug and should be disabled for good." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: a request must pass both DAC and SELinux policy. When behaviour changes only with SELinux enforcing, the policy is what refuses it. Disabling SELinux removes a real protection.",
      },
      {
        id: "read",
        kind: "table",
        lesson: 5,
        prompt: "Read the AVC denial as a sentence. Pick the value for each field.",
        columns: ["Value"],
        rows: [
          { id: "r-s", label: "Source (the process, scontext type)", cells: [{ id: "c-s", column: "Value" }] },
          { id: "r-p", label: "Permission refused", cells: [{ id: "c-p", column: "Value" }] },
          { id: "r-t", label: "Target (the file, tcontext type)", cells: [{ id: "c-t", column: "Value" }] },
        ],
        options: [
          { id: "httpd", label: "httpd_t" },
          { id: "home", label: "user_home_t" },
          { id: "read", label: "read" },
          { id: "sys", label: "httpd_sys_content_t" },
          { id: "bind", label: "name_bind" },
        ],
        answer: { "c-s": "httpd", "c-p": "read", "c-t": "home" },
        explanation:
          "Lesson 5: httpd_t was denied read on a file labelled user_home_t. The files kept their home-folder label when they were moved, so the web server type is not allowed to read them.",
      },
      {
        id: "why",
        kind: "single",
        lesson: 2,
        prompt: "Why did the files still carry user_home_t after Dana moved them?",
        options: [
          { id: "a", label: "mv keeps the old label, whereas cp would give the copy the label of its destination." },
          { id: "b", label: "chmod 755 resets the label to the web server type." },
          { id: "c", label: "SELinux labels follow the file owner, and root owns the folder." },
          { id: "d", label: "Labels only change when the server reboots." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: moving a file with mv keeps its old context, a classic cause of denials. Permissions and ownership are separate from the label.",
      },
      {
        id: "fix",
        kind: "order",
        lesson: 4,
        prompt:
          "/srv/reports is a non-standard location. Put the steps in the order that fixes it so the label survives a relabel.",
        items: [
          { id: "restore", label: "Run sudo restorecon -Rv /srv/reports" },
          { id: "retest", label: "Retest the page, and look at ls -Zd /srv/reports" },
          { id: "rule", label: "Run sudo semanage fcontext -a -t httpd_sys_content_t \"/srv/reports(/.*)?\"" },
          { id: "confirm", label: "Confirm the cause with the denial and ls -Z" },
        ],
        answer: ["confirm", "rule", "restore", "retest"],
        explanation:
          "Lesson 4: confirm the cause, add the persistent rule with semanage fcontext, apply it with restorecon (the rule alone changes nothing on disk), then retest.",
      },
      {
        id: "tools",
        kind: "single",
        lesson: 4,
        prompt:
          "Sam suggests sudo chcon -R -t httpd_sys_content_t /srv/reports instead. What is wrong with it as the final fix?",
        options: [
          { id: "a", label: "chcon changes the label but saves no rule, so a later relabel or restorecon undoes it." },
          { id: "b", label: "chcon needs SELinux to be disabled first." },
          { id: "c", label: "chcon only works on files in /var/www." },
          { id: "d", label: "Nothing: chcon is the recommended permanent method." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: chcon is fine for a quick test, but it does not persist. Use semanage fcontext with restorecon for a fix that survives a relabel.",
      },
      {
        id: "next",
        kind: "table",
        lesson: 3,
        prompt:
          "Dana warns that the app will next connect to a database on another host, and will need to listen on port 8888. Pick the fix for each.",
        columns: ["Fix"],
        rows: [
          { id: "r-db", label: "httpd must make outbound network connections to the database", cells: [{ id: "c-db", column: "Fix" }] },
          { id: "r-port", label: "httpd must bind to tcp port 8888", cells: [{ id: "c-port", column: "Fix" }] },
          { id: "r-off", label: "Neither of these needs", cells: [{ id: "c-off", column: "Fix" }] },
        ],
        options: [
          { id: "bool", label: "sudo setsebool -P httpd_can_network_connect on" },
          { id: "port", label: "sudo semanage port -a -t http_port_t -p tcp 8888" },
          { id: "dis", label: "Set SELINUX=disabled in /etc/selinux/config" },
          { id: "perm", label: "Leave the server in permissive mode" },
        ],
        answer: { "c-db": "bool", "c-port": "port", "c-off": "dis" },
        explanation:
          "Lesson 3: a boolean (with -P so it persists) allows outbound connections, and semanage port adds the port to a type httpd may use. Disabling SELinux or staying permissive is not a fix; remember the firewall needs its own rule too.",
      },
    ],
  },
  {
    path: "linux-administration",
    module: "kernel-modules-and-hardware",
    slug: "diagnose-a-misbehaving-network-card",
    ticket: {
      id: "INC-3023",
      title: "Diagnose a Misbehaving Network Card",
      priority: "Normal",
      from: "Tom Reyes, Service Desk Lead",
      request:
        "The new 10 Gb network card in app03 was fitted yesterday and is not detected as a network interface. Find out why and get it working, and make sure it still works after a reboot.",
      requirements: [
        "Use the evidence on this page: Tom's note and the output collected from app03.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Tom's note",
        kind: "email",
        body:
          "Subject: app03 new NIC\n\nThe data centre team fitted the new 10 Gb card in app03 yesterday and ran the patch job afterwards. Only the old onboard port shows up in ip link. I have pasted what I could collect. Please don't power the box off; the app team needs it up.\nTom",
      },
      {
        id: "pci",
        title: "lspci -nn and lspci -k on app03",
        kind: "log",
        body:
          "$ lspci -nn | grep -i ethernet\n02:00.0 Ethernet controller [0200]: Intel Corporation I350 Gigabit Network Connection [8086:1521] (rev 01)\n03:00.0 Ethernet controller [0200]: Intel Corporation Ethernet Controller 10-Gigabit X540-AT2 [8086:1528] (rev 01)\n\n$ lspci -k -s 03:00.0\n03:00.0 Ethernet controller: Intel Corporation Ethernet Controller 10-Gigabit X540-AT2 (rev 01)\n\tKernel modules: ixgbe",
      },
      {
        id: "kernel",
        title: "Kernel and modules",
        kind: "log",
        body:
          "$ uname -r\n6.8.0-45-generic\n\n$ ls /boot/vmlinuz-*\n/boot/vmlinuz-6.8.0-45-generic  /boot/vmlinuz-6.8.0-52-generic\n\n$ lsmod | grep -E 'igb|ixgbe'\nigb                   319488  0\n\n$ grep -r ixgbe /etc/modprobe.d/ /etc/modules-load.d/\n/etc/modprobe.d/local-blacklist.conf:blacklist ixgbe",
      },
      {
        id: "dmesg",
        title: "sudo dmesg -T | grep -i -E 'ixgbe|0000:03'",
        kind: "log",
        body:
          "[Fri Dec 18 08:41:12 2026] pci 0000:03:00.0: [8086:1528] type 00 class 0x020000\n[Fri Dec 18 08:41:12 2026] pci 0000:03:00.0: reg 0x10: [mem 0xd0000000-0xd03fffff 64bit pref]\n[Fri Dec 18 08:41:12 2026] pci 0000:03:00.0: PME# supported from D0 D3hot D3cold",
      },
    ],
    parts: [
      {
        id: "layer",
        kind: "single",
        lesson: 3,
        prompt:
          "The new card is in the lspci output but has no network interface. Where does the fault sit?",
        options: [
          { id: "a", label: "In software. The card is on the PCI bus, so seating, power and the slot are fine, but no driver is bound to it." },
          { id: "b", label: "In the slot or the card itself. A card that is not on the bus needs reseating." },
          { id: "c", label: "In DNS, because the interface has no name." },
          { id: "d", label: "In the BIOS, which must hide the card before Linux can see it." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: if a card is not in lspci the problem is below the operating system. This one is listed, with vendor and device ids 8086:1528, and lspci -k shows no \"Kernel driver in use\" line. A listed device with no driver bound is a software problem.",
      },
      {
        id: "module",
        kind: "single",
        lesson: 3,
        prompt: "Which kernel module should drive the new card, and is it loaded?",
        options: [
          { id: "a", label: "ixgbe, named on the Kernel modules line. It is not in lsmod, so it is not loaded." },
          { id: "b", label: "igb. It is in lsmod, so the new card is already working." },
          { id: "c", label: "ixgbe, and it is loaded because the grep of /etc/modprobe.d found it." },
          { id: "d", label: "None. The card needs no module." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: lspci -k lists the modules that could handle a device. igb drives the old onboard I350 port, which is why that port still works. ixgbe is missing from lsmod, and a line in a config file does not mean a module is loaded.",
      },
      {
        id: "why",
        kind: "multi",
        lesson: 2,
        prompt: "Why did the kernel not load ixgbe for the new card? Select every statement that the evidence supports.",
        options: [
          { id: "a", label: "A blacklist ixgbe line in /etc/modprobe.d/local-blacklist.conf stops it loading automatically by alias." },
          { id: "b", label: "dmesg shows the card was found on the bus but has no driver lines at all, which fits a driver that never loaded." },
          { id: "c", label: "The module file is corrupt, which the dmesg output proves." },
          { id: "d", label: "A blacklist also stops anyone loading the module by hand with modprobe." },
          { id: "e", label: "The card has failed, because dmesg shows PME# supported." },
        ],
        answer: ["a", "b"],
        explanation:
          "Lesson 2: a blacklist stops automatic loading by alias, but you can still load the module by hand; an install line with /bin/false blocks it harder. Lesson 5: dmesg shows the pci lines for the device and nothing from a driver. The PME# line is normal power-management information.",
      },
      {
        id: "kernelrun",
        kind: "single",
        lesson: 1,
        prompt:
          "The patch job installed kernel 6.8.0-52, but uname -r shows 6.8.0-45. What does that mean for this ticket?",
        options: [
          { id: "a", label: "The new kernel is installed but not running until the server reboots. Do not remove the old kernel, and fix the module without waiting for the reboot." },
          { id: "b", label: "The patch failed and must be run again." },
          { id: "c", label: "The new kernel is already in use; uname -r simply prints the older version." },
          { id: "d", label: "Remove the 6.8.0-45 kernel now so only one is left." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: a new kernel is not used until you reboot, so uname -r still shows the old one. Keep an older kernel installed as a fallback, and remember modules are stored per kernel release in /lib/modules.",
      },
      {
        id: "order",
        kind: "order",
        lesson: 5,
        prompt: "Put the work on this ticket in the order the module teaches.",
        items: [
          { id: "persist", label: "Make the fix persistent and confirm it after a reboot" },
          { id: "dmesg", label: "Read dmesg for errors from the device" },
          { id: "bus", label: "Confirm the device is on the bus with lspci" },
          { id: "load", label: "Load the module and check the interface appears" },
          { id: "driver", label: "Check with lspci -k whether a driver is bound" },
        ],
        answer: ["bus", "driver", "dmesg", "load", "persist"],
        explanation:
          "Lesson 5: confirm the device on the bus, check the driver is bound, read dmesg for errors, fix, then make it persistent. Skipping the first step is how people chase a driver problem on a card that is not even seated.",
      },
      {
        id: "fix",
        kind: "single",
        lesson: 2,
        prompt: "Which fix gets the card working now and keeps it working after a reboot?",
        options: [
          { id: "a", label: "Remove the blacklist ixgbe line, run sudo modprobe ixgbe, then put ixgbe in a file under /etc/modules-load.d/ so it loads at every boot." },
          { id: "b", label: "Run sudo insmod ixgbe.ko from the current directory; it will load at boot as well." },
          { id: "c", label: "Run sudo modprobe ixgbe only. modprobe changes survive a reboot." },
          { id: "d", label: "Add a second blacklist line for igb so the kernel tries ixgbe instead." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: modprobe loads a module with its dependencies, but only until reboot. modules-load.d is the list of modules loaded at every boot, and the blacklist that caused the fault must come out so the module is no longer blocked. insmod does not resolve dependencies.",
      },
      {
        id: "tools",
        kind: "table",
        lesson: 4,
        prompt:
          "While you wait, match each udev job to the command that does it.",
        columns: ["Command"],
        rows: [
          { id: "watch", label: "Watch events live while a device is plugged in", cells: [{ id: "watch-cmd", column: "Command" }] },
          { id: "props", label: "Show the properties a rule could match on", cells: [{ id: "props-cmd", column: "Command" }] },
          { id: "reload", label: "Make udev read edited rules files", cells: [{ id: "reload-cmd", column: "Command" }] },
          { id: "apply", label: "Apply rules to devices that are already present", cells: [{ id: "apply-cmd", column: "Command" }] },
        ],
        options: [
          { id: "monitor", label: "udevadm monitor" },
          { id: "info", label: "udevadm info" },
          { id: "reload", label: "udevadm control --reload" },
          { id: "trigger", label: "udevadm trigger" },
          { id: "lsmod", label: "lsmod" },
        ],
        answer: {
          "watch-cmd": "monitor",
          "props-cmd": "info",
          "reload-cmd": "reload",
          "apply-cmd": "trigger",
        },
        explanation:
          "Lesson 4: udevadm monitor prints events live, udevadm info shows properties, udevadm control --reload reads edited rules, and udevadm trigger applies them to devices that already exist. lsmod lists modules, not udev rules.",
      },
    ],
  },
  {
    path: "linux-administration",
    module: "ansible-roles-variables-and-vault",
    slug: "build-a-reusable-web-server-role",
    ticket: {
      id: "CHG-3050",
      title: "Build a Reusable Web Server Role",
      priority: "Normal",
      from: "Dana Fisher, Application Owner",
      request:
        "Package our web server setup as a role with variables and an encrypted password, so any team can apply it to their servers.",
      requirements: [
        "Parameterise with variables",
        "Use a template",
        "Encrypt secrets",
        "Use the evidence on this page: Dana's note and the current playbook. Complete all seven parts; a part counts only when it is correct, and you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Dana's note",
        kind: "email",
        body:
          "Subject: One web server setup for everyone\n\nHi,\nThree teams now copy our web server playbook and edit it. The port and the site title differ per team, the content of the home page must show the server's own name, nginx should only be reloaded when its configuration really changed, and the stats-page password is currently typed into the playbook in plain text. I would like one role that every team can use, with the password encrypted so the role can live in our Git repository.\nThanks, Dana",
      },
      {
        id: "playbook",
        title: "Current playbook (site.yml)",
        kind: "log",
        body:
          "- hosts: web\n  become: true\n  vars:\n    http_port: 8080\n    site_title: \"Company intranet\"\n    stats_password: \"hunter2\"\n  tasks:\n    - name: Install nginx\n      ansible.builtin.package:\n        name: nginx\n        state: present\n    - name: Deploy nginx configuration\n      ansible.builtin.copy:\n        src: nginx.conf\n        dest: /etc/nginx/nginx.conf\n        mode: 0644\n    - name: Restart nginx\n      ansible.builtin.service:\n        name: nginx\n        state: restarted",
      },
    ],
    parts: [
      {
        id: "layout",
        kind: "table",
        lesson: 4,
        prompt:
          "The role is created with ansible-galaxy role init roles/webserver. Match each part of the old playbook to the folder of the role where it belongs.",
        columns: ["Role folder"],
        rows: [
          { id: "install", label: "The install and configure tasks", cells: [{ id: "install-cell", column: "Role folder" }] },
          { id: "reload", label: "The nginx reload", cells: [{ id: "reload-cell", column: "Role folder" }] },
          { id: "conf", label: "The configuration file that needs the port", cells: [{ id: "conf-cell", column: "Role folder" }] },
          { id: "port", label: "The default port callers may change", cells: [{ id: "port-cell", column: "Role folder" }] },
        ],
        options: [
          { id: "tasks", label: "tasks/main.yml" },
          { id: "handlers", label: "handlers/main.yml" },
          { id: "templates", label: "templates/" },
          { id: "defaults", label: "defaults/main.yml" },
          { id: "vars", label: "vars/main.yml" },
          { id: "meta", label: "meta/main.yml" },
        ],
        answer: { "install-cell": "tasks", "reload-cell": "handlers", "conf-cell": "templates", "port-cell": "defaults" },
        explanation:
          "Lesson 4: a role loads tasks from tasks/main.yml, handlers from handlers/main.yml, templates from templates/ and its lowest-precedence, easy-to-override variables from defaults/main.yml. vars/main.yml is for values that should not normally be overridden.",
      },
      {
        id: "precedence",
        kind: "single",
        lesson: 1,
        prompt:
          "The role's defaults/main.yml sets http_port: 8080, group_vars/web.yml sets http_port: 8081, and the engineer runs ansible-playbook site.yml -e \"http_port=9090\". Which port does nginx use?",
        options: [
          { id: "a", label: "9090, because extra vars from -e have the highest precedence." },
          { id: "b", label: "8080, because the role's own default is always used." },
          { id: "c", label: "8081, because group_vars always beat the command line." },
          { id: "d", label: "The run fails, because a variable may only be set in one place." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: when a variable is set in several places the higher-precedence one wins. Role defaults are the lowest and -e extra vars are the highest, which is why defaults belong in defaults/main.yml.",
      },
      {
        id: "template",
        kind: "single",
        lesson: 2,
        prompt:
          "Which task deploys a home page that shows each server's own name and leaves the file alone when it is already correct?",
        options: [
          { id: "a", label: "ansible.builtin.template with src: index.html.j2, where the template uses {{ inventory_hostname }}, and mode: \"0644\" quoted." },
          { id: "b", label: "ansible.builtin.copy of one static index.html, which gives every server the same page." },
          { id: "c", label: "ansible.builtin.template with mode: 0644 unquoted, which YAML reads as a number." },
          { id: "d", label: "A shell task that runs echo with the hostname on every run." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: the template module renders the Jinja2 file on the control node with each host's variables and is idempotent, so a matching file reports ok. Quote the mode as a string, and use copy only for files that need no per-host values.",
      },
      {
        id: "handler",
        kind: "single",
        lesson: 3,
        prompt:
          "The old playbook restarts nginx on every run. How should the role change this?",
        options: [
          { id: "a", label: "Have the configuration task notify a handler named Reload nginx, so nginx is reloaded once, only when the file changed." },
          { id: "b", label: "Keep the restart as a normal task and run the playbook less often." },
          { id: "c", label: "Move the restart to defaults/main.yml." },
          { id: "d", label: "Add notify with a slightly different name from the handler, to make it optional." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: a handler runs only when a task that notifies it reports changed, at most once per play, after the tasks finish. A name that does not match the handler exactly means it never runs, and reload is preferred to restart because it does not drop connections.",
      },
      {
        id: "build",
        kind: "order",
        lesson: 4,
        prompt:
          "Put the steps of building and trying the role in the order you would do them.",
        items: [
          { id: "use", label: "Apply the role from a play with roles: and become: true" },
          { id: "tasks", label: "Move the tasks into tasks/main.yml and point them at the template" },
          { id: "init", label: "Create the layout with ansible-galaxy role init roles/webserver" },
          { id: "check", label: "Run with --check --diff, then run it for real and run it again" },
          { id: "defaults", label: "Replace hard-coded values with variables and document them in defaults/main.yml" },
        ],
        answer: ["init", "defaults", "tasks", "use", "check"],
        explanation:
          "Lesson 4: create the layout, turn hard-coded values into documented defaults, move the tasks in, apply the role with become: true, then preview the change and run it twice. The second run should change nothing.",
      },
      {
        id: "vault",
        kind: "single",
        lesson: 5,
        prompt:
          "How should the stats-page password be stored so the role can live in Git?",
        options: [
          { id: "a", label: "Encrypted with ansible-vault in group_vars/web/vault.yml as vault_stats_password, referred to by name from a plain variables file." },
          { id: "b", label: "In plain text in defaults/main.yml, because the repository is private." },
          { id: "c", label: "Encrypted, with the vault password file kept in the same repository." },
          { id: "d", label: "Base64-encoded in the playbook, which hides it from a casual reader." },
        ],
        answer: "a",
        explanation:
          "Lesson 5: Vault encrypts the file with AES-256 and the vault_ prefix shows where a value comes from. The vault password must stay outside the repository, and an encoding such as Base64 is not encryption.",
      },
      {
        id: "secrets",
        kind: "multi",
        lesson: 5,
        prompt:
          "What else keeps the secret safe in daily use? Select every one.",
        options: [
          { id: "a", label: "Add no_log: true to the task that handles the password so it is not printed in the output." },
          { id: "b", label: "Keep the vault password file outside the project with permissions 600, or use the organisation's secrets manager." },
          { id: "c", label: "Supply the password at run time with --ask-vault-pass or --vault-password-file." },
          { id: "d", label: "Commit the plain file first and encrypt it later; Git history is private enough." },
          { id: "e", label: "Install a shared role from Ansible Galaxy without reading it, since it is popular." },
        ],
        answer: ["a", "b", "c"],
        explanation:
          "Lesson 5: hide secret output with no_log, keep the vault password out of the repository with restrictive permissions, and supply it at run time. A secret committed in plain text stays in the Git history, so it must be changed, and a shared Galaxy role runs with your privileges, so read it first.",
      },
    ],
  },
  {
    path: "linux-administration",
    module: "introduction-to-kubernetes-for-linux-admins",
    slug: "deploy-and-scale-a-simple-app",
    ticket: {
      id: "REQ-3058",
      title: "Deploy and Scale a Simple App",
      priority: "Normal",
      from: "Dana Fisher, Application Owner",
      request:
        "Deploy the demo app with three replicas and expose it inside the cluster. The team is trying Kubernetes for the first time, so the deployment must be repeatable from a manifest and checked, not typed in by hand.",
      requirements: [
        "Use the evidence on this page: Dana's note, your kubectl contexts, the first manifest and a node report.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Dana's note",
        kind: "note",
        body:
          "The demo app is the web server image nginx, version 1.27. I want it in the namespace web of our dev cluster, three copies running, and one stable name inside the cluster that other apps can use. Please keep the YAML in Git so anyone can rebuild it.",
      },
      {
        id: "contexts",
        title: "kubectl config get-contexts",
        kind: "log",
        body:
          "CURRENT  NAME          CLUSTER       NAMESPACE\n*        prod-cluster  prod-cluster  default\n         dev-cluster   dev-cluster   web",
      },
      {
        id: "manifest",
        title: "First draft of web.yaml",
        kind: "log",
        body:
          "apiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: web\nspec:\n  replicas: 3\n  selector:\n    matchLabels:\n      app: web\n  template:\n    metadata:\n      labels:\n        app: webapp\n    spec:\n      containers:\n        - name: web\n          image: nginx:latest\n          ports:\n            - containerPort: 80",
      },
      {
        id: "node",
        title: "kubectl describe node worker-2 (excerpt)",
        kind: "log",
        body:
          "Conditions:\n  Type            Status\n  MemoryPressure  False\n  DiskPressure    True\n  Ready           True\nEvents:\n  Warning  EvictionThresholdMet  kubelet  Attempting to reclaim ephemeral-storage\n\nSeveral pods on worker-2 show STATUS Evicted.",
      },
    ],
    parts: [
      {
        id: "context",
        kind: "single",
        lesson: 3,
        prompt: "The star shows prod-cluster is the current context. What do you do before applying anything?",
        options: [
          { id: "a", label: "Apply the manifest; the deployment will work out where it belongs." },
          { id: "b", label: "Run kubectl config use-context dev-cluster and kubectl config current-context to confirm, with namespace web." },
          { id: "c", label: "Share your kubeconfig with the team so they can check it." },
          { id: "d", label: "Delete the prod-cluster context so it cannot be chosen by mistake." },
        ],
        answer: "b",
        explanation:
          "Lesson 3: always know which context you are in before you change anything, because running a command against production by mistake is a classic error. A context pairs a cluster, a user and a default namespace.",
      },
      {
        id: "objects",
        kind: "table",
        lesson: 2,
        prompt: "Pick the Kubernetes object that meets each need.",
        columns: ["Object"],
        rows: [
          { id: "r-keep", label: "Keep three identical copies running and replace them when they fail", cells: [{ id: "c-keep", column: "Object" }] },
          { id: "r-name", label: "One stable address and name that balances across the copies", cells: [{ id: "c-name", column: "Object" }] },
          { id: "r-part", label: "A named partition of the cluster for the web team", cells: [{ id: "c-part", column: "Object" }] },
          { id: "r-conf", label: "Ordinary, non-sensitive configuration", cells: [{ id: "c-conf", column: "Object" }] },
        ],
        options: [
          { id: "dep", label: "Deployment" },
          { id: "svc", label: "Service" },
          { id: "ns", label: "Namespace" },
          { id: "cm", label: "ConfigMap" },
          { id: "pod", label: "A bare Pod" },
          { id: "sec", label: "Secret" },
        ],
        answer: { "c-keep": "dep", "c-name": "svc", "c-part": "ns", "c-conf": "cm" },
        explanation:
          "Lesson 2: a deployment keeps the requested replicas running and replaces failed pods, a service gives a group of pods a stable address, a namespace separates teams or environments, and a ConfigMap holds ordinary configuration. A bare pod is not replaced if it fails.",
      },
      {
        id: "manifest-faults",
        kind: "multi",
        lesson: 4,
        prompt: "Which problems are in Dana's first draft of web.yaml? Choose all that apply.",
        options: [
          { id: "a", label: "The selector looks for app: web, but the pod template is labelled app: webapp, so the deployment would be rejected and a service would find no pods." },
          { id: "b", label: "The image tag is latest, so you cannot tell or reproduce what is running; pin nginx:1.27." },
          { id: "c", label: "There are no resource requests or limits, so one pod could starve others." },
          { id: "d", label: "replicas: 3 is wrong, because Kubernetes only runs one copy of a deployment." },
          { id: "e", label: "apiVersion: apps/v1 cannot be used for a Deployment." },
        ],
        answer: ["a", "b", "c"],
        explanation:
          "Lesson 4: a deployment's selector.matchLabels must match the labels in its pod template, a version should be pinned instead of latest, and requests and limits stop one pod from starving others. replicas sets the number of copies, and apps/v1 is the correct apiVersion for a Deployment.",
      },
      {
        id: "apply-steps",
        kind: "order",
        lesson: 4,
        prompt: "Put the steps in order to deploy the fixed manifest and verify three replicas and the service.",
        items: [
          { id: "apply", label: "kubectl apply -f web.yaml" },
          { id: "dry", label: "kubectl apply -f web.yaml --dry-run=client" },
          { id: "rollout", label: "kubectl rollout status deployment/web" },
          { id: "pods", label: "kubectl get pods -l app=web and confirm three are Running and ready" },
          { id: "endpoints", label: "kubectl get endpoints web and confirm the service lists three pod addresses" },
        ],
        answer: ["dry", "apply", "rollout", "pods", "endpoints"],
        explanation:
          "Lesson 4: check the file with a dry run, apply it, and watch the rollout. Lesson 5 adds that a service with an empty list of endpoints matches no pods, so checking the endpoints proves the service really reaches the three copies.",
      },
      {
        id: "status",
        kind: "table",
        lesson: 5,
        prompt: "After scaling, other pods in the cluster show these states. Match each state to its usual meaning.",
        columns: ["Usual meaning"],
        rows: [
          { id: "r-pending", label: "Pending", cells: [{ id: "c-pending", column: "Usual meaning" }] },
          { id: "r-pull", label: "ImagePullBackOff", cells: [{ id: "c-pull", column: "Usual meaning" }] },
          { id: "r-crash", label: "CrashLoopBackOff", cells: [{ id: "c-crash", column: "Usual meaning" }] },
          { id: "r-ready", label: "Running, but 0/1 ready", cells: [{ id: "c-ready", column: "Usual meaning" }] },
        ],
        options: [
          { id: "sched", label: "The scheduler could not place the pod, often for lack of CPU or memory" },
          { id: "image", label: "The image name or tag is wrong, or the registry needs credentials" },
          { id: "loop", label: "The container starts and exits repeatedly; read its logs with --previous" },
          { id: "probe", label: "The readiness probe is failing" },
          { id: "done", label: "The pod finished its work successfully" },
          { id: "net", label: "The service has been deleted" },
        ],
        answer: { "c-pending": "sched", "c-pull": "image", "c-crash": "loop", "c-ready": "probe" },
        explanation:
          "Lesson 5: Pending usually means no node could take the pod, ImagePullBackOff points to the image name, tag or credentials, CrashLoopBackOff means the container keeps exiting (read the previous logs), and a pod that is Running but not ready is failing its readiness probe.",
      },
      {
        id: "node-fault",
        kind: "single",
        lesson: 6,
        prompt: "Pods on worker-2 are Evicted and the node reports DiskPressure True. What is the right first move?",
        options: [
          { id: "a", label: "Treat it as an application bug and redeploy the demo app." },
          { id: "b", label: "Delete the evicted pods and move on; the problem is cleared." },
          { id: "c", label: "Log in to the node and find what is filling the disk, for example with df -h /var/lib/kubelet /var/lib/containerd, and read journalctl -u kubelet." },
          { id: "d", label: "Run kubectl drain worker-2 without --ignore-daemonsets to clear everything at once." },
        ],
        answer: "c",
        explanation:
          "Lesson 6: look at the node's conditions before blaming the application. Deleting evicted pods without finding what filled the disk lets the pressure return, and kubectl drain refuses to continue without --ignore-daemonsets because daemon set pods cannot be moved.",
      },
    ],
  },
  {
    path: "linux-administration",
    module: "backups-and-archives",
    slug: "set-up-and-prove-a-nightly-backup",
    ticket: {
      id: "REQ-3024",
      title: "Set Up and Prove a Nightly Backup",
      priority: "High",
      from: "Hana Cho, HR Coordinator",
      request:
        "Back up /home every night to the backup server and show me a file can be restored. Dan started a job on web01 last week; please review it and finish the design before we trust it with the HR files.",
      requirements: [
        "Use the evidence on this page: Hana's request, Dan's draft job and the backup server layout.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "request",
        title: "Hana's request",
        kind: "email",
        body:
          "Subject: HR files\n\nLast month someone deleted a folder of onboarding forms and we only got part of it back from a laptop. I can live with losing a day of work, but not more. Please use rsync over SSH to the backup server, keep a week of history so I can get back a file from last Tuesday, and show me a restore before you call it done.\nHana",
      },
      {
        id: "draft",
        title: "Dan's draft (root crontab on web01)",
        kind: "log",
        body:
          "# m h dom mon dow command\n30 1 * * * rsync -a --delete /home backup@backup01:/srv/backups/web01/home/",
      },
      {
        id: "layout",
        title: "Backup server and servers' sizes",
        kind: "table",
        body:
          "Item | Value\nBackup server | backup01, own disk, off the web01 host, account \"backup\"\nDestination | /srv/backups/web01/\nSize of /home | 38 GB, about 1 GB changes a day\nFirst full copy | about 40 minutes over the office network\nOther copies of /home | none",
      },
      {
        id: "result",
        title: "What the draft produced after one run",
        kind: "log",
        body:
          "$ ls /srv/backups/web01/home/\nhome\n\n$ ls /srv/backups/web01/home/home/\nhana  dan  priya",
      },
    ],
    parts: [
      {
        id: "design",
        kind: "single",
        lesson: 1,
        prompt:
          "Hana can lose a day of work but no more, and she wants a copy kept apart from web01. Which design matches that?",
        options: [
          { id: "a", label: "A nightly backup (an RPO of about a day) to backup01, a separate machine, so a failure of web01 does not take the only copy with it." },
          { id: "b", label: "A weekly backup to a second folder on web01's own disk, because it is faster to restore." },
          { id: "c", label: "A backup every hour, because the RPO should always be as small as possible regardless of the request." },
          { id: "d", label: "No schedule; copy the folder by hand when someone remembers." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: the RPO is how much recent data you can afford to lose, and it sets how often you back up. Hana accepts a day, so nightly meets it. A copy on the same disk or server does not protect against hardware failure, theft or ransomware.",
      },
      {
        id: "tar",
        kind: "table",
        lesson: 2,
        prompt:
          "Dan also wants a monthly archive of /etc. Match each tar option to what it does.",
        columns: ["What it does"],
        rows: [
          { id: "c", label: "-c", cells: [{ id: "c-what", column: "What it does" }] },
          { id: "t", label: "-t", cells: [{ id: "t-what", column: "What it does" }] },
          { id: "x", label: "-x", cells: [{ id: "x-what", column: "What it does" }] },
          { id: "cap", label: "-J", cells: [{ id: "j-what", column: "What it does" }] },
          { id: "dir", label: "-C <dir>", cells: [{ id: "dir-what", column: "What it does" }] },
        ],
        options: [
          { id: "create", label: "Create an archive" },
          { id: "list", label: "List an archive's contents" },
          { id: "extract", label: "Extract files from an archive" },
          { id: "xz", label: "Compress with xz" },
          { id: "chdir", label: "Change to a directory before storing or extracting" },
          { id: "gzip", label: "Compress with gzip" },
        ],
        answer: {
          "c-what": "create",
          "t-what": "list",
          "x-what": "extract",
          "j-what": "xz",
          "dir-what": "chdir",
        },
        explanation:
          "Lesson 2: -c creates, -t lists and -x extracts. -z is gzip and -J is xz, which compresses smaller but more slowly. -C chooses the directory, which is how you restore into /tmp/restore instead of over live files.",
      },
      {
        id: "slash",
        kind: "single",
        lesson: 3,
        prompt:
          "The result shows /srv/backups/web01/home/home/hana. What caused the extra home folder, and how is it fixed?",
        options: [
          { id: "a", label: "The source /home has no trailing slash, so rsync created a home directory inside the destination. Use /home/ to copy its contents." },
          { id: "b", label: "The -a option always nests the source folder, and it must be removed." },
          { id: "c", label: "The backup account added the folder; change its shell." },
          { id: "d", label: "--delete creates a copy of the folder to keep as history." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: a trailing slash on the source copies its contents; without it rsync copies the directory itself into the destination. A dry run with -n and -v shows the layout before anything changes.",
      },
      {
        id: "history",
        kind: "single",
        lesson: 3,
        prompt:
          "Hana wants to recover a file deleted last Tuesday. What is wrong with the draft, and what keeps a week of history?",
        options: [
          { id: "a", label: "It mirrors with --delete into one folder, so a deletion is copied across at the next run and no history exists. Write dated snapshots with --link-dest pointing at the previous one, and prune beyond seven." },
          { id: "b", label: "Nothing is wrong; --delete keeps deleted files in a hidden folder on the server." },
          { id: "c", label: "Add -z so rsync compresses the files, which also keeps older versions." },
          { id: "d", label: "Run the job twice a night so there are two copies of the same state." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: a plain mirror keeps only the latest state, so an accidental deletion is copied at the next run. Hard-linked snapshots made with --link-dest share unchanged files, so seven daily copies cost little more than one. Lesson 1: set a retention rule so the disk does not fill.",
      },
      {
        id: "job",
        kind: "multi",
        lesson: 4,
        prompt:
          "Dan's cron line runs unattended over SSH. Select every change that makes it a sound nightly job.",
        options: [
          { id: "a", label: "Use a dedicated SSH key for the job, passed with -e 'ssh -i /root/.ssh/backup_key', since a cron job cannot type a password." },
          { id: "b", label: "Wrap it in flock -n /run/backup.lock so two runs never overlap." },
          { id: "c", label: "Append output to a log file such as /var/log/backup.log and check the exit code, so a silent failure is noticed." },
          { id: "d", label: "Turn off SSH host key checking so the job never stops on a prompt." },
          { id: "e", label: "Give the key full shell access on backup01 as root, to be sure the copy always works." },
        ],
        answer: ["a", "b", "c"],
        explanation:
          "Lesson 4: automated jobs need key-based authentication with a key made for the job, flock stops overlapping runs, and a log plus the exit code stops failures being silent. Host key checking protects you from a fake server, and the backup account should be limited to the backup folder.",
      },
      {
        id: "restore",
        kind: "order",
        lesson: 5,
        prompt: "Put the steps of the restore proof in order.",
        items: [
          { id: "runbook", label: "Time the restore and write the steps in a runbook someone else could follow" },
          { id: "compare", label: "Compare the restored file with the original using sha256sum or diff" },
          { id: "pick", label: "Pick a file and record its checksum and permissions" },
          { id: "restore", label: "Restore it from backup into a separate folder such as /tmp/restore" },
        ],
        answer: ["pick", "restore", "compare", "runbook"],
        explanation:
          "Lesson 5: a restore test proves the data is there, it is readable and you know the steps. Restore to a separate location rather than over live data, compare contents, owner and permissions, then time it against the RTO and write it down where a copy survives the loss of the server.",
      },
    ],
  },
  {
    path: "linux-administration",
    module: "network-configuration",
    slug: "give-a-server-a-static-address",
    ticket: {
      id: "CHG-3026",
      title: "Give a Server a Static Address",
      priority: "Normal",
      from: "Luis Ortega, Network Engineer",
      request:
        "Set server app01 to 192.168.10.20/24 with the correct gateway and DNS, and keep it after reboot. The server is Ubuntu Server and you will be on SSH, so plan the change carefully.",
      requirements: [
        "Use the evidence on this page: Luis's change notes, the current state of app01 and the draft file.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "change",
        title: "Luis's change notes",
        kind: "email",
        body:
          "Subject: CHG-3026 app01\n\nSubnet 192.168.10.0/24, gateway 192.168.10.1, DNS 192.168.10.2. The DHCP scope is .50 to .200, so .20 is outside it and reserved for app01. The change is on a Saturday and the console is available. Please send the old and new settings in the ticket.\nLuis",
      },
      {
        id: "current",
        title: "Current state of app01",
        kind: "log",
        body:
          "$ ip -br address\nlo      UNKNOWN  127.0.0.1/8\nens33   UP       192.168.10.57/24\n\n$ ip route\ndefault via 192.168.10.1 dev ens33 proto dhcp src 192.168.10.57 metric 100\n192.168.10.0/24 dev ens33 proto kernel scope link src 192.168.10.57\n\n$ ls /etc/netplan/\n00-installer-config.yaml",
      },
      {
        id: "draft",
        title: "Draft /etc/netplan/01-static.yaml",
        kind: "log",
        body:
          "network:\n  version: 2\n  ethernets:\n    ens33:\n      dhcp4: true\n      addresses:\n        - 192.168.10.20\n      gateway4: 192.168.20.1\n      nameservers:\n        addresses: [192.168.10.2]",
      },
      {
        id: "mtu",
        title: "After the change: large transfers stall",
        kind: "log",
        body:
          "$ ping -c 2 -M do -s 1472 192.0.2.10\nFrag needed and DF set (mtu = 1400)\n\n$ ping -c 2 -M do -s 1372 192.0.2.10\n2 packets transmitted, 2 received, 0% packet loss",
      },
    ],
    parts: [
      {
        id: "current",
        kind: "single",
        lesson: 1,
        prompt: "From the current state, what do you know before changing anything?",
        options: [
          { id: "a", label: "The interface is ens33 (not eth0), it got 192.168.10.57/24 from DHCP, and the default gateway is 192.168.10.1." },
          { id: "b", label: "The interface is eth0, the address is static and there is no default gateway." },
          { id: "c", label: "The server has no address, because UP only means a cable is present." },
          { id: "d", label: "The default gateway is 127.0.0.1, because lo is the first interface listed." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: ip -br address shows the interface name, state and address with its prefix length, and the default via line in ip route is the gateway. The proto dhcp tag shows the address came from DHCP. Record these as the old settings for the ticket.",
      },
      {
        id: "tool",
        kind: "table",
        lesson: 3,
        prompt:
          "app01 runs Ubuntu Server. Match each system to the standard tool for its network settings and where they are stored.",
        columns: ["Standard tool", "Settings stored in"],
        rows: [
          {
            id: "ubuntu",
            label: "Ubuntu Server (app01)",
            cells: [
              { id: "ubuntu-tool", column: "Standard tool" },
              { id: "ubuntu-store", column: "Settings stored in" },
            ],
          },
          {
            id: "rocky",
            label: "Rocky Linux server",
            cells: [
              { id: "rocky-tool", column: "Standard tool" },
              { id: "rocky-store", column: "Settings stored in" },
            ],
          },
          {
            id: "minimal",
            label: "Minimal image using systemd-networkd directly",
            cells: [
              { id: "min-tool", column: "Standard tool" },
              { id: "min-store", column: "Settings stored in" },
            ],
          },
        ],
        options: [
          { id: "netplan", label: "netplan" },
          { id: "nmcli", label: "nmcli (NetworkManager)" },
          { id: "networkctl", label: "networkctl with .network files" },
          { id: "yaml", label: "/etc/netplan/*.yaml" },
          { id: "keyfiles", label: "/etc/NetworkManager/system-connections/" },
          { id: "unitdir", label: "/etc/systemd/network/" },
        ],
        answer: {
          "ubuntu-tool": "netplan",
          "ubuntu-store": "yaml",
          "rocky-tool": "nmcli",
          "rocky-store": "keyfiles",
          "min-tool": "networkctl",
          "min-store": "unitdir",
        },
        explanation:
          "Lessons 2, 3 and 6: Ubuntu Server describes networking in YAML under /etc/netplan/, NetworkManager on the Red Hat family stores keyfile profiles under /etc/NetworkManager/system-connections/ and is driven with nmcli, and systemd-networkd reads .network files from /etc/systemd/network/ and is inspected with networkctl.",
      },
      {
        id: "faults",
        kind: "multi",
        lesson: 4,
        prompt:
          "Select every fault in the draft file that must be fixed before it will do what Luis asked.",
        options: [
          { id: "a", label: "dhcp4: true must be false, or DHCP will still hand the interface another address." },
          { id: "b", label: "The address 192.168.10.20 has no prefix length; it needs /24." },
          { id: "c", label: "The gateway 192.168.20.1 is outside the 192.168.10.0/24 subnet, and gateway4 is deprecated. Use a routes entry with to: default and via: 192.168.10.1." },
          { id: "d", label: "The nameservers block must be deleted, because Netplan takes DNS from the gateway." },
          { id: "e", label: "The indentation must use tabs so YAML reads the nesting." },
        ],
        answer: ["a", "b", "c"],
        explanation:
          "Lessons 3 and 4: a static setup needs an address with prefix length, a gateway inside the same subnet and DNS servers, and DHCP must be off on that interface. Netplan deprecates gateway4 in favour of a default route. YAML must be indented with spaces, never tabs.",
      },
      {
        id: "apply",
        kind: "single",
        lesson: 3,
        prompt:
          "You will apply the file over SSH. Which is the safest way to apply it, and what else should be done to the file?",
        options: [
          { id: "a", label: "Set the file to mode 600 and run sudo netplan try, which rolls back after a timeout unless you confirm. Check that 00-installer-config.yaml does not still enable DHCP on ens33." },
          { id: "b", label: "Run sudo netplan apply straight away; it rolls back automatically if the SSH session drops." },
          { id: "c", label: "Run sudo ip address add 192.168.10.20/24 dev ens33 and leave the file alone, since that is permanent." },
          { id: "d", label: "Delete 00-installer-config.yaml without a copy and reboot." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: netplan try applies the configuration and rolls it back after a timeout, 120 seconds by default, unless you confirm. netplan apply has no safety net. An older file that still enables DHCP on the same interface can override your change, and a change made only with ip is lost at reboot (lesson 1).",
      },
      {
        id: "test",
        kind: "order",
        lesson: 5,
        prompt: "Put the verification steps in the order the module teaches.",
        items: [
          { id: "reboot", label: "Reboot in the maintenance window and confirm the same address and default route" },
          { id: "name", label: "Ping a hostname, which also tests DNS" },
          { id: "addr", label: "Check the interface and address with ip -br address" },
          { id: "remote", label: "Ping an outside IP address such as 1.1.1.1" },
          { id: "gw", label: "Ping the gateway, 192.168.10.1" },
        ],
        answer: ["addr", "gw", "remote", "name", "reboot"],
        explanation:
          "Lesson 5: test in layers from the bottom up: address, gateway, a remote IP, then a name. If the IP works but the name fails, the fault is DNS, not routing. A reboot test is the real proof that the setting is persistent.",
      },
      {
        id: "mtu",
        kind: "single",
        lesson: 6,
        prompt:
          "After the change a large download from 192.0.2.10 stalls, though ping and small pages work. What do the two pings prove, and what is the fix?",
        options: [
          { id: "a", label: "A 1472-byte payload (1500-byte packet) does not fit but 1372 does; the router reports mtu = 1400, so the path MTU is 1400 (1372 + 28). Set mtu: 1400 on the interface in the persistent configuration." },
          { id: "b", label: "The path MTU is 1372, because that is the payload that worked; there is nothing to add for headers." },
          { id: "c", label: "The static address is wrong, because small pings would fail too if it were." },
          { id: "d", label: "ICMP is working normally and the fault is DNS." },
        ],
        answer: "a",
        explanation:
          "Lesson 6: ping -M do sets Don't Fragment, and ICMP plus IP headers add 28 bytes, so a 1372 payload makes a 1400-byte packet. The router's Frag needed and DF set (mtu = 1400) message states the path MTU. Set it persistently (mtu: in netplan, MTUBytes= in networkd); ip link set is lost at reboot.",
      },
    ],
  },
  {
    path: "linux-administration",
    module: "process-internals-and-tracing",
    slug: "diagnose-a-hung-binary-without-the-source-code",
    ticket: {
      id: "INC-3068",
      title: "Diagnose a Hung Binary Without the Source Code",
      priority: "High",
      from: "Sam Okafor, Senior Sysadmin",
      request:
        "The vendor's agent hangs on startup and the vendor has not sent the source. Use what Linux shows about the running process to find what it is waiting on, deal with the stuck helpers and free the log space it is holding, without reinstalling anything.",
      requirements: [
        "Use the evidence on this page: Sam's note, the strace excerpt, the /proc checks, the process list and the disk figures.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Sam's note",
        kind: "email",
        body:
          "Subject: INC-3068 vendor agent hangs\n\nHi,\nvendor-agent (PID 4242) starts, prints nothing and never becomes ready. Support says to reinstall it. I would rather see what it is doing first. I traced it, looked in /proc, and also noticed two odd helper processes and a full /var. The vendor now asks us to send a core file. Please work out what is going on and what we should do, in a safe order.\nThanks, Sam",
      },
      {
        id: "strace",
        title: "strace excerpt (sudo strace -f -tt -p 4242)",
        kind: "log",
        body:
          "[pid 4242] 09:14:02.118 openat(AT_FDCWD, \"/etc/vendor/agent.conf\", O_RDONLY) = 3\n[pid 4242] 09:14:02.131 openat(AT_FDCWD, \"/opt/vendor/lib/license.key\", O_RDONLY) = -1 ENOENT (No such file or directory)\n[pid 4242] 09:14:02.131 openat(AT_FDCWD, \"/var/lib/vendor/license.key\", O_RDONLY) = 4\n[pid 4242] 09:14:02.133 socket(AF_INET, SOCK_STREAM, IPPROTO_IP) = 5\n[pid 4242] 09:14:02.134 connect(5, {sa_family=AF_INET, sin_port=htons(8443), sin_addr=inet_addr(\"10.20.0.15\")}, 16",
      },
      {
        id: "proc",
        title: "Checks under /proc/4242",
        kind: "log",
        body:
          "$ grep -E 'State|PPid|Threads' /proc/4242/status\nState:\tS (sleeping)\nPPid:\t1\nThreads:\t1\n\n$ readlink /proc/4242/exe\n/opt/vendor/bin/vendor-agent\n\n$ sudo ls /proc/4242/fd | wc -l\n6\n\n$ grep -i 'open files' /proc/4242/limits\nMax open files            1024                 1024                 files\n\n$ cat /proc/4242/wchan; echo\ninet_stream_connect",
      },
      {
        id: "ps",
        title: "Zombie and D-state processes",
        kind: "log",
        body:
          "$ ps -eo pid,ppid,stat,wchan:32,cmd | awk '$3 ~ /^[ZD]/'\n 5120  4242 Z    -                                [vendor-helper] <defunct>\n 5131     1 D    nfs_wait_bit_killable            /opt/vendor/bin/vendor-sync /mnt/vendor-share\n\n$ mount | grep nfs\n10.20.0.40:/export/vendor on /mnt/vendor-share type nfs4 (rw,relatime,hard,proto=tcp)\n\n$ dmesg | tail -n 2\nnfs: server 10.20.0.40 not responding, still trying\nnfs: server 10.20.0.40 not responding, still trying",
      },
      {
        id: "space",
        title: "Disk space on /var",
        kind: "log",
        body:
          "$ df -h /var\nFilesystem      Size  Used Avail Use% Mounted on\n/dev/sda3        40G   38G  1.2G  97% /var\n\n$ sudo du -sh /var\n9.1G\t/var\n\n$ sudo lsof +L1\nCOMMAND    PID   USER FD TYPE DEVICE   SIZE/OFF NLINK NODE NAME\nvendor-ag 4242 vendor  7w  REG    8,3 29000000000     0 1234 /var/log/vendor/agent.log (deleted)",
      },
    ],
    parts: [
      {
        id: "waiting",
        kind: "single",
        lesson: 2,
        prompt:
          "Read the last line of the strace excerpt. What is vendor-agent doing, and what is the right next step?",
        options: [
          { id: "a", label: "It is blocked in connect() to 10.20.0.15 port 8443, which has not answered, so test that address and port from this host." },
          { id: "b", label: "It cannot start because the first license.key lookup returned ENOENT, so reinstall the binary." },
          { id: "c", label: "It is waiting for another thread on a futex, so attach gdb and kill the thread." },
          { id: "d", label: "It has crashed, so look for a core dump." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: a hang shows as a last line with no return value, so the process is blocked inside that call. The ENOENT on the first license.key path is a normal search-path miss, because the second path opened with descriptor 4. The next step is to test the server the program is waiting for, not to reinstall it.",
      },
      {
        id: "proc",
        kind: "multi",
        lesson: 1,
        prompt:
          "Read the /proc checks. Select every conclusion that is supported by them.",
        options: [
          { id: "a", label: "wchan shows inet_stream_connect, which agrees with strace: the process sleeps in a network connect." },
          { id: "b", label: "Only 6 of 1024 descriptors are open, so the open-files limit is not the cause." },
          { id: "c", label: "The exe link shows /opt/vendor/bin/vendor-agent, so the process is running the expected binary." },
          { id: "d", label: "State S means the process is a zombie and must be reaped by its parent." },
          { id: "e", label: "Raising the limit with ulimit in your shell would change the running service's limit." },
        ],
        answer: ["a", "b", "c"],
        explanation:
          "Lesson 1: wchan names the kernel function a sleeping process waits in, the fd directory and limits file show descriptor use against the limit, and exe confirms the real binary. A zombie is state Z, not S, and a running service keeps the limits it started with.",
      },
      {
        id: "errors",
        kind: "table",
        lesson: 2,
        prompt:
          "Sam wants a reading guide for future traces. Match each strace result to what it means.",
        columns: ["Meaning"],
        rows: [
          { id: "enoent", label: "openat(...) = -1 ENOENT", cells: [{ id: "enoent-v", column: "Meaning" }] },
          { id: "eacces", label: "openat(...) = -1 EACCES", cells: [{ id: "eacces-v", column: "Meaning" }] },
          { id: "refused", label: "connect(...) = -1 ECONNREFUSED", cells: [{ id: "refused-v", column: "Meaning" }] },
          { id: "blocked", label: "connect(5, {...}, 16 with no result after it", cells: [{ id: "blocked-v", column: "Meaning" }] },
        ],
        options: [
          { id: "missing", label: "The file or directory does not exist" },
          { id: "perm", label: "File permissions deny the access" },
          { id: "nolisten", label: "Nothing is listening at that address" },
          { id: "waiting", label: "The call is still waiting for the server to answer" },
          { id: "dead", label: "The process has already exited" },
        ],
        answer: { "enoent-v": "missing", "eacces-v": "perm", "refused-v": "nolisten", "blocked-v": "waiting" },
        explanation:
          "Lesson 2: ENOENT means the path does not exist, EACCES means permissions deny it, ECONNREFUSED means nothing is listening, and a last line without a result means the process is blocked inside that call.",
      },
      {
        id: "core",
        kind: "single",
        lesson: 3,
        prompt:
          "The vendor asks for a core file and a backtrace. This is a hang, not a crash. What is the safest way to give them something useful?",
        options: [
          { id: "a", label: "Run sudo gdb -p 4242 -batch -ex 'thread apply all bt' to print the backtrace and detach, and send a core file only with the data owner's approval, since it can contain secrets." },
          { id: "b", label: "Attach gdb interactively and leave it attached while waiting for the vendor's reply." },
          { id: "c", label: "Email any core file to the vendor straight away, because a core file only holds code." },
          { id: "d", label: "Run ltrace on the kernel to read the process's kernel stack." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: a batch gdb attach prints where every thread is and lets go quickly, while an interactive attach leaves the process paused. A core file is a copy of the process's memory and can contain secrets, so share it outside the company only with the owner's approval.",
      },
      {
        id: "stuck",
        kind: "multi",
        lesson: 4,
        prompt:
          "Look at the process list. Select every correct action for PID 5120 (Z) and PID 5131 (D).",
        options: [
          { id: "a", label: "For PID 5120, look at its parent, PID 4242: the zombie is already dead and is cleared when the parent collects its exit status or exits." },
          { id: "b", label: "For PID 5131, check the kernel messages and the NFS mount: the server 10.20.0.40 is not responding, so restore the server or the network path." },
          { id: "c", label: "Send kill -9 to PID 5120 until it disappears." },
          { id: "d", label: "Send kill -9 to PID 5131 repeatedly, because SIGKILL always works." },
          { id: "e", label: "Ignore the load average, since D-state processes use no CPU." },
        ],
        answer: ["a", "b"],
        explanation:
          "Lesson 4: a zombie cannot be killed because it has already exited, so you fix its parent. A D-state process is waiting in the kernel and only handles signals when the I/O returns, so you fix the cause, here a hard NFS mount to an unresponsive server. D-state processes also count toward load average.",
      },
      {
        id: "space",
        kind: "order",
        lesson: 5,
        prompt:
          "/var is 97 percent full but du finds only 9.1 GB. Put the work in a safe order, from finding the cause to preventing it.",
        items: [
          { id: "logrotate", label: "Fix the rotation so the daemon reopens its log (a signal such as SIGHUP, or a logrotate rule that suits it)" },
          { id: "df", label: "Run df -h /var again to confirm the space came back" },
          { id: "lsof", label: "sudo lsof +L1 to find files with no name that a process still holds open" },
          { id: "trunc", label: "sudo truncate -s 0 /proc/4242/fd/7 to empty the log through its descriptor" },
          { id: "fd", label: "sudo ls -l /proc/4242/fd | grep deleted to confirm descriptor 7 is the deleted agent.log" },
        ],
        answer: ["lsof", "fd", "trunc", "df", "logrotate"],
        explanation:
          "Lesson 5: df counts allocated blocks and du counts files it can reach by name, so a big gap points to a deleted-but-open file. Find it with lsof +L1, confirm the descriptor, truncate it through /proc (only for a log), check that df shows the space back, then fix the rotation so it does not happen again.",
      },
    ],
  },
  {
    path: "linux-administration",
    module: "virtualisation-with-kvm",
    slug: "host-test-vms-on-a-linux-server",
    ticket: {
      id: "REQ-3054",
      title: "Host Test VMs on a Linux Server",
      priority: "Normal",
      from: "Dana Fisher, Application Owner",
      request:
        "Developers need three identical test VMs. Check that the new server can host them, build one base VM, clone it three times from that template and manage them with virsh.",
      requirements: [
        "Use the evidence on this page: Dana's note, the host check output and the clone attempt.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Dana's note",
        kind: "email",
        body:
          "Subject: Three test VMs\n\nHi,\nThe developers want three Debian 12 test VMs on the new server kvm01. They must be independent, each reachable from the host, and I want the commands written down so anyone can repeat them. Please do not hand-install the OS three times.\nThanks, Dana",
      },
      {
        id: "host",
        title: "Host check on kvm01",
        kind: "log",
        body:
          "$ grep -E -c '(vmx|svm)' /proc/cpuinfo\n0\n$ ls -l /dev/kvm\nls: cannot access '/dev/kvm': No such file or directory\n$ virsh list --all   (run as a normal user)\n Id   Name   State\n--------------------\n\n$ sudo virsh list --all\n Id   Name        State\n------------------------\n -    test-base   shut off",
      },
      {
        id: "clone",
        title: "Clone attempt",
        kind: "log",
        body:
          "$ sudo virt-clone --original test-base --name test-01 --auto-clone\n(works)\n$ sudo virsh start test-01 && ssh dev@192.168.122.57\nhostname: debian\n$ ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub   (on test-01, and again on test-02)\n256 SHA256:Hb3... root@debian   <- same fingerprint on both clones\n\n$ sudo virsh destroy test-01\nDomain 'test-01' destroyed\n(Dana asks: \"did that delete the VM?\")",
      },
    ],
    parts: [
      {
        id: "hardware",
        kind: "single",
        lesson: 1,
        prompt: "The vmx/svm count is 0 and /dev/kvm is missing. What is the most likely cause and the next step?",
        options: [
          { id: "a", label: "The CPU's virtualisation extension (Intel VT-x or AMD-V) is switched off in firmware, or kvm01 is itself a VM without nested virtualisation. Enable it in the BIOS or UEFI (or turn nested virtualisation on) and check again." },
          { id: "b", label: "libvirtd is not installed. Installing it creates /dev/kvm." },
          { id: "c", label: "The user is not in the libvirt group, which hides the CPU flags." },
          { id: "d", label: "KVM needs the vmx flag removed from /proc/cpuinfo." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: KVM uses Intel VT-x (vmx) or AMD-V (svm). Without them, or with them off in firmware, /dev/kvm does not exist. Inside another VM, nested virtualisation must be enabled. Installing libvirt does not add the CPU feature.",
      },
      {
        id: "visible",
        kind: "single",
        lesson: 3,
        prompt: "virsh list --all as a normal user shows nothing, but sudo virsh list --all shows test-base. Why?",
        options: [
          { id: "a", label: "Without sudo, virsh connects to the user session (qemu:///session) instead of the system connection (qemu:///system), so the VMs created as root are in the other one." },
          { id: "b", label: "The VM was destroyed and sudo restored it." },
          { id: "c", label: "virsh list only works as root on every distribution." },
          { id: "d", label: "The VM is hidden until autostart is enabled." },
        ],
        answer: "a",
        explanation:
          "Lessons 1 and 3: the user session and the system connection are separate. Use sudo, or virsh -c qemu:///system, or join the libvirt group so system VMs can be managed without sudo.",
      },
      {
        id: "template",
        kind: "order",
        lesson: 5,
        prompt: "Put the steps to turn test-base into three independent test VMs in a sensible order.",
        items: [
          { id: "clone", label: "virt-clone --original test-base --name test-01 --auto-clone (and again for 02 and 03)" },
          { id: "update", label: "Build test-base once, update it and clean it" },
          { id: "sysprep", label: "sudo virt-sysprep -d test-base" },
          { id: "shutdown", label: "sudo virsh shutdown test-base" },
          { id: "list", label: "sudo virsh list --all" },
        ],
        answer: ["update", "shutdown", "sysprep", "clone", "list"],
        explanation:
          "Lesson 5: build and clean a template once, shut it down (cloning a running VM gives an inconsistent disk), run virt-sysprep so clones do not share a hostname, SSH host keys and machine ID, clone for each request, and then check with virsh list --all.",
      },
      {
        id: "identity",
        kind: "single",
        lesson: 5,
        prompt: "test-01 and test-02 show the same hostname and SSH host key fingerprint. What went wrong?",
        options: [
          { id: "a", label: "The template was cloned without virt-sysprep, so every clone kept the original's hostname, SSH host keys and machine ID." },
          { id: "b", label: "virt-clone does not copy disks, so both machines share one." },
          { id: "c", label: "The VMs are on the NAT network, which copies SSH keys between guests." },
          { id: "d", label: "Snapshots always duplicate host keys." },
        ],
        answer: "a",
        explanation:
          "Lesson 5: virt-clone gives a new name, UUID and MAC address, but the guest's hostname, SSH host keys and machine ID are inside the disk. virt-sysprep (or cloud-init for cloud images) removes them so each clone is unique.",
      },
      {
        id: "destroy",
        kind: "table",
        lesson: 3,
        prompt: "Dana asked whether virsh destroy deleted test-01. Match each command to what it really does.",
        columns: ["What it does"],
        rows: [
          { id: "r-destroy", label: "virsh destroy test-01", cells: [{ id: "c-destroy", column: "What it does" }] },
          { id: "r-shutdown", label: "virsh shutdown test-01", cells: [{ id: "c-shutdown", column: "What it does" }] },
          { id: "r-undefine", label: "virsh undefine test-01 --remove-all-storage", cells: [{ id: "c-undefine", column: "What it does" }] },
          { id: "r-auto", label: "virsh autostart test-01", cells: [{ id: "c-auto", column: "What it does" }] },
        ],
        options: [
          { id: "poweroff", label: "Immediate power-off, like pulling the plug; the VM and its disk remain" },
          { id: "clean", label: "A clean shutdown, like pressing the power button" },
          { id: "remove", label: "Removes the definition and its disk images" },
          { id: "boot", label: "Starts the VM when the host boots" },
        ],
        answer: { "c-destroy": "poweroff", "c-shutdown": "clean", "c-undefine": "remove", "c-auto": "boot" },
        explanation:
          "Lesson 3: destroy only powers a VM off and can corrupt the guest's filesystem, so prefer shutdown. undefine removes the definition, and the disks too only with --remove-all-storage. autostart starts the VM when the host boots.",
      },
      {
        id: "network",
        kind: "multi",
        lesson: 4,
        prompt: "The VMs get 192.168.122.x addresses. Which statements are true about this setup? Choose all that apply.",
        options: [
          { id: "a", label: "The default network is NAT behind the virbr0 bridge, with its own DHCP and DNS, so the host and guests can reach each other and guests reach out." },
          { id: "b", label: "Machines elsewhere on the LAN cannot reach these VMs unless ports are forwarded or the VM is attached to a bridge that includes the host's physical interface." },
          { id: "c", label: "virsh domifaddr test-01 shows the address to use with ssh from the host." },
          { id: "d", label: "qcow2 images take their full virtual size on disk immediately." },
        ],
        answer: ["a", "b", "c"],
        explanation:
          "Lesson 4: the default network is NAT on virbr0, usually 192.168.122.0/24, so outside machines cannot reach in without a bridge such as --network bridge=br0. Lesson 3: virsh domifaddr shows addresses. qcow2 grows as data is written (thin provisioning), which is why host disk space needs watching.",
      },
    ],
  },
  {
    path: "linux-administration",
    module: "linux-security-fundamentals",
    slug: "harden-a-fresh-server-to-a-baseline",
    ticket: {
      id: "REQ-3035",
      title: "Harden a Fresh Server to a Baseline",
      priority: "High",
      from: "Rosa Delgado, Security Analyst",
      request:
        "Apply our baseline to web02 before it goes live and show what you changed. web02 serves the company site over HTTPS and needs SSH for administrators. It needs nothing else.",
      requirements: [
        "Use the evidence on this page: Rosa's note, the listening ports, the account review and the SSH output.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Rosa's note",
        kind: "email",
        body:
          "Subject: REQ-3035 web02 baseline\n\nHi,\nweb02 is Ubuntu 24.04, built from the standard image. It goes live on Monday. Our baseline: no unneeded services, no root login over SSH, key logins only, sudo for named people only, a host firewall, and a checklist with evidence for every line. Administrators are in the group sshusers. The site's own database runs on this server for now.\nRosa",
      },
      {
        id: "ports",
        title: "sudo ss -tulpn on web02",
        kind: "log",
        body:
          "Netid State  Local Address:Port  Process\ntcp   LISTEN 0.0.0.0:22         sshd\ntcp   LISTEN 0.0.0.0:23         telnetd\ntcp   LISTEN 0.0.0.0:80         nginx\ntcp   LISTEN 0.0.0.0:443        nginx\ntcp   LISTEN 0.0.0.0:445        smbd\ntcp   LISTEN 127.0.0.1:5432     postgres\ntcp   LISTEN 127.0.0.1:631      cupsd\nudp   UNCONN 0.0.0.0:5353       avahi-daemon",
      },
      {
        id: "accounts",
        title: "Account and sudo review",
        kind: "log",
        body:
          "$ awk -F: '$3 == 0 {print $1}' /etc/passwd\nroot\nbackup2\n\n$ sudo grep -rE -v '^\\s*(#|$)' /etc/sudoers.d/\n/etc/sudoers.d/90-deploy: deploy ALL=(ALL) NOPASSWD: ALL\n\n$ getent group sudo\nsudo:x:27:ravi,dana\n\n$ grep www-data /etc/passwd\nwww-data:x:33:33:www-data:/var/www:/usr/sbin/nologin",
      },
      {
        id: "ssh",
        title: "SSH configuration",
        kind: "log",
        body:
          "$ ls /etc/ssh/sshd_config.d/\n50-cloud-init.conf  99-hardening.conf\n\n$ cat 50-cloud-init.conf\nPasswordAuthentication yes\n\n$ cat 99-hardening.conf\nPermitRootLogin no\nPasswordAuthentication no\nAllowGroups sshusers\n\n$ sudo sshd -T | grep -E 'permitrootlogin|passwordauthentication|allowgroups'\npermitrootlogin no\npasswordauthentication yes\nallowgroups sshusers",
      },
    ],
    parts: [
      {
        id: "listeners",
        kind: "multi",
        lesson: 2,
        prompt: "web02 needs only SSH and HTTPS (plus HTTP for the redirect). Which listeners reduce the attack surface if you remove them? Select every one.",
        options: [
          { id: "telnet", label: "telnetd on 0.0.0.0:23" },
          { id: "smbd", label: "smbd on 0.0.0.0:445" },
          { id: "avahi", label: "avahi-daemon on UDP 5353" },
          { id: "cups", label: "cupsd on 127.0.0.1:631" },
          { id: "postgres", label: "postgres on 127.0.0.1:5432 (the site's database)" },
          { id: "nginx", label: "nginx on 80 and 443" },
        ],
        answer: ["telnet", "smbd", "avahi", "cups"],
        explanation:
          "Lessons 2 and 3: telnet, Samba and mDNS are exposed on every address and the server does not need them, and printing has no place on a web server. The database is needed and listens on 127.0.0.1 only, so it is reachable just from the server itself. Removing nginx would end the job.",
      },
      {
        id: "disable",
        kind: "single",
        lesson: 3,
        prompt: "How do you stop cups for good, so a socket unit cannot bring it back?",
        options: [
          { id: "a", label: "sudo systemctl disable --now cups.service cups.socket, then confirm with systemctl is-enabled." },
          { id: "b", label: "sudo systemctl stop cups.service only." },
          { id: "c", label: "Kill the cupsd process." },
          { id: "d", label: "Delete /etc/cups and leave the service enabled." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: disable --now stops it and keeps it from starting at boot, and the socket unit has to be disabled too or a connection starts the service again. Stopping alone or killing the process returns at the next reboot. Mask is the stronger step when you need to block any start.",
      },
      {
        id: "accounts-findings",
        kind: "multi",
        lesson: 2,
        prompt: "Which findings in the account review must be fixed or explained? Select every one.",
        options: [
          { id: "uid0", label: "backup2 has UID 0, and only root should." },
          { id: "nopasswd", label: "deploy has ALL=(ALL) NOPASSWD: ALL, which is far wider than a deploy job needs." },
          { id: "root", label: "root has UID 0." },
          { id: "www", label: "www-data has /usr/sbin/nologin as its shell." },
          { id: "sudo", label: "Two named administrators are in the sudo group." },
        ],
        answer: ["uid0", "nopasswd"],
        explanation:
          "Lesson 2: a second UID 0 account is a hidden root, and a blanket passwordless sudo rule defeats least privilege. Root with UID 0 is expected, a service account with nologin is correct, and sudo for named people is exactly the pattern the lesson recommends.",
      },
      {
        id: "ssh-why",
        kind: "single",
        lesson: 4,
        prompt: "sshd -T still prints passwordauthentication yes. Why, and what is the fix?",
        options: [
          { id: "a", label: "OpenSSH uses the first value it reads and files are read alphabetically, so 50-cloud-init.conf wins over 99-hardening.conf. Rename the hardening file to something like 10-hardening.conf and check sshd -T again." },
          { id: "b", label: "sshd -T shows the file as shipped, not the running settings, so ignore it." },
          { id: "c", label: "The last value wins, so add the line again at the bottom of 99-hardening.conf." },
          { id: "d", label: "PasswordAuthentication can only be changed in the main sshd_config." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: for each setting the first value read is used, and drop-ins are read in alphabetical order, so a low number wins. sshd -T prints what the server will really use, which is why the lesson says to confirm every change with it.",
      },
      {
        id: "ssh-table",
        kind: "table",
        lesson: 4,
        prompt: "Pick the value the baseline needs for each setting once key logins are proven to work.",
        columns: ["Value"],
        rows: [
          { id: "r-root", label: "PermitRootLogin", cells: [{ id: "c-root", column: "Value" }] },
          { id: "r-allow", label: "AllowGroups", cells: [{ id: "c-allow", column: "Value" }] },
          { id: "r-pw", label: "PasswordAuthentication", cells: [{ id: "c-pw", column: "Value" }] },
        ],
        options: [
          { id: "no", label: "no" },
          { id: "yes", label: "yes" },
          { id: "sshusers", label: "sshusers" },
          { id: "all", label: "all users" },
        ],
        answer: { "c-root": "no", "c-allow": "sshusers", "c-pw": "no" },
        explanation:
          "Lesson 4: no direct root login, no password logins once keys work, and a named group allowed to connect. Test the key first and keep a second session open while you reload, so a mistake cannot lock you out.",
      },
      {
        id: "pass-order",
        kind: "order",
        lesson: 5,
        prompt: "Put the hardening pass in the order the lesson gives.",
        items: [
          { id: "verify", label: "Verify by re-running the checks and record the evidence" },
          { id: "ssh", label: "Fix SSH settings and check them with sshd -T" },
          { id: "update", label: "Update the system with apt update and apt upgrade" },
          { id: "firewall", label: "Run ufw allow OpenSSH (and the web ports), then ufw enable" },
          { id: "services", label: "Remove unneeded services and packages" },
          { id: "accounts", label: "Fix accounts and sudo" },
        ],
        answer: ["update", "accounts", "ssh", "services", "firewall", "verify"],
        explanation:
          "Lesson 5: update, accounts, SSH, services and packages, firewall, then verify and record. The firewall rule for SSH comes before ufw enable, or you cut off your own session.",
      },
      {
        id: "checklist",
        kind: "table",
        lesson: 4,
        prompt: "Record each line of the checklist with the right result.",
        columns: ["Result"],
        rows: [
          { id: "r-ssh", label: "sshd -T shows permitrootlogin no and passwordauthentication no", cells: [{ id: "c-ssh", column: "Result" }] },
          { id: "r-auto", label: "unattended-upgrades is not installed yet and the owner has not decided", cells: [{ id: "c-auto", column: "Result" }] },
          { id: "r-ports", label: "ss -tulpn shows only 22, 80 and 443 on all addresses, and postgres on 127.0.0.1", cells: [{ id: "c-ports", column: "Result" }] },
          { id: "r-samba", label: "Samba was removed, so its share settings do not apply", cells: [{ id: "c-samba", column: "Result" }] },
        ],
        options: [
          { id: "pass", label: "PASS" },
          { id: "fail", label: "FAIL (raise a ticket)" },
          { id: "na", label: "N/A" },
          { id: "skip", label: "Leave the line out of the checklist" },
        ],
        answer: { "c-ssh": "pass", "c-auto": "fail", "c-ports": "pass", "c-samba": "na" },
        explanation:
          "Lesson 4: each line is pass, fail or not applicable, with the command output as evidence. A gap you cannot close yourself is a fail with a ticket, not a quiet omission, and a passed checklist is a minimum, not proof the server is secure.",
      },
    ],
  },
  {
    path: "linux-administration",
    module: "documentation-change-management-and-tickets",
    slug: "write-a-change-request-and-post-incident-review",
    ticket: {
      id: "REQ-3064",
      title: "Write a Change Request and Post-Incident Review",
      priority: "Normal",
      from: "Elena Park, IT Director",
      request:
        "Please write the change record and post-incident review for last week's failed update: what was changed, the timeline of the outage, the root cause, and the actions that stop it happening again.",
      requirements: [
        "Use the evidence on this page: Elena's note, the change ticket, the log excerpt from fs-01 and the help desk record.",
        "Complete all eight parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Elena's note",
        kind: "email",
        body:
          "Subject: fs-01 outage last Thursday\n\nHi,\nThe file server was down for about three hours on Thursday night and the finance team could not open month-end files on Friday morning. I need a proper written record and review before Tuesday's management meeting. I do not want to know who to blame; I want to know how we stop it happening again, and I will send a short summary to the finance team myself.\nElena",
      },
      {
        id: "ticket",
        title: "The change ticket (as it was)",
        kind: "note",
        body:
          "CHG-2210: Update fs-01\nRequested by: Sam Okafor\nWhat: apt upgrade on fs-01 (Ubuntu 24.04), includes a new kernel.\nWhy: security updates.\nTest: none recorded.\nRollback plan: (blank)\nWindow: (blank)\nApproval: (blank)\nNotes: Done after hours, nobody told the finance team.",
      },
      {
        id: "log",
        title: "Log excerpt from fs-01 (times in UTC)",
        kind: "log",
        body:
          "2026-12-10 22:04:11 Sam Okafor logs in over SSH\n2026-12-10 22:06:40 start apt upgrade (linux-image, nfs-kernel-server and 38 other packages)\n2026-12-10 22:15:52 systemd: reboot requested by sam\n2026-12-10 22:19:03 kernel: Linux version 6.8.0-50-generic booting\n2026-12-10 22:19:44 systemd: srv-shares.mount: Failed with result 'timeout'\n2026-12-10 22:19:47 exportfs: Failed to stat /srv/shares/finance: No such file or directory\n2026-12-10 22:19:47 systemd: nfs-server.service: Failed with result 'exit-code'\n2026-12-11 01:12:30 systemd: srv-shares.mount: Mounted\n2026-12-11 01:12:41 systemd: nfs-server.service: Started\n\n$ grep shares /etc/fstab\n/dev/sdb1  /srv/shares  ext4  defaults  0  2\n\n$ lsblk -f | grep ext4\nsdc1  ext4  3f6a1c2e-0b7d-4c1c-9d77-8a0c5b1e44aa  /srv/shares",
      },
      {
        id: "helpdesk",
        title: "Help desk record",
        kind: "table",
        body:
          "Time (UTC) | Event\n2026-12-10 22:41 | First call from a finance user: shared drive not available (no monitoring alert had fired)\n2026-12-10 23:58 | Sam sees the mount failure and finds the disk is now sdc, not sdb\n2026-12-11 01:12 | Sam changes fstab to the disk's UUID and mounts it; the shares return\n2026-12-11 01:30 | Finance confirms files open",
      },
    ],
    parts: [
      {
        id: "change-type",
        kind: "single",
        lesson: 2,
        prompt:
          "Sam ran a full apt upgrade with a new kernel and a reboot on the main file server, with no approval. What kind of change should CHG-2210 have been?",
        options: [
          { id: "standard", label: "A standard change, because security updates are routine and pre-approved." },
          { id: "emergency", label: "An emergency change, because any security update can skip approval." },
          { id: "normal", label: "A normal change: it needed an assessment, an approver, a test, a rollback plan and a window agreed with the people affected." },
          { id: "none", label: "Not a change at all, because no new software was added." },
        ],
        answer: "normal",
        explanation:
          "Lesson 2: a kernel upgrade is the lesson's own example of a normal change. Nothing was broken and urgent, so calling it emergency would only be a way to skip approval, which the lesson lists as a mistake.",
      },
      {
        id: "missing-fields",
        kind: "multi",
        lesson: 2,
        prompt: "Which parts of a good change request are missing or blank in CHG-2210? Choose all that apply.",
        options: [
          { id: "rollback", label: "A rollback plan" },
          { id: "test", label: "The test done beforehand" },
          { id: "window", label: "The time window agreed with the people affected" },
          { id: "what", label: "What will change" },
          { id: "users", label: "Telling the finance team before and after" },
          { id: "approver", label: "A named approver" },
        ],
        answer: ["rollback", "test", "window", "users", "approver"],
        explanation:
          "Lesson 2: a change request records what changes, why, who is affected, the risk, the test, the implementation plan, the rollback plan and the window, and higher-risk changes go to an approver. CHG-2210 did say what would change and why; everything else was blank or never done.",
      },
      {
        id: "timeline",
        kind: "order",
        lesson: 4,
        prompt:
          "Build the timeline from the log and the help desk record (not from memory). Put the events in the order they happened.",
        items: [
          { id: "restored", label: "fstab corrected to the UUID, shares mounted and NFS started" },
          { id: "call", label: "First user call to the help desk" },
          { id: "reboot", label: "fs-01 rebooted after the upgrade" },
          { id: "found", label: "Sam finds that the disk is now sdc, not sdb" },
          { id: "start", label: "apt upgrade started with the new kernel" },
          { id: "fail", label: "The mount and nfs-server fail on boot" },
        ],
        answer: ["start", "reboot", "fail", "call", "found", "restored"],
        explanation:
          "Lesson 4: the timeline lists the change start, the failure, when someone noticed and when service was restored, in one time zone and taken from logs. Here: 22:06 upgrade, 22:15 reboot, 22:19 failure, 22:41 first call, 23:58 cause found, 01:12 restored.",
      },
      {
        id: "detection",
        kind: "single",
        lesson: 4,
        prompt: "What does the timeline show about detection, and what gap should the review record?",
        options: [
          { id: "a", label: "Monitoring caught the failure at once, so there is no gap to record." },
          { id: "b", label: "Users noticed about 22 minutes after the failure and no alert fired, so the review should record a monitoring gap (nothing watches the NFS service or the share)." },
          { id: "c", label: "The outage lasted 22 minutes, so it was minor and needs no actions." },
          { id: "d", label: "Sam should have noticed sooner, so the gap is his attention." },
        ],
        answer: "b",
        explanation:
          "Lesson 4: if users noticed before monitoring did, that is a gap to fix. The failure was at 22:19 and the first call at 22:41. The review looks at what the system lacked, not at one person's attention.",
      },
      {
        id: "root-cause",
        kind: "single",
        lesson: 4,
        prompt: "Which statement is the best root cause for the review?",
        options: [
          { id: "a", label: "The patch broke the server." },
          { id: "b", label: "Sam made a mistake by not being careful." },
          { id: "c", label: "The change was not tested on a matching system and had no rollback plan, and fstab named the disk /dev/sdb1, which changed to sdc at the reboot, so /srv/shares did not mount and NFS could not start." },
          { id: "d", label: "The kernel version 6.8.0-50 is faulty." },
        ],
        answer: "c",
        explanation:
          "Lesson 4: the first answer (\"the patch broke the server\") is rarely the real cause, and \"human error\" is a stop-too-early mistake. A root cause is something you can change: an untested change with no rollback plan, and a device name in fstab where a UUID belongs.",
      },
      {
        id: "actions",
        kind: "table",
        lesson: 4,
        prompt: "Mark each proposed follow-up as a real action or not.",
        columns: ["Verdict"],
        rows: [
          { id: "r-careful", label: "Everyone should be more careful with updates", cells: [{ id: "c-careful", column: "Verdict" }] },
          { id: "r-uuid", label: "Change fstab on fs-01 to use UUIDs. Owner: Sam, due Friday, checked with findmnt --verify", cells: [{ id: "c-uuid", column: "Verdict" }] },
          { id: "r-snap", label: "Add a snapshot-before-change step and a rollback section to the patching runbook. Owner: Priya, due next Wednesday", cells: [{ id: "c-snap", column: "Verdict" }] },
          { id: "r-monitor", label: "Improve monitoring at some point", cells: [{ id: "c-monitor", column: "Verdict" }] },
        ],
        options: [
          { id: "action", label: "Real action (has an owner, a due date and a check)" },
          { id: "vague", label: "Not an action (no owner, date or check)" },
          { id: "blame", label: "Blame for an individual" },
          { id: "done", label: "Already done before the incident" },
          { id: "other", label: "Someone else's job, outside IT" },
        ],
        answer: { "c-careful": "vague", "c-uuid": "action", "c-snap": "action", "c-monitor": "vague" },
        explanation:
          "Lesson 4: actions need an owner, a due date and a way to check they are done. \"Be more careful\" is the lesson's own example of something that is not an action.",
      },
      {
        id: "notice",
        kind: "single",
        lesson: 5,
        prompt: "Which short summary should Elena send to the finance team?",
        options: [
          { id: "a", label: "The NFS export failed because /dev/sdb1 moved to sdc after the kernel update; fixed by switching fstab to a UUID. See the journal for details." },
          { id: "b", label: "Sorry, it should be fine now and will not happen again." },
          { id: "c", label: "Last Thursday night the shared drive was unavailable for about three hours after a planned update, and finance files could not be opened until Friday morning. IT has restored it. We are now testing updates first, adding a way to undo them, and telling you before any work; we will update you again on Tuesday." },
          { id: "d", label: "The outage was caused by one engineer who did not follow the change process." },
        ],
        answer: "c",
        explanation:
          "Lesson 5: a summary for non-technical staff says what happened, how long it lasted, what was done and what will change, in plain words. Jargon, an unexplained promise (\"should be fine\") and blaming a person are the mistakes the lesson lists.",
      },
      {
        id: "documents",
        kind: "multi",
        lesson: 1,
        prompt: "Which of these belong in the written change record and review? Choose all that apply.",
        options: [
          { id: "text", label: "Log excerpts and command output as text, with the ticket and change numbers" },
          { id: "pw", label: "The root password for fs-01, so the next engineer can log in" },
          { id: "decision", label: "The decision to use UUIDs in fstab and why" },
          { id: "owner", label: "An owner and a last-reviewed date for the document" },
          { id: "shot", label: "Only a screenshot of the terminal, with no text copy" },
        ],
        answer: ["text", "decision", "owner"],
        explanation:
          "Lesson 1: keep evidence as searchable text, record decisions and not only settings, and give every document an owner and a review date. Never put passwords in documentation, and screenshots alone cannot be searched or copied.",
      },
    ],
  },
  {
    path: "linux-administration",
    module: "patch-and-update-management",
    slug: "create-a-patching-routine",
    ticket: {
      id: "CHG-3040",
      title: "Create a Patching Routine",
      priority: "High",
      from: "Elena Park, IT Director",
      request:
        "Several servers are months behind on updates. Bring them current and define a monthly patch process with a rollback plan, without taking the customer portal down at a bad time.",
      requirements: [
        "Use the evidence on this page: Elena's note, the server list and the web01 check.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Elena's note",
        kind: "email",
        body:
          "Subject: CHG-3040 patching\n\nHi,\nAn auditor asked when we last patched and we could not answer. web01 and web02 face the internet. db01 is the database primary and must not reboot without a plan. test01 is a copy of web01 that nobody uses. Maintenance windows are the first Sunday of the month, 02:00 to 04:00. Please keep a record the auditor can read.\nElena",
      },
      {
        id: "servers",
        title: "Server list",
        kind: "table",
        body:
          "Host | Release | Exposure | Role | Last patched\nweb01 | Ubuntu 24.04 | Internet | Customer portal | Unknown\nweb02 | Ubuntu 24.04 | Internet | Customer portal | Unknown\ndb01 | Rocky Linux 9 | Internal | Database primary | Unknown\ntest01 | Ubuntu 24.04 | Internal | Test copy of web01 | Unknown",
      },
      {
        id: "web01",
        title: "Check on web01",
        kind: "log",
        body:
          "$ uname -r\n6.8.0-31-generic\n\n$ dpkg -l 'linux-image-*' | grep ^ii\nii  linux-image-6.8.0-31-generic\nii  linux-image-6.8.0-45-generic\n\n$ cat /var/run/reboot-required\n*** System restart required ***\n\n$ apt list --upgradable 2>/dev/null | head -3\nopenssl/noble-security 3.0.13-0ubuntu3.4 amd64 [upgradable from: 3.0.13-0ubuntu3.1]",
      },
    ],
    parts: [
      {
        id: "priority",
        kind: "single",
        lesson: 1,
        prompt: "Which servers should get security updates first, and why?",
        options: [
          { id: "a", label: "web01 and web02, because internet-facing services are the most exposed to flaws that already have a fix." },
          { id: "b", label: "db01 first, because it holds the most data and should never wait." },
          { id: "c", label: "test01 only, because the others are too important to touch." },
          { id: "d", label: "Whichever server has the oldest hardware." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: patch the network-facing services first, after testing. A database primary needs a plan, not neglect, and a test copy is where the update is tried, not the priority.",
      },
      {
        id: "kernel",
        kind: "single",
        lesson: 4,
        prompt:
          "web01 runs kernel 6.8.0-31 and 6.8.0-45 is installed. Is the server protected by the new kernel?",
        options: [
          { id: "a", label: "No. The running kernel is still the old one until the server reboots, as /var/run/reboot-required also says." },
          { id: "b", label: "Yes, because the package is installed." },
          { id: "c", label: "Yes, as soon as nginx restarts." },
          { id: "d", label: "No, and the old kernel must be removed first." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: the kernel is loaded at boot, so uname -r shows what is running. Reboot in a change window and keep the older kernel installed as a fallback.",
      },
      {
        id: "type",
        kind: "table",
        lesson: 2,
        prompt: "Pick the command that fits each need.",
        columns: ["Command"],
        rows: [
          { id: "r-list", label: "List pending updates on web01 (Ubuntu), with fresh package lists", cells: [{ id: "c-list", column: "Command" }] },
          { id: "r-sec", label: "Install only security updates on db01 (Rocky Linux)", cells: [{ id: "c-sec", column: "Command" }] },
          { id: "r-hold", label: "Keep nginx at its current version for now", cells: [{ id: "c-hold", column: "Command" }] },
        ],
        options: [
          { id: "apt", label: "sudo apt update && apt list --upgradable" },
          { id: "dnf", label: "sudo dnf upgrade --security" },
          { id: "mark", label: "sudo apt-mark hold nginx" },
          { id: "full", label: "sudo apt full-upgrade -y on every server" },
          { id: "unhold", label: "sudo apt-mark unhold nginx" },
        ],
        answer: { "c-list": "apt", "c-sec": "dnf", "c-hold": "mark" },
        explanation:
          "Lesson 2: apt update refreshes the lists before you read them, dnf upgrade --security installs only security errata, and apt-mark hold keeps a package where it is. Record the reason and a review date for any hold.",
      },
      {
        id: "auto",
        kind: "multi",
        lesson: 3,
        prompt:
          "Which automation fits this estate? Choose all that apply.",
        options: [
          { id: "a", label: "Enable unattended-upgrades for security updates on web01 and web02, with a report someone reads." },
          { id: "b", label: "Test it with unattended-upgrade --dry-run first." },
          { id: "c", label: "Let db01 update and reboot itself at any time." },
          { id: "d", label: "Update and reboot every server in the same minute." },
        ],
        answer: ["a", "b"],
        explanation:
          "Lesson 3: automatic security updates suit ordinary servers when reports are read, and a dry run proves the setting. A database primary needs a person to choose the moment, and servers should be staggered.",
      },
      {
        id: "routine",
        kind: "order",
        lesson: 5,
        prompt: "Put the monthly routine for the web servers in order.",
        items: [
          { id: "verify", label: "Verify services, logs and the portal, then record the change" },
          { id: "prod", label: "Patch web02 first, then web01 in the same window" },
          { id: "test", label: "Patch test01 and run the checks" },
          { id: "snap", label: "Take a snapshot and write the rollback plan" },
        ],
        answer: ["test", "snap", "prod", "verify"],
        explanation:
          "Lesson 5: try the update on the test system, have a snapshot and a written rollback plan, then move to production in stages and verify. A snapshot is removed once the change is accepted.",
      },
      {
        id: "undo",
        kind: "single",
        lesson: 5,
        prompt:
          "After patching, db01 (Rocky Linux) misbehaves. What is the quickest documented way to reverse the last update transaction?",
        options: [
          { id: "a", label: "Review it with sudo dnf history info last, then run sudo dnf history undo last if it can be reversed." },
          { id: "b", label: "Run apt install with an older version number, because dnf has no history." },
          { id: "c", label: "Delete /var/log/dnf.log to clear the problem." },
          { id: "d", label: "Disable all further updates permanently." },
        ],
        answer: "a",
        explanation:
          "Lesson 5: dnf history lists every transaction and undo reverses one when possible. On Ubuntu you would read /var/log/apt/history.log and install the previous version.",
      },
    ],
  },
  {
    path: "linux-administration",
    module: "performance-tuning-and-resource-limits",
    slug: "limit-a-noisy-service",
    ticket: {
      id: "CHG-3060",
      title: "Limit a Noisy Service",
      priority: "Normal",
      from: "Sam Okafor, Senior Sysadmin",
      request:
        "The nightly batch job uses almost every CPU and starves the web application on the same server. Cap the batch job's CPU and memory without stopping it, prove the change helped, and make sure it survives a restart.",
      requirements: [
        "Use the evidence on this page: Sam's note, the live resource view, the unit file location and the web application's log.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Sam's note",
        kind: "email",
        body:
          "Subject: CHG-3060 batch job starves the web app\n\nHi,\nbatch-job.service runs nightly and takes the CPU for hours, so webapp.service gets slow. The server has 4 CPUs and 8 GB of memory. A colleague pasted tips from a blog: set vm.swappiness=0, raise fs.file-max, and change things with sysctl -w and ulimit in a shell. I would rather do it properly, one change at a time, with numbers. The batch job normally needs about 2 CPUs and 3 GB at its peak. Please cap it and show it worked.\nThanks, Sam",
      },
      {
        id: "cgtop",
        title: "Live view before any change",
        kind: "log",
        body:
          "$ nproc\n4\n\n$ systemd-cgtop -n 1 -b | head -n 4\nControl Group                      Tasks   %CPU   Memory  Input/s Output/s\n/                                    214  412.3     6.1G        -        -\nsystem.slice/batch-job.service        16  380.0     5.4G        -        -\nsystem.slice/webapp.service           12    9.5   310.0M        -        -",
      },
      {
        id: "unit",
        title: "Where the unit lives",
        kind: "log",
        body:
          "$ systemctl cat batch-job.service | head -n 6\n# /usr/lib/systemd/system/batch-job.service\n[Unit]\nDescription=Nightly batch job\n\n[Service]\nExecStart=/opt/batch/run-nightly.sh\n\n$ ls /etc/systemd/system/batch-job.service.d/\nls: cannot access '/etc/systemd/system/batch-job.service.d/': No such file or directory",
      },
      {
        id: "weblog",
        title: "Web application problem and proposed fix",
        kind: "log",
        body:
          "$ journalctl -u webapp.service -n 2 --no-pager\nwebapp[2210]: accept4: Too many open files\nwebapp[2210]: accept4: Too many open files\n\n$ grep -i 'open files' /proc/2210/limits\nMax open files            1024                 524288               files\n\nProposal from the colleague:\n  echo 'webapp soft nofile 65536' >> /etc/security/limits.d/90-webapp.conf",
      },
    ],
    parts: [
      {
        id: "first",
        kind: "single",
        lesson: 1,
        prompt:
          "Before touching any setting, what should you do first?",
        options: [
          { id: "a", label: "Apply the blog tips now, since they are widely used." },
          { id: "b", label: "Record the current state (uptime, vmstat, free, the cgroup view and the current settings) and write down how to roll back." },
          { id: "c", label: "Change the CPU limit, the memory limit and the swappiness together, to save time." },
          { id: "d", label: "Stop the batch job so the numbers look better." },
        ],
        answer: "b",
        explanation:
          "Lesson 1: measure first, change one thing at a time, and keep every change recorded and reversible. Blog tips written for other machines can do harm, and stopping the job hides the problem instead of measuring it.",
      },
      {
        id: "directives",
        kind: "table",
        lesson: 4,
        prompt:
          "Match each systemd directive to what it does to batch-job.service.",
        columns: ["Effect"],
        rows: [
          { id: "quota", label: "CPUQuota=200%", cells: [{ id: "quota-v", column: "Effect" }] },
          { id: "weight", label: "CPUWeight=50", cells: [{ id: "weight-v", column: "Effect" }] },
          { id: "high", label: "MemoryHigh=2G", cells: [{ id: "high-v", column: "Effect" }] },
          { id: "max", label: "MemoryMax=3G", cells: [{ id: "max-v", column: "Effect" }] },
        ],
        options: [
          { id: "cap", label: "Caps the service at two CPUs" },
          { id: "share", label: "Lowers its share of the CPU only when the CPU is contested" },
          { id: "slow", label: "Soft memory limit: the service is slowed and reclaimed above it" },
          { id: "kill", label: "Hard memory limit: the kernel kills processes in the group that exceed it" },
          { id: "files", label: "Limits the number of open files" },
        ],
        answer: { "quota-v": "cap", "weight-v": "share", "high-v": "slow", "max-v": "kill" },
        explanation:
          "Lesson 4: CPUQuota is a hard cap in percent of one CPU, CPUWeight is relative priority when CPU is contested, MemoryHigh slows and reclaims, and MemoryMax is the ceiling that gets processes killed. Setting MemoryHigh below MemoryMax lets the service slow down before it is killed.",
      },
      {
        id: "apply",
        kind: "single",
        lesson: 4,
        prompt:
          "How should the limits be applied so they survive updates and reboots without stopping the job?",
        options: [
          { id: "a", label: "Edit /usr/lib/systemd/system/batch-job.service directly and restart the service." },
          { id: "b", label: "Add the limits to /etc/security/limits.d/ for the batch job's user." },
          { id: "c", label: "Run sudo systemctl edit batch-job.service and put CPUQuota, MemoryHigh and MemoryMax under [Service]; systemd reloads and the drop-in is persistent." },
          { id: "d", label: "Use sudo systemctl set-property --runtime, which saves the limits permanently." },
        ],
        answer: "c",
        explanation:
          "Lesson 4: set limits with a drop-in file made by systemctl edit, not by editing the vendor unit that a package update replaces. limits.conf does not apply to systemd services, and --runtime changes are lost at the next reboot.",
      },
      {
        id: "files",
        kind: "multi",
        lesson: 3,
        prompt:
          "The web application logs Too many open files. Select every statement that is true.",
        options: [
          { id: "a", label: "The running process has a soft limit of 1024 open files and a hard limit of 524288, so the soft limit can be raised." },
          { id: "b", label: "Editing /etc/security/limits.d/ will not change webapp.service, because limits.conf does not apply to services started by systemd." },
          { id: "c", label: "The fix is LimitNOFILE= in a drop-in for webapp.service, then a restart so the new limit is read." },
          { id: "d", label: "Running ulimit -n 65536 in your own shell raises the limit of the running web application." },
          { id: "e", label: "A soft limit can be set higher than its hard limit." },
        ],
        answer: ["a", "b", "c"],
        explanation:
          "Lesson 3: each limit has a soft value in force and a hard ceiling. A systemd service takes its limits from the unit (LimitNOFILE=) when it starts, and /proc/<PID>/limits shows what the running process really has. A shell setting does not reach other processes.",
      },
      {
        id: "sysctl",
        kind: "multi",
        lesson: 2,
        prompt:
          "About the blog's sysctl tips: select every statement that is true.",
        options: [
          { id: "a", label: "sudo sysctl -w changes a kernel parameter only until the next reboot." },
          { id: "b", label: "To keep a setting, put it in a .conf file in /etc/sysctl.d/ and load it with sudo sysctl --system." },
          { id: "c", label: "vm.swappiness=0 disables swap completely." },
          { id: "d", label: "If two files set the same parameter, the one read later (a higher file name) wins." },
          { id: "e", label: "The disk's I/O scheduler is set with sysctl in /etc/sysctl.d/." },
        ],
        answer: ["a", "b", "d"],
        explanation:
          "Lesson 2: sysctl -w is temporary, persistence comes from /etc/sysctl.d/, and files are applied in name order with later values winning. A swappiness of 0 does not disable swap, and the I/O scheduler lives under /sys and is usually set with a udev rule.",
      },
      {
        id: "measure",
        kind: "order",
        lesson: 5,
        prompt:
          "Put the change in a safe order, from the baseline to the write-up.",
        items: [
          { id: "doc", label: "Document what changed, why, the numbers before and after, and how to roll back (remove the drop-in, daemon-reload, restart)" },
          { id: "after", label: "Run the job under similar load and take the same measurements again" },
          { id: "restart", label: "Restart the service and check with systemctl show that the limits are still applied" },
          { id: "before", label: "Take the baseline: systemd-cgtop and CPUUsageNSec, several samples" },
          { id: "edit", label: "Create the drop-in with sudo systemctl edit batch-job.service" },
          { id: "show", label: "Confirm the setting with systemctl show batch-job.service -p CPUQuotaPerSecUSec -p MemoryMax" },
        ],
        answer: ["before", "edit", "show", "after", "restart", "doc"],
        explanation:
          "Lesson 5: compare before and after using the same method and similar load, check for side effects such as a killed job, prove the limit persists across a restart, and document the change with its rollback.",
      },
    ],
  },
  {
    path: "linux-administration",
    module: "virtualisation-with-kvm",
    slug: "host-test-vms-on-a-linux-server",
    ticket: {
      id: "REQ-3054",
      title: "Host Test VMs on a Linux Server",
      priority: "Normal",
      from: "Dana Fisher, Application Owner",
      request:
        "Developers need three identical test VMs. Check that the new server can host them, build one base VM, clone it three times from that template and manage them with virsh.",
      requirements: [
        "Use the evidence on this page: Dana's note, the host check output and the clone attempt.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Dana's note",
        kind: "email",
        body:
          "Subject: Three test VMs\n\nHi,\nThe developers want three Debian 12 test VMs on the new server kvm01. They must be independent, each reachable from the host, and I want the commands written down so anyone can repeat them. Please do not hand-install the OS three times.\nThanks, Dana",
      },
      {
        id: "host",
        title: "Host check on kvm01",
        kind: "log",
        body:
          "$ grep -E -c '(vmx|svm)' /proc/cpuinfo\n0\n$ ls -l /dev/kvm\nls: cannot access '/dev/kvm': No such file or directory\n$ virsh list --all   (run as a normal user)\n Id   Name   State\n--------------------\n\n$ sudo virsh list --all\n Id   Name        State\n------------------------\n -    test-base   shut off",
      },
      {
        id: "clone",
        title: "Clone attempt",
        kind: "log",
        body:
          "$ sudo virt-clone --original test-base --name test-01 --auto-clone\n(works)\n$ sudo virsh start test-01 && ssh dev@192.168.122.57\nhostname: debian\n$ ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub   (on test-01, and again on test-02)\n256 SHA256:Hb3... root@debian   <- same fingerprint on both clones\n\n$ sudo virsh destroy test-01\nDomain 'test-01' destroyed\n(Dana asks: \"did that delete the VM?\")",
      },
    ],
    parts: [
      {
        id: "hardware",
        kind: "single",
        lesson: 1,
        prompt: "The vmx/svm count is 0 and /dev/kvm is missing. What is the most likely cause and the next step?",
        options: [
          { id: "a", label: "The CPU's virtualisation extension (Intel VT-x or AMD-V) is switched off in firmware, or kvm01 is itself a VM without nested virtualisation. Enable it in the BIOS or UEFI (or turn nested virtualisation on) and check again." },
          { id: "b", label: "libvirtd is not installed. Installing it creates /dev/kvm." },
          { id: "c", label: "The user is not in the libvirt group, which hides the CPU flags." },
          { id: "d", label: "KVM needs the vmx flag removed from /proc/cpuinfo." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: KVM uses Intel VT-x (vmx) or AMD-V (svm). Without them, or with them off in firmware, /dev/kvm does not exist. Inside another VM, nested virtualisation must be enabled. Installing libvirt does not add the CPU feature.",
      },
      {
        id: "visible",
        kind: "single",
        lesson: 3,
        prompt: "virsh list --all as a normal user shows nothing, but sudo virsh list --all shows test-base. Why?",
        options: [
          { id: "a", label: "Without sudo, virsh connects to the user session (qemu:///session) instead of the system connection (qemu:///system), so the VMs created as root are in the other one." },
          { id: "b", label: "The VM was destroyed and sudo restored it." },
          { id: "c", label: "virsh list only works as root on every distribution." },
          { id: "d", label: "The VM is hidden until autostart is enabled." },
        ],
        answer: "a",
        explanation:
          "Lessons 1 and 3: the user session and the system connection are separate. Use sudo, or virsh -c qemu:///system, or join the libvirt group so system VMs can be managed without sudo.",
      },
      {
        id: "template",
        kind: "order",
        lesson: 5,
        prompt: "Put the steps to turn test-base into three independent test VMs in a sensible order.",
        items: [
          { id: "clone", label: "virt-clone --original test-base --name test-01 --auto-clone (and again for 02 and 03)" },
          { id: "update", label: "Build test-base once, update it and clean it" },
          { id: "sysprep", label: "sudo virt-sysprep -d test-base" },
          { id: "shutdown", label: "sudo virsh shutdown test-base" },
          { id: "list", label: "sudo virsh list --all" },
        ],
        answer: ["update", "shutdown", "sysprep", "clone", "list"],
        explanation:
          "Lesson 5: build and clean a template once, shut it down (cloning a running VM gives an inconsistent disk), run virt-sysprep so clones do not share a hostname, SSH host keys and machine ID, clone for each request, and then check with virsh list --all.",
      },
      {
        id: "identity",
        kind: "single",
        lesson: 5,
        prompt: "test-01 and test-02 show the same hostname and SSH host key fingerprint. What went wrong?",
        options: [
          { id: "a", label: "The template was cloned without virt-sysprep, so every clone kept the original's hostname, SSH host keys and machine ID." },
          { id: "b", label: "virt-clone does not copy disks, so both machines share one." },
          { id: "c", label: "The VMs are on the NAT network, which copies SSH keys between guests." },
          { id: "d", label: "Snapshots always duplicate host keys." },
        ],
        answer: "a",
        explanation:
          "Lesson 5: virt-clone gives a new name, UUID and MAC address, but the guest's hostname, SSH host keys and machine ID are inside the disk. virt-sysprep (or cloud-init for cloud images) removes them so each clone is unique.",
      },
      {
        id: "destroy",
        kind: "table",
        lesson: 3,
        prompt: "Dana asked whether virsh destroy deleted test-01. Match each command to what it really does.",
        columns: ["What it does"],
        rows: [
          { id: "r-destroy", label: "virsh destroy test-01", cells: [{ id: "c-destroy", column: "What it does" }] },
          { id: "r-shutdown", label: "virsh shutdown test-01", cells: [{ id: "c-shutdown", column: "What it does" }] },
          { id: "r-undefine", label: "virsh undefine test-01 --remove-all-storage", cells: [{ id: "c-undefine", column: "What it does" }] },
          { id: "r-auto", label: "virsh autostart test-01", cells: [{ id: "c-auto", column: "What it does" }] },
        ],
        options: [
          { id: "poweroff", label: "Immediate power-off, like pulling the plug; the VM and its disk remain" },
          { id: "clean", label: "A clean shutdown, like pressing the power button" },
          { id: "remove", label: "Removes the definition and its disk images" },
          { id: "boot", label: "Starts the VM when the host boots" },
        ],
        answer: { "c-destroy": "poweroff", "c-shutdown": "clean", "c-undefine": "remove", "c-auto": "boot" },
        explanation:
          "Lesson 3: destroy only powers a VM off and can corrupt the guest's filesystem, so prefer shutdown. undefine removes the definition, and the disks too only with --remove-all-storage. autostart starts the VM when the host boots.",
      },
      {
        id: "network",
        kind: "multi",
        lesson: 4,
        prompt: "The VMs get 192.168.122.x addresses. Which statements are true about this setup? Choose all that apply.",
        options: [
          { id: "a", label: "The default network is NAT behind the virbr0 bridge, with its own DHCP and DNS, so the host and guests can reach each other and guests reach out." },
          { id: "b", label: "Machines elsewhere on the LAN cannot reach these VMs unless ports are forwarded or the VM is attached to a bridge that includes the host's physical interface." },
          { id: "c", label: "virsh domifaddr test-01 shows the address to use with ssh from the host." },
          { id: "d", label: "qcow2 images take their full virtual size on disk immediately." },
        ],
        answer: ["a", "b", "c"],
        explanation:
          "Lesson 4: the default network is NAT on virbr0, usually 192.168.122.0/24, so outside machines cannot reach in without a bridge such as --network bridge=br0. Lesson 3: virsh domifaddr shows addresses. qcow2 grows as data is written (thin provisioning), which is why host disk space needs watching.",
      },
    ],
  },
  {
    path: "linux-administration",
    module: "apparmor",
    slug: "confine-a-service-with-apparmor",
    ticket: {
      id: "REQ-3037",
      title: "Confine a Service With AppArmor",
      priority: "Normal",
      from: "Rosa Delgado, Security Analyst",
      request:
        "Put the reporting daemon under AppArmor and prove it cannot read other users' files. Start in complain mode, move to enforce once it runs cleanly, and show the evidence.",
      requirements: [
        "Use the evidence on this page: Rosa's note, the status output, the profile draft and the log excerpts.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Rosa's note",
        kind: "email",
        body:
          "Subject: REQ-3037 reportd confinement\n\nHi,\nreportd is our in-house reporting daemon at /usr/local/bin/reportd, run by systemd as the unit reportd. It reads /etc/reportd/, keeps its queue under /var/lib/reportd/ and writes /var/log/reportd.log. It must never read anyone's home directory. The server is Ubuntu 24.04 with AppArmor.\nRosa",
      },
      {
        id: "status",
        title: "sudo aa-status (excerpt)",
        kind: "log",
        body:
          "apparmor module is loaded.\n38 profiles are loaded.\n35 profiles are in enforce mode.\n3 profiles are in complain mode.\n...\n2 processes are unconfined but have a profile defined.\n\n$ cat /proc/$(pidof -s reportd)/attr/current\nunconfined",
      },
      {
        id: "profile",
        title: "/etc/apparmor.d/usr.local.bin.reportd (draft)",
        kind: "log",
        body:
          "#include <tunables/global>\n\n/usr/local/bin/reportd {\n  #include <abstractions/base>\n  /etc/reportd/** r,\n  /var/lib/reportd/** rw\n  /var/log/reportd.log w,\n\n  deny /home/** rwklx,\n  deny /root/** rwklx,\n}",
      },
      {
        id: "logs",
        title: "Kernel log lines",
        kind: "log",
        body:
          "During the complain-mode run:\naudit: type=1400 apparmor=\"ALLOWED\" operation=\"open\" profile=\"/usr/local/bin/reportd\" name=\"/etc/reportd/reportd.conf\" comm=\"reportd\" requested_mask=\"r\"\naudit: type=1400 apparmor=\"ALLOWED\" operation=\"open\" profile=\"/usr/local/bin/reportd\" name=\"/var/lib/reportd/queue.db\" comm=\"reportd\" requested_mask=\"rw\"\naudit: type=1400 apparmor=\"ALLOWED\" operation=\"open\" profile=\"/usr/local/bin/reportd\" name=\"/home/bob/.bash_history\" comm=\"reportd\" requested_mask=\"r\"\n\nAfter enforce, when a monthly report ran:\naudit: type=1400 apparmor=\"DENIED\" operation=\"mknod\" profile=\"/usr/local/bin/reportd\" name=\"/srv/reports/2026-11.csv\" comm=\"reportd\" requested_mask=\"c\" denied_mask=\"c\"",
      },
    ],
    parts: [
      {
        id: "unconfined",
        kind: "single",
        lesson: 1,
        prompt: "Why does /proc/<pid>/attr/current say unconfined for reportd?",
        options: [
          { id: "a", label: "No profile for /usr/local/bin/reportd is loaded yet, and a program with no profile is not restricted by AppArmor." },
          { id: "b", label: "AppArmor is switched off on the server." },
          { id: "c", label: "reportd runs as root, and AppArmor never confines root." },
          { id: "d", label: "The profile is in complain mode." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: confinement is per program and needs a loaded profile; without one the program is unconfined. The status shows the module is loaded, and a profile applies whatever user the program runs as.",
      },
      {
        id: "learn-order",
        kind: "order",
        lesson: 3,
        prompt: "Put the steps in the order that builds the profile safely.",
        items: [
          { id: "enforce", label: "Switch it to enforce with aa-enforce and restart reportd" },
          { id: "exercise", label: "In a second terminal, run reportd and use every feature it has" },
          { id: "genprof", label: "Start sudo aa-genprof /usr/local/bin/reportd, which uses complain mode" },
          { id: "clean", label: "Repeat a run and confirm it produces no new ALLOWED events" },
          { id: "review", label: "Scan the log in aa-genprof and review each suggested rule" },
        ],
        answer: ["genprof", "exercise", "review", "clean", "enforce"],
        explanation:
          "Lesson 3: let complain mode record real use, review each rule instead of accepting everything, check a fresh run is quiet, and only then move to enforce. A service that has not been restarted keeps the old, unconfined state.",
      },
      {
        id: "review-events",
        kind: "table",
        lesson: 3,
        prompt: "For each access logged in complain mode, decide what goes into the profile.",
        columns: ["Decision"],
        rows: [
          { id: "r-conf", label: "Read /etc/reportd/reportd.conf", cells: [{ id: "c-conf", column: "Decision" }] },
          { id: "r-queue", label: "Read and write /var/lib/reportd/queue.db", cells: [{ id: "c-queue", column: "Decision" }] },
          { id: "r-hist", label: "Read /home/bob/.bash_history", cells: [{ id: "c-hist", column: "Decision" }] },
        ],
        options: [
          { id: "narrow", label: "Allow with a narrow rule for that path" },
          { id: "deny", label: "Do not allow it; the ticket forbids it" },
          { id: "wide", label: "Allow with /** rw," },
        ],
        answer: { "c-conf": "narrow", "c-hist": "deny", "c-queue": "narrow" },
        explanation:
          "Lesson 3: allow the narrowest path that works, and never accept an access the requirement rules out just because it was logged. Someone's shell history is exactly the other-user data reportd must not touch, and /** rw would defeat the profile.",
      },
      {
        id: "profile-fault",
        kind: "single",
        lesson: 4,
        prompt: "The profile will not load. Which line is the problem, and how do you check it without loading it?",
        options: [
          { id: "a", label: "/var/lib/reportd/** rw is missing its comma. Check with sudo apparmor_parser -p on the file, which prints the result without loading it." },
          { id: "b", label: "deny /home/** rwklx, is wrong, because deny rules are not allowed in a profile." },
          { id: "c", label: "#include <abstractions/base> must be removed. Check by rebooting." },
          { id: "d", label: "/var/log/reportd.log w, needs Ux. Check with aa-status." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: every rule ends with a comma, and apparmor_parser -p checks syntax without loading. The deny rules are the part that keeps reportd out of /home and /root, and Ux would run a program unconfined.",
      },
      {
        id: "denied-fix",
        kind: "single",
        lesson: 5,
        prompt: "After enforce, the monthly report fails with the DENIED line for /srv/reports/2026-11.csv. What is the right fix?",
        options: [
          { id: "a", label: "Add /srv/reports/** rw, to the profile (or its local override), reload with sudo apparmor_parser -r, restart reportd and keep it in enforce mode." },
          { id: "b", label: "Run sudo aa-disable on the profile so the report works." },
          { id: "c", label: "Move the profile back to complain mode and leave it there." },
          { id: "d", label: "Add /** rw, so it cannot be denied again." },
        ],
        answer: "a",
        explanation:
          "Lesson 5: the denial names the profile, the operation and the path, so add the smallest rule that covers that path, reload, restart the service and stay in enforce. Disabling, staying in complain mode or a wildcard all remove the protection Rosa asked for.",
      },
      {
        id: "prove",
        kind: "multi",
        lesson: 2,
        prompt: "Which evidence proves reportd is confined and cannot read other users' files? Select every one.",
        options: [
          { id: "a", label: "sudo aa-status lists /usr/local/bin/reportd under the profiles in enforce mode." },
          { id: "b", label: "cat /proc/$(pidof -s reportd)/attr/current shows the profile with (enforce), after a service restart." },
          { id: "c", label: "An attempt by reportd to read /home/bob/.bash_history fails, and the kernel log shows an apparmor=\"DENIED\" line for that path." },
          { id: "d", label: "The profile file exists in /etc/apparmor.d/." },
          { id: "e", label: "systemctl status apparmor shows active, with no check of the reportd profile." },
        ],
        answer: ["a", "b", "c"],
        explanation:
          "Lesson 2 and lesson 5: a file on disk is not a loaded profile, and the apparmor service running says nothing about reportd. Proof is the enforce status, the process label after a restart, and a real blocked access recorded as DENIED.",
      },
    ],
  },
  {
    path: "linux-administration",
    module: "reverse-proxies-and-load-balancing",
    slug: "balance-traffic-across-two-web-servers",
    ticket: {
      id: "CHG-3057",
      title: "Balance Traffic Across Two Web Servers",
      priority: "High",
      from: "Dana Fisher, Application Owner",
      request:
        "The intranet slows to a crawl on Monday mornings because web1 carries all the traffic, and a restart takes the site offline. Put a load balancer in front of web1 and web2, with health checks, so traffic keeps flowing when one backend is stopped, and terminate TLS on it.",
      requirements: [
        "Use the evidence on this page: Dana's change request, the listening ports and the draft HAProxy file.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "request",
        title: "Dana's change request",
        kind: "note",
        body:
          "Hosts: lb1 (10.0.0.10) will run HAProxy. web1 is 10.0.0.11 and web2 is 10.0.0.12; both serve the app on port 8080 and answer GET /health with status 200 when the application and its database connection work.\nLast Monday web1 kept listening on port 8080 but returned errors for 20 minutes, and nobody could use the intranet. I want round-robin balancing, a failed server removed automatically, and HTTPS handled once, on lb1, with the certificate for intranet.example.com.",
      },
      {
        id: "ports",
        title: "ss -tlnp on web1",
        kind: "log",
        body:
          "State  Local Address:Port  Process\nLISTEN 0.0.0.0:8080        users:((\"app\",pid=811))\nLISTEN 0.0.0.0:22          users:((\"sshd\",pid=702))",
      },
      {
        id: "draft",
        title: "Draft /etc/haproxy/haproxy.cfg",
        kind: "log",
        body:
          "defaults\n    mode http\n    timeout connect 5s\n    timeout client  30s\n    timeout server  30s\n\nfrontend web_in\n    bind *:80\n    default_backend app_servers\n\nbackend app_servers\n    server web1 10.0.0.11:8080\n    server web2 10.0.0.12:8080",
      },
    ],
    parts: [
      {
        id: "exposure",
        kind: "single",
        lesson: 1,
        prompt: "The port listing shows the app listening on 0.0.0.0:8080 on web1. What should be done once the load balancer is in front?",
        options: [
          { id: "a", label: "Nothing; backends can safely accept connections from the whole network." },
          { id: "b", label: "Bind the app to its private address and firewall port 8080 so only lb1 can reach it." },
          { id: "c", label: "Move the app to port 80 so it matches the proxy." },
          { id: "d", label: "Remove the sshd listener, since the proxy now handles all traffic." },
        ],
        answer: "b",
        explanation:
          "Lesson 1: backends should not accept connections from everywhere. Bind them to a private address and firewall them so only the proxy can reach them; otherwise users can bypass the load balancer and its checks.",
      },
      {
        id: "draft-fix",
        kind: "table",
        lesson: 3,
        prompt: "Complete the HAProxy backend. For each need, pick the setting from the lessons.",
        columns: ["Setting"],
        rows: [
          { id: "r-algo", label: "Send each request to the next server in turn", cells: [{ id: "c-algo", column: "Setting" }] },
          { id: "r-check", label: "Test each server so a failed one is taken out of rotation", cells: [{ id: "c-check", column: "Setting" }] },
          { id: "r-link", label: "Connect the frontend to the list of servers", cells: [{ id: "c-link", column: "Setting" }] },
          { id: "r-mode", label: "Let HAProxy understand HTTP requests", cells: [{ id: "c-mode", column: "Setting" }] },
        ],
        options: [
          { id: "rr", label: "balance roundrobin" },
          { id: "chk", label: "check on each server line" },
          { id: "def", label: "default_backend app_servers" },
          { id: "http", label: "mode http" },
          { id: "src", label: "balance source" },
          { id: "tcp", label: "mode tcp" },
        ],
        answer: { "c-algo": "rr", "c-check": "chk", "c-link": "def", "c-mode": "http" },
        explanation:
          "Lesson 3: balance picks the algorithm (roundrobin takes each server in turn, source keeps a client on one server), check turns on health checks, default_backend ties a frontend to a backend, and mode http makes HAProxy a layer 7 balancer. mode tcp forwards raw connections.",
      },
      {
        id: "apply",
        kind: "order",
        lesson: 3,
        prompt: "Put the steps for applying the change safely in order.",
        items: [
          { id: "validate", label: "Validate it with haproxy -c -f /etc/haproxy/haproxy.cfg" },
          { id: "edit", label: "Edit /etc/haproxy/haproxy.cfg" },
          { id: "reload", label: "Apply it with systemctl reload haproxy" },
          { id: "try", label: "Run for i in 1 2 3 4; do curl -s http://10.0.0.10/hostname; done and watch the answers alternate" },
        ],
        answer: ["edit", "validate", "reload", "try"],
        explanation:
          "Lesson 3: validate the file before reloading, so a typing mistake does not take down the balancer. With round robin, repeated requests alternate between the backends, which proves both are in rotation.",
      },
      {
        id: "check-type",
        kind: "single",
        lesson: 4,
        prompt: "Last Monday web1 kept listening on port 8080 but returned errors. Which health check would have removed it from rotation?",
        options: [
          { id: "a", label: "option httpchk GET /health with http-check expect status 200, and check on each server line." },
          { id: "b", label: "A plain check that only tests whether the TCP port connects." },
          { id: "c", label: "No check; round robin avoids broken servers on its own." },
          { id: "d", label: "A check with fall 1 so a single slow reply removes the server." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: a TCP connect only proves the port is open, while an HTTP check to /health proves the application answers. Round robin does not know which servers are healthy, and a fall of 1 can remove a healthy server after one slow reply.",
      },
      {
        id: "failover",
        kind: "multi",
        lesson: 4,
        prompt: "Dana wants proof that traffic keeps flowing when a backend stops. Which statements are true about the test? Choose all that apply.",
        options: [
          { id: "a", label: "Stop the app on one backend with systemctl stop, then repeat curl against the proxy; every answer should still arrive, from the other server." },
          { id: "b", label: "With fall 3 and inter 5s, the proxy marks the server down after three failed checks." },
          { id: "c", label: "After the app is started again, the server rejoins once it passes the number of checks set by rise." },
          { id: "d", label: "Setting fall to 1 is safest, because it reacts fastest and never removes a healthy server." },
          { id: "e", label: "Nothing needs to be tested; if haproxy -c passes, failover works." },
        ],
        answer: ["a", "b", "c"],
        explanation:
          "Lesson 4: fall is how many failures mark a server down and rise is how many successes bring it back. Stopping a backend and repeating curl is the real test. haproxy -c only checks that the file is valid, and a fall of 1 can remove a healthy server on one slow reply.",
      },
      {
        id: "tls",
        kind: "table",
        lesson: 5,
        prompt: "For each TLS requirement, pick how it is met when HAProxy terminates TLS.",
        columns: ["Choice"],
        rows: [
          { id: "r-cert", label: "HAProxy needs the certificate and key", cells: [{ id: "c-cert", column: "Choice" }] },
          { id: "r-redir", label: "Send clients on port 80 to HTTPS", cells: [{ id: "c-redir", column: "Choice" }] },
          { id: "r-proto", label: "Allowed TLS versions", cells: [{ id: "c-proto", column: "Choice" }] },
          { id: "r-renew", label: "Prove renewal works before the certificate expires", cells: [{ id: "c-renew", column: "Choice" }] },
        ],
        options: [
          { id: "pem", label: "One combined file, such as /etc/haproxy/certs/app.pem, with mode 600" },
          { id: "redirect", label: "http-request redirect scheme https unless { ssl_fc }" },
          { id: "tls12", label: "TLS 1.2 and TLS 1.3 only" },
          { id: "dry", label: "sudo certbot renew --dry-run, and a reload of HAProxy after a real renewal" },
          { id: "world", label: "A world-readable private key so every service can use it" },
          { id: "old", label: "Leave old protocol versions on for compatibility" },
        ],
        answer: { "c-cert": "pem", "c-redir": "redirect", "c-proto": "tls12", "c-renew": "dry" },
        explanation:
          "Lesson 5: HAProxy expects the certificate and key in one file that only root should read, a redirect sends port 80 clients to HTTPS, only TLS 1.2 and 1.3 should be allowed, and renewal should be tested with a dry run. HAProxy needs a reload to pick up a renewed certificate.",
      },
    ],
  },
  {
    path: "linux-administration",
    module: "database-administration-basics",
    slug: "install-and-back-up-a-database",
    ticket: {
      id: "REQ-3056",
      title: "Install and Back Up a Database",
      priority: "Normal",
      from: "Dana Fisher, Application Owner",
      request:
        "The new orders app needs a PostgreSQL database on db02. Install it, give the app its own restricted user, let only the app server connect, and schedule a nightly backup. I want proof that the backup restores before we go live.",
      requirements: [
        "Use the evidence on this page: Dana's note, the pg_hba.conf draft and the first backup attempt.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Dana's note",
        kind: "email",
        body:
          "Subject: REQ-3056 orders database\n\nHi,\ndb02 is a fresh Ubuntu 24.04 server at 10.0.0.11. The orders app runs on app01 at 10.0.0.20 and needs one database called ordersdb. It only reads and writes rows; developers change the tables themselves with a different account. Backups must not sit on the database disk: /backup is a separate mounted volume. Keep 7 daily copies.\nDana",
      },
      {
        id: "hba",
        title: "pg_hba.conf draft (written by a colleague)",
        kind: "log",
        body:
          "# TYPE  DATABASE  USER      ADDRESS        METHOD\nhost    all       all       0.0.0.0/0      scram-sha-256\nhost    ordersdb  ordersapp 10.0.0.20/32   scram-sha-256\n\n# postgresql.conf\nlisten_addresses = '*'",
      },
      {
        id: "backup",
        title: "First backup attempt",
        kind: "log",
        body:
          "$ cat /etc/cron.d/orders-backup\n30 2 * * * postgres pg_dump -Fc ordersdb > /var/lib/postgresql/ordersdb-$(date +\\%F).dump\n\n$ ls -l /var/lib/postgresql/\n-rw-r--r-- 1 postgres postgres 0 Dec 18 02:30 ordersdb-2026-12-18.dump\n\n$ sudo journalctl -u cron --since '02:30' --no-pager\nDec 18 02:30:01 db02 CRON[2210]: (postgres) CMD (pg_dump -Fc ordersdb > /var/lib/postgresql/ordersdb-$(date +\\%F).dump)\nDec 18 02:30:01 db02 CRON[2209]: (CRON) info (No MTA installed, discarding output)",
      },
    ],
    parts: [
      {
        id: "install",
        kind: "order",
        lesson: 2,
        prompt: "Put the steps in the order that gets PostgreSQL running on db02.",
        items: [
          { id: "check", label: "Check it with sudo -u postgres psql -c 'SELECT version();' and pg_isready" },
          { id: "install", label: "Run sudo apt install postgresql" },
          { id: "enable", label: "Run sudo systemctl enable --now postgresql so it starts at boot" },
        ],
        answer: ["install", "enable", "check"],
        explanation:
          "Lesson 2: install the package from the distribution, enable the service so it starts at boot, then confirm it answers with pg_isready and a version query through the postgres operating system user (peer authentication).",
      },
      {
        id: "user",
        kind: "single",
        lesson: 3,
        prompt: "Which way of creating the application's access follows least privilege?",
        options: [
          { id: "a", label: "Create the role ordersapp with LOGIN and a database ordersdb, grant it only the access the app needs, and set its password with \\password so it never appears in history." },
          { id: "b", label: "Let the app connect as the postgres superuser, because it just works." },
          { id: "c", label: "Create the role ordersapp, and put its password in the cron file so every script can find it." },
          { id: "d", label: "Give the developers' account and the app the same role, so there is only one to manage." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: one database and one user per application, the smallest set of privileges that works, and the password entered with \\password rather than typed on a command line. The superuser must never be the app's account, and developers who change tables need a separate account from the running app.",
      },
      {
        id: "hba-fault",
        kind: "multi",
        lesson: 2,
        prompt: "Read the pg_hba.conf draft and the listen_addresses line. Which problems does it have? Choose all that apply.",
        options: [
          { id: "any", label: "The first rule lets every user reach every database from any address, and PostgreSQL uses the first matching line." },
          { id: "listen", label: "listen_addresses = '*' opens the server on every address, when it only needs localhost and 10.0.0.11." },
          { id: "order", label: "The narrow rule for ordersapp comes after the broad rule, so it never gets a chance to apply." },
          { id: "method", label: "scram-sha-256 is a weak method and should be replaced with trust." },
          { id: "port", label: "The rule names port 5432, which is not allowed." },
        ],
        answer: ["any", "listen", "order"],
        explanation:
          "Lesson 2: pg_hba.conf is read top to bottom and the first match wins, so the 0.0.0.0/0 line makes the later narrow rule pointless. listen_addresses should be limited to the addresses needed. scram-sha-256 is the recommended method, and trust would skip passwords entirely.",
      },
      {
        id: "apply",
        kind: "table",
        lesson: 2,
        prompt: "Pick the setting for each line of the corrected access configuration.",
        columns: ["Setting"],
        rows: [
          { id: "r-listen", label: "listen_addresses in postgresql.conf", cells: [{ id: "c-listen", column: "Setting" }] },
          { id: "r-hba", label: "The pg_hba.conf line for the app", cells: [{ id: "c-hba", column: "Setting" }] },
          { id: "r-apply", label: "How the listen_addresses change takes effect", cells: [{ id: "c-apply", column: "Setting" }] },
        ],
        options: [
          { id: "narrow", label: "'localhost,10.0.0.11'" },
          { id: "star", label: "'*'" },
          { id: "one", label: "host ordersdb ordersapp 10.0.0.20/32 scram-sha-256" },
          { id: "all", label: "host all all 0.0.0.0/0 scram-sha-256" },
          { id: "restart", label: "sudo systemctl restart postgresql" },
          { id: "reload", label: "sudo systemctl reload postgresql" },
        ],
        answer: { "c-listen": "narrow", "c-hba": "one", "c-apply": "restart" },
        explanation:
          "Lesson 2: listen only on localhost and the server's own address, allow one named user from one address to one database, and restart after changing listen_addresses. A reload is enough only for pg_hba.conf.",
      },
      {
        id: "backup-fault",
        kind: "multi",
        lesson: 4,
        prompt: "Read the first backup attempt. What is wrong with it? Choose all that apply.",
        options: [
          { id: "disk", label: "The dump is written under /var/lib/postgresql, on the same disk as the database, not to /backup." },
          { id: "empty", label: "The file is 0 bytes: the job produced no usable backup and nobody checked the size or exit status." },
          { id: "late", label: "02:30 is too late in the night for a backup to be useful." },
          { id: "format", label: "-Fc is not a valid pg_dump option." },
          { id: "retain", label: "Nothing in the job keeps only 7 daily copies." },
        ],
        answer: ["disk", "empty", "retain"],
        explanation:
          "Lesson 4: a backup on the database disk is lost with the disk, an empty file is not a backup (check the exit status and the size). -Fc is the compressed custom format restored with pg_restore, and a retention rule such as find -mtime +7 -delete is part of the plan.",
      },
      {
        id: "prove",
        kind: "single",
        lesson: 4,
        prompt: "Dana wants proof the backup works before go-live. What does the lesson say to do?",
        options: [
          { id: "a", label: "Restore the dump into a scratch database with createdb and pg_restore, then check the tables with psql, and repeat the test on a schedule." },
          { id: "b", label: "Check that the dump file exists and has a recent date." },
          { id: "c", label: "Copy /var/lib/postgresql to /backup while the server runs, as a second backup." },
          { id: "d", label: "Set up a replica, because replication is a backup." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: only a restore proves a backup, so load it into a scratch database and check the data. Copying the data directory of a running server is inconsistent, and Lesson 6 explains that a replica copies mistakes such as a dropped table within moments, so it is not a backup.",
      },
    ],
  },
  {
    path: "linux-administration",
    module: "troubleshooting-method-and-recovery",
    slug: "recover-a-server-with-a-lost-root-password",
    ticket: {
      id: "INC-3062",
      title: "Recover a Server With a Lost Root Password",
      priority: "Critical",
      from: "Sam Okafor, Senior Sysadmin",
      request:
        "The admin left and we cannot get in. Regain access and reset credentials properly.",
      requirements: [
        "Use the evidence on this page: Sam's message, the server list and the console output from app01.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Sam's message",
        kind: "email",
        body:
          "Subject: INC-3062 app01 root password\n\nNobody has the root password for app01 any more. The service is running fine, but we cannot patch it or change anything. Priya (the system owner) has approved in writing that we regain access using the console. I would like it done today, without leaving the server weaker than before, and with notes so we do not repeat this.\nSam",
      },
      {
        id: "servers",
        title: "Server list",
        kind: "table",
        body:
          "Server | OS | SELinux | Disk encryption | GRUB password | Root password known\napp01 | RHEL 9 | Enforcing | None | None | No\ndb01 | RHEL 9 | Enforcing | LUKS | Set | Yes\nweb02 | Ubuntu 24.04 | n/a | None | None | Root is locked; admin user forgot their password",
      },
      {
        id: "console",
        title: "app01 console at the GRUB menu (after pressing e)",
        kind: "log",
        body:
          "linux ($root)/vmlinuz-5.14.0-427.el9.x86_64 root=/dev/mapper/rhel-root ro crashkernel=1G-4G:192M resume=/dev/mapper/rhel-swap rd.lvm.lv=rhel/root rd.lvm.lv=rhel/swap rhgb quiet\ninitrd ($root)/initramfs-5.14.0-427.el9.x86_64.img\n\n$ getenforce   (checked earlier on app01)\nEnforcing",
      },
    ],
    parts: [
      {
        id: "before",
        kind: "single",
        lesson: 3,
        prompt: "Before anyone touches the console, what must be in place?",
        options: [
          { id: "a", label: "Nothing: whoever has console access is allowed to recover the server." },
          { id: "b", label: "Written approval from the system owner (Priya has given it), a timeline started in the ticket, and the plan agreed: one change at a time, with the way back known." },
          { id: "c", label: "A reboot of app01, so the logs are clear before you start." },
          { id: "d", label: "Setting SELinux to permissive first so the recovery cannot fail." },
        ],
        answer: "b",
        explanation:
          "Lesson 3 says to get written approval from the owner before recovering a system, and lesson 1 adds a timeline kept while you work and one change at a time. Rebooting first and switching SELinux off are both listed as mistakes.",
      },
      {
        id: "kernel-option",
        kind: "single",
        lesson: 3,
        prompt:
          "app01 is RHEL 9 with SELinux enforcing. At the GRUB edit screen, what do you add to the end of the line that starts with linux?",
        options: [
          { id: "a", label: "init=/bin/bash" },
          { id: "b", label: "systemd.unit=emergency.target" },
          { id: "c", label: "rd.break" },
          { id: "d", label: "single selinux=0" },
        ],
        answer: "c",
        explanation:
          "Lesson 3: on RHEL-family systems add rd.break, then press Ctrl+X, to stop in the initramfs with the real root at /sysroot. init=/bin/bash is the Debian-family method. Emergency and rescue targets ask for the root password you do not have.",
      },
      {
        id: "steps",
        kind: "order",
        lesson: 3,
        prompt: "Put the commands you run at the initramfs prompt in the right order.",
        items: [
          { id: "passwd", label: "passwd root" },
          { id: "exit", label: "exit, then exit again to continue booting" },
          { id: "relabel", label: "touch /.autorelabel" },
          { id: "chroot", label: "chroot /sysroot" },
          { id: "remount", label: "mount -o remount,rw /sysroot" },
        ],
        answer: ["remount", "chroot", "passwd", "relabel", "exit"],
        explanation:
          "Lesson 3: /sysroot is mounted read-only, so remount it read-write, chroot into it, set the password, request an SELinux relabel, then exit twice. Running passwd while the filesystem is still read-only fails with an error about the shadow file.",
      },
      {
        id: "mistakes",
        kind: "table",
        lesson: 3,
        prompt: "A trainee asks what goes wrong in each case. Match each action to its consequence.",
        columns: ["Consequence"],
        rows: [
          { id: "r-ro", label: "Running passwd before remounting /sysroot read-write", cells: [{ id: "c-ro", column: "Consequence" }] },
          { id: "r-rel", label: "Skipping touch /.autorelabel on an SELinux system", cells: [{ id: "c-rel", column: "Consequence" }] },
          { id: "r-perm", label: "Setting SELinux to permissive to get in and leaving it", cells: [{ id: "c-perm", column: "Consequence" }] },
        ],
        options: [
          { id: "fail", label: "passwd fails with an error about the shadow file" },
          { id: "login", label: "The password file has the wrong label, so logins can fail even with the right password" },
          { id: "weak", label: "The server is left weaker than before, which breaks the requirement to restore normal security" },
          { id: "disk", label: "The root disk is erased" },
        ],
        answer: { "c-ro": "fail", "c-rel": "login", "c-perm": "weak" },
        explanation:
          "Lesson 3 lists each as a common mistake: the read-only filesystem, the missing relabel and the SELinux mode left changed.",
      },
      {
        id: "other-servers",
        kind: "single",
        lesson: 3,
        prompt:
          "Sam asks whether the same trick will also work on db01, which has LUKS disk encryption and a GRUB password. What is the right answer?",
        options: [
          { id: "a", label: "Yes, rd.break works on every RHEL server in the same way." },
          { id: "b", label: "Boot a live ISO and reset the password from there instead." },
          { id: "c", label: "No: you cannot edit the boot entry without the GRUB password, and you cannot read the disk without the LUKS passphrase. That is by design, and db01's root password is already known anyway." },
          { id: "d", label: "Yes, after disabling SELinux on db01." },
        ],
        answer: "c",
        explanation:
          "Lesson 3: a GRUB password and an encrypted disk are the secure setup, and on a LUKS disk you cannot reset the password without the disk passphrase. That protection is the reason the console and boot loader must be guarded.",
      },
      {
        id: "after",
        kind: "multi",
        lesson: 3,
        prompt: "After you log in with the new password, which steps restore normal security? Choose all that apply.",
        options: [
          { id: "getenforce", label: "Run getenforce and confirm it still says Enforcing" },
          { id: "keys", label: "Rotate service credentials and check ~/.ssh/authorized_keys for keys the old admin used" },
          { id: "passwd-s", label: "Check passwd -S root and last to see the account state and recent logins" },
          { id: "paste", label: "Paste the new root password into the ticket so the team can find it" },
          { id: "sudo", label: "Create named administrator accounts with sudo, so a lost root password is only an inconvenience" },
          { id: "keep", label: "Leave the server as it is, since the service is running again" },
        ],
        answer: ["getenforce", "keys", "passwd-s", "sudo"],
        explanation:
          "Lesson 3: confirm SELinux is still Enforcing, check the account state and logins, rotate credentials the previous administrator knew, and keep named sudo accounts. Lesson 5: record that a credential was reset, never the credential itself.",
      },
      {
        id: "notes",
        kind: "table",
        lesson: 5,
        prompt: "Sort each line into the right place in the post-incident note.",
        columns: ["Section"],
        rows: [
          { id: "r-impact", label: "No administrative access to app01 from 09:10 to 10:05 UTC; the service ran normally", cells: [{ id: "c-impact", column: "Section" }] },
          { id: "r-cause", label: "Only the departed admin knew the root password and no named sudo accounts existed", cells: [{ id: "c-cause", column: "Section" }] },
          { id: "r-action", label: "Add sudo admin accounts. Owner: Sam, due 2026-12-24", cells: [{ id: "c-action", column: "Section" }] },
          { id: "r-secret", label: "The new root password, so the team does not lose it again", cells: [{ id: "c-secret", column: "Section" }] },
        ],
        options: [
          { id: "impact", label: "Impact" },
          { id: "cause", label: "Root cause" },
          { id: "action", label: "Action (owner and date)" },
          { id: "never", label: "Never write it in the note; use the password manager" },
        ],
        answer: { "c-impact": "impact", "c-cause": "cause", "c-action": "action", "c-secret": "never" },
        explanation:
          "Lesson 5: a note records impact, root cause and actions with an owner and a date, written blamelessly. Passwords never belong in a ticket; store break-glass credentials in the password manager and record only that the credential was reset.",
      },
    ],
  },
  {
    path: "linux-administration",
    module: "backup-disaster-recovery-and-high-availability",
    slug: "write-and-test-a-recovery-runbook",
    ticket: {
      id: "REQ-3063",
      title: "Write and Test a Recovery Runbook",
      priority: "High",
      from: "Elena Park, IT Director",
      request:
        "Leadership wants proof we can recover. Document and test how to rebuild the web server web01 from backup in under two hours. Review how it is backed up today, read the result of last week's trial rebuild and tell me what has to change.",
      requirements: [
        "Use the evidence on this page: Elena's note, the backup setup and the trial rebuild timings.",
        "Complete all eight parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Elena's note",
        kind: "email",
        body:
          "Subject: REQ-3063 can we really recover web01?\n\nHi,\nweb01 serves the company's order site. The business says it can live without the site for two hours, and can lose at most one working day of orders. The backups run every night and have never failed an alert, but nobody has ever restored one. Last Thursday Dev ran a trial rebuild on a new VM. His timings are below.\nElena",
      },
      {
        id: "setup",
        title: "How web01 is backed up today",
        kind: "log",
        body:
          "$ crontab -l -u root\n0 1 * * * rsync -a /srv/data/ /backup/$(date +%F)/\n0 1 * * * rsync -a /var/lib/postgresql/16/main/ /backup/db-$(date +%F)/\n\n$ df -h /srv/data /backup\nFilesystem      Size  Used Avail Use% Mounted on\n/dev/vg0/data   200G   96G  104G  48% /srv/data\n/dev/vg0/bak    200G  141G   59G  71% /backup\n\n$ ls /root/.config/restic/\n(no such directory)\n\n# The only other copy is a weekly VM snapshot kept on the same storage array as web01.",
      },
      {
        id: "drill",
        title: "Dev's trial rebuild of web01 on a new VM",
        kind: "table",
        body:
          "Step                                              Time taken\nCreate VM web01-new from the base image          15 min\nRun the build playbook (nginx, app, users)        20 min\nRestore /srv/data from the offsite copy           70 min\nRestore the database into the new VM              25 min\nCheck the site and log in                         10 min\nMove the DNS record to web01-new                   5 min\nTotal                                       2 h 25 min\n\nNotes from Dev: the database restore failed twice with a corrupt-looking data directory before I used an older copy. The runbook says \"restore the database\" and nothing else. I did not know the offsite credentials; Priya found them on web01's own disk.",
      },
    ],
    parts: [
      {
        id: "targets",
        kind: "single",
        lesson: 1,
        prompt:
          "Elena says the site can be down two hours and the business can lose one working day of orders. What are the targets, and does a nightly backup meet them?",
        options: [
          { id: "a", label: "RTO of 2 hours and RPO of 24 hours. A nightly backup fits the RPO, but only a timed restore shows whether the RTO is met." },
          { id: "b", label: "RPO of 2 hours and RTO of 24 hours. A nightly backup meets both." },
          { id: "c", label: "RTO and RPO are both 2 hours, so the backups must run every two hours." },
          { id: "d", label: "RPO of 24 hours, which is also the RTO, so nothing more is needed." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: the RPO is how much data you can lose (here a working day) and the RTO is how long the service can be down (two hours). They are different numbers. A nightly backup gives about 24 hours of loss at worst, but the RTO must cover provisioning, restore and verification, so it has to be timed.",
      },
      {
        id: "gaps",
        kind: "multi",
        lesson: 2,
        prompt: "Which problems in the current backup setup would hurt in a real disaster? Select every one.",
        options: [
          { id: "a", label: "/backup is a logical volume in the same server, so losing web01 loses the backups with it." },
          { id: "b", label: "The database is copied from its live data directory with rsync, which can give an unusable copy. A pg_dump or other database tool should be used." },
          { id: "c", label: "The only other copy is a weekly snapshot on the same storage array, which does not protect against losing the array or the site." },
          { id: "d", label: "Backup credentials are stored on web01 itself, so they are lost or exposed with the server." },
          { id: "e", label: "rsync cannot copy file data, so a tool such as tar must replace it." },
        ],
        answer: ["a", "b", "c", "d"],
        explanation:
          "Lesson 2: keep backups off the same disk or server (the 3-2-1 rule: three copies, two media, one offsite), take application-aware backups of databases instead of copying live files, and remember snapshots live on the same storage. Lesson 3 adds that a stranger must be able to find what they need, which includes credentials that are not only on the failed server. rsync is a fine tool for file data.",
      },
      {
        id: "rto",
        kind: "single",
        lesson: 3,
        prompt:
          "The trial took 2 h 25 min. What does this tell Elena about the two-hour target, and where should you look first?",
        options: [
          { id: "a", label: "The real RTO is the total, 2 h 25 min, so the target is missed. The slowest step is the 70-minute data restore, so start there, and fix the database restore failures too." },
          { id: "b", label: "The target is met, because each individual step took under two hours." },
          { id: "c", label: "The target is missed by the 5-minute DNS change, so speed that up." },
          { id: "d", label: "A trial rebuild proves nothing because it was not done on the original server." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: time every step; the total is your real RTO and the slowest step is where to improve. Restoring to a new host is the right way to drill. The failed database restores are also a finding: they point to the live-file copy from the previous part.",
      },
      {
        id: "verify",
        kind: "multi",
        lesson: 3,
        prompt: "How should the next drill prove the restore is good? Select every one.",
        options: [
          { id: "a", label: "Restore to a new host, not over the original." },
          { id: "b", label: "Check the data itself: file counts or a checksum, a query against a scratch database, and a test login to the application." },
          { id: "c", label: "Record what was missing, such as a package, a secret or a DNS record that was only in someone's head." },
          { id: "d", label: "Treat the backup job's exit code 0 and the existence of the file as proof." },
          { id: "e", label: "Run the drill once and not again until the next audit." },
        ],
        answer: ["a", "b", "c"],
        explanation:
          "Lesson 3: restore to a new host, check the data and not just the exit code, and write down every gap. Systems and backups change, so drills are repeated, and a file that exists may still be empty or corrupt.",
      },
      {
        id: "ha",
        kind: "single",
        lesson: 4,
        prompt:
          "A manager suggests a second web server with keepalived and a virtual IP, and then dropping the recovery work. Is that right?",
        options: [
          { id: "a", label: "No. keepalived moves an address between nodes so a service failure is quick to survive, but it does not copy data and does not help when a file or database is deleted or corrupted. Backups and a tested restore are still needed." },
          { id: "b", label: "Yes. With two nodes the data is always safe, so backups are optional." },
          { id: "c", label: "Yes, because failover also restores deleted files." },
          { id: "d", label: "No, because VRRP cannot work between two servers." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: VRRP shares a virtual IP between nodes and keepalived health checks decide who holds it, but both nodes need their own data and configuration. A deleted or corrupted file is replicated to the standby as fast as anything else, so HA is not a backup.",
      },
      {
        id: "immutable",
        kind: "single",
        lesson: 6,
        prompt:
          "Elena asks what protects the backups if an intruder or ransomware gets root on web01. Which design does that best?",
        options: [
          { id: "a", label: "A backup server that pulls the data, or an append-only or Object Lock repository, with separate credentials that let web01 add backups but not delete them." },
          { id: "b", label: "Run chattr +i on every backup file. It stops root from deleting them." },
          { id: "c", label: "Mount the backup volume read-only on web01, which an attacker with root cannot change." },
          { id: "d", label: "Keep the same account for everything and rotate its password monthly." },
        ],
        answer: "a",
        explanation:
          "Lesson 6: a server that can delete its own backups lets anyone who controls it do the same. Use pull backups, append-only or Object Lock copies and separate accounts. chattr +i and a read-only mount only guard against mistakes, because root can undo them.",
      },
      {
        id: "runbook",
        kind: "multi",
        lesson: 5,
        prompt:
          "The old runbook says \"restore the database\" and nothing more. What must the new runbook contain? Select every one.",
        options: [
          { id: "a", label: "Exact commands and locations for each step, such as the restore command and where the dump is, not just a description." },
          { id: "b", label: "Where the credentials are kept (for example the password manager), not the passwords themselves." },
          { id: "c", label: "How to confirm each step worked, decision points such as what to do if a checksum fails, and who to call." },
          { id: "d", label: "A copy that people can reach when web01 is down, and a note of when it was last tested by someone other than its author." },
          { id: "e", label: "The current root password, so nobody has to look for it." },
        ],
        answer: ["a", "b", "c", "d"],
        explanation:
          "Lesson 5: write for a tired colleague who has never done the task, with numbered steps, exact commands, verification and decision points, stored where the team can reach it when the primary systems are down, and tested by someone else. Say where a secret is kept instead of writing it in the runbook.",
      },
      {
        id: "order",
        kind: "order",
        lesson: 5,
        prompt: "Put the rebuild steps of the web01 runbook in the order they should be run.",
        items: [
          { id: "dns", label: "Move the DNS record or virtual IP to web01-new" },
          { id: "check", label: "Start the service and confirm the site loads, the login works and the last order is present" },
          { id: "data", label: "Restore /srv/data and the database dump from the backup" },
          { id: "vm", label: "Create the VM web01-new from the base image" },
          { id: "build", label: "Run the build playbook on web01-new" },
        ],
        answer: ["vm", "build", "data", "check", "dns"],
        explanation:
          "Lesson 5: the runbook skeleton builds the machine, applies the configuration, restores the data, verifies, and only then moves traffic to the new server, keeping the old VM until sign-off as the rollback.",
      },
    ],
  },
  {
    path: "linux-administration",
    module: "high-availability-clusters-with-pacemaker",
    slug: "build-an-ha-pair-for-the-file-service",
    ticket: {
      id: "REQ-3067",
      title: "Build an HA Pair for the File Service",
      priority: "High",
      from: "Priya Nair, File Service Owner",
      request:
        "The file service on fs1 went down for three hours when its power supply failed. Build a two-node Pacemaker cluster with fs1 and fs2 so the service, its address and its data move to the survivor. It must be safe: I do not want both servers writing to the same volume. Prove failover works before we move users over.",
      requirements: [
        "Use the evidence on this page: Priya's note, the first cluster status and the cluster properties.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Priya's note",
        kind: "email",
        body:
          "Subject: REQ-3067 fs1/fs2 cluster\n\nHi,\nfs1 and fs2 are RHEL 9 servers. Both see the same shared volume group vg_ha, with a logical volume lv_data (XFS) that holds the shared data. The service address is 192.0.2.50 and clients must only ever use that address. Each server has an IPMI management controller on its own network. There is no third server.\nPriya",
      },
      {
        id: "status",
        title: "pcs status after the first attempt",
        kind: "log",
        body:
          "Cluster name: filecluster\nStack: corosync\nNodes configured: 2\n\nNode List:\n  * Online: [ fs1 fs2 ]\n\nFull List of Resources:\n  * data_fs  (ocf:heartbeat:Filesystem):  Started fs1\n  * file_ip  (ocf:heartbeat:IPaddr2):    Started fs2\n  * file_srv (systemd:smb):              Started fs1",
      },
      {
        id: "props",
        title: "Cluster properties and the service",
        kind: "log",
        body:
          "$ sudo pcs property config stonith-enabled\nCluster Properties: cib-bootstrap-options\n  stonith-enabled: false\n\n$ sudo pcs stonith list | grep ipmi\nfence_ipmilan - Fence agent for IPMI\n\n$ systemctl is-enabled smb\nenabled",
      },
    ],
    parts: [
      {
        id: "fault",
        kind: "multi",
        lesson: 3,
        prompt: "Read the status and properties. What is wrong with this cluster? Choose all that apply.",
        options: [
          { id: "stonith", label: "stonith-enabled is false, so there is no fencing and a hung node could still write to the shared volume." },
          { id: "split", label: "The filesystem, the address and the service run on different nodes, because they are not in a group." },
          { id: "enabled", label: "smb is still enabled in systemd, so systemd and the cluster would both try to start it." },
          { id: "online", label: "Both nodes are Online, which is not allowed in a cluster." },
          { id: "name", label: "The cluster name must be the same as a node name." },
        ],
        answer: ["stonith", "split", "enabled"],
        explanation:
          "Lessons 1 and 3: STONITH off removes the protection that makes shared storage safe, resources created separately can end up on different nodes, and a systemd service managed by the cluster must be disabled in systemd. Both nodes being online is exactly what you want.",
      },
      {
        id: "fence",
        kind: "single",
        lesson: 1,
        prompt: "Which fencing approach fits fs1 and fs2?",
        options: [
          { id: "a", label: "Configure fence_ipmilan for each node using its IPMI management controller, and keep stonith-enabled=true." },
          { id: "b", label: "Leave stonith-enabled=false until the cluster is stable, then turn it on later." },
          { id: "c", label: "Use a fence device that is powered from the same feed and network as the node it must kill." },
          { id: "d", label: "No fencing: with two nodes, network redundancy is enough." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: a fence agent that fits the hardware (fence_ipmilan for IPMI or BMC controllers) lets the survivor force the other node off before it takes over its resources. Disabling STONITH to make the cluster start, or fencing that shares the node's power or network, is a listed mistake.",
      },
      {
        id: "setup",
        kind: "order",
        lesson: 2,
        prompt: "Put the steps in the order that creates the cluster.",
        items: [
          { id: "start", label: "Run sudo pcs cluster start --all and sudo pcs cluster enable --all" },
          { id: "setup", label: "Run sudo pcs cluster setup filecluster fs1 fs2" },
          { id: "prep", label: "On both nodes install pcs pacemaker fence-agents-all, enable pcsd, set the hacluster password and open the high-availability firewalld service" },
          { id: "auth", label: "Run sudo pcs host auth fs1 fs2 -u hacluster" },
          { id: "status", label: "Check with sudo pcs status" },
        ],
        answer: ["prep", "auth", "setup", "start", "status"],
        explanation:
          "Lesson 2: prepare every node first (packages, pcsd, the hacluster password and the firewall rule), authenticate the nodes from one of them, create the cluster, start and enable it on all nodes, then read pcs status.",
      },
      {
        id: "group",
        kind: "order",
        lesson: 4,
        prompt: "Put the resources of the file service in the order they must start. They stop in the reverse order.",
        items: [
          { id: "srv", label: "file_srv: the smb service (systemd:smb)" },
          { id: "ip", label: "file_ip: the floating address 192.0.2.50" },
          { id: "fs", label: "data_fs: the XFS filesystem mounted from /dev/vg_ha/lv_data" },
          { id: "vg", label: "data_vg: the LVM-activate resource for vg_ha" },
        ],
        answer: ["vg", "fs", "ip", "srv"],
        explanation:
          "Lesson 4: activate the volume group, mount the filesystem, bring up the address, then start the service. A group keeps its members on the same node, starts them in the listed order and stops them in reverse.",
      },
      {
        id: "table",
        kind: "table",
        lesson: 3,
        prompt: "Pick the right choice for each resource setting.",
        columns: ["Choice"],
        rows: [
          { id: "r-agent", label: "Resource agent for the floating address", cells: [{ id: "c-agent", column: "Choice" }] },
          { id: "r-monitor", label: "What every resource needs so the cluster notices a failure", cells: [{ id: "c-monitor", column: "Choice" }] },
          { id: "r-systemd", label: "State of smb in systemd once the cluster manages it", cells: [{ id: "c-systemd", column: "Choice" }] },
        ],
        options: [
          { id: "ipaddr2", label: "ocf:heartbeat:IPaddr2" },
          { id: "apache", label: "ocf:heartbeat:apache" },
          { id: "monitor", label: "A monitor operation, such as op monitor interval=30s" },
          { id: "none", label: "Nothing: the cluster polls everything itself" },
          { id: "disabled", label: "Disabled (systemctl disable)" },
          { id: "enabled", label: "Enabled, so it starts at boot" },
        ],
        answer: { "c-agent": "ipaddr2", "c-monitor": "monitor", "c-systemd": "disabled" },
        explanation:
          "Lesson 3: ocf:heartbeat:IPaddr2 manages a floating IP, every resource needs a monitor operation or a failure is never noticed, and a service the cluster manages must be disabled in systemd so the two do not fight.",
      },
      {
        id: "test",
        kind: "multi",
        lesson: 5,
        prompt: "Which steps prove failover works and leave the cluster in a good state? Choose all that apply.",
        options: [
          { id: "standby", label: "Put the active node in standby with pcs node standby, confirm the group and the address move to the other node, then pcs node unstandby." },
          { id: "clients", label: "Confirm clients still reach 192.0.2.50 and that findmnt shows the volume mounted on one node only." },
          { id: "clear", label: "After any pcs resource move, run pcs resource clear so the resource is not pinned." },
          { id: "crash", label: "Test a real crash or network cut in a lab or change window, not only a clean stop." },
          { id: "maint", label: "Leave maintenance-mode on after the test so nothing moves unexpectedly." },
        ],
        answer: ["standby", "clients", "clear", "crash"],
        explanation:
          "Lesson 5: standby is the clean way to move work off a node, the move leaves a constraint that pcs resource clear removes, and a crash or network cut tests what a clean stop cannot. Leaving maintenance mode on means a real failure is never handled.",
      },
    ],
  },
  {
    path: "linux-administration",
    module: "linux-performance-monitoring",
    slug: "diagnose-a-slow-linux-server",
    ticket: {
      id: "INC-3059",
      title: "Diagnose a Slow Linux Server",
      priority: "High",
      from: "Jo Alvarez, Support Lead",
      request:
        "The reports server app02 is slow every afternoon and the support desk is getting calls. Find the bottleneck, back it with the numbers, and tell me what to change. Please do not restart anything until we know the cause.",
      requirements: [
        "Use the evidence on this page: Jo's note, the live readings from app02 and the sar history.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Jo's note",
        kind: "email",
        body:
          "Subject: INC-3059 app02 slow in the afternoon\n\nHi,\nUsers say reports take minutes between about 14:00 and 16:00, and are fine in the morning. A nightly export job also runs on app02, and a new analytics job was added to the 14:00 schedule two weeks ago. app02 is an Ubuntu 24.04 virtual machine with 4 CPUs.\nJo",
      },
      {
        id: "live",
        title: "Readings on app02 at 14:40",
        kind: "log",
        body:
          "$ nproc\n4\n\n$ uptime\n 14:40:12 up 31 days, 3:02, 2 users, load average: 6.80, 6.10, 3.20\n\n$ vmstat 1 4\nprocs -----------memory---------- ---swap-- -----io---- -system-- ------cpu-----\n r  b   swpd   free   buff  cache   si   so    bi    bo   in   cs us sy id wa st\n 1  6      0 412000  96000 5100000    0    0  9800  7200  900 1500  3  2 20 75  0\n 0  7      0 408000  96000 5110000    0    0 10100 6900  880 1450  2  2 18 78  0\n\n$ free -h\n               total        used        free      shared  buff/cache   available\nMem:            15Gi       4.1Gi       400Mi       210Mi        11Gi        11Gi\nSwap:          2.0Gi          0B       2.0Gi",
      },
      {
        id: "disk",
        title: "iostat and df on app02 at 14:42",
        kind: "log",
        body:
          "$ iostat -x 1 2     (second report)\nDevice   r/s    w/s   rkB/s   wkB/s  r_await  w_await  %util\nsda      410    260   9900    7100    58.20    95.40   99.8\n\n$ df -h /data\nFilesystem  Size  Used Avail Use% Mounted on\n/dev/sda2   200G  120G   80G  60% /data\n\n$ df -i /data\nFilesystem   Inodes  IUsed   IFree IUse% Mounted on\n/dev/sda2  13107200 410211 12696989    4% /data\n\n$ sudo iotop -o -b -n 1 | head -4\n  PID USER   DISK READ  DISK WRITE  COMMAND\n 8841 analyt  9.1 M/s    6.4 M/s    python3 analytics_job.py",
      },
      {
        id: "sar",
        title: "sar -q and sar -u for today (excerpt)",
        kind: "log",
        body:
          "$ sar -q -s 10:00:00 -e 16:00:00\n10:00:01  runq-sz plist-sz ldavg-1 ldavg-5 ldavg-15\n12:00:01        1      410    0.30    0.28    0.25\n13:50:01        1      412    0.40    0.35    0.30\n14:00:01        2      420    4.10    1.80    0.80\n14:30:01        1      425    6.90    6.20    3.00\n\n$ sar -u -s 13:50:00 -e 14:40:00\n          %user  %nice  %system  %iowait  %steal  %idle\n13:50:01   3.10   0.00     1.90     0.40    0.00  94.60\n14:10:01   2.80   0.00     2.10    71.20    0.00  23.90\n14:30:01   2.60   0.00     2.00    76.50    0.00  18.90",
      },
    ],
    parts: [
      {
        id: "load",
        kind: "single",
        lesson: 1,
        prompt: "How should you read the load average of 6.80, 6.10, 3.20 on app02?",
        options: [
          { id: "a", label: "It is above the 4 CPUs and rising, so tasks are waiting, but load alone does not say which resource is the cause." },
          { id: "b", label: "It is below 10, so there is no problem." },
          { id: "c", label: "It is high, which proves the CPUs are saturated." },
          { id: "d", label: "The 15-minute value is the one that matters, so the server is healthy." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: compare load with the number of CPUs (nproc is 4) and read the trend: the 1-minute value is above the 15-minute value, so load is rising. On Linux, load also counts tasks in uninterruptible sleep, so a high load does not by itself mean busy CPUs.",
      },
      {
        id: "cpu-mem",
        kind: "multi",
        lesson: 2,
        prompt: "What do the vmstat and free readings rule out? Choose all that apply.",
        options: [
          { id: "cpu", label: "A CPU bottleneck: user plus system time is only about 5 percent and the CPUs are largely idle or waiting." },
          { id: "mem", label: "A memory bottleneck: available memory is 11Gi, swap is unused and si and so are 0." },
          { id: "free", label: "A memory problem, because free shows only 400Mi." },
          { id: "steal", label: "Hypervisor steal: st is 0." },
          { id: "oom", label: "Nothing, because the first vmstat line is the most reliable one." },
        ],
        answer: ["cpu", "mem", "steal"],
        explanation:
          "Lesson 2: look at available, not free, because the page cache uses spare memory and gives it back. With no swapping, low us and sy, and st at 0, the CPU, memory and hypervisor are not the problem. The first vmstat line is an average since boot and is ignored for current problems.",
      },
      {
        id: "wa",
        kind: "single",
        lesson: 2,
        prompt: "What does a wa value of 75 to 78 with 6 or 7 blocked tasks (b) point to?",
        options: [
          { id: "a", label: "The CPUs are waiting on slow disk or storage I/O, so look at the disk next." },
          { id: "b", label: "The kernel is using too much CPU time." },
          { id: "c", label: "The host is overcommitted and stealing CPU." },
          { id: "d", label: "Programs are swapping heavily." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: high wa points to a disk or storage problem, not a CPU one. Blocked tasks (b) are waiting on I/O. High st would mean an overcommitted host, and swapping would show in si and so.",
      },
      {
        id: "disk-evidence",
        kind: "multi",
        lesson: 3,
        prompt: "Which readings show the disk is the bottleneck, and who is causing it? Choose all that apply.",
        options: [
          { id: "util", label: "The device sda is at about 99.8 percent %util with r_await of 58 ms and w_await of 95 ms." },
          { id: "iotop", label: "iotop -o shows analytics_job.py (PID 8841) doing most of the reads and writes." },
          { id: "space", label: "df -h and df -i show the filesystem is not full of space or inodes, so this is saturation, not exhaustion." },
          { id: "net", label: "The network is dropping packets." },
          { id: "full", label: "The /data filesystem is full." },
        ],
        answer: ["util", "iotop", "space"],
        explanation:
          "Lesson 3: a device near 100 percent utilisation with long await times is saturated, iotop names the process responsible, and df -h (60 percent) and df -i (4 percent) rule out a full filesystem or inode table. Nothing in the evidence shows network drops.",
      },
      {
        id: "history",
        kind: "single",
        lesson: 4,
        prompt: "What do the sar reports add to the live readings?",
        options: [
          { id: "a", label: "They show the trouble starts at 14:00 and that iowait jumps from under 1 percent to over 70 percent while the CPUs stay mostly idle, matching the new 14:00 job." },
          { id: "b", label: "They show the problem began two weeks ago." },
          { id: "c", label: "They prove the nightly export job is the cause." },
          { id: "d", label: "They show nothing, because sar cannot show the past." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: sar -q and sar -u let you look back, and here they place the change at 14:00 with iowait rising while user and system time stay low. They cannot show the cause by themselves, so match them to what changed: the analytics job added to the 14:00 schedule.",
      },
      {
        id: "report",
        kind: "table",
        lesson: 5,
        prompt: "Complete the findings for Jo: pick the conclusion for each line.",
        columns: ["Finding"],
        rows: [
          { id: "r-bottleneck", label: "The bottleneck", cells: [{ id: "c-bottleneck", column: "Finding" }] },
          { id: "r-cause", label: "The most likely cause", cells: [{ id: "c-cause", column: "Finding" }] },
          { id: "r-fix", label: "The recommended next step", cells: [{ id: "c-fix", column: "Finding" }] },
        ],
        options: [
          { id: "disk", label: "Disk I/O on sda" },
          { id: "cpu", label: "CPU" },
          { id: "mem", label: "Memory" },
          { id: "job", label: "The analytics job started at 14:00, which saturates the disk" },
          { id: "leak", label: "A memory leak in the reports app" },
          { id: "move", label: "Change one thing, such as moving the job off the peak hours or giving it its own disk, then measure again" },
          { id: "cpus", label: "Add more CPUs and several tuning changes at once" },
        ],
        answer: { "c-bottleneck": "disk", "c-cause": "job", "c-fix": "move" },
        explanation:
          "Lesson 5: match the evidence to the cause (high wa, high disk await, idle CPUs, no swapping), change one thing at a time and measure again, and do not add hardware without evidence that the resource is the limit. A restart would not have changed the cause.",
      },
    ],
  },
  {
    path: "linux-administration",
    module: "monitoring-and-alerting",
    slug: "set-up-basic-server-monitoring",
    ticket: {
      id: "REQ-3061",
      title: "Set Up Basic Server Monitoring",
      priority: "High",
      from: "Elena Park, IT Director",
      request:
        "We have no monitoring and found out about last month's full disk from a customer. Monitor CPU, memory and disk on the Linux servers, show them on a dashboard, and alert when a disk passes 85 percent, without waking people for things that can wait.",
      requirements: [
        "Use the evidence on this page: Elena's note, the two servers' checks, the draft alert rules and the on-call notes.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Elena's note",
        kind: "email",
        body:
          "Subject: REQ-3061 monitoring\n\nHi,\nWe run two Linux servers: files01 (192.0.2.10) and app01 (192.0.2.11), plus a new monitoring host running Prometheus, Grafana and Alertmanager. Last month files01 filled its disk on a Saturday and nobody knew until Monday. I want CPU, memory and disk on a dashboard and an alert when a disk passes 85 percent. Rosa on the helpdesk is on call this week. Please do not page her for anything that can wait until morning.\nThanks, Elena",
      },
      {
        id: "servers",
        title: "First check on each server",
        kind: "log",
        body:
          "files01$ systemctl is-active prometheus-node-exporter\nactive\nfiles01$ curl -s http://localhost:9100/metrics | grep -E '^node_load1'\nnode_load1 0.42\n\napp01$ systemctl is-active prometheus-node-exporter\ninactive\napp01$ curl -s http://localhost:9100/metrics | head -n 1\ncurl: (7) Failed to connect to localhost port 9100: Connection refused\n\nmonitoring$ (Prometheus targets page)\nlinux-servers  192.0.2.10:9100  UP\nlinux-servers  192.0.2.11:9100  DOWN  connection refused",
      },
      {
        id: "rules",
        title: "Draft alert rules",
        kind: "log",
        body:
          "- alert: DiskFull\n  expr: 100 - (node_filesystem_avail_bytes{mountpoint=\"/\"} / node_filesystem_size_bytes{mountpoint=\"/\"} * 100) > 85\n  labels:\n    severity: page\n\n- alert: HighCPU\n  expr: 100 - (avg by (instance) (rate(node_cpu_seconds_total{mode=\"idle\"}[5m])) * 100) > 80\n  labels:\n    severity: page\n  annotations:\n    summary: \"CPU above 80%\"",
      },
      {
        id: "oncall",
        title: "Rosa's note from last night",
        kind: "note",
        body:
          "02:10 Paged: web checkout returning errors for most customers. 02:12 Acknowledged. 02:15 No runbook linked in the page, so I searched the wiki. 02:30 Found the app was out of workers. Restarted it and the errors stopped. 02:35 I did not tell the sales team, who had customers on the phone. I did not write down what the logs looked like before the restart.",
      },
    ],
    parts: [
      {
        id: "watch",
        kind: "multi",
        lesson: 1,
        prompt:
          "Elena asks what the basic monitoring for each server should cover. Select every item that belongs.",
        options: [
          { id: "a", label: "Free disk space and free inodes, and how fast the disk is filling." },
          { id: "b", label: "Memory available, not just memory free." },
          { id: "c", label: "The state of the key services and an outside check that the application really answers." },
          { id: "d", label: "Only whether the server answers a ping." },
          { id: "e", label: "Every metric every tool can produce, so nothing is missed." },
        ],
        answer: ["a", "b", "c"],
        explanation:
          "Lesson 1: watch CPU, memory (available), disk space and inodes, I/O, network, load and the services that must run, and add a black-box check that the application answers. A ping can succeed while the application is dead, and collecting everything leads to looking at nothing.",
      },
      {
        id: "tools",
        kind: "table",
        lesson: 2,
        prompt:
          "Match each piece of the monitoring setup to its job.",
        columns: ["Job"],
        rows: [
          { id: "ne", label: "node_exporter", cells: [{ id: "ne-v", column: "Job" }] },
          { id: "prom", label: "Prometheus server", cells: [{ id: "prom-v", column: "Job" }] },
          { id: "graf", label: "Grafana", cells: [{ id: "graf-v", column: "Job" }] },
          { id: "tool", label: "promtool check config", cells: [{ id: "tool-v", column: "Job" }] },
        ],
        options: [
          { id: "exp", label: "Serves a machine's metrics on port 9100 at /metrics" },
          { id: "store", label: "Scrapes targets, stores the time series and evaluates rules (port 9090)" },
          { id: "draw", label: "Draws panels and dashboards from a data source (port 3000)" },
          { id: "check", label: "Checks the YAML before you reload Prometheus" },
          { id: "page", label: "Pages the on-call person by phone call" },
        ],
        answer: { "ne-v": "exp", "prom-v": "store", "graf-v": "draw", "tool-v": "check" },
        explanation:
          "Lesson 2 and 3: node_exporter exposes metrics, Prometheus pulls and stores them, Grafana draws them, and promtool catches a YAML mistake that would stop Prometheus loading. Alertmanager, not these, routes notifications.",
      },
      {
        id: "down",
        kind: "single",
        lesson: 2,
        prompt:
          "Prometheus shows 192.0.2.11:9100 as DOWN with connection refused, and the exporter is inactive on app01. What is the correct fix?",
        options: [
          { id: "a", label: "Install and start prometheus-node-exporter on app01, then check it with systemctl is-active and curl localhost:9100/metrics." },
          { id: "b", label: "Open port 9100 to the whole internet so Prometheus can reach it." },
          { id: "c", label: "Change the target to port 9090, which is Prometheus's own port." },
          { id: "d", label: "Wrap the target in rate() so it counts as a counter." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: connection refused on the server itself means nothing is listening, so the exporter must run there. Metrics have no authentication by default, so port 9100 should be allowed only from the monitoring host, never the internet, and rate() is a PromQL function for counters, not a way to fix a scrape target.",
      },
      {
        id: "panel",
        kind: "single",
        lesson: 3,
        prompt:
          "Which query gives a dashboard panel the percentage of the root filesystem that is used?",
        options: [
          { id: "a", label: "rate(node_filesystem_avail_bytes{mountpoint=\"/\"}[5m])" },
          { id: "b", label: "100 - (node_filesystem_avail_bytes{mountpoint=\"/\"} / node_filesystem_size_bytes{mountpoint=\"/\"} * 100)" },
          { id: "c", label: "node_load1" },
          { id: "d", label: "node_filesystem_avail_bytes{mountpoint=\"/\"}" },
        ],
        answer: "b",
        explanation:
          "Lesson 3: available divided by size gives the free share, and 100 minus that gives percent used. rate() belongs on counters, not on a gauge such as available bytes, and the raw available bytes value is not a percentage.",
      },
      {
        id: "rules",
        kind: "multi",
        lesson: 6,
        prompt:
          "Review the draft alert rules against Elena's request that nobody is woken for what can wait. Select every problem.",
        options: [
          { id: "a", label: "Neither rule has a for: duration, so a short spike would fire and resolve over and over (flapping)." },
          { id: "b", label: "HighCPU is a cause-based alert set to page, so Rosa would be woken for CPU use that may hurt nobody." },
          { id: "c", label: "Neither rule links to a runbook in its annotations, so the person paged has to search." },
          { id: "d", label: "The rule files are YAML, so they cannot be checked before reload." },
          { id: "e", label: "The 85 percent disk threshold is invalid because thresholds must be a round 90." },
        ],
        answer: ["a", "b", "c"],
        explanation:
          "Lessons 4 and 6: a for: duration stops flapping, pages should come from symptoms users feel while causes such as high CPU go to tickets and dashboards, and every alert should link to its runbook. promtool check rules validates the files, and 85 percent is a normal warning level that Elena asked for.",
      },
      {
        id: "oncall",
        kind: "order",
        lesson: 5,
        prompt:
          "Rosa's note shows what went wrong at 02:10. Put a good response in order, from the page to the follow-up.",
        items: [
          { id: "review", label: "Hold a blameless post-incident review and fix the missing alert, runbook or fragile service" },
          { id: "restore", label: "Restore service (for example restart the app) after noting what the logs showed before the restart" },
          { id: "ack", label: "Acknowledge the page so others know you have it" },
          { id: "tell", label: "Tell the people affected what is wrong and when the next update will come" },
          { id: "impact", label: "Open the linked runbook and decide who is affected and how badly" },
        ],
        answer: ["ack", "impact", "restore", "tell", "review"],
        explanation:
          "Lesson 5: acknowledge, check the impact with the runbook, restore service while recording what you saw, communicate with the people affected, and afterwards review without blame so the process improves.",
      },
    ],
  },
  {
    path: "linux-administration",
    module: "linux-performance-analysis-use-perf-ebpf",
    slug: "find-why-api-p99-latency-doubled-since-the-patch",
    ticket: {
      id: "INC-3069",
      title: "API p99 Latency Doubled Since the Patch",
      priority: "High",
      from: "Priya Nair, API Team Lead",
      request:
        "Since last night's patch window the orders API p99 has doubled and the team wants to roll back the new kernel. Use the performance evidence to show which resource is the real bottleneck before anyone rolls anything back, and say what to do next.",
      requirements: [
        "Use the evidence on this page: Priya's note, the triage output, the pressure files, the I/O latency histogram and the CPU profile.",
        "Complete all six parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Priya's note",
        kind: "email",
        body:
          "Subject: INC-3069 orders API p99 doubled\n\nHi,\nSince the patch window the p99 for the orders API went from about 180 ms to about 400 ms. Average latency barely moved. Load average on the host is 6 on a 4-core machine, so the team thinks the new kernel is eating CPU and wants to roll it back. Before we do that, can you show where the time is really going? The service is orders-api, PID 2210.\nThanks, Priya",
      },
      {
        id: "triage",
        title: "60-second triage on the API host",
        kind: "log",
        body:
          "$ uptime\n 10:41:07 up 1 day, 3 users, load average: 6.02, 5.80, 3.10\n\n$ dmesg | tail -n 2\n[85012.41] nvme0n1: I/O 118 QID 3 timeout, completion polled\n[85030.77] nvme0n1: I/O 207 QID 2 timeout, completion polled\n\n$ vmstat 1 3\nprocs -----------memory---------- ---swap-- -----io---- -system-- ------cpu-----\n r  b   swpd   free   buff  cache   si   so    bi    bo   in   cs us sy id wa st\n 1  6      0 812004  61020 5210332    0    0  9120  1432 2210 4100 14  4 22 60  0\n 0  5      0 811876  61020 5210980    0    0  8870  1510 2188 3920 12  3 25 60  0\n 1  6      0 811990  61020 5211210    0    0  9304  1488 2250 4210 13  4 23 60  0\n\n$ iostat -xz 1 2   (second report)\nDevice  r/s    w/s   r_await w_await aqu-sz %util\nnvme0n1 410.0  95.0  38.20   4.10    18.40  99.0\n\n$ ps -eo state,pid,cmd | grep '^D' | wc -l\n6\n\n$ free -m\n              total   used   free  shared  buff/cache   available\nMem:           7900   2140    793      60        5100        5560\nSwap:          2047      0   2047",
      },
      {
        id: "psi",
        title: "Pressure files",
        kind: "log",
        body:
          "$ cat /proc/pressure/cpu\nsome avg10=3.10 avg60=2.80 avg300=1.40 total=912000\n\n$ cat /proc/pressure/memory\nsome avg10=0.00 avg60=0.00 avg300=0.00 total=1800\nfull avg10=0.00 avg60=0.00 avg300=0.00 total=0\n\n$ cat /proc/pressure/io\nsome avg10=71.40 avg60=68.20 avg300=40.10 total=9981234567\nfull avg10=58.30 avg60=55.90 avg300=31.20 total=7122345678",
      },
      {
        id: "bio",
        title: "biolatency-bpfcc 10 1 (disk I/O latency, microseconds)",
        kind: "log",
        body:
          "     usecs               : count     distribution\n       128 -> 255        : 310      |**                                      |\n       256 -> 511        : 1480     |**********                              |\n       512 -> 1023       : 2210     |***************                         |\n      1024 -> 2047       : 1630     |***********                             |\n      2048 -> 4095       : 905      |******                                  |\n      4096 -> 8191       : 480      |***                                     |\n      8192 -> 16383      : 1900     |*************                           |\n     16384 -> 32767      : 5720     |****************************************|\n     32768 -> 65535      : 3105     |*********************                   |\n     65536 -> 131071     : 410      |**                                      |",
      },
      {
        id: "perf",
        title: "CPU profile of orders-api (perf record -F 99 -g -p 2210 -- sleep 30)",
        kind: "log",
        body:
          "$ sudo perf report --stdio --no-children | head -n 14\n# Samples: 2K of event 'cpu-clock'\n# Overhead  Command     Symbol\n    11.20%  orders-api  [.] json_encode\n     8.40%  orders-api  [.] parse_request\n     5.90%  orders-api  [k] copy_user_enhanced_fast_string\n     4.10%  orders-api  [.] sql_prepare\n     3.80%  orders-api  [k] _raw_spin_lock\n    (no single function above 12 percent; nothing new since last week's profile)\n\n$ top -b -n1 | head -n 4\n%Cpu(s): 14.2 us,  4.1 sy,  0.0 ni, 21.9 id, 59.4 wa\n  PID USER   %CPU COMMAND\n 2210 orders  38.0 orders-api",
      },
    ],
    parts: [
      {
        id: "load",
        kind: "single",
        lesson: 1,
        prompt:
          "The team reads load average 6 on 4 cores as a CPU problem. What do the triage figures say?",
        options: [
          { id: "a", label: "The load is mostly tasks waiting for disk: vmstat shows 5 to 6 blocked tasks, almost no run queue (r is 0 or 1) and 60% iowait, and ps shows six D-state tasks." },
          { id: "b", label: "The CPU is saturated, because a load of 6 is higher than 4 cores." },
          { id: "c", label: "Memory is the problem, because free memory is only 793 MB." },
          { id: "d", label: "The network is the problem, because the swap columns are zero." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: on Linux the load average counts tasks waiting for disk as well as tasks wanting a CPU. Here the run queue (r) is 0 or 1, the blocked column (b) is 5 or 6, iowait is 60 percent and six tasks are in D state, so the load is an I/O wait. Low free memory is normal because the page cache uses spare memory, and available is 5560 MB.",
      },
      {
        id: "use",
        kind: "table",
        lesson: 1,
        prompt:
          "Fill in the USE table for the host. For each resource, choose the finding that the evidence supports.",
        columns: ["Finding"],
        rows: [
          { id: "cpu", label: "CPU", cells: [{ id: "cpu-v", column: "Finding" }] },
          { id: "mem", label: "Memory", cells: [{ id: "mem-v", column: "Finding" }] },
          { id: "disk", label: "Disk nvme0n1", cells: [{ id: "disk-v", column: "Finding" }] },
        ],
        options: [
          { id: "idle", label: "Not the bottleneck: low run queue, 22 percent idle, no CPU saturation" },
          { id: "swap", label: "Saturated: the system is swapping heavily" },
          { id: "sat", label: "Saturated, with errors: 99 percent busy, queue about 18, high read await and timeout messages in dmesg" },
          { id: "fine", label: "No pressure: no swapping and no memory stalls, with plenty available" },
          { id: "net", label: "The network interface is dropping packets" },
        ],
        answer: { "cpu-v": "idle", "mem-v": "fine", "disk-v": "sat" },
        explanation:
          "Lesson 1: the USE method checks utilization, saturation and errors for each resource. CPU has a short run queue and idle time. Memory shows si and so at zero and no memory pressure. The disk is at 99 percent utilization with an average queue near 18 requests, a read await of 38 ms, and timeout messages in dmesg, which counts as errors.",
      },
      {
        id: "psi",
        kind: "multi",
        lesson: 2,
        prompt:
          "Read the pressure files. Select every conclusion that the numbers support.",
        options: [
          { id: "a", label: "I/O pressure is severe: full avg10 is 58.30, so about 58 percent of the time every non-idle task was stalled on I/O at once." },
          { id: "b", label: "The 300-second averages are lower than the 10-second ones, which fits a problem that began recently, around the patch window." },
          { id: "c", label: "Memory pressure is zero in both lines, so memory is not the cause." },
          { id: "d", label: "CPU pressure of 3.10 is the main problem, because it is above zero." },
          { id: "e", label: "A full line for CPU is shown, so all tasks are stalled on the CPU." },
        ],
        answer: ["a", "b", "c"],
        explanation:
          "Lesson 2: full means every non-idle task was stalled at the same time, so a steady 55 to 58 percent is a real stall. The avg300 figure (31.20) is lower than avg10 (58.30), so the pressure has risen recently. Memory reads zero. A little CPU some pressure is normal, and the CPU file here has no full line.",
      },
      {
        id: "bio",
        kind: "single",
        lesson: 4,
        prompt:
          "Look at the biolatency histogram. What does it show?",
        options: [
          { id: "a", label: "Two groups of requests: most finish in under 8 ms, but a large group sits at 16 to 65 ms, and that slow group lines up with the doubled p99." },
          { id: "b", label: "Every request takes about 300 microseconds, so the disk is fast." },
          { id: "c", label: "The disk is idle, because the bars are spread out." },
          { id: "d", label: "The values are in milliseconds, so the slowest request took 131 seconds." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: bcc latency tools print microseconds by default, so the 16384 to 32767 and 32768 to 65535 rows are 16 to 65 milliseconds. A histogram reveals the slow second group that an average would hide, and that tail matches a p99 that doubled while the average barely moved.",
      },
      {
        id: "cpu",
        kind: "multi",
        lesson: 3,
        prompt:
          "Priya asks whether the patched kernel is burning CPU. Select every statement the CPU profile and top output support.",
        options: [
          { id: "a", label: "The profile is spread out: no single function is above 12 percent, and the kernel spin lock is only 3.8 percent." },
          { id: "b", label: "top shows 59 percent iowait and 22 percent idle, so the CPUs are waiting for I/O and not out of capacity." },
          { id: "c", label: "A CPU profile cannot explain time a request spends blocked, because that time is off the CPU, so it is the wrong tool for this slowdown." },
          { id: "d", label: "The profile proves the patch is at fault, because json_encode is the top function." },
          { id: "e", label: "Raising the sampling rate to 999 Hz will turn the blocked time into on-CPU samples." },
        ],
        answer: ["a", "b", "c"],
        explanation:
          "Lessons 3 and 5: a CPU profile only samples what is running, so blocked time is invisible to it, and here the profile looks the same as last week's. A higher sampling rate gives more samples of running code, not of waiting. The top function being JSON encoding says nothing about the patch.",
      },
      {
        id: "next",
        kind: "order",
        lesson: 5,
        prompt:
          "Put the next steps in a safe order, from confirming the cause to resolving it.",
        items: [
          { id: "offcpu", label: "Run sudo offcputime-bpfcc -df -p 2210 10 to see which orders-api code paths wait on I/O and for how long" },
          { id: "report", label: "Report to Priya that the slowdown is storage latency with the evidence, and hold the kernel rollback" },
          { id: "nvme", label: "Ask the platform team about the nvme0n1 timeouts, such as a firmware or driver change at the patch window, or a failing device" },
          { id: "recheck", label: "After the fix, rerun biolatency-bpfcc and read /proc/pressure/io again to confirm the tail and the pressure fell" },
          { id: "rollback", label: "Roll back the kernel only if the storage team ties the timeouts to it" },
        ],
        answer: ["offcpu", "report", "nvme", "rollback", "recheck"],
        explanation:
          "Lesson 5: confirm where tasks wait with an off-CPU trace limited to the one process, report the finding before anyone changes the kernel, and ask the people who own the storage about the timeouts. Roll back only if they link the timeouts to the new kernel, then measure again with the same tools to prove the change helped.",
      },
    ],
  },
  {
    path: "linux-administration",
    module: "memory-management-and-the-oom-killer",
    slug: "explain-why-the-java-service-was-killed-overnight",
    ticket: {
      id: "INC-3071",
      title: "Java Service Killed Overnight",
      priority: "High",
      from: "Priya Nair, Payments Team Lead",
      request:
        "The payroll export service on pay01 vanished at 03:12 and the nightly export did not finish. Find out why it was killed and decide whether to raise the memory limit or fix the Java heap setting. Please do not change anything on the server until you can say what happened.",
      requirements: [
        "Use the evidence on this page: Priya's note and the output collected from pay01.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Priya's note",
        kind: "email",
        body:
          "Subject: INC-3071 vendor-app died at 03:12\n\nHi,\nvendor-app is the vendor's Java service on pay01 (Ubuntu 24.04, 8 GiB of RAM). It was restarted by systemd and is running now, but the export it was running is lost. Last week it ran for days without trouble. Our monitoring only alerts when the free column in free drops under 500 MiB, and it said nothing last night.\nPriya",
      },
      {
        id: "journal",
        title: "journalctl -k and systemctl status vendor-app on pay01",
        kind: "log",
        body:
          "$ journalctl -k | grep -i -E 'out of memory|oom-kill|killed process'\nDec 20 03:12:04 pay01 kernel: oom-kill:constraint=CONSTRAINT_MEMCG,nodemask=(null),cpuset=/,mems_allowed=0,oom_memcg=/system.slice/vendor-app.service,task_memcg=/system.slice/vendor-app.service,task=java,pid=2141,uid=998\nDec 20 03:12:04 pay01 kernel: Memory cgroup out of memory: Killed process 2141 (java) total-vm:7340032kB, anon-rss:4190208kB, file-rss:12288kB, shmem-rss:0kB\n\n$ systemctl status vendor-app\n● vendor-app.service - Vendor payroll export service\n     Active: active (running) since Sun 2026-12-20 03:12:10 UTC; 5h ago\n  Main PID: 2517 (java)\nDec 20 03:12:04 pay01 systemd[1]: vendor-app.service: A process of this unit has been killed by the OOM killer.\nDec 20 03:12:04 pay01 systemd[1]: vendor-app.service: Failed with result 'oom-kill'.",
      },
      {
        id: "mem",
        title: "Memory and cgroup readings on pay01",
        kind: "log",
        body:
          "$ free -h\n               total        used        free      shared  buff/cache   available\nMem:           7.7Gi       2.9Gi       310Mi       120Mi       4.5Gi       4.6Gi\nSwap:          2.0Gi          0B       2.0Gi\n\n$ systemctl show vendor-app -p MemoryMax -p MemoryHigh\nMemoryMax=4294967296\nMemoryHigh=infinity\n\n$ CG=/sys/fs/cgroup/system.slice/vendor-app.service\n$ cat $CG/memory.max $CG/memory.peak\n4294967296\n4294967296\n$ cat $CG/memory.events\nlow 0\nhigh 0\nmax 213\noom 1\noom_kill 1\n\n$ journalctl -u systemd-oomd --since '03:00' --until '03:30'\n-- No entries --",
      },
      {
        id: "java",
        title: "Java settings and heap history",
        kind: "log",
        body:
          "$ systemctl cat vendor-app | grep -E 'ExecStart|MemoryMax'\nExecStart=/usr/bin/java -Xms4g -Xmx4g -jar /opt/vendor/app.jar\nMemoryMax=4G\n\n$ grep 'Pause Full' /var/log/vendor-app/gc.log | awk '{print $1, $NF}'   # heap in use after each full GC\nDec 15 02:10  2.1G\nDec 16 02:08  2.1G\nDec 17 02:11  2.2G\nDec 18 02:09  2.1G\nDec 19 02:10  2.2G\n\n$ grep -c . /var/log/vendor-app/gc.log   # a new line each day since the Dec 15 restart: no earlier kills",
      },
    ],
    parts: [
      {
        id: "free",
        kind: "single",
        lesson: 1,
        prompt:
          "Monitoring says the free column is only 310Mi. What does the memory reading tell you about the machine as a whole at that moment?",
        options: [
          { id: "a", label: "The machine is not short of memory. available is 4.6Gi because most of buff/cache can be given back, and no swap is used." },
          { id: "b", label: "The machine is nearly out of memory, because free is below 500 MiB." },
          { id: "c", label: "The machine needs a drop_caches run to free the 4.5Gi of cache." },
          { id: "d", label: "The 120Mi of shared memory is what is using all the RAM." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: MemFree is a poor health signal because Linux keeps it low on purpose. MemAvailable (the available column) is the kernel's estimate of what can be given to programs without swapping, and here it is 4.6Gi with swap untouched. Dropping caches only makes later reads slower.",
      },
      {
        id: "constraint",
        kind: "single",
        lesson: 2,
        prompt: "What does the kernel line oom-kill:constraint=CONSTRAINT_MEMCG tell you?",
        options: [
          { id: "a", label: "A cgroup, here vendor-app.service, reached its own memory limit. The machine itself was not out of memory." },
          { id: "b", label: "The whole machine ran out of RAM and swap, and the kernel picked java as the biggest process." },
          { id: "c", label: "systemd-oomd killed the service because of memory pressure." },
          { id: "d", label: "The service was exempt from the OOM killer through oom_score_adj." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: a cgroup kill says CONSTRAINT_MEMCG and names the cgroup; a global kill says CONSTRAINT_NONE. The message also reads Memory cgroup out of memory, and systemd-oomd has no entries for that time, so this was the kernel enforcing a limit.",
      },
      {
        id: "supported",
        kind: "multi",
        lesson: 3,
        prompt: "Which statements does the evidence support? Select every one.",
        options: [
          { id: "a", label: "memory.peak equals memory.max and memory.events shows oom_kill 1, so the limit killed the service." },
          { id: "b", label: "The unit sets MemoryMax=4G and the JVM sets -Xmx4g, so the heap alone can fill the whole cgroup and leave nothing for metaspace, thread stacks and buffers." },
          { id: "c", label: "The server ran out of RAM, because the kernel log says Out of memory." },
          { id: "d", label: "systemd-oomd ended the service before the kernel had to." },
          { id: "e", label: "The max 213 line in memory.events means the service was already pushing against the limit before the kill." },
        ],
        answer: ["a", "b", "e"],
        explanation:
          "Lesson 3: memory.events counts max and oom_kill events, and memory.peak close to memory.max confirms a limit kill. A JVM uses memory outside the heap, so a heap equal to MemoryMax cannot fit. The kernel message says Memory cgroup out of memory, not a machine-wide shortage, and systemd-oomd logged nothing.",
      },
      {
        id: "leak",
        kind: "single",
        lesson: 5,
        prompt:
          "Priya asks whether the application leaks memory. The heap in use after each full GC is 2.1G to 2.2G every night from 15 to 19 December. What do you conclude?",
        options: [
          { id: "a", label: "The live heap is flat, so this does not look like a leak. A leak would keep climbing night after night." },
          { id: "b", label: "It is a leak, because the heap is never empty." },
          { id: "c", label: "You cannot tell anything without a valgrind run on production." },
          { id: "d", label: "It is a leak, because 2.1G is more than half of the limit." },
        ],
        answer: "a",
        explanation:
          "Lesson 5: normal growth levels off and a leak keeps climbing when load is constant. The figures after full GC are steady for five days. The kill happened because heap plus non-heap memory exceeded a limit that was set equal to the heap, not because the heap kept growing.",
      },
      {
        id: "fix",
        kind: "single",
        lesson: 3,
        prompt: "Which change fits the evidence best?",
        options: [
          { id: "a", label: "Keep MemoryMax=4G and lower -Xmx to about 3g (roughly 70 to 75 percent of the limit), then restart in a quiet window and measure memory.peak." },
          { id: "b", label: "Set oom_score_adj to -1000 on the java process so it is never killed." },
          { id: "c", label: "Raise MemoryMax to 8G, the full size of the machine's RAM, and leave -Xmx4g." },
          { id: "d", label: "Set vm.overcommit_memory=2 so the kernel refuses the allocation instead." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: when the heap setting ignores the limit, fix the heap and leave room for non-heap memory; -Xmx at about 70 to 75 percent of MemoryMax is a starting point to measure. Lesson 2: oom_score_adj does not lift a cgroup limit, and -1000 just pushes the kill onto other processes. Giving a service all the RAM leaves nothing for the rest of the machine.",
      },
      {
        id: "order",
        kind: "order",
        lesson: 2,
        prompt: "Put the investigation in the order this module teaches.",
        items: [
          { id: "change", label: "Change the heap or the limit, restart in a quiet window and measure again" },
          { id: "cg", label: "Read memory.max, memory.peak and memory.events for that cgroup" },
          { id: "avail", label: "Check available memory and swap activity for the whole machine" },
          { id: "cmp", label: "Compare the JVM heap setting with MemoryMax" },
          { id: "kill", label: "Find the OOM kill in the kernel log and read the constraint" },
        ],
        answer: ["avail", "kill", "cg", "cmp", "change"],
        explanation:
          "Lessons 1 to 3: first see whether the machine is really short, then read who was killed and under which constraint, then look at the cgroup's own counters, then compare the application's settings with the limit, and only then change something and measure. Changing the limit first can hide the real cause.",
      },
      {
        id: "knobs",
        kind: "table",
        lesson: 3,
        prompt: "Match each setting to what it does.",
        columns: ["Effect"],
        rows: [
          { id: "max", label: "MemoryMax=", cells: [{ id: "max-eff", column: "Effect" }] },
          { id: "high", label: "MemoryHigh=", cells: [{ id: "high-eff", column: "Effect" }] },
          { id: "adj", label: "OOMScoreAdjust=", cells: [{ id: "adj-eff", column: "Effect" }] },
          { id: "oomd", label: "ManagedOOMMemoryPressure=kill", cells: [{ id: "oomd-eff", column: "Effect" }] },
        ],
        options: [
          { id: "hard", label: "Hard limit: the OOM killer ends a process in the cgroup above it" },
          { id: "soft", label: "Soft limit: the kernel throttles and reclaims, slowing the service" },
          { id: "rank", label: "Shifts how attractive the process is to the OOM killer" },
          { id: "oomd", label: "Lets systemd-oomd kill the whole cgroup under memory pressure" },
          { id: "swap", label: "Caps how much swap the service can use" },
        ],
        answer: {
          "max-eff": "hard",
          "high-eff": "soft",
          "adj-eff": "rank",
          "oomd-eff": "oomd",
        },
        explanation:
          "Lesson 3: MemoryMax is the hard limit, MemoryHigh is the soft limit that slows rather than kills, and systemd-oomd acts on units set with ManagedOOMMemoryPressure=kill. Lesson 2: OOMScoreAdjust= is the persistent form of oom_score_adj. MemorySwapMax= is the swap cap and none of these rows.",
      },
    ],
  },

  {
    path: "linux-administration",
    module: "centralized-logging-and-observability-stacks",
    slug: "build-a-central-log-and-alert-pipeline",
    ticket: {
      id: "CHG-3073",
      title: "Build a Central Log and Alert Pipeline",
      priority: "Normal",
      from: "Sam Okafor, Operations Manager",
      request:
        "We have three servers (web-01, web-02 and db-01) and each keeps its own logs. Ship their logs to central storage and make a full root disk page the on-call engineer with a link to the runbook. Check the pieces we already started before we roll them out.",
      requirements: [
        "Use the evidence on this page: Sam's note and the current configuration.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Sam's note",
        kind: "email",
        body:
          "Subject: CHG-3073 central logs and the disk alert\n\nHi,\nWhen db-01 rebooted on Friday the engineer found no logs from before the reboot. We have started a log shipper config and an alert rule, but last month a full disk on web-02 paged nobody, and the one time it did page, the engineer did not know what to do. Central logs are Grafana Loki at logs.example.internal. Alerts go through Alertmanager. The on-call webhook is the receiver called oncall, and the #ops-alerts chat channel is team-chat.\nSam",
      },
      {
        id: "journal",
        title: "db-01 (RHEL 9) after the reboot",
        kind: "log",
        body:
          "$ journalctl --list-boots\n 0 8f1c...  Fri 2026-12-18 09:02:11 UTC—Sun 2026-12-20 10:00:03 UTC\n\n$ grep -E '^#?Storage' /etc/systemd/journald.conf\n#Storage=auto\n\n$ ls -d /var/log/journal\nls: cannot access '/var/log/journal': No such file or directory\n\n$ journalctl --disk-usage\nArchived and active journals take up 96.0M in the file system.",
      },
      {
        id: "shipper",
        title: "Draft Fluent Bit configuration (identical on all three servers)",
        kind: "log",
        body:
          "[INPUT]\n    Name   systemd\n    Tag    host.*\n\n[OUTPUT]\n    Name   loki\n    Match  host.*\n    Host   logs.example.internal\n    Port   3100\n    tls    off\n    Labels job=systemd, host=web-01, request_id=$request_id\n\n# application lines such as this are shipped as they are:\n# Dec 20 09:58:01 web-01 checkout[2310]: payment failed token=sk_live_9f3a... request_id=abc123",
      },
      {
        id: "alerts",
        title: "Draft alert rule and Alertmanager route",
        kind: "log",
        body:
          "# rules.yml\n- alert: RootDiskAlmostFull\n  expr: node_filesystem_avail_bytes{mountpoint=\"/\"} < 5000000000\n\n# alertmanager.yml\nroute:\n  receiver: team-chat\n  group_by: ['alertname']\n  repeat_interval: 1m\nreceivers:\n  - name: team-chat\n  - name: oncall",
      },
    ],
    parts: [
      {
        id: "volatile",
        kind: "single",
        lesson: 1,
        prompt: "Why was there nothing in the journal from before db-01's reboot, and what is the fix?",
        options: [
          { id: "a", label: "Storage=auto keeps the journal only in /run, in memory, when /var/log/journal does not exist. Create that directory (or set Storage=persistent), restart journald, and set size limits so it cannot fill the disk." },
          { id: "b", label: "journald deleted the older logs because of the rate limit, so raise RateLimitBurst." },
          { id: "c", label: "journalctl --vacuum-size removed them, so never run it." },
          { id: "d", label: "RHEL 9 does not have a journal; the logs are in /var/log/messages only." },
        ],
        answer: "a",
        explanation:
          "Lesson 1: with Storage=auto the journal is persistent only if /var/log/journal exists, otherwise it is volatile and lost at reboot. --list-boots shows a single boot, which fits a volatile journal. Set limits such as SystemMaxUse= in a drop-in under /etc/systemd/journald.conf.d/ so persistence does not fill the disk.",
      },
      {
        id: "shipfix",
        kind: "multi",
        lesson: 2,
        prompt: "Which changes does the shipper configuration need before it goes on all three servers? Select every one.",
        options: [
          { id: "a", label: "Remove request_id from the labels. A label with unbounded values creates a new stream for every value in Loki; keep it in the log line as a field instead." },
          { id: "b", label: "Mask or drop the token= value before the line leaves the host." },
          { id: "c", label: "Turn on TLS and authentication to logs.example.internal, and give the host label the real host name on each server." },
          { id: "d", label: "Keep the agent buffering to disk so a short outage of the central service does not lose lines." },
          { id: "e", label: "Add user_id as a second label so people can filter by user." },
        ],
        answer: ["a", "b", "c", "d"],
        explanation:
          "Lesson 2: keep label sets small because every distinct combination becomes a stream, never ship secrets, use TLS and authentication to the central endpoint, and buffer on disk. The configuration is also copied unchanged to all three servers with host=web-01, which would label every server's logs as web-01. Another unbounded label like user_id repeats the cardinality mistake.",
      },
      {
        id: "rule",
        kind: "single",
        lesson: 3,
        prompt:
          "Sam wants a page when the root disk is more than 90 percent used for 10 minutes, with a link to the runbook. Which rule does that?",
        options: [
          { id: "a", label: "expr: 100 * (1 - node_filesystem_avail_bytes{mountpoint=\"/\"} / node_filesystem_size_bytes{mountpoint=\"/\"}) > 90, for: 10m, labels severity: page, annotations runbook_url set." },
          { id: "b", label: "The draft as it is. 5 GB free is the same warning on every disk size, and it pages instantly." },
          { id: "c", label: "expr: node_cpu_seconds_total > 90, for: 10m, with a runbook_url annotation." },
          { id: "d", label: "The draft with severity: page added, which fixes the missing for: and runbook." },
        ],
        answer: "a",
        explanation:
          "Lesson 3: express disk use as a percentage of that filesystem's size, add for: so a short spike does not page anyone, label it so Alertmanager can route it, and put a runbook_url annotation on it so the person paged knows what to do. The draft has no for:, no severity and no annotation, and a fixed byte count suits only one disk size.",
      },
      {
        id: "early",
        kind: "single",
        lesson: 3,
        prompt:
          "Sam also wants a warning, not a page, when the disk is on course to fill within a day. Which expression does that?",
        options: [
          { id: "a", label: "predict_linear(node_filesystem_avail_bytes{mountpoint=\"/\"}[6h], 24*3600) < 0" },
          { id: "b", label: "rate(node_filesystem_avail_bytes{mountpoint=\"/\"}[6h]) > 0" },
          { id: "c", label: "node_filesystem_avail_bytes{mountpoint=\"/\"} == 0" },
          { id: "d", label: "up{job=\"node\"} == 0" },
        ],
        answer: "a",
        explanation:
          "Lesson 3: predict_linear extrapolates the last six hours to say the disk will be full in 24 hours, giving time to act instead of a page when it is already at 100 percent. node_filesystem_avail_bytes is a gauge, so rate() is the wrong tool, and up == 0 means a target cannot be scraped.",
      },
      {
        id: "routes",
        kind: "table",
        lesson: 4,
        prompt:
          "The routing has to match how people should be told. Decide what happens to each alert.",
        columns: ["What happens"],
        rows: [
          { id: "page", label: "RootDiskAlmostFull with severity=page", cells: [{ id: "page-do", column: "What happens" }] },
          { id: "warn", label: "DiskFillingSoon with severity=warning", cells: [{ id: "warn-do", column: "What happens" }] },
          { id: "svc", label: "Fifteen service alerts on a host that HostDown already reports", cells: [{ id: "svc-do", column: "What happens" }] },
          { id: "maint", label: "Kernel patching on web-03 for two hours tonight", cells: [{ id: "maint-do", column: "What happens" }] },
        ],
        options: [
          { id: "oncall", label: "Route to the oncall receiver" },
          { id: "chat", label: "Send to the team-chat receiver" },
          { id: "inhibit", label: "Suppress them with an inhibit rule keyed on the instance" },
          { id: "silence", label: "Create a silence with a duration and a comment" },
          { id: "delete", label: "Delete the alert rule" },
        ],
        answer: {
          "page-do": "oncall",
          "warn-do": "chat",
          "svc-do": "inhibit",
          "maint-do": "silence",
        },
        explanation:
          "Lesson 4: page only on what needs a human now, send the rest to a channel or ticket, let a higher alert (HostDown) inhibit the ones it explains, and use a silence with an expiry and a comment for planned maintenance. Deleting a rule to avoid noise removes the warning for good.",
      },
      {
        id: "order",
        kind: "order",
        lesson: 4,
        prompt: "Put the rollout of the alert path in a safe order.",
        items: [
          { id: "fire", label: "Fire a test alert and confirm the on-call engineer receives it with the runbook link" },
          { id: "amtool", label: "Run amtool check-config, then amtool config routes test with severity=page" },
          { id: "reload", label: "Reload Prometheus and Alertmanager" },
          { id: "promtool", label: "Run promtool check rules on the rule file" },
          { id: "write", label: "Write the rule, route and receivers" },
        ],
        answer: ["write", "promtool", "amtool", "reload", "fire"],
        explanation:
          "Lessons 3 and 4: check the files with promtool and amtool before reloading, test the route without sending anything, then reload and prove the whole path end to end. An alert path nobody has tested is how a full disk pages no one.",
      },
      {
        id: "otel",
        kind: "multi",
        lesson: 5,
        prompt:
          "The developers plan to add OpenTelemetry traces next quarter. Which statements are true? Select every one.",
        options: [
          { id: "a", label: "The Collector receives, processes and exports telemetry to back ends; it is not a storage product, so you still need somewhere to keep the data." },
          { id: "b", label: "As the sysadmin you usually run and secure the Collector; do not leave OTLP ports 4317 and 4318 open to untrusted networks without TLS and authentication." },
          { id: "c", label: "Agree service names up front, so one application does not look like three." },
          { id: "d", label: "OpenTelemetry replaces Prometheus and Loki, so the work in this ticket is not needed." },
        ],
        answer: ["a", "b", "c"],
        explanation:
          "Lesson 5: OpenTelemetry is a vendor-neutral standard and a Collector that moves data, and it needs back ends such as Prometheus, Loki or a tracing store. OTLP listens on 4317 (gRPC) and 4318 (HTTP) by default and should be protected, and consistent service names keep traces readable.",
      },
    ],
  },

  {
    path: "linux-administration",
    module: "capstone-build-and-operate-a-production-server",
    slug: "deliver-a-production-ready-web-server",
    ticket: {
      id: "REQ-3065",
      title: "Deliver a Production-Ready Web Server",
      priority: "High",
      from: "Elena Park, IT Director",
      request:
        "Please build the production web server for the new internal application: hardened to the company baseline, built by automation, monitored, backed up with a proven restore, and documented for the support team.",
      requirements: [
        "Use the evidence on this page: Elena's note, the pre-handover check of web-03, the backup report and the game day log.",
        "Complete all twelve parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Elena's note",
        kind: "email",
        body:
          "Subject: REQ-3065 intranet server\n\nHi,\nThe new intranet application launches next month on web-03 (Ubuntu 24.04). If the server is lost we can live without the application for 4 hours, and we can lose at most one working day of data. Baseline: SSH by key only with no root login; a default-deny firewall that opens only what the application needs (HTTPS for everyone, SSH from the admin network 192.0.2.0/24); services run as unprivileged users; AppArmor stays enforcing; nothing listening that we do not use. Support will take it over on the first Monday after handover, and they have never seen it.\nElena",
      },
      {
        id: "check",
        title: "Pre-handover check of web-03",
        kind: "log",
        body:
          "$ sudo sshd -T | grep -E 'permitrootlogin|passwordauthentication'\npermitrootlogin no\npasswordauthentication yes\n\n$ sudo ufw status verbose\nStatus: active\nDefault: deny (incoming), allow (outgoing)\n22/tcp  ALLOW IN  192.0.2.0/24\n443/tcp ALLOW IN  Anywhere\n8080/tcp ALLOW IN Anywhere   # temporary, for testing\n\n$ sudo aa-status | head -3\napparmor module is loaded.\n  nginx is in enforce mode\n\n$ ps -o user,comm -C nginx,intranet-app\nUSER      COMMAND\nroot      nginx (master)\nwww-data  nginx (worker)\nroot      intranet-app\n\n$ sudo ss -tlnp | grep -c LISTEN\n4",
      },
      {
        id: "backup",
        title: "Backup report",
        kind: "note",
        body:
          "Tool: restic, nightly at 01:30, exit status 0 every night for 3 weeks.\nRepository: /srv/backup on web-03 (the same server)\nPassword file: /root/.restic-pass on web-03 only\nContents: /srv/app and /etc\nLast restore test: never run\nA trial restore of /srv/app to a spare server, run today by hand: it took 6 hours, mostly copying the data.",
      },
      {
        id: "gameday",
        title: "Game day log (lab copy of web-03)",
        kind: "log",
        body:
          "10:02 Facilitator: failure injected, scope = lab web-03 only\n10:03 $ curl -I http://localhost/\nHTTP/1.1 502 Bad Gateway\n10:04 $ systemctl status nginx intranet-app --no-pager\nnginx.service - active (running)\nintranet-app.service - failed (Result: exit-code)\n10:06 $ sudo journalctl -u intranet-app -p err --since '15 min ago' --no-pager\nintranet-app[2210]: cannot write /var/log/intranet/app.log: No space left on device\n10:07 $ df -h /var/log\n/dev/vdb2  2.0G  2.0G  0  100%  /var/log\n10:08 $ sudo du -xh /var/log --max-depth=1 | sort -h | tail -n 2\n1.9G  /var/log/intranet\n10:09 $ ls /etc/logrotate.d | grep intranet\n(no output)",
      },
    ],
    parts: [
      {
        id: "rto-rpo",
        kind: "single",
        lesson: 1,
        prompt: "Elena says the application can be down for 4 hours and can lose at most one working day of data. What are the RTO and RPO for the plan?",
        options: [
          { id: "a", label: "RTO is one working day; RPO is 4 hours." },
          { id: "b", label: "RTO is 4 hours; RPO is one working day." },
          { id: "c", label: "Both are 4 hours." },
          { id: "d", label: "They are not needed until the server is built." },
        ],
        answer: "b",
        explanation:
          "Lesson 1: the RTO is the longest acceptable time to recover (4 hours) and the RPO is the longest acceptable span of lost data (one working day). Write them in the plan before you build, because the backup design has to meet them.",
      },
      {
        id: "build-order",
        kind: "order",
        lesson: 2,
        prompt: "Put the delivery of web-03 in the order the module recommends.",
        items: [
          { id: "handover", label: "Walk support through the handover pack and close the ticket" },
          { id: "harden", label: "Harden SSH, set the firewall to default deny and open only the planned ports" },
          { id: "plan", label: "Agree the requirements and get the change approved" },
          { id: "build", label: "Build the server from automation with a minimal package set" },
          { id: "restore", label: "Back up and prove a restore, with monitoring in place" },
          { id: "patch", label: "Apply all available updates" },
          { id: "deploy", label: "Deploy the application and its TLS certificate" },
        ],
        answer: ["plan", "build", "patch", "harden", "deploy", "restore", "handover"],
        explanation:
          "Lessons 1 to 5: plan and get approval first; build repeatably; patch before configuring; harden before the server carries real traffic; deploy the services; monitor and prove the backup; then hand over with documentation.",
      },
      {
        id: "baseline",
        kind: "table",
        lesson: 2,
        prompt: "Compare the pre-handover check with Elena's baseline. Mark each finding.",
        columns: ["Verdict"],
        rows: [
          { id: "r-root", label: "permitrootlogin no", cells: [{ id: "c-root", column: "Verdict" }] },
          { id: "r-pw", label: "passwordauthentication yes", cells: [{ id: "c-pw", column: "Verdict" }] },
          { id: "r-ufw", label: "Default deny, with 22/tcp from 192.0.2.0/24 and 443/tcp open", cells: [{ id: "c-ufw", column: "Verdict" }] },
          { id: "r-8080", label: "8080/tcp open to Anywhere, marked temporary", cells: [{ id: "c-8080", column: "Verdict" }] },
          { id: "r-aa", label: "nginx in AppArmor enforce mode", cells: [{ id: "c-aa", column: "Verdict" }] },
          { id: "r-app", label: "intranet-app running as root", cells: [{ id: "c-app", column: "Verdict" }] },
        ],
        options: [
          { id: "ok", label: "Meets the baseline" },
          { id: "fix", label: "Fix before handover" },
          { id: "later", label: "Leave until after launch" },
          { id: "waive", label: "Accept the risk without telling Elena" },
          { id: "n/a", label: "Not part of the baseline" },
          { id: "monitor", label: "Only monitor it" },
        ],
        answer: { "c-root": "ok", "c-pw": "fix", "c-ufw": "ok", "c-8080": "fix", "c-aa": "ok", "c-app": "fix" },
        explanation:
          "Lesson 2: the baseline says key-only SSH, a default-deny firewall with only the planned ports, and unprivileged services. A \"temporary\" port left open is the lesson's own common mistake, and nginx's master process runs as root by design while its workers run as www-data. The application itself should run under its own unprivileged user (lesson 3).",
      },
      {
        id: "listening",
        kind: "single",
        lesson: 2,
        prompt: "The check shows 4 listening sockets, but the plan needs only SSH and HTTPS. What do you do before handover?",
        options: [
          { id: "a", label: "Nothing: the firewall already blocks extra ports." },
          { id: "b", label: "List them with ss -tulpn, identify each one, and disable or firewall the ones the plan does not need." },
          { id: "c", label: "Turn off the firewall to make the count easier to read." },
          { id: "d", label: "Reboot the server and count again." },
        ],
        answer: "b",
        explanation:
          "Lesson 2: install and run only what is needed, and check what is listening with ss -tulpn. A firewall is a second layer, not a reason to leave unused services running.",
      },
      {
        id: "backup-problems",
        kind: "multi",
        lesson: 4,
        prompt: "Which problems does the backup report show? Choose all that apply.",
        options: [
          { id: "same", label: "The backup repository is on the same server as the data" },
          { id: "key", label: "The only copy of the backup password is on the server being backed up" },
          { id: "never", label: "No restore has ever been tested by the normal process" },
          { id: "nightly", label: "The job runs every night" },
          { id: "etc", label: "/etc is included in the backup" },
        ],
        answer: ["same", "key", "never"],
        explanation:
          "Lesson 4: a backup needs an off-site copy (3-2-1), protection of its key away from the original, and a restore test. Nightly runs and including /etc and the application data are what the lesson recommends.",
      },
      {
        id: "restore-time",
        kind: "single",
        lesson: 4,
        prompt: "The trial restore took 6 hours. What does that mean for sign-off?",
        options: [
          { id: "a", label: "It passes: a successful restore is all that matters." },
          { id: "b", label: "It does not meet the 4-hour RTO, so the design needs to change (for example a faster restore path) and the test must be repeated before sign-off." },
          { id: "c", label: "Change the RTO in the plan to 6 hours so the test passes." },
          { id: "d", label: "Ignore it, because a real failure will probably be quicker." },
        ],
        answer: "b",
        explanation:
          "Lesson 4: time the restore and compare it with the RTO you agreed. Elena set 4 hours, so editing the number to fit would hide the gap. Raise it with her and fix the design or the target through her decision.",
      },
      {
        id: "alerts",
        kind: "single",
        lesson: 4,
        prompt: "Which alert set best fits this server?",
        options: [
          { id: "a", label: "A health check of the HTTPS site from another machine, disk use above 85 percent, failed units and a failed or missing backup, all sent to the support team's shared channel." },
          { id: "b", label: "An email every time any log line contains the word error, to one engineer." },
          { id: "c", label: "CPU above 1 percent for any length of time." },
          { id: "d", label: "No alerts: support will check the server when users complain." },
        ],
        answer: "a",
        explanation:
          "Lesson 4: monitor the service as users see it and the host, alert on things someone must act on with lead time, and send alerts to a team, not one mailbox. Noisy alerts are ignored, and waiting for complaints is the gap that costs most.",
      },
      {
        id: "handover-pack",
        kind: "multi",
        lesson: 5,
        prompt: "Which items belong in the handover pack? Choose all that apply.",
        options: [
          { id: "overview", label: "An overview with the hostname, addresses, software versions and owner" },
          { id: "automation", label: "A link to the build automation in Git" },
          { id: "root", label: "The root password on the first page, so support can log in quickly" },
          { id: "runbooks", label: "Runbooks for restarting a service, renewing the certificate, restoring from backup and a full disk" },
          { id: "evidence", label: "A checklist of the requirements with the evidence each was met" },
          { id: "memory", label: "Nothing written: the builder will explain it when asked" },
        ],
        answer: ["overview", "automation", "runbooks", "evidence"],
        explanation:
          "Lesson 5: the pack lets support operate the server without you. Secrets do not belong in documents, and knowledge that exists only in the builder's head is the failure a handover is meant to prevent.",
      },
      {
        id: "responder-order",
        kind: "order",
        lesson: 6,
        prompt: "Put the responder's steps in the game day in the order the module teaches.",
        items: [
          { id: "verify", label: "Check again the way a user would" },
          { id: "change", label: "Change one thing" },
          { id: "symptom", label: "Confirm the symptom" },
          { id: "logs", label: "Look at the logs" },
          { id: "recent", label: "Check what changed recently" },
          { id: "hypothesis", label: "Form one hypothesis" },
        ],
        answer: ["symptom", "recent", "logs", "hypothesis", "change", "verify"],
        explanation:
          "Lesson 6: confirm the symptom, check the recent change, look at the logs, form one hypothesis, change one thing, check again, and write each step down as you go.",
      },
      {
        id: "diagnosis",
        kind: "single",
        lesson: 6,
        prompt: "From the game day log, what is the most likely cause of the 502 and the best first fix?",
        options: [
          { id: "a", label: "nginx is down; reinstall nginx." },
          { id: "b", label: "The firewall blocks port 80; open it to Anywhere." },
          { id: "c", label: "The /var/log filesystem is full because /var/log/intranet has grown without rotation, so the application cannot write and fails; free space safely, restart intranet-app and check with curl." },
          { id: "d", label: "AppArmor is broken; disable it." },
        ],
        answer: "c",
        explanation:
          "Lesson 6: nginx is running, the application unit is failed, the journal says No space left on device and df shows 100 percent on /var/log. Restore service first, by removing or compressing an old log, and never by disabling a security control. Then find why it grew.",
      },
      {
        id: "writeup",
        kind: "table",
        lesson: 6,
        prompt: "Mark each proposed follow-up for the blameless write-up.",
        columns: ["Verdict"],
        rows: [
          { id: "r-careful", label: "Developers should watch their logs more closely", cells: [{ id: "c-careful", column: "Verdict" }] },
          { id: "r-rotate", label: "Add a logrotate rule for /var/log/intranet. Owner: Priya, due Friday, checked with logrotate --debug", cells: [{ id: "c-rotate", column: "Verdict" }] },
          { id: "r-disk", label: "Alert at 80 percent use on /var/log. Owner: Sam, due next Wednesday, tested by filling a lab disk", cells: [{ id: "c-disk", column: "Verdict" }] },
          { id: "r-blame", label: "Tell the developer who set the log level to be more careful", cells: [{ id: "c-blame", column: "Verdict" }] },
        ],
        options: [
          { id: "action", label: "Real action (owner, due date and a check)" },
          { id: "vague", label: "Not an action (no owner, date or check)" },
          { id: "blame", label: "Blame for an individual" },
          { id: "done", label: "Already done before the game day" },
        ],
        answer: { "c-careful": "vague", "c-rotate": "action", "c-disk": "action", "c-blame": "blame" },
        explanation:
          "Lesson 6: a blameless write-up describes what the system allowed, and its actions say who does what by when and how it is checked. \"Be more careful\" is neither an action nor blameless.",
      },
      {
        id: "certs",
        kind: "single",
        lesson: 5,
        prompt: "Elena asks what this path prepares you for. Which statement is accurate?",
        options: [
          { id: "a", label: "Finishing it guarantees a job as a Linux administrator and passes the RHCSA exam." },
          { id: "b", label: "It covers knowledge areas of entry-level certifications such as Linux+, LPIC-1, RHCSA and LFCS, so check each exam's current objectives on the vendor's website and plan practice for the gaps." },
          { id: "c", label: "It replaces all certifications, so none are worth taking." },
          { id: "d", label: "It only matters for cloud certifications." },
        ],
        answer: "b",
        explanation:
          "Lesson 5: the path matches the knowledge areas of common entry-level certifications, but exam objectives change and no course guarantees a pass or a job, so always read the current list from the vendor.",
      },
    ],
  },
  {
    path: "linux-administration",
    module: "sre-practice-slos-incident-response-postmortems",
    slug: "write-the-sev-2-outage-postmortem",
    ticket: {
      id: "PIR-3063",
      title: "Sev-2 Outage Postmortem",
      priority: "Normal",
      from: "Elena Park, IT Director",
      request:
        "Checkout was failing for about half an hour on Tuesday. Write the blameless postmortem from the timeline and logs: impact, root cause and contributing factors, and action items that someone owns.",
      requirements: [
        "Use the evidence on this page: Elena's note, the SLO, the incident timeline and the channel log.",
        "Complete all seven parts. A part counts only when your answer is correct; you can try again as often as you like.",
      ],
    },
    evidence: [
      {
        id: "note",
        title: "Elena's note",
        kind: "email",
        body:
          "Subject: Tuesday's checkout incident\n\nPlease write this up for the team and for management. I do not want a hunt for someone to blame. I want to know what it cost us against our reliability target and what we will change so it does not come back. Thanks, Elena",
      },
      {
        id: "slo",
        title: "Checkout SLO",
        kind: "note",
        body:
          "Service: checkout API\nSLI: share of requests that return a non-5xx response, measured at the load balancer\nSLO: 99.9% over 30 days (43,200 minutes)\nError budget: 0.1%, about 43.2 minutes of full outage",
      },
      {
        id: "timeline",
        title: "Timeline sources (UTC)",
        kind: "log",
        body:
          "14:02  deploy log: config change merged and deployed to the whole web fleet at once (author: Sam)\n14:05  monitoring: error rate on checkout above 5%, peaking near 30% of requests\n14:09  pager: on-call (Tom) paged; Sev-2 declared in #inc-checkout\n14:12  Tom starts reading the new config to find the faulty line\n14:15  Priya takes IC: \"Tom, stay on diagnosis; Ana, post updates every 20 minutes; Lee, scribe\"\n14:20  Priya decides to roll back the config rather than keep digging\n14:22  config rolled back on web-01 through web-04\n14:31  error rate under 0.1%; incident resolved\n14:40  Tom: the new config pointed checkout at a payment hostname that exists only in staging\n\n(staging has no copy of the production payment settings; the deploy pipeline has no canary stage)",
      },
    ],
    parts: [
      {
        id: "budget",
        kind: "single",
        lesson: 1,
        prompt:
          "The outage ran from 14:05 to 14:31 (26 minutes) with about 30% of requests failing. Roughly how much of the 30-day error budget did it use?",
        options: [
          { id: "a", label: "About 60%, since 26 of the 43.2 budget minutes passed." },
          { id: "b", label: "About 18%: 26 minutes at 30% failing is about 7.8 minutes of full outage, out of 43.2." },
          { id: "c", label: "About 30%, because 30% of requests failed." },
          { id: "d", label: "None, because the incident was resolved the same day." },
        ],
        answer: "b",
        explanation:
          "Lesson 1: the error budget is 100% minus the SLO, about 43.2 minutes of full outage here. Only 30% of requests failed, so 26 x 0.3 = 7.8 minutes counts against it, and 7.8 / 43.2 is about 18%. State impact in measured terms like this in the postmortem.",
      },
      {
        id: "roles",
        kind: "single",
        lesson: 2,
        prompt:
          "At 14:09 Tom, the on-call engineer, was both investigating and coordinating. What did the team change at 14:15, and why was it right?",
        options: [
          { id: "a", label: "Priya took the incident commander role and left Tom on diagnosis, because the person debugging should not also be coordinating." },
          { id: "b", label: "The most senior engineer took over the keyboard, which is what an IC should do." },
          { id: "c", label: "They moved the discussion to private messages so Tom could concentrate." },
          { id: "d", label: "They lowered the severity so fewer people were needed." },
        ],
        answer: "a",
        explanation:
          "Lesson 2: one person must be clearly in charge, usually not typing commands, with an operations lead, a communications lead and a scribe. Priya named all four roles, and the discussion stayed in the incident channel so the timeline was kept.",
      },
      {
        id: "order",
        kind: "order",
        lesson: 4,
        prompt: "Build the postmortem timeline from the sources, not from memory. Put these events in order.",
        items: [
          { id: "resolved", label: "Error rate back under 0.1%; incident resolved" },
          { id: "paged", label: "On-call paged and Sev-2 declared" },
          { id: "rollback", label: "Config rolled back on the four web servers" },
          { id: "deploy", label: "Config change deployed to the whole fleet" },
          { id: "errors", label: "Checkout error rate rises above 5%" },
          { id: "ic", label: "Priya takes the incident commander role" },
        ],
        answer: ["deploy", "errors", "paged", "ic", "rollback", "resolved"],
        explanation:
          "Lesson 4: one time zone, with detection, escalation, mitigation and resolution recorded and the source of each entry named. Here: 14:02 deploy, 14:05 errors, 14:09 paged, 14:15 IC, 14:22 rollback, 14:31 resolved.",
      },
      {
        id: "mitigate",
        kind: "single",
        lesson: 3,
        prompt:
          "At 14:20 Priya chose to roll back the config instead of finding the faulty line first. What principle does that follow?",
        options: [
          { id: "a", label: "Always find the root cause before changing anything, so the evidence is not lost." },
          { id: "b", label: "Mitigate first, then diagnose: a reversible, well-understood rollback ends the user harm, and the diagnosis can finish afterwards." },
          { id: "c", label: "Restart every server at once so the old config is reloaded." },
          { id: "d", label: "Wait for the error rate to fall by itself, because incidents resolve on their own." },
        ],
        answer: "b",
        explanation:
          "Lesson 3: the goal during an outage is to stop user harm, and \"what changed?\" pointed at the 14:02 deploy. Rolling back is the reversible mitigation the lesson prefers; Tom found the staging-only hostname at 14:40, after service was restored.",
      },
      {
        id: "factors",
        kind: "multi",
        lesson: 4,
        prompt: "Which statements belong in the root cause and contributing factors of a blameless postmortem? Choose all that apply.",
        options: [
          { id: "host", label: "The new config pointed checkout at a payment hostname that exists only in staging" },
          { id: "canary", label: "The pipeline has no canary stage, so the change reached the whole fleet at once" },
          { id: "staging", label: "Staging has no copy of the production payment settings, so a test there could not have caught it" },
          { id: "sam", label: "Sam was careless and should have checked the hostname" },
          { id: "tom", label: "Tom was slow to start diagnosing" },
        ],
        answer: ["host", "canary", "staging"],
        explanation:
          "Lesson 4: real incidents have several contributing factors in the system and process, and \"human error\" is a sign the analysis stopped early. Blameless means asking why the pipeline let one person's change reach everything, not who to blame.",
      },
      {
        id: "actions",
        kind: "table",
        lesson: 4,
        prompt: "Which proposed action items are written well enough to track?",
        columns: ["Verdict"],
        rows: [
          { id: "r-canary", label: "Add a canary stage to the deploy pipeline. Owner: Sam, due 2027-01-15, ticket OPS-412", cells: [{ id: "c-canary", column: "Verdict" }] },
          { id: "r-careful", label: "Engineers should be more careful with configuration", cells: [{ id: "c-careful", column: "Verdict" }] },
          { id: "r-staging", label: "Give staging the same payment settings as production, with test credentials. Owner: Ana, due 2027-01-29, ticket OPS-413", cells: [{ id: "c-staging", column: "Verdict" }] },
          { id: "r-review", label: "Look into the deploy process at some point", cells: [{ id: "c-review", column: "Verdict" }] },
        ],
        options: [
          { id: "good", label: "Trackable action item (outcome, owner, date)" },
          { id: "vague", label: "Not trackable (no owner, date or outcome)" },
          { id: "blame", label: "Assigns blame" },
          { id: "dup", label: "Duplicate of an item already listed" },
        ],
        answer: { "c-canary": "good", "c-careful": "vague", "c-staging": "good", "c-review": "vague" },
        explanation:
          "Lesson 4: write action items as outcomes with an owner and a date, as in the lesson's canary example. Vague items with no owner or date are never done.",
      },
      {
        id: "oncall",
        kind: "single",
        lesson: 5,
        prompt:
          "The review notes that the page at 14:09 linked to no runbook, and Tom had to guess where to look. Which follow-up fits the lesson on on-call health?",
        options: [
          { id: "a", label: "Turn the alert off, since the incident is over." },
          { id: "b", label: "Ask Tom to remember the steps for next time." },
          { id: "c", label: "Page the whole team for every error, so someone always knows what to do." },
          { id: "d", label: "Write a runbook for the checkout error-rate alert (what it means, how to check, how to fix, when to escalate) and link it from every page." },
        ],
        answer: "d",
        explanation:
          "Lesson 5: every page should link to its runbook, written in a consistent shape and kept next to the alert definition. Keeping steps in one person's memory creates a single point of failure, and paging everyone only adds noise.",
      },
    ],
  },
];
