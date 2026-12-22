/** Machine state of the Cloud Administration simulator. Plain and serializable. */
export const CLOUD_STATE_VERSION = 1;

export type CloudSubscription = { id: string; name: string; tenantId: string; state: "Enabled" };
export type CloudResourceGroup = { name: string; location: string; subscriptionId: string; tags: Record<string, string> | null };
export type CloudResource = {
  name: string;
  /** Resource provider type, for example Microsoft.Compute/virtualMachines. */
  type: string;
  location: string;
  resourceGroup: string;
  subscriptionId: string;
  tags: Record<string, string> | null;
};

export type LockLevel = "CanNotDelete" | "ReadOnly";
/** A management lock on a resource group (the scope the lessons use). */
export type CloudLock = { name: string; level: LockLevel; resourceGroup: string; subscriptionId: string; notes: string };

export type Subnet = { name: string; prefix: string; nsg: string | null };
export type Peering = { name: string; remoteVnet: string; state: "Initiated" | "Connected" };
/** A virtual network. It also has an entry in `resources`, so inventory commands list it. */
export type CloudVnet = { name: string; resourceGroup: string; subscriptionId: string; location: string; addressSpace: string[]; subnets: Subnet[]; peerings: Peering[] };

export type NsgRule = {
  name: string;
  priority: number;
  direction: "Inbound" | "Outbound";
  access: "Allow" | "Deny";
  protocol: "Tcp" | "Udp" | "Icmp" | "*";
  source: string;
  destinationPort: string;
  destination: string;
};
export type CloudNsg = { name: string; resourceGroup: string; subscriptionId: string; location: string; rules: NsgRule[] };

export type PowerState = "running" | "stopped" | "deallocated";
export type CloudVm = {
  name: string;
  resourceGroup: string;
  subscriptionId: string;
  location: string;
  size: string;
  os: "Linux" | "Windows";
  adminUser: string;
  vnet: string | null;
  subnet: string | null;
  powerState: PowerState;
  /** Addresses shown by `az vm show -d`. Absent on VMs made before addresses were modelled. */
  publicIp?: string | null;
  privateIp?: string;
  /** Availability zone ("1", "2" or "3"). Absent for a VM that is not pinned to a zone. */
  zone?: string;
};

export type StorageContainer = { name: string; publicAccess: "none" | "blob" };
export type CloudStorage = {
  name: string;
  resourceGroup: string;
  subscriptionId: string;
  location: string;
  sku: string;
  accessTier: "Hot" | "Cool";
  containers: StorageContainer[];
};

export type RoleAssignment = { id: string; principal: string; role: string; scope: string };
export type PolicyAssignment = { name: string; definition: "allowed-locations" | "require-tag"; scope: string; effect: "Deny" | "Audit"; parameter: string };
export type MetricAlert = {
  name: string;
  resourceGroup: string;
  subscriptionId: string;
  target: string;
  metric: string;
  operator: "GreaterThan" | "LessThan";
  threshold: number;
  severity: number;
  enabled: boolean;
};
export type ActivityEvent = { seq: number; subscriptionId: string; caller: string; operation: string; resourceId: string; status: "Succeeded" | "Failed" };

/** One person in the Entra ID directory. A guest has userType "Guest". */
export type DirUser = {
  id: string;
  displayName: string;
  upn: string;
  mailNickname: string;
  mail: string;
  userType: "Member" | "Guest";
  department: string;
  /** Two-letter country code. A license cannot be assigned until it is set. */
  usageLocation: string;
  accountEnabled: boolean;
  forceChange: boolean;
  created: string;
};
export type DirGroup = {
  id: string;
  displayName: string;
  mailNickname: string;
  kind: "Security" | "Microsoft 365";
  membership: "Assigned" | "Dynamic";
  /** User object IDs. */
  owners: string[];
  members: string[];
  /** License plans assigned to the group (group-based licensing). */
  licenses: string[];
};
export type DirSku = { name: string; seats: number };
export type DirDomain = { name: string; verified: boolean; isDefault: boolean };
export type AuthMethod = "microsoftAuthenticator" | "fido2" | "phone" | "temporaryAccessPass";
export type CaState = "enabled" | "disabled" | "enabledForReportingButNotEnforced";
/** A Conditional Access policy. `includeRoles` is used when `includeAll` is false. */
export type CaPolicy = {
  id: string;
  displayName: string;
  state: CaState;
  includeAll: boolean;
  includeRoles: string[];
  /** User object IDs the policy does not apply to. */
  excludeUsers: string[];
  /** "legacy" targets only legacy authentication clients (IMAP, SMTP and so on). */
  clientApps: "all" | "legacy";
  grant: "mfa" | "phishingResistant" | "block";
  /** True once the policy has been in report-only mode. */
  wasReportOnly: boolean;
};
/** One sign-in in the log. `proof` is what the person actually did at that sign-in. */
export type DirSignIn = { id: string; time: string; upn: string; app: string; clientApp: string; legacy: boolean; interactive: boolean; proof: "password" | "mfa" | "phishingResistant" };

/** Activation rules for one directory role in Privileged Identity Management. */
export type PimSettings = { maxHours: number; justification: boolean; ticket: boolean; mfa: boolean; approval: boolean; /** User object IDs. */ approvers: string[] };
/** One request to activate an eligible role. */
export type PimActivation = { id: string; userId: string; role: string; justification: string; ticket: string; hours: number; status: "pendingApproval" | "active"; approvedBy: string };
export type AccessReview = { id: string; name: string; role: string; reviewers: string[]; recurrence: "weekly" | "monthly" | "quarterly" | "annual"; autoApply: boolean; noResponse: "remove" | "keep" };
/** Privileged Identity Management: eligible assignments (by user ID), role settings, activations and access reviews. Permanent active roles stay in `Directory.roles`. */
export type PimState = { eligible: Record<string, string[]>; settings: Record<string, PimSettings>; activations: PimActivation[]; reviews: AccessReview[] };

/** The Entra ID tenant: users, groups, license plans and domains. Absent in projects that do not use it. */
export type Directory = {
  seq: number;
  tenantName: string;
  users: DirUser[];
  groups: DirGroup[];
  skus: DirSku[];
  domains: DirDomain[];
  /** The Microsoft Graph PowerShell session. */
  graph: { connected: boolean; scopes: string[] };
  /** Directory roles held by each user (by object ID). Only in projects about Conditional Access. */
  roles?: Record<string, string[]>;
  /** Registered sign-in methods by user object ID. A password is always there. */
  methods?: Record<string, AuthMethod[]>;
  caPolicies?: CaPolicy[];
  signIns?: DirSignIn[];
  pim?: PimState;
};

/** One statement of an IAM policy document. */
export type AwsStatement = { Effect: "Allow" | "Deny"; Action: string[]; Resource: string[]; Principal?: string[] };
export type AwsPolicyDoc = { Version: string; Statement: AwsStatement[] };
export type AwsUser = { name: string; groups: string[]; attached: string[]; created: string };
export type AwsGroup = { name: string; attached: string[] };
export type AwsCustomPolicy = { name: string; arn: string; document: AwsPolicyDoc };
export type AwsRole = { name: string; arn: string; trust: AwsPolicyDoc; attached: string[] };
/** An AWS account for the IAM projects: root user, IAM users, groups, customer managed policies and roles. */
export type AwsAccount = {
  accountId: string;
  rootMfa: boolean;
  /** Access key IDs that belong to the root user. */
  rootKeys: string[];
  rootSignIns: number;
  users: AwsUser[];
  groups: AwsGroup[];
  policies: AwsCustomPolicy[];
  roles: AwsRole[];
};

/** A system-assigned managed identity switched on for a virtual machine. */
export type VmIdentity = { vm: string; resourceGroup: string; subscriptionId: string; principalId: string };
export type KeyVault = { name: string; resourceGroup: string; subscriptionId: string; location: string; secrets: Record<string, string> };
/** Workload sign-in projects: managed identities, key vaults and a service account with a password. */
export type WorkloadState = {
  identities: VmIdentity[];
  vaults: KeyVault[];
  /** The service account whose password was exposed. `exposed` is the value that leaked. */
  account: { upn: string; password: string; exposed: string };
  /** The last time the learner ran a script on the server. */
  lastRun: { script: string; signIn: "identity" | "password" | "none"; ok: boolean } | null;
};

/** One person in the on-premises Active Directory. `dn` holds the OU the user sits in. */
export type AdUser = { sam: string; name: string; upn: string; dn: string; department: string; enabled: boolean; groups: string[] };
/** The cloud copy of a synced user. `immutableId` is the source anchor and never changes. */
export type CloudCopy = { upn: string; displayName: string; immutableId: string; department: string; groups: string[]; lastSync: string; deleted: boolean };
export type SyncRun = { policy: "Delta" | "Initial"; source: "manual" | "scheduled"; time: string; exported: boolean };
/** Hybrid identity projects: an on-premises directory, a sync server and the cloud copies it feeds. */
export type HybridState = {
  adUsers: AdUser[];
  /** Group names that exist on-premises and in the cloud. */
  groups: string[];
  /** OUs (distinguished names) the sync server sends to the cloud. */
  scope: string[];
  scheduler: { enabled: boolean; staging: boolean; intervalMinutes: number; lastSync: number; nextSync: number };
  /** Minutes since midnight UTC on the day of the ticket. */
  now: number;
  cloud: CloudCopy[];
  runs: SyncRun[];
  /** True once a sync deleted a cloud account that the learner had not meant to lose. */
  everDeleted: boolean;
  graph: { connected: boolean; scopes: string[] };
  /** Set when the learner looked at the cloud account after the sync brought the fix. */
  confirmed: { department: boolean; groups: boolean };
};

export type ShellKind = "bash" | "powershell";

export type HistoryEntry = { shell: ShellKind; input: string; output: string; ok: boolean };

/** A successful command that produced the resource inventory (a table, TSV or CSV). */
export type ExportRecord = {
  via: "az" | "powershell" | "portal";
  /** The command line the learner typed, or "Export to CSV" for the portal. */
  command: string;
  format: "table" | "tsv" | "csv" | "json" | "other";
  /** Normalised column names (name, type, location, resourcegroup, ...). Empty when the file is unusable. */
  columns: string[];
  subscriptionId: string;
  /** Number of resource rows in the result. */
  rows: number;
  /** True when the result was limited by a resource group or other filter. */
  filtered: boolean;
};

export type Session = { signedIn: boolean; subscriptionId: string };

export type CloudState = {
  version: number;
  subscriptions: CloudSubscription[];
  resourceGroups: CloudResourceGroup[];
  resources: CloudResource[];
  /** Locks on resource groups. Saved states from before locks existed have none. */
  locks: CloudLock[];
  /** Networking, compute, storage, access, policy and monitoring state. Saved states from before these existed have none. */
  vnets: CloudVnet[];
  nsgs: CloudNsg[];
  vms: CloudVm[];
  storage: CloudStorage[];
  roleAssignments: RoleAssignment[];
  policies: PolicyAssignment[];
  alerts: MetricAlert[];
  activity: ActivityEvent[];
  cli: Session;
  powershell: Session;
  /** The Entra ID directory. Saved states from before it existed, and projects that do not use it, have none. */
  directory?: Directory;
  /** The AWS account. Absent in projects that do not use it. */
  aws?: AwsAccount;
  /** Managed identities, key vaults and a service account. Absent in projects that do not use them. */
  workload?: WorkloadState;
  /** An on-premises directory, a sync server and the cloud copies. Absent in projects that do not use them. */
  hybrid?: HybridState;
  /** Files the learner can see in the terminal and the notes app, keyed by file name. */
  files: Record<string, string>;
  history: HistoryEntry[];
  exports: ExportRecord[];
  notifications: string[];
};

export type CloudAction =
  | { type: "shell.run"; shell: ShellKind; line: string }
  | { type: "file.save"; name: string; content: string }
  | { type: "portal.export" }
  | { type: "notifications.clear" }
  /** A portal form submit: runs the same operation the matching `az` command runs. */
  | { type: "portal.op"; op: string; params: Record<string, string> };
