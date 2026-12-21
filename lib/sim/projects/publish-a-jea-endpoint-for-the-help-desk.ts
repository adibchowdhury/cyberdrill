import { configurationFiles, configurationIsRight, parseSessionConfiguration, roleIsSafe, roleOf } from "../jea";
import { lookup } from "../fs";
import { jeaServer } from "../machines/jea-server";
import type { MachineState } from "../types";
import type { SimProject } from "./types";

const lower = (text: string) => text.toLowerCase();

function helpDeskUser(state: MachineState, user: string) {
  return (state.jea?.groups["CORP\\HelpDesk"] ?? []).some((member) => lower(member) === lower(user));
}

function endpointOk(state: MachineState) {
  const endpoint = state.jea?.endpoints.find((item) => lower(item.name) === "helpdesk");
  return Boolean(endpoint && configurationIsRight(endpoint));
}

// Allowed commands the help desk user ran, by cmdlet name.
function ranAsHelpDesk(state: MachineState, command: string) {
  return (state.jea?.log ?? []).some((entry) => entry.allowed && lower(entry.endpoint) === "helpdesk" && helpDeskUser(state, entry.user) && lower(entry.command.split(/\s+/)[0]) === command);
}

function transcriptOk(state: MachineState) {
  const dir = state.jea?.endpoints.find((item) => lower(item.name) === "helpdesk")?.transcriptDirectory;
  if (!dir) return false;
  const folder = lookup(state.fs, dir.replace(/\\+$/, "")).node;
  if (!folder) return false;
  return Object.values(state.fs.nodes).some((node) => node.parentId === folder.id && node.type === "file" && /Username: CORP\\/i.test(node.content ?? "") && /PS>/.test(node.content ?? ""));
}

export const publishAJeaEndpointForTheHelpDesk: SimProject = {
  path: "windows-administration",
  phase: "core-systems-administration",
  module: "powershell-engineering",
  slug: "publish-a-jea-endpoint-for-the-help-desk",
  machine: jeaServer,
  ticket: {
    id: "REQ-2101",
    priority: "High",
    from: "Priya Raman, IT Director",
    title: "Publish a JEA Endpoint for the Help Desk",
    request:
      "The help desk keeps asking to be made domain admins so they can unlock accounts, reset passwords and restart the print spooler on SRV01. I will not do that. Build a JEA endpoint named HelpDesk that gives them exactly those three tasks, starting from the draft role file in C:\\JEA (it is not safe as written). Afterwards I want to know who did what, and I want it tested as a help desk user (for example CORP\\jsmith), not as you. Locked account to try it on: lchen.",
    access: { username: "Administrator", password: jeaServer.administratorPassword },
    requirements: [
      "A HelpDesk role capability file in a RoleCapabilities folder of a module under C:\\Program Files\\WindowsPowerShell\\Modules, allowing only Restart-Service (Spooler only), Unlock-ADAccount and Set-ADAccountPassword (Identity, NewPassword and Reset only)",
      "A session configuration file: RestrictedRemoteServer, virtual account, transcripts on, role mapped to CORP\\HelpDesk only",
      "The endpoint registered with the name HelpDesk",
      "All three tasks done in a HelpDesk session as a help desk user: spooler restarted, lchen unlocked, a password reset",
      "A blocked command in that session, and a transcript of it saved",
    ],
  },
  tasks: [
    {
      id: "role",
      title: "Write a safe role capability file",
      lessonSlug: "lesson-5",
      check: (state) => roleIsSafe(roleOf(state, "HelpDesk")),
    },
    {
      id: "config",
      title: "Create the session configuration file",
      lessonSlug: "lesson-5",
      check: (state) => configurationFiles(state).some((node) => configurationIsRight(parseSessionConfiguration(node.content ?? ""))),
    },
    {
      id: "register",
      title: "Register the HelpDesk endpoint",
      lessonSlug: "lesson-5",
      check: (state) => endpointOk(state),
    },
    {
      id: "works",
      title: "Do the three help desk tasks as a help desk user",
      lessonSlug: "lesson-5",
      check: (state) => {
        const lchen = state.jea?.accounts.find((item) => item.name === "lchen");
        const reset = state.jea?.accounts.some((item) => item.passwordResets > 0);
        return endpointOk(state) && ranAsHelpDesk(state, "restart-service") && ranAsHelpDesk(state, "unlock-adaccount") && ranAsHelpDesk(state, "set-adaccountpassword") && lchen?.locked === false && Boolean(reset);
      },
    },
    {
      id: "proof",
      title: "Show the endpoint blocks everything else and records the session",
      lessonSlug: "lesson-5",
      check: (state) =>
        endpointOk(state) &&
        roleIsSafe(roleOf(state, "HelpDesk")) &&
        (state.jea?.log ?? []).some((entry) => !entry.allowed && helpDeskUser(state, entry.user)) &&
        transcriptOk(state),
    },
  ],
};
