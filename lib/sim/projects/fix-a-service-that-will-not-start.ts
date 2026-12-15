import { ledgerServer, LEDGER_ACCOUNT, LEDGER_ACCOUNT_PASSWORD } from "../machines/ledger-server";
import { findService, sameAccount } from "../services";
import type { MachineState } from "../types";
import type { SimProject } from "./types";

function ledgerSync(state: MachineState) {
  return findService(state, "LedgerSync");
}

export const fixAServiceThatWillNotStart: SimProject = {
  path: "windows-administration",
  phase: "windows-foundations",
  module: "windows-services",
  slug: "fix-a-service-that-will-not-start",
  machine: ledgerServer,
  ticket: {
    id: "INC-2010",
    priority: "High",
    from: "Omar Haddad, Finance Lead",
    title: "LedgerSync dies after every reboot",
    request: "The LedgerSync service stops working after every reboot and someone has to start it by hand. Make it start reliably.",
    access: { username: "Administrator", password: ledgerServer.administratorPassword },
    requirements: [
      "Find why LedgerSync fails at boot",
      "Start type: Automatic",
      `Run as .\\${LEDGER_ACCOUNT} (password ${LEDGER_ACCOUNT_PASSWORD})`,
      "LedgerSync must depend on the Ledger Database service (LedgerDB)",
      "Recovery: restart the service on the first and second failure",
      "Restart the server and confirm LedgerSync is running",
    ],
  },
  tasks: [
    {
      id: "startup",
      title: "Set the right startup type",
      lessonSlug: "lesson-3",
      check: (state) => ledgerSync(state)?.startup === "Automatic",
    },
    {
      id: "account",
      title: "Fix the service account",
      lessonSlug: "lesson-4",
      check: (state) => {
        const service = ledgerSync(state);
        return Boolean(service?.account && sameAccount(state, service.account, `.\\${LEDGER_ACCOUNT}`) && service.passwordOk === true);
      },
    },
    {
      id: "dependency",
      title: "Resolve the dependency",
      lessonSlug: "lesson-5",
      check: (state) => {
        const database = findService(state, "LedgerDB");
        return Boolean(ledgerSync(state)?.dependsOn?.some((name) => name.toLowerCase() === "ledgerdb") && database && database.startup !== "Disabled");
      },
    },
    {
      id: "recovery",
      title: "Configure recovery options",
      lessonSlug: "lesson-6",
      check: (state) => {
        const actions = ledgerSync(state)?.recovery?.actions ?? [];
        return actions.length >= 2 && actions[0].kind === "restart" && actions[1].kind === "restart";
      },
    },
    {
      id: "boot",
      title: "Verify after a restart",
      lessonSlug: "lesson-2",
      check: (state) => {
        const service = ledgerSync(state);
        return Boolean(service && service.status === "Running" && service.bootStarted === true);
      },
    },
  ],
};
