import { AWS_ACCOUNT_ID, AWS_MANAGED_ARNS, awsOf, decide, documentOf, userCan, userDocuments } from "../aws";
import { createContosoCloud } from "../data";
import type { AwsAccount, AwsPolicyDoc, CloudState } from "../types";
import type { CloudProject } from "./types";

const NOTES_FILE = "sign-in-procedure.txt";
const ROOT_KEY = "AKIAIOSFODNN7EXAMPLE";
const CONTRACTOR_ACCOUNT = "444455556666";
const DEVELOPERS = ["ana.silva", "ben.okoye"];

const MESSAGE = `From: Nina Haas, Security Analyst
Subject: Root login in use

The sign-in log shows the root user signing in most days, and a root
access key was created last year. Developers need to look at storage and
servers in the example account (${AWS_ACCOUNT_ID}) but must not change or
delete anything.

A contractor from Northwind (their AWS account is ${CONTRACTOR_ACCOUNT})
needs the same read-only view for a month. They must not get an IAM user
or an access key from us.

Please fix it today. Do not paste secrets anywhere.
`;

const FINDINGS = `Check                         Result
Root MFA enabled              No
Root access keys              1 active (${ROOT_KEY})
Root sign-ins last 30 days    22
IAM users                     ana.silva, ben.okoye (AdministratorAccess attached to each user)
Groups                        none
`;

const DRAFT = `{
  "Version": "2012-10-17",
  "Statement": [
    { "Effect": "Allow", "Action": "*", "Resource": "*" }
  ]
}
`;

/** The account Nina found: root without MFA and with a key, two developers holding admin rights directly. */
export function createRootAccountCloud(): CloudState {
  const aws: AwsAccount = {
    accountId: AWS_ACCOUNT_ID,
    rootMfa: false,
    rootKeys: [ROOT_KEY],
    rootSignIns: 22,
    users: DEVELOPERS.map((name) => ({ name, groups: [], attached: [AWS_MANAGED_ARNS.admin], created: "2025-02-11T09:00:00+00:00" })),
    groups: [],
    policies: [],
    roles: [],
  };
  return { ...createContosoCloud(), aws, files: { "nina-message.txt": MESSAGE, "account-findings.txt": FINDINGS, "draft-policy.json": DRAFT } };
}

function ran(state: CloudState, pattern: RegExp) {
  return state.history.some((entry) => entry.ok && pattern.test(entry.input.replace(/\s+/g, " ").trim()));
}

const READ_ONLY = /^(s3:(Get|List)|ec2:Describe)/i;

function readOnlyPolicyArn(account: AwsAccount) {
  return account.policies.find((policy) => policy.document.Statement.every((statement) => statement.Effect === "Allow" && statement.Action.every((action) => READ_ONLY.test(action)) && statement.Action.some((action) => /^s3:/i.test(action)) && statement.Action.some((action) => /^ec2:/i.test(action))))?.arn;
}

export const lockDownTheAwsRootAccount: CloudProject = {
  path: "cloud-administration",
  phase: "identity-and-access",
  module: "aws-iam-users-roles-and-policies",
  slug: "lock-down-the-aws-root-account",
  notesFile: NOTES_FILE,
  notesHint: "A short sign-in procedure: that root is for rare tasks only and has MFA, how developers get their access (group, MFA) and how the contractor gets in (role, temporary credentials), and who to ask when someone is locked out.",
  create: createRootAccountCloud,
  ticket: {
    id: "INC-3012",
    priority: "High",
    from: "Nina Haas, Security Analyst",
    title: "Lock Down the AWS Account",
    request:
      "Developers are using the root login on our AWS account. Nina's message is in nina-message.txt and the findings are in account-findings.txt. Secure root, move the developers onto a group with read-only access, give the Northwind contractor a role instead of a user, prove the access works as intended, and write the sign-in procedure. Use the terminal: aws iam, aws sts and root-console.",
    requirements: [
      "Check the account summary before you change anything",
      "Turn on MFA for root (a console-only step) and delete the root access key",
      "Put ana.silva and ben.okoye in a Developers group and take the administrator policy off the users",
      "Write a read-only policy for developers (S3 read and list, EC2 describe) and attach it to the group",
      "Create ContractorReadOnlyRole that only the Northwind account can assume, with read-only access, and assume it to check",
      "Prove with simulate-principal-policy that a developer can read but not delete",
      "Write the sign-in procedure without any secrets",
    ],
  },
  tasks: [
    {
      id: "summary",
      title: "Read the account summary before changing anything",
      lessonSlug: "lesson-1",
      check: (state) => ran(state, /^aws iam get-account-summary\b/),
    },
    {
      id: "mfa",
      title: "Turn on MFA for the root user",
      lessonSlug: "lesson-1",
      check: (state) => awsOf(state).rootMfa,
    },
    {
      id: "rootkey",
      title: "Delete the root access key",
      lessonSlug: "lesson-1",
      check: (state) => awsOf(state).rootKeys.length === 0,
    },
    {
      id: "group",
      title: "Put both developers in a Developers group and detach the admin policy from the users",
      lessonSlug: "lesson-1",
      check: (state) => {
        const account = awsOf(state);
        const group = account.groups.find((item) => item.name === "Developers");
        return Boolean(group) && DEVELOPERS.every((name) => {
          const user = account.users.find((item) => item.name === name);
          return Boolean(user && user.groups.includes("Developers") && user.attached.length === 0);
        });
      },
    },
    {
      id: "policy",
      title: "Create a read-only policy (S3 read and list, EC2 describe) and attach it to Developers",
      lessonSlug: "lesson-2",
      check: (state) => {
        const account = awsOf(state);
        const group = account.groups.find((item) => item.name === "Developers");
        const arn = readOnlyPolicyArn(account);
        return Boolean(group && arn && group.attached.includes(arn) && group.attached.length === 1);
      },
    },
    {
      id: "role",
      title: "Create ContractorReadOnlyRole, trusting only the Northwind account, with read-only access",
      lessonSlug: "lesson-3",
      check: (state) => {
        const role = awsOf(state).roles.find((item) => item.name === "ContractorReadOnlyRole");
        if (!role) return false;
        const principals = role.trust.Statement.flatMap((statement) => (statement.Effect === "Allow" ? (statement.Principal ?? []) : []));
        const trustOk = principals.length > 0 && principals.every((principal) => principal.includes(CONTRACTOR_ACCOUNT)) && role.trust.Statement.every((statement) => statement.Action.every((action) => /^sts:AssumeRole$/i.test(action)));
        const account = awsOf(state);
        const docs = role.attached.map((arn) => documentOf(account, arn));
        const accessOk = docs.length > 0 && docs.every((item) => item !== null) && decide(docs as AwsPolicyDoc[], "s3:DeleteObject", "*") !== "allowed" && decide(docs as AwsPolicyDoc[], "s3:GetObject", "*") === "allowed";
        return trustOk && accessOk;
      },
    },
    {
      id: "assume",
      title: "Assume the contractor role and confirm who you are with sts",
      lessonSlug: "lesson-3",
      check: (state) => ran(state, /^aws sts assume-role\b.*ContractorReadOnlyRole/) && ran(state, /^aws sts get-caller-identity\b/),
    },
    {
      id: "test",
      title: "Prove a developer can read S3 but cannot delete, using simulate-principal-policy",
      lessonSlug: "lesson-4",
      check: (state) => {
        const account = awsOf(state);
        const docs = userDocuments(account, "ana.silva");
        const effective = userCan(state, "ana.silva", "s3:GetObject") && decide(docs, "s3:DeleteObject", "*") !== "allowed" && decide(docs, "ec2:TerminateInstances", "*") !== "allowed";
        return effective && ran(state, /^aws iam simulate-principal-policy\b/);
      },
    },
    {
      id: "procedure",
      title: "Write the sign-in procedure",
      lessonSlug: "lesson-5",
      check: (state) => {
        const text = state.files[NOTES_FILE] ?? "";
        const lines = text.split("\n").map((line) => line.trim()).filter(Boolean);
        const root = lines.some((line) => /root/i.test(line) && /(mfa|rare|only|not for|never|emergency)/i.test(line));
        const devs = lines.some((line) => /(developer|group)/i.test(line) && /(mfa|read-?only|group)/i.test(line));
        const contractor = lines.some((line) => /(contractor|northwind|role)/i.test(line) && /(role|temporary|assume|expire)/i.test(line));
        const secret = /AKIA[A-Z0-9]{8,}|secret[_ ]?access[_ ]?key\s*[:=]/i.test(text);
        return root && devs && contractor && !secret;
      },
    },
  ],
};
