import { DOMAIN, defaultExchange } from "../exchange";
import { lookup } from "../fs";
import type { MachineState } from "../types";
import { child } from "./file-server";
import { createWindowsServer2025, windowsServer2025 } from "./windows-server-2025";

const NOTES = `FINANCE EMAIL NOTES (Omar Haddad, Finance Lead)
Suppliers say they emailed invoices to accounts@${DOMAIN} on Tuesday and nobody in Finance has seen them.
Jamie Lee left in October and still sees the accounts mailbox when he signs in as a contractor.
Finance staff can read accounts@ but several cannot reply from the accounts address. The finance-team security group holds the finance staff.
Mail already moved somewhere else needs to be put back where Finance can see it.
Use the Exchange Online PowerShell module: Connect-ExchangeOnline -UserPrincipalName admin@${DOMAIN}
Stand-ins for what Outlook and the admin center do (not Microsoft cmdlets): Send-TestMessage, Get-MailboxMessage, Restore-RedirectedMessage.
`;

// HQ-ADM01: an admin workstation with the Exchange Online PowerShell module installed and no session yet.
export function createExchangeAdminPc(): MachineState {
  const state = createWindowsServer2025();
  state.hostname = "HQ-ADM01";
  state.env.COMPUTERNAME = "HQ-ADM01";
  state.exchange = defaultExchange();
  const root = lookup(state.fs, "C:\\").node!;
  const folder = lookup(state.fs, "C:\\Notes").node ?? child(state, root, "C:\\Notes", "directory");
  child(state, folder, "C:\\Notes\\finance-email-notes.txt", "file", { content: NOTES });
  return state;
}

export const exchangeAdminPc = {
  id: "exchange-admin-pc",
  wallpaper: windowsServer2025.wallpaper,
  administratorPassword: windowsServer2025.administratorPassword,
  create: createExchangeAdminPc,
};
