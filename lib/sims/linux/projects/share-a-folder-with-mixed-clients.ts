import { readDb } from "../accounts";
import { fwOf, verdict } from "../fw";
import { readFile } from "../fs";
import { CLIENTS, SHARE_PATH, SUBNET, parseExports, parseSmb, seedShares, shareOf, shareWritable } from "../shares";
import { enablement } from "../systemd";
import type { MachineState } from "../types";
import type { LinuxProject } from "./types";

const words = (line: string) => line.trim().replace(/^sudo\s+(-\S+\s+)*/, "").split(/\s+/);
const ran = (state: MachineState, match: (w: string[]) => boolean) => state.log.some((e) => e.code === 0 && match(words(e.line)));
const readsFile = (file: string) => (w: string[]) => ["cat", "less", "grep", "head", "tail", "nano", "vim", "vi"].includes(w[0]) && w.includes(file);
const mentionsClient = (host: string, command: string) => (w: string[]) => w[0] === "ssh" && w.includes(host) && w.includes(command);

/** The people and the group: alice in hr, bob outside it, and the folder owned by hr with the setgid bit. */
function folderIsRight(state: MachineState) {
  const db = readDb(state);
  const hr = db.group.find((g) => g.name === "hr");
  const node = state.nodes[SHARE_PATH];
  if (!hr || !node || node.type !== "dir") return false;
  const alice = db.passwd.find((u) => u.name === "alice");
  const bob = db.passwd.find((u) => u.name === "bob");
  const member = (name: string, user?: { gid: number }) => hr.members.includes(name) || user?.gid === hr.gid;
  return member("alice", alice) && !member("bob", bob) && node.group === "hr" && (node.mode & 0o7777) === 0o2770;
}

/** One export of /srv/hr, to the office subnet only, read-write, synchronous, with root_squash left alone. */
function exportsAreRight(content: string) {
  const entries = parseExports(content).filter((e) => e.path === SHARE_PATH);
  if (entries.length !== 1 || entries[0].clients.length !== 1) return false;
  const [client] = entries[0].clients;
  const opts = client.opts ?? [];
  return client.host === SUBNET && opts.includes("rw") && !opts.includes("async") && !opts.includes("no_root_squash") && !opts.includes("all_squash") && !opts.includes("insecure");
}

function shareIsRight(content: string) {
  const sec = parseSmb(content).sections.find((s) => s.name === "hr");
  if (!sec) return false;
  const get = (key: string) => sec.settings.filter(([k]) => k === key).pop()?.[1];
  const hosts = (get("hosts allow") ?? "").split(/[\s,]+/).filter(Boolean);
  const valid = (get("valid users") ?? "").split(/[\s,]+/).filter(Boolean);
  return get("path") === SHARE_PATH && shareWritable(sec) && valid.length === 1 && valid[0] === "@hr" && hosts.length === 1 && hosts[0] === SUBNET && !["yes", "true"].includes((get("guest ok") ?? get("public") ?? "no").toLowerCase());
}

const probes = (state: MachineState) => shareOf(state).probes;

export const shareAFolderWithMixedClients: LinuxProject = {
  path: "linux-administration",
  module: "file-sharing-with-nfs-and-samba",
  slug: "share-a-folder-with-mixed-clients",
  ticket: {
    id: "REQ-3033",
    title: "Share a Folder With Mixed Clients",
    priority: "Normal",
    from: "Hana Cho, HR Coordinator",
    request:
      "Share /srv/hr with Windows staff by name (\\\\files01\\hr) and let the Linux reporting servers mount it as /mnt/hr. Only the hr group, and only from the office network (192.168.10.0/24), should get in. You are on files01. Hana's note is in your home folder; the draft export and the Samba install are already there, and nothing works yet.",
    requirements: [
      "Read the draft first: what is exported, to whom and with which options, and who is in which group",
      "Make the folder belong to a group hr (alice in it, bob not) with mode 2770",
      "Fix /etc/exports so only the office subnet gets read-write access, and apply it without restarting",
      "Define [hr] in Samba limited to the hr group and the office subnet, check it with testparm, give alice a Samba password and restart smbd",
      "Open only NFS (TCP 2049) and SMB (TCP 445) to the office subnet in the firewall",
      "Prove it from reports01 and from guest-pc, and make the Linux mount permanent",
    ],
  },
  seed: seedShares,
  tasks: [
    {
      id: "read-nfs",
      title: "Read the NFS side first: sudo exportfs -v, cat /etc/exports and ls -ld /srv/hr (the space before the bracket changes who gets which options)",
      lesson: 2,
      check: (state) => ran(state, (w) => w[0] === "exportfs" && w.includes("-v")) && ran(state, readsFile("/etc/exports")) && ran(state, (w) => w[0] === "ls" && w.includes("/srv/hr")),
    },
    {
      id: "read-samba",
      title: "Read the Samba and network side: id alice, sudo ufw status and testparm -s (what exists, what is open, what Samba already serves)",
      lesson: 5,
      check: (state) => ran(state, (w) => w[0] === "id" && w.includes("alice")) && ran(state, (w) => w[0] === "ufw" && w[1] === "status") && ran(state, (w) => w[0] === "testparm"),
    },
    {
      id: "folder",
      title: "Prepare the folder: sudo groupadd hr, sudo usermod -aG hr alice, sudo chgrp hr /srv/hr and sudo chmod 2770 /srv/hr (bob stays out of hr)",
      lesson: 4,
      check: folderIsRight,
    },
    {
      id: "exports",
      title: "Export /srv/hr to 192.168.10.0/24 only, as 192.168.10.0/24(rw,sync,no_subtree_check) with no space before the bracket, then apply it with sudo exportfs -ra (keep root_squash)",
      lesson: 2,
      check: (state) => exportsAreRight(shareOf(state).applied) && shareOf(state).applied === (readFile(state, "/etc/exports") ?? ""),
    },
    {
      id: "nfs-server",
      title: "Run the NFS server now and at every boot: sudo systemctl enable --now nfs-server",
      lesson: 2,
      check: (state) => state.systemd?.active["nfs-server.service"] === "active" && enablement(state, "nfs-server") === "enabled",
    },
    {
      id: "smb-share",
      title: "Add the [hr] share to /etc/samba/smb.conf: path = /srv/hr, read only = no, valid users = @hr, hosts allow = 192.168.10.0/24, then check it with testparm -s",
      lesson: 4,
      check: (state) => {
        const conf = readFile(state, "/etc/samba/smb.conf") ?? "";
        return shareIsRight(conf) && shareOf(state).checked === conf;
      },
    },
    {
      id: "smb-user",
      title: "Give alice a Samba password (her Linux account must exist first): printf 'PASSWORD\\nPASSWORD\\n' | sudo smbpasswd -s -a alice",
      lesson: 4,
      check: (state) => "alice" in shareOf(state).smbUsers && readDb(state).passwd.some((u) => u.name === "alice"),
    },
    {
      id: "smbd",
      title: "Run Samba with the checked configuration: sudo systemctl enable --now smbd and sudo systemctl restart smbd",
      lesson: 4,
      check: (state) => {
        const share = shareOf(state);
        return state.systemd?.active["smbd.service"] === "active" && enablement(state, "smbd") === "enabled" && share.smbLoaded === (readFile(state, "/etc/samba/smb.conf") ?? "") && shareIsRight(share.smbLoaded);
      },
    },
    {
      id: "firewall",
      title: "Open only NFS and SMB, only to the office subnet: sudo ufw allow from 192.168.10.0/24 to any port 2049 proto tcp, and the same for 445. Keep the firewall on with incoming denied",
      lesson: 5,
      check: (state) => {
        const fw = fwOf(state);
        const office = CLIENTS.reports01.ip;
        const other = CLIENTS["guest-pc"].ip;
        return (
          fw.active &&
          fw.defaultIn === "deny" &&
          [2049, 445].every((port) => verdict(fw, office, port) === "allow" && verdict(fw, other, port) !== "allow" && verdict(fw, "203.0.113.50", port) !== "allow") &&
          verdict(fw, "192.168.10.5", 22) === "allow"
        );
      },
    },
    {
      id: "nfs-client",
      title: "Mount it on reports01 by hand and check it: ssh reports01 sudo mount -t nfs4 files01:/srv/hr /mnt/hr, then ssh reports01 df -h /mnt/hr (it must be read-write)",
      lesson: 3,
      check: (state) => {
        const mount = shareOf(state).clientMount;
        return !!mount && mount.opts[0] === "rw" && ran(state, (w) => mentionsClient("reports01", "df")(w) && w.includes("/mnt/hr"));
      },
    },
    {
      id: "fstab",
      title: "Make the mount survive a reboot without risking the boot: echo 'files01:/srv/hr /mnt/hr nfs4 rw,_netdev,nofail 0 0' | ssh reports01 sudo tee -a /etc/fstab",
      lesson: 3,
      check: (state) =>
        shareOf(state)
          .fstab.split("\n")
          .some((line) => {
            const f = line.trim().split(/\s+/);
            return f.length >= 4 && f[0] === "files01:/srv/hr" && f[1] === "/mnt/hr" && f[2].startsWith("nfs") && f[3].split(",").includes("_netdev") && f[3].split(",").includes("nofail") && !f[3].split(",").includes("ro");
          }),
    },
    {
      id: "smb-proof",
      title: "Prove Samba from reports01: alice lists the share (ssh reports01 smbclient //files01/hr -U alice%PASSWORD -c ls) and bob, who is not in hr, is refused (-U bob%Fin2026!)",
      lesson: 5,
      check: (state) => {
        const all = probes(state);
        const alice = all.find((p) => p.kind === "smb" && p.from === "reports01" && p.user === "alice" && p.share === "hr" && p.result === "ok");
        return !!alice && all.some((p) => p.kind === "smb" && p.from === "reports01" && p.user === "bob" && p.share === "hr" && p.result === "denied" && p.at > 0);
      },
    },
    {
      id: "outside",
      title: "Prove the network limit: from reports01 nc -zv files01 445 and 2049 succeed, and from guest-pc the same two tests time out",
      lesson: 5,
      check: (state) => {
        const all = probes(state).filter((p) => p.kind === "port");
        const good = (port: number) => all.filter((p) => p.from === "reports01" && p.port === port && p.result === "ok");
        const bad = (port: number) => all.filter((p) => p.from === "guest-pc" && p.port === port && p.result === "timeout");
        const firstGood = Math.min(...[445, 2049].flatMap((p) => good(p).map((x) => x.at)));
        return good(445).length > 0 && good(2049).length > 0 && [445, 2049].every((port) => bad(port).some((p) => p.at > firstGood));
      },
    },
  ],
};

