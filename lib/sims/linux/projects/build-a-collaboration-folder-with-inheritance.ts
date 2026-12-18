import { readDb, writeDb, createUser } from "../accounts";
import { CLOCK, newEntry, normalize, permits } from "../fs";
import type { FsNode, MachineState } from "../types";
import type { LinuxProject } from "./types";

const ROOT = "/srv/apollo";
const GROUP = "apollo";
const MEMBERS = ["mei", "omar"] as const;
const OUTSIDER = "kai";

const FILES: Record<string, string> = {
  "plan.md": "# Apollo project plan\n\nPhase 1: requirements\nPhase 2: build\n",
  "roadmap.txt": "Q1: kickoff\nQ2: first release\n",
  "design/wireframes.txt": "Login page, dashboard, settings.\n",
};

/** Programs a normal Ubuntu server ships with the setuid bit. */
const STANDARD = ["passwd", "sudo", "su", "mount", "umount", "chsh", "chfn", "newgrp", "gpasswd"].map((name) => `/usr/bin/${name}`);
/** Setuid files that have no business being where they are. */
const ROGUE = ["/var/www/html/uploads/.thumbs", "/tmp/.cache-sync"];

function seed(state: MachineState) {
  const db = readDb(state);
  db.group.push({ name: GROUP, gid: 2003, members: [...MEMBERS] });
  writeDb(state, db);
  const people: [string, string][] = [
    ["mei", "Mei Tanaka"],
    ["omar", "Omar Haddad"],
    [OUTSIDER, "Kai Jensen (contractor)"],
  ];
  for (const [name, comment] of people) {
    createUser(state, { name, comment, shell: "/bin/bash", createHome: true, groups: name === OUTSIDER ? [] : [GROUP] });
  }
  const now = CLOCK.toISOString();
  const admin = state.user;
  state.nodes[ROOT] = { type: "dir", owner: admin, group: admin, mode: 0o755, mtime: now };
  state.nodes[`${ROOT}/design`] = { type: "dir", owner: admin, group: admin, mode: 0o755, mtime: now };
  for (const [name, content] of Object.entries(FILES)) {
    state.nodes[`${ROOT}/${name}`] = { type: "file", owner: admin, group: admin, mode: 0o644, mtime: now, content };
  }
  // The setuid programs a stock server has, and two files that should not be setuid.
  for (const path of STANDARD) state.nodes[path] = { type: "file", owner: "root", group: "root", mode: 0o4755, mtime: now, content: "\u007fELF" };
  state.nodes["/var/www/html/uploads"] = { type: "dir", owner: "www-data", group: "www-data", mode: 0o755, mtime: now };
  for (const path of ROGUE) state.nodes[path] = { type: "file", owner: "root", group: "root", mode: 0o4755, mtime: now, content: "\u007fELF" };
}

const SEEDED = new Set([ROOT, `${ROOT}/design`, ...Object.keys(FILES).map((name) => `${ROOT}/${name}`)]);

/** Every entry in the project folder, the folder itself included. */
function folderNodes(state: MachineState): [string, FsNode][] {
  return Object.entries(state.nodes).filter(([path]) => path === ROOT || path.startsWith(`${ROOT}/`));
}

const asUser = (state: MachineState, user: string): MachineState => ({ ...state, user });

/** Last value of `NAME value` or `umask value` lines that are not comments. */
function lastOctal(text: string | undefined, pattern: RegExp) {
  const found = [...(text ?? "").matchAll(pattern)].map((m) => Number.parseInt(m[1], 8));
  return found.length ? found[found.length - 1] : null;
}

const fileText = (state: MachineState, path: string) => {
  const node = state.nodes[path];
  return node?.type === "file" ? node.content : undefined;
};

/** Whether the team's umask is saved in a place new sessions read, and lets the group write. */
function groupFriendlyUmask(state: MachineState) {
  const places: [string | undefined, RegExp][] = [
    [fileText(state, "/etc/login.defs"), /^\s*UMASK\s+([0-7]{3,4})\s*(?:#.*)?$/gm],
    [fileText(state, `/home/${state.user}/.bashrc`), /^\s*umask\s+([0-7]{3,4})\s*(?:#.*)?$/gm],
    ...Object.entries(state.nodes)
      .filter(([path, node]) => path.startsWith("/etc/profile.d/") && node.type === "file")
      .map(([, node]): [string | undefined, RegExp] => [node.type === "file" ? node.content : undefined, /^\s*umask\s+([0-7]{3,4})\s*(?:#.*)?$/gm]),
  ];
  return places.some(([text, pattern]) => {
    const value = lastOctal(text, pattern);
    return value !== null && (value & 0o020) === 0;
  });
}

type Attempt = { user: string; cmd: string; path: string; code: number };

/** The `sudo -u USER command PATH` lines the learner ran against the project folder, in order. */
function attempts(state: MachineState): Attempt[] {
  const found: Attempt[] = [];
  let cwd = `/home/${state.user}`;
  for (const entry of state.log) {
    const words = entry.line.split(" ");
    if (words[0] === "cd" && entry.code === 0) {
      const target = words[1] ?? `/home/${state.user}`;
      cwd = normalize(target === "~" ? `/home/${state.user}` : target.startsWith("/") ? target : `${cwd}/${target}`);
      continue;
    }
    if (words[0] !== "sudo") continue;
    const at = words.findIndex((w) => w === "-u" || w === "--user");
    const user = at !== -1 ? words[at + 1] : words.find((w) => w.startsWith("--user="))?.slice("--user=".length);
    const rest = at !== -1 ? words.slice(at + 2) : words.filter((w) => !w.startsWith("--user=")).slice(1);
    if (!user || !rest.length) continue;
    const operands = rest.slice(1).filter((w) => !w.startsWith("-"));
    const last = operands[operands.length - 1];
    if (!last) continue;
    const path = normalize(last.startsWith("/") ? last : `${cwd}/${last}`);
    if (path === ROOT || path.startsWith(`${ROOT}/`)) found.push({ user, cmd: rest[0], path, code: entry.code });
  }
  return found;
}

/** A member creates something, and a different member changes it: both worked. */
function testedWithTwoMembers(state: MachineState) {
  const tried = attempts(state).filter((a) => a.code === 0 && (MEMBERS as readonly string[]).includes(a.user));
  return tried.some((made, index) => ["touch", "mkdir", "cp", "tee"].includes(made.cmd) && tried.slice(index + 1).some((edit) => edit.user !== made.user && edit.path === made.path && ["touch", "tee", "cp"].includes(edit.cmd)));
}

/** What a new file made by one member would look like right now, and whether the others could change it. */
function newFileWorks(state: MachineState) {
  const dir = state.nodes[ROOT];
  if (dir?.type !== "dir") return false;
  return MEMBERS.every((maker) => {
    const entry = newEntry(asUser(state, maker), dir, "other");
    const made: FsNode = { type: "file", owner: entry.owner, group: entry.group, mode: entry.mode, mtime: "", content: "", ...(entry.acl ? { acl: entry.acl } : {}) };
    return entry.group === GROUP && MEMBERS.every((reader) => permits(asUser(state, reader), made, 4) && permits(asUser(state, reader), made, 2)) && !permits(asUser(state, OUTSIDER), made, 4);
  });
}

export const buildACollaborationFolderWithInheritance: LinuxProject = {
  path: "linux-administration",
  module: "special-permissions-umask-and-acls",
  slug: "build-a-collaboration-folder-with-inheritance",
  seed,
  ticket: {
    id: "REQ-3011",
    title: "Build a Collaboration Folder With Inheritance",
    priority: "Normal",
    from: "Mei Tanaka, Project Manager",
    request: `The Apollo project folder, ${ROOT}, is owned by the administrator and open to everyone. Files created in it should always belong to the ${GROUP} group (Mei and Omar) and be editable by all members, without anyone running chmod after saving. People outside the team, such as the contractor ${OUTSIDER}, must not see it. The team also wants a group-friendly umask saved for new sessions. While you are on the server, check the system for setuid files that should not exist. Test with both members, then remove your test files.`,
    requirements: [
      `Give ${ROOT} to the ${GROUP} group, closed to everyone else`,
      "Use setgid on the directory",
      "Set a default ACL for the group",
      "Test with two different users",
    ],
  },
  tasks: [
    {
      id: "group",
      title: `Give the folder to the ${GROUP} group with read, write and enter access, and none for others`,
      lesson: 1,
      check: (state) => {
        const dir = state.nodes[ROOT];
        return dir?.type === "dir" && dir.group === GROUP && (dir.mode & 0o070) === 0o070 && (dir.mode & 0o007) === 0;
      },
    },
    {
      id: "setgid",
      title: "Set the setgid bit so new files take the folder's group",
      lesson: 1,
      check: (state) => {
        const dir = state.nodes[ROOT];
        return dir?.type === "dir" && (dir.mode & 0o2000) !== 0 && dir.group === GROUP;
      },
    },
    {
      id: "umask",
      title: "Save a group-friendly umask for new sessions, such as umask 002",
      lesson: 3,
      check: groupFriendlyUmask,
    },
    {
      id: "acl",
      title: `Add a default ACL that gives ${GROUP} read, write and execute, with nothing for others`,
      lesson: 4,
      check: (state) => {
        const dir = state.nodes[ROOT];
        const def = dir?.type === "dir" ? dir.acl?.def : undefined;
        return !!def && def.groups[GROUP] === 7 && (def.mask === undefined || (def.mask & 7) === 7) && def.other === 0 && newFileWorks(state);
      },
    },
    {
      id: "existing",
      title: `Make the files already in the folder editable by ${GROUP} and closed to ${OUTSIDER}`,
      lesson: 4,
      check: (state) => {
        const nodes = folderNodes(state);
        return (
          nodes.length > 0 &&
          nodes.every(([, node]) => {
            const dir = node.type === "dir";
            return MEMBERS.every((name) => permits(asUser(state, name), node, 2) && permits(asUser(state, name), node, 4) && (!dir || permits(asUser(state, name), node, 1))) && !permits(asUser(state, OUTSIDER), node, 4);
          })
        );
      },
    },
    {
      id: "test",
      title: "Test with two members: one creates a file in the folder, the other changes it, then remove your test files",
      lesson: 4,
      check: (state) => {
        const untouched = folderNodes(state).every(([path]) => SEEDED.has(path)) && [...SEEDED].every((path) => !!state.nodes[path]);
        return testedWithTwoMembers(state) && untouched;
      },
    },
    {
      id: "audit",
      title: "Search the whole system for setuid files, then remove the setuid bit from the ones that do not belong",
      lesson: 5,
      check: (state) => {
        const searched = state.log.some((entry) => {
          const words = entry.line.split(" ");
          const at = words.indexOf("find");
          return at !== -1 && at <= 1 && words.includes("/") && words.some((w, i) => w === "-perm" && /^[-/]?(4000|6000|0*4[0-7]{3})$|^[-/]u=s$/.test(words[i + 1] ?? ""));
        });
        const cleaned = ROGUE.every((path) => !state.nodes[path] || (state.nodes[path].mode & 0o4000) === 0);
        const kept = STANDARD.every((path) => {
          const node = state.nodes[path];
          return !!node && (node.mode & 0o4000) !== 0;
        });
        return searched && cleaned && kept;
      },
    },
  ],
};
