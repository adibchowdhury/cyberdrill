"use client";

import type { ReactNode } from "react";
import type { AwsAccount } from "@/lib/sims/cloud/types";
import { td, th } from "./cloud-services";

function Table({ label, head, children }: { label: string; head: string[]; children: ReactNode }) {
  return (
    <div className="mt-2 overflow-x-auto">
      <table aria-label={label} className="w-full min-w-[30rem] border-collapse bg-white">
        <thead>
          <tr>
            {head.map((item) => (
              <th key={item} className={th}>
                {item}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

const short = (arn: string) => arn.split("/").pop() ?? arn;
const empty = "None";

/** A read-only look at the AWS account's IAM. Changes are made with the aws command in the terminal. */
export function AwsView({ account }: { account: AwsAccount }) {
  return (
    <section aria-labelledby="aws-title">
      <h2 id="aws-title" className="text-xl font-semibold">
        AWS IAM dashboard (account {account.accountId})
      </h2>
      <p className="mt-1 text-sm text-[#605e5c]">Read-only view of the same account the aws command changes. Use the terminal below to make changes.</p>
      <h3 className="mt-4 text-sm font-semibold">Security recommendations</h3>
      <ul className="mt-1 list-disc pl-5 text-sm">
        <li>{account.rootMfa ? "Root user MFA is enabled." : "Add MFA for the root user."}</li>
        <li>{account.rootKeys.length ? `Root user has ${account.rootKeys.length} active access key. Delete it.` : "Root user has no access keys."}</li>
        <li>Root sign-ins in the last 30 days: {account.rootSignIns}</li>
      </ul>
      <h3 className="mt-4 text-sm font-semibold">Users</h3>
      <Table label="IAM users" head={["User name", "Groups", "Policies attached directly"]}>
        {account.users.map((user) => (
          <tr key={user.name}>
            <td className={td}>{user.name}</td>
            <td className={td}>{user.groups.join(", ") || empty}</td>
            <td className={td}>{user.attached.map(short).join(", ") || empty}</td>
          </tr>
        ))}
      </Table>
      <h3 className="mt-4 text-sm font-semibold">User groups</h3>
      <Table label="IAM groups" head={["Group name", "Users", "Policies"]}>
        {account.groups.map((group) => (
          <tr key={group.name}>
            <td className={td}>{group.name}</td>
            <td className={td}>{account.users.filter((user) => user.groups.includes(group.name)).length}</td>
            <td className={td}>{group.attached.map(short).join(", ") || empty}</td>
          </tr>
        ))}
      </Table>
      <h3 className="mt-4 text-sm font-semibold">Roles</h3>
      <Table label="IAM roles" head={["Role name", "Trusted entities", "Policies"]}>
        {account.roles.map((role) => (
          <tr key={role.name}>
            <td className={td}>{role.name}</td>
            <td className={td}>{role.trust.Statement.flatMap((statement) => statement.Principal ?? []).join(", ")}</td>
            <td className={td}>{role.attached.map(short).join(", ") || empty}</td>
          </tr>
        ))}
      </Table>
      <h3 className="mt-4 text-sm font-semibold">Customer managed policies</h3>
      <Table label="IAM policies" head={["Policy name", "Allowed actions"]}>
        {account.policies.map((policy) => (
          <tr key={policy.name}>
            <td className={td}>{policy.name}</td>
            <td className={td}>{policy.document.Statement.filter((statement) => statement.Effect === "Allow").flatMap((statement) => statement.Action).join(", ")}</td>
          </tr>
        ))}
      </Table>
    </section>
  );
}
