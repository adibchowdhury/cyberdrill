export const STATE_VERSION = 2;
export const MACHINE_ID = "windows-server-2025";
export const OS_BUILD = "10.0.26100.1742";
export const MAX_PATH = 260;

export type FileAttributes = {
  readOnly: boolean;
  hidden: boolean;
  system: boolean;
  archive: boolean;
  compressed?: boolean;
};

export type Right =
  | "FullControl"
  | "Modify"
  | "ReadAndExecute"
  | "ListDirectory"
  | "Read"
  | "Write"
  | "Delete"
  | "ReadPermissions"
  | "ChangePermissions"
  | "TakeOwnership"
  | "Execute";

export type Ace = {
  principal: string;
  access: "Allow" | "Deny";
  rights: Right[];
  thisFolder: boolean;
  subfolders: boolean;
  files: boolean;
  inheritOnly: boolean;
  inherited: boolean;
};

export type NodeType = "file" | "directory" | "junction";

export type FsNode = {
  id: string;
  name: string;
  type: NodeType;
  parentId: string | null;
  size: number;
  content: string | null;
  created: string;
  modified: string;
  accessed: string;
  attributes: FileAttributes;
  owner: string;
  group: string;
  acl: Ace[];
  inherit: boolean;
  target?: string;
  lockedBy?: string | null;
};

export type Volume = {
  letter: string;
  fileSystem: "NTFS";
  label: string;
  total: number;
  used: number;
  rootId: string;
};

export type PrincipalKind = "user" | "group" | "wellknown";

export type Principal = {
  name: string;
  kind: PrincipalKind;
  members: string[];
};

export type RecycleEntry = {
  nodeId: string;
  originalPath: string;
  deleted: string;
};

export type FileSystem = {
  nodes: Record<string, FsNode>;
  index: Record<string, string>;
  volumes: Volume[];
  principals: Principal[];
  recycle: RecycleEntry[];
  nextId: number;
};

export type FsFailureCode =
  | "not-found"
  | "denied"
  | "invalid-name"
  | "exists"
  | "not-empty"
  | "readonly"
  | "hidden"
  | "in-use"
  | "disk-full"
  | "network"
  | "too-long"
  | "not-directory"
  | "directory";

export type FsFailure = {
  code: FsFailureCode;
  path: string;
};

export type FsChannel = "shell" | "explorer";

export type AdapterLease = {
  ipv4: string;
  prefix: number;
  gateway: string;
  dns: string[];
};

export type Adapter = {
  alias: string;
  ifIndex: number;
  description: string;
  mac: string;
  dhcp: boolean;
  ipv4: string;
  prefix: number;
  gateway: string;
  dns: string[];
  dnsFromDhcp: boolean;
  suffix: string;
  lease: AdapterLease;
  // The IPv6 binding (ms_tcpip6). Missing means enabled, as on a fresh install.
  ipv6?: boolean;
  // True after Disable-NetAdapter.
  disabled?: boolean;
};

export type Feature = {
  name: string;
  displayName: string;
  installed: boolean;
  depth: number;
};

export type ServiceStatus = "Running" | "Stopped";
export type StartupType = "Automatic" | "Manual" | "Disabled";

export type RecoveryActionKind = "none" | "restart" | "reboot" | "run";

export type RecoveryAction = { kind: RecoveryActionKind; delayMs: number };

export type ServiceRecovery = {
  resetSeconds: number;
  actions: RecoveryAction[];
};

// Optional fields describe services a project cares about. A service without them behaves as a
// built-in service: runs as LocalSystem, depends on nothing and starts without trouble.
export type Service = {
  name: string;
  displayName: string;
  status: ServiceStatus;
  startup: StartupType;
  binaryPath?: string;
  account?: string;
  passwordOk?: boolean;
  dependsOn?: string[];
  recovery?: ServiceRecovery;
  // Services that must already be running when this service's own code starts, or it exits with 1067.
  needsRunning?: string[];
  exitCode?: number;
  // True when the last start was done by the system at boot rather than by hand.
  bootStarted?: boolean;
};

export type Process = {
  pid: number;
  name: string;
  session: number;
  user: string;
  handles: number;
  npm: number;
  pm: number;
  ws: number;
  cpuSeconds: number;
  cpuPercent: number;
  diskMBps: number;
  services: string[];
  protected?: boolean;
  forceOnly?: boolean;
};

export type FirewallGroup = {
  displayGroup: string;
  enabled: boolean;
  // Who the rules in the group accept connections from. Missing means Any.
  remoteAddress?: string;
};

export type NotepadPayload = {
  app: "notepad";
  path: string | null;
  name: string;
  content: string;
  saved: string;
};

export type ExplorerPayload = {
  app: "explorer";
  path: string;
  history: string[];
  index: number;
  sortKey: "name" | "modified" | "type" | "size";
  sortAsc: boolean;
  showHidden: boolean;
  showSystem: boolean;
};

export type TerminalPayload = {
  app: "powershell" | "cmd";
  cwd: string;
};

export type ComingSoonPayload = {
  app: "coming-soon";
  label: string;
};

export type RecyclePayload = {
  app: "recycle";
};

export type ServerManagerPayload = {
  app: "server-manager";
  page: "dashboard" | "local" | "servers" | "files";
};

export type TaskManagerPayload = { app: "task-manager"; sort: "name" | "cpu" | "memory" | "disk"; selected: number | null };

export type RolesPayload = { app: "roles" };

export type NetworkPayload = { app: "network" };

export type AdapterPayload = {
  app: "adapter";
  view: "status" | "details" | "properties" | "ipv4";
  alias: string;
};

export type SystemPayload = {
  app: "system";
  tab: "computer" | "hardware" | "advanced" | "remote";
};

export type RegistryPayload = { app: "registry"; selected: string };

export type WindowsSecurityPayload = { app: "windows-security" };

export type SettingsPayload = { app: "settings"; page: string };

export type ControlPayload = { app: "control"; page: string };

export type MmcPayload = { app: "mmc"; snapins: string[]; path: string | null; saved: string };

export type WindowPayload =
  | NotepadPayload
  | ExplorerPayload
  | TerminalPayload
  | ComingSoonPayload
  | RecyclePayload
  | ServerManagerPayload
  | RolesPayload
  | TaskManagerPayload
  | NetworkPayload
  | AdapterPayload
  | SystemPayload
  | SettingsPayload
  | RegistryPayload
  | WindowsSecurityPayload
  | FirmwarePayload
  | ControlPayload
  | MmcPayload;

export type ConsoleLaunch =
  | { kind: "network" }
  | { kind: "system"; tab?: "computer" | "hardware" | "advanced" | "remote" }
  | { kind: "mmc"; snapins?: string[] }
  | { kind: "control" }
  | { kind: "server-manager" }
  | { kind: "powershell" }
  | { kind: "cmd" }
  | { kind: "notepad" }
  | { kind: "registry" }
  | { kind: "windows-security" }
  | { kind: "task-manager" }
  | { kind: "explorer" }
  | { kind: "settings"; page: string };

export type SimWindow = {
  id: string;
  title: string;
  x: number;
  y: number;
  width: number;
  height: number;
  z: number;
  minimized: boolean;
  maximized: boolean;
  payload: WindowPayload;
};

export type TicketPlacement = {
  x: number | null;
  y: number | null;
  collapsed: boolean;
  hidden: boolean;
  /** Set once the learner shows or hides the ticket column. Without it, `hidden` is from the old floating ticket. */
  docked?: boolean;
  completedAt: string | null;
};

export type WorkspaceState = {
  ticket: TicketPlacement;
};

export function defaultWorkspace(): WorkspaceState {
  return { ticket: { x: null, y: null, collapsed: false, hidden: false, completedAt: null } };
}

export type LocalUser = {
  name: string;
  rid: number;
  fullName: string;
  description: string;
  enabled: boolean;
  passwordLength: number;
};

export type LocalGroup = {
  name: string;
  description: string;
  members: string[];
};

export type LocalAccounts = {
  users: LocalUser[];
  groups: LocalGroup[];
  minPasswordLength: number;
};

export type HotFix = {
  id: string;
  description: string;
  installedBy: string;
  installedOn: string;
};

export type PsScalar = string | number | boolean | null;
export type PsObject = Record<string, PsScalar>;

export type PsVariable = {
  type: string;
  items: PsObject[] | PsScalar[];
};
export type DiskPartition = { number: number; letter?: string; size: number; formatted: boolean };

export type SimDisk = {
  number: number;
  friendlyName: string;
  size: number;
  online: boolean;
  readOnly: boolean;
  style: "RAW" | "GPT" | "MBR";
  boot: boolean;
  partitions: DiskPartition[];
  // Physical disks that were added to a storage pool; they leave Get-Disk and Disk Management.
  pool?: string;
  // Virtual disks made by a storage space.
  virtualOf?: string;
  // Disks that arrive over iSCSI report this bus type; every other disk reports SAS.
  bus?: "iSCSI";
  // A disk the machine cannot see right now (an iSCSI LUN with every path down); it keeps its partitions.
  hidden?: boolean;
};

export type StoragePool = { name: string; diskNumbers: number[] };

export type VirtualDisk = { name: string; pool: string; resiliency: "Simple" | "Mirror" | "Parity"; size: number; diskNumber: number };

export type StorageState = { disks: SimDisk[]; pools: StoragePool[]; virtualDisks: VirtualDisk[] };
export type SetupPartition = { type: "recovery" | "efi" | "msr" | "primary"; sizeMb: number; formatted: boolean; windows: boolean };

// A PC whose disk is blank: the learner boots Windows Setup, partitions the disk and finishes first-run setup.
export type SetupState = {
  stage: "boot" | "blocked" | "language" | "install-type" | "disk" | "oobe" | "done";
  bootMode: "UEFI" | "Legacy" | null;
  notice: string;
  language: string;
  edition: string | null;
  installType: "custom" | null;
  partitions: SetupPartition[];
  target: number | null;
  region: string | null;
  keyboard: string | null;
  timeZone: string | null;
  accountName: string | null;
  password: string | null;
  done: boolean;
};

export type BootDevice = "disk" | "usb" | "network";

export type FleetPc = {
  id: string;
  user: string;
  cpu: string;
  cpuSupported: boolean;
  cores: number;
  ramGb: number;
  storageGb: number;
  firmwareMode: "UEFI" | "Legacy";
  tpm: "none" | "1.2" | "2.0";
  tpmEnabled: boolean;
  secureBootCapable: boolean;
  secureBoot: boolean;
  bootOrder: BootDevice[];
  inspected: boolean;
};

export type FleetSettings = Pick<FleetPc, "firmwareMode" | "tpmEnabled" | "secureBoot" | "bootOrder">;

export type TaskLogon = "Interactive" | "Password" | "ServiceAccount";

export type ScheduledTask = {
  // Folder with leading and trailing backslash, for example "\\Harborline\\"; the root folder is "\\".
  path: string;
  name: string;
  description: string;
  execute: string;
  arguments: string;
  trigger: { kind: "Daily" | "Weekly" | "Once" | "AtStartup"; time: string; interval: number; days: string[] } | null;
  user: string;
  logon: TaskLogon;
  runLevel: "Highest" | "Limited";
  lastRun: string | null;
  // 267011 (0x41303) means the task has not run yet.
  lastResult: number;
};

export type TaskEvent = { time: string; id: number; task: string; title: string; message: string; result?: number };

export type InstalledProgram = {
  name: string;
  version: string;
  publisher: string;
  // The MSI product code, for programs installed from an MSI package.
  code: string | null;
  provider: "msi" | "Programs";
  wingetId: string | null;
  // True when the installer ran with its wizard instead of silently.
  interactive: boolean;
};

export type RemotePc = { name: string; programs: InstalledProgram[]; staged: string[] };

export type SoftwareState = {
  // Programs installed on this machine.
  programs: InstalledProgram[];
  // Other PCs reachable with PowerShell remoting.
  pcs: RemotePc[];
  // The PC a remote script block is running on, or null on this machine.
  remote: string | null;
  // PCs where the learner has listed the installed software since the last install or removal there.
  verified: string[];
};

export type DriverPackage = {
  // The name the driver store gave it when it was added: oem17.inf.
  published: string;
  original: string;
  provider: string;
  className: string;
  classGuid: string;
  version: string;
  // yyyy-mm-dd
  date: string;
  signed: boolean;
  signer: string;
  // True for a driver that loads but cannot start its device (Device Manager Code 10).
  faulty: boolean;
};

export type DriverDevice = {
  instanceId: string;
  name: string;
  className: string;
  manufacturer: string;
  // The published name of the driver package the device uses, or null when it has none.
  driver: string | null;
};

export type DriverState = {
  packages: DriverPackage[];
  devices: DriverDevice[];
  // What the learner has looked at, for the ticket panel.
  looked: { devices: boolean; versions: boolean; store: boolean };
  // The learner checked the signing of the working driver, after it was restored.
  signingChecked: boolean;
};

export type FirmwarePayload = { app: "firmware"; pc: string | null; tab: "main" | "boot" | "security" };

export type SmbRight = "Full" | "Change" | "Read";

export type SmbShare = {
  name: string;
  path: string;
  description: string;
  access: Array<{ account: string; right: SmbRight }>;
  // Access-based enumeration: hide the items a user cannot read. Unrestricted when absent.
  enumeration?: "Unrestricted" | "AccessBased";
};

export type PrinterEntry = {
  name: string;
  driver: string;
  port: string;
  shared: boolean;
  shareName: string;
  location: string;
  // A connection to a printer shared by another computer, such as \\HQ-FS01\MKT-PRN01.
  connection: boolean;
  // The printer's security descriptor in SDDL form. Printers without one have the Windows default (Everyone can print).
  sddl?: string;
};

// Shared folders, mapped drives and printers on a file and print server.
export type SharingState = {
  shares: SmbShare[];
  mappings: Array<{ letter: string; remote: string; persistent: boolean }>;
  printers: PrinterEntry[];
  drivers: string[];
  ports: Array<{ name: string; host: string }>;
};

// Active Directory on the first domain controller, and the other machines the learner manages from it.
export type DirectoryClient = {
  name: string;
  address: string;
  dns: string[];
  // The workgroup the machine sits in until it joins.
  workgroup: string;
  // The computer account exists in the domain.
  joined: boolean;
  // Joined, but the machine has not restarted yet, so it is not a member in practice.
  restartPending: boolean;
};

// What is inside the domain once it exists: organizational units, accounts, groups and delegations.
export type AdUser = {
  sam: string;
  name: string;
  given: string;
  surname: string;
  // The container it lives in, as a distinguished name.
  parent: string;
  enabled: boolean;
  department: string;
  title: string;
  description: string;
  upn: string;
  // Names of the groups it belongs to (the implicit primary group Domain Users is not listed).
  memberOf: string[];
  mustChangePassword: boolean;
  rid: number;
};

export type AdGroup = { name: string; parent: string; scope: string; category: string; rid: number };

export type AdAce = {
  principal: string;
  // dsacls permission codes, such as CA (control access) or GA (generic all).
  permissions: string[];
  // The extended right or property named after the permission, such as Reset Password.
  objectType: string;
  // The kind of child object the entry applies to, such as user.
  inheritedType: string;
  // T: this object and everything below, S: everything below only, P: one level, none: this object only.
  inherit: "T" | "S" | "P" | null;
};

export type AdObjects = {
  ous: string[];
  users: AdUser[];
  groups: AdGroup[];
  acls: Array<{ target: string; entries: AdAce[] }>;
  nextRid: number;
};

// The Windows Time service on each computer of a domain. Offsets are seconds ahead of (+) or behind (-) the true time.
// `config` is what is stored in the registry; `active` is what the running service is using (it reads the registry again after
// w32tm /config /update or a service restart).
export type TimeSource = { type: "NT5DS" | "NTP" | "AllSync" | "NoSync"; peers: string };
export type TimeMachine = {
  name: string;
  ip: string;
  role: "pdc" | "server" | "workstation";
  offset: number;
  config: TimeSource & { reliable: boolean };
  active: TimeSource;
  lastSync: string | null;
};
export type TimeState = { machines: TimeMachine[]; diagnosed: boolean };

// The replication topology of an existing domain, seen from a server that is joining it as a new
// domain controller: sites, subnets, site links, the domain controllers and who holds the FSMO roles.
export type AdTopologyDc = { name: string; ip: string; site: string; gc: boolean; os?: string };
export type AdTopology = {
  forest: string;
  netbios: string;
  sites: string[];
  subnets: Array<{ cidr: string; site: string }>;
  siteLinks: Array<{ name: string; sites: string[]; cost: number; interval: number }>;
  dcs: AdTopologyDc[];
  fsmo: Record<"SchemaMaster" | "DomainNamingMaster" | "PDCEmulator" | "RIDMaster" | "InfrastructureMaster", string>;
  secrets: Record<string, string>;
  // Functional levels; a topology without them is at the Windows Server 2025 levels.
  domainMode?: string;
  forestMode?: string;
};

export type HybridError = { sam: string; attribute: string; value: string; type: string; detail: string };
export type HybridState = {
  installed: boolean;
  mode: "Express" | "Custom";
  ous: string[];
  signIn: "None" | "PHS" | "PTA" | "Federation";
  sso: boolean;
  cloud: Array<{ sam: string; name: string; upn: string }>;
  errors: HybridError[];
  syncs: number;
  needsFull: boolean;
  lastPolicy: "Initial" | "Delta" | null;
};

export type IntuneGroup = { name: string; kind: "Device" | "User"; members: string[] };
export type IntuneDevice = { name: string; user: string; encrypted: boolean; secureBoot: boolean; build: number; lastCheckIn: string; actions: Array<{ action: string; status: "Pending" | "Complete" }> };
export type IntuneState = {
  groups: IntuneGroup[];
  autoEnroll: "None" | "Pilot" | "All";
  autopilotImported: number;
  autopilotProfiles: Array<{ name: string; group: string }>;
  devices: IntuneDevice[];
  deletedDevices: string[];
  profiles: Array<{ name: string; settings: Record<string, string>; assignedTo: string[]; statusRead: boolean }>;
  compliance: Array<{ name: string; bitlocker: boolean; secureBoot: boolean; minBuild: number; graceDays: number; assignedTo: string[] }>;
  access: Array<{ name: string; requireCompliant: boolean; state: "Off" | "ReportOnly" | "On"; exclude: string[]; wasReportOnly: boolean; hadCompliance: boolean }>;
  apps: Array<{ name: string; package: string; install: string; uninstall: string; detection: string; productCode: string; intent: string; assignedTo: string[] }>;
  users: Array<{ upn: string; name: string; enabled: boolean; sessionsRevoked: boolean }>;
};

export type ExchangeMessage = { id: string; received: string; sender: string; recipient: string; subject: string; delivered: string; events: Array<{ event: string; detail: string }> };
export type ExchangeRule = { name: string; priority: number; enabled: boolean; mode: "Enforce" | "Audit"; subjectContains: string | null; fromOutside: boolean; redirectTo: string | null; banner: boolean; comments: string };
export type ExchangeState = {
  connected: boolean;
  mailboxes: Array<{ address: string; display: string; type: "Shared" | "User" }>;
  fullAccess: Record<string, string[]>;
  sendAs: Record<string, string[]>;
  rules: ExchangeRule[];
  messages: ExchangeMessage[];
  inbox: Record<string, string[]>;
  detailRead: boolean;
  tests: number;
};

export type DirectoryState = {
  // The address of this server, which clients must use for DNS.
  address: string;
  // The local Administrator password, which becomes the domain Administrator password on promotion.
  adminPassword: string;
  // Set once Install-ADDSForest has run.
  forest: { name: string; netbios: string; mode: string } | null;
  zones: string[];
  clients: DirectoryClient[];
  // SecureString and credential variables the learner has created in this session.
  secrets: Record<string, string>;
  credentials: Record<string, { user: string; password: string }>;
  // Created on first use once the forest exists, or seeded by a machine that starts already promoted.
  objects?: AdObjects;
};

export type GpoSetting = {
  side: "computer" | "user";
  kind: "policy" | "preference";
  // The registry key in short form, for example HKCU\Network\S.
  key: string;
  name: string;
  type: string;
  value: string;
};

export type GpoPermission = { trustee: string; level: "GpoApply" | "GpoRead" | "GpoEdit" | "GpoEditDeleteModifySecurity" };

export type Gpo = {
  name: string;
  id: string;
  comment: string;
  created: string;
  modified: string;
  settings: GpoSetting[];
  permissions: GpoPermission[];
};

export type GpoLink = { gpo: string; target: string; enabled: boolean; enforced: boolean; order: number };

// What a computer last received from Group Policy; gpresult reports this, not the live configuration.
export type GpoSnapshot = {
  at: string;
  computer: string[];
  user: string[];
  filteredComputer: string[];
  filteredUser: string[];
};

export type GpoComputer = { name: string; dn: string; user: string; snapshot: GpoSnapshot | null };

export type GpoState = {
  gpos: Gpo[];
  links: GpoLink[];
  // Containers (domain or OU distinguished names) that block inheritance.
  blocked: string[];
  computers: GpoComputer[];
  // GPO names that the learner has seen applied in a gpresult report.
  verified: string[];
};

export type DnsRecord = { name: string; type: "A" | "CNAME" | "NS" | "PTR" | "SOA"; data: string; ttl: string };

export type DnsZone = {
  name: string;
  reverse: boolean;
  // Active Directory-integrated zones can use secure dynamic updates; file-backed zones cannot.
  ds: boolean;
  dynamicUpdate: "None" | "NonsecureAndSecure" | "Secure";
  records: DnsRecord[];
};

export type DnsState = {
  zones: DnsZone[];
  forwarders: string[];
  // Names the learner has looked up with nslookup and got the right answer for.
  verified: string[];
};

export type DhcpScope = {
  id: string;
  name: string;
  mask: string;
  start: string;
  end: string;
  state: "Active" | "Inactive";
  // days.hh:mm:ss, as PowerShell shows a TimeSpan.
  lease: string;
  exclusions: Array<{ start: string; end: string }>;
  reservations: Array<{ ip: string; clientId: string; name: string; description: string }>;
  router: string[];
  dnsServers: string[];
  dnsDomain: string;
};

export type DhcpFailover = {
  name: string;
  scopeIds: string[];
  partner: string;
  mode: "LoadBalance" | "HotStandby";
  loadBalancePercent: number;
  serverRole: "Active" | "Standby";
  reservePercent: number;
  // True when a scope in the relationship changed after the partner last received it.
  dirty: boolean;
};

export type DhcpState = {
  authorized: boolean;
  scopes: DhcpScope[];
  failovers: DhcpFailover[];
};

export type PkiTemplate = { name: string; displayName: string };

export type PkiCertificate = {
  serial: string;
  thumbprint: string;
  subject: string;
  dns: string[];
  template: string;
  notAfter: string;
  issuer: string;
};

// Remote Desktop Services on one deployment: its servers and their roles, the certificates the server holds and which
// role each is bound to, the gateway settings, session collections with who may connect, and per-user or per-device licensing.
export type RdsState = {
  deployment: null | { broker: string; servers: Array<{ name: string; roles: string[] }> };
  // Short names of the computers the deployment can reach.
  knownServers: string[];
  certificates: Array<{ thumbprint: string; subject: string; issuer: string; external: boolean }>;
  bound: Array<{ role: string; thumbprint: string }>;
  gateway: null | { server: string; externalFqdn: string; mode: "Custom" | "Automatic" | "DoNotUse"; logonMethod: string; useCachedCredentials: boolean; bypassLocal: boolean };
  collections: Array<{ name: string; sessionHosts: string[]; userGroups: string[] }>;
  licensing: null | { server: string; mode: "PerUser" | "PerDevice" | "NotConfigured" };
  gatewayTested: boolean;
};

// Hyper-V on one host: the host's settings and physical adapters, virtual switches, virtual machines (with their memory,
// processors, checkpoints and attached disks) and the virtual disk files. Only machines with state.hyperv use it.
// A failover cluster seen from its first node (HQ-FS01): the second node, the validation report, the cluster once created
// (nodes, quorum, networks, disks and roles) and a record of the moves and client checks, so the checks can read what was done.
export type ClusterState = {
  peer: { name: string; featureInstalled: boolean };
  // The shared disks both nodes can see but the cluster does not use yet.
  availableDisks: string[];
  // Full UNC paths of shares that exist for a witness.
  witnessShares: string[];
  validation: null | { passed: boolean };
  cluster: null | {
    name: string;
    address: string | null;
    validatedFirst: boolean;
    nodes: Array<{ name: string; state: "Up" | "Paused" | "Down"; drained: boolean }>;
    quorum: { type: "NodeMajority" | "NodeAndFileShareMajority" | "NodeAndDiskMajority"; resource: string };
    networks: Array<{ name: string; address: string; role: 0 | 1 | 3 }>;
    disks: Array<{ name: string; owner: string; csv: boolean; group: string }>;
    groups: Array<{ name: string; owner: string; preferred: string; state: "Online" | "Offline"; address: string; disk: string }>;
    moves: Array<{ group: string; to: string; kind: "Move" | "Drain" | "Failback" }>;
    resumed: number;
    // The node that owned FS-style roles each time a client reached the name successfully.
    clientChecks: string[];
  };
};

// Forest recovery on one restore host: the offline backups, the restored domain controllers, FSMO roles, stale domain
// controller records and the krbtgt resets, for two domains. Only machines with state.forest use it.
export type ForestBackup = { id: string; ageDays: number; clean: boolean };
export type ForestRoleName = "PDCEmulator" | "RIDMaster" | "InfrastructureMaster" | "SchemaMaster" | "DomainNamingMaster";
export type ForestDc = { name: string; ip: string; gc: boolean };
export type ForestDomain = {
  name: string;
  root: boolean;
  // The domain controller this host restores for the domain, and what has been restored onto it.
  host: string;
  restoredFrom: string | null;
  restoredIsolated: boolean;
  dcs: ForestDc[];
  roles: Partial<Record<ForestRoleName, string>>;
  krbtgtResets: number;
  // Seconds waited since the last reset, and whether a reset came too soon after the one before.
  waited: number;
  rushed: boolean;
  passwordLastSet: string;
};
export type ForestState = { nicEnabled: boolean; backups: ForestBackup[]; domains: ForestDomain[] };

// Microsoft Configuration Manager on the site server: discovered devices, collections (membership is a snapshot that
// refreshes on update), applications, deployments, configuration items and baselines. Only machines with state.cm use it.
export type CmDevice = { name: string; resourceId: number; os: string; client: boolean; lastActive: string };
export type CmRule = { kind: "query" | "direct" | "include" | "exclude"; name: string; value: string };
export type CmCollection = { name: string; id: string; limiting: string; refresh: string; rules: CmRule[]; members: string[] };
export type CmApp = { name: string; publisher: string; version: string; deploymentTypes: { name: string; content: string; detection: string }[]; distributedTo: string[] };
export type CmDeployment = { app: string; collection: string; purpose: string; contentReady: boolean; sequence: number };
export type CmItem = { name: string; script: string; expected: string };
export type CmBaseline = { name: string; items: string[]; deployments: { collection: string; remediate: boolean }[] };
export type CmState = { siteCode: string; nextCollection: number; devices: CmDevice[]; collections: CmCollection[]; apps: CmApp[]; deployments: CmDeployment[]; items: CmItem[]; baselines: CmBaseline[] };

// Account security on a domain-joined admin server: domain and fine-grained password policy, the KDS root key and group
// managed service accounts. Users and groups live in the directory. Only machines with state.acctsec use it.
export type PasswordSettings = {
  minLength: number;
  complexity: boolean;
  history: number;
  minAgeMinutes: number;
  maxAgeMinutes: number;
  lockoutThreshold: number;
  lockoutDurationMinutes: number;
  lockoutWindowMinutes: number;
  reversible: boolean;
};
export type AccountSecState = {
  policy: PasswordSettings;
  psos: (PasswordSettings & { name: string; precedence: number; subjects: string[] })[];
  kds: { id: string; effectiveHours: number }[];
  gmsas: { name: string; dnsHostName: string; principals: string[]; installed: boolean }[];
  // Computer accounts in each group (lower-cased group name), which the user lists in the directory do not hold.
  computerMembers: Record<string, string[]>;
  locked: string[];
  neverExpires: string[];
};

// Windows Server Update Services on the update server: target groups, how clients are assigned to them, the update catalog
// and its approvals. Which computers have reported, and their group, come from the Group Policy each one has applied
// (client-side targeting) or from the server's own assignments. Only machines with state.wsus use it.
export type WsusUpdate = {
  kb: string;
  title: string;
  classification: "Security Updates" | "Definition Updates" | "Upgrades";
  declined: boolean;
  approvals: { group: string; sequence: number; members: number }[];
};
export type AdcsTemplate = { name: string; enroll: string[]; write: string[]; supplySubject: boolean; eku: string[]; approval: boolean; published: boolean };
// An Enterprise CA being hardened: its templates, the EditFlags setting (saved and running) and web enrollment.
export type AdcsState = { templates: AdcsTemplate[]; sanFlagConfigured: boolean; sanFlagActive: boolean; webEnrollment: boolean; certsvcRestarts: number };

export type WsusState = {
  targetingMode: "Server" | "Client";
  groups: string[];
  assigned: Record<string, string>;
  updates: WsusUpdate[];
  nextApproval: number;
  // Powershell variables the learner has set from the WSUS API (a server object or its configuration).
  vars: Record<string, "server" | "config">;
  pendingMode: Record<string, "Server" | "Client">;
  // Computers that registered with the server long ago and have not reported since.
  stale: { name: string; ip: string; lastReported: string; daysAgo: number }[];
};

// Windows Defender Firewall with Advanced Security on a server (only machines with state.fw use it): the three profiles,
// the local rules, a Group Policy object holding rules, and the active store the computer actually enforces.
export type FwRule = {
  name: string;
  displayName: string;
  group: string;
  direction: "Inbound" | "Outbound";
  action: "Allow" | "Block";
  enabled: boolean;
  profile: string;
  protocol: string;
  localPort: string;
  remoteAddress: string;
};
export type FwProfile = { name: string; enabled: boolean; defaultInbound: string; defaultOutbound: string; logBlocked: boolean; logAllowed: boolean; logMaxKb: number };
export type FwGpo = { name: string; rules: FwRule[]; logBlocked: boolean; saved: boolean };
export type FwState = {
  profiles: FwProfile[];
  rules: FwRule[];
  nextRule: number;
  gpo: FwGpo;
  sessions: Record<string, string>;
  // Rules and logging the computer got from the GPO at its last gpupdate. Null until a policy refresh finds a saved GPO.
  applied: { rules: FwRule[]; logBlocked: boolean } | null;
  checkedActive: boolean;
  changes: number;
  exports: { path: string; atChange: number }[];
};

// AppLocker on a client PC (only machines with state.applocker use it): the local policy, the programs on the PC, what the pilot
// users ran during the audit week, and what the learner has already looked at.
export type AlCollection = "Exe" | "Msi" | "Script" | "Dll";
export type AlMode = "NotConfigured" | "AuditOnly" | "Enabled";
export type AlRule = {
  id: string;
  name: string;
  collection: AlCollection;
  kind: "Publisher" | "Hash" | "Path";
  action: "Allow" | "Deny";
  user: string;
  publisher?: string;
  product?: string;
  hash?: string;
  source?: string;
  path?: string;
};
export type AlFile = { path: string; collection: AlCollection; publisher: string | null; product: string; hash: string; nextHash: string };
export type AlUse = { time: string; path: string };
export type AppLockerState = {
  rules: AlRule[];
  modes: Record<AlCollection, AlMode>;
  files: AlFile[];
  uses: AlUse[];
  // Programs the business approved, and one the learner is asked to keep blocked.
  approved: string[];
  blockedExample: string;
  vars: Record<string, { kind: "info"; paths: string[] } | { kind: "policy"; rules: AlRule[] }>;
  nextRule: number;
  tested: string[];
  auditReviewed: boolean;
  blockedSeen: boolean;
};

export type HyperVSwitch = { name: string; type: "External" | "Internal" | "Private"; netAdapter: string | null; allowManagementOS: boolean };
export type HyperVCheckpoint = { name: string; created: string };
export type HyperVMachine = {
  name: string;
  generation: 1 | 2;
  state: "Off" | "Running";
  processorCount: number;
  memoryStartup: number;
  dynamicMemory: boolean;
  checkpointType: "Disabled" | "Production" | "ProductionOnly" | "Standard";
  switchName: string | null;
  path: string;
  disks: string[];
  checkpoints: HyperVCheckpoint[];
};
export type HyperVDisk = { path: string; type: "Dynamic" | "Fixed" | "Differencing"; size: number; fileSize: number };
export type HyperVState = {
  host: { logicalProcessors: number; memoryCapacity: number; virtualMachinePath: string; virtualHardDiskPath: string };
  physicalAdapters: string[];
  switches: HyperVSwitch[];
  vms: HyperVMachine[];
  disks: HyperVDisk[];
};

// iSCSI shared storage on one server: the initiator service, the target portals the learner added, the sessions (one
// per storage network card), Multipath I/O and the failover tests. Whether a session is connected is worked out from the
// service and the network card, so it is not stored. Only machines with state.iscsi use it.
export type IscsiSession = { id: string; initiatorPortal: string; targetPortal: string; persistent: boolean; multipath: boolean };
export type IscsiState = {
  initiatorIqn: string;
  targetIqn: string;
  // The addresses the array answers on (one per storage network).
  arrayPortals: string[];
  portals: string[];
  sessions: IscsiSession[];
  // Variables that hold the result of Get-IscsiTarget.
  targetVars: string[];
  mpio: { claimIscsi: boolean; active: boolean; policy: "None" | "FOO" | "RR" | "LQD" | "LB" };
  // The storage network cards the learner took down while the volume stayed online.
  failedOver: string[];
  // Disk numbers of the LUN and of the second copy of it that appears when two paths are connected without MPIO.
  lunDisk: number;
  duplicateDisk: number;
};

// Backup and recovery on one server: the backups already on the backup volume (a catalogue of what each one holds), the
// backup policy, shadow copy storage and snapshots, and the restores the learner ran. Only machines with state.backup use it.
export type BackupItem = { path: string; type: "file" | "directory"; content: string; modified: string; acl: Ace[]; inherit: boolean };
export type BackupSet = { version: string; time: string; target: string; volumes: string[]; items: BackupItem[] };
export type BackupPolicy = { files: string[]; target: string; schedule: string[] };
export type BackupVar =
  | { kind: "policy"; files: string[]; target: string | null; schedule: string[] }
  | { kind: "filespec"; path: string }
  | { kind: "target"; volume: string }
  | { kind: "set"; version: string };
export type BackupState = {
  sets: BackupSet[];
  policy: BackupPolicy | null;
  vars: Record<string, BackupVar>;
  shadow: { storage: { volume: string; maxPercent: number } | null; copies: { id: string; time: string; volume: string }[] };
  // Every restore the learner ran, so the checks can tell a restore with permissions from one without.
  restores: { version: string; source: string; target: string; permissions: boolean }[];
};

// Microsoft Defender Antivirus on one server: the protection settings (real-time, behavior, cloud, tamper), the scan
// schedule, exclusions, signature state, the detections so far and the scans that ran. Only machines with
// state.defender use it. Tamper protection is changed in the Windows Security window, never by Set-MpPreference.
export type DefenderThreat = {
  id: number;
  name: string;
  path: string;
  active: boolean;
  action: "Quarantined" | "Removed" | "None";
  time: string;
  source: "realtime" | "scan";
  severity: number;
};
export type DefenderState = {
  realTime: boolean;
  behavior: boolean;
  ioav: boolean;
  cloud: number;
  tamper: boolean;
  scanDay: number;
  scanTime: string;
  scanParameters: 1 | 2;
  signatureInterval: number;
  signatureUpdated: string;
  signatureVersion: string;
  // True once Update-MpSignature has run: the seeded date is a week old, any later update is current.
  signatureCurrent: boolean;
  exclusionPath: string[];
  exclusionExtension: string[];
  exclusionProcess: string[];
  threats: DefenderThreat[];
  // Files that already existed (or were written while protection could not see them): only a scan finds these.
  known: string[];
  lastQuickScan: string | null;
  lastFullScan: string | null;
  nextThreatId: number;
};

// Security hardening on one member server: SMB server settings, the advanced audit policy and the learner's progress through
// the safe order (audit SMBv1 before turning it off, test the scanner after). Only machines with state.hardening use it.
export type AuditSetting = { success: boolean; failure: boolean };
export type HardeningState = {
  smb1: boolean;
  signing: boolean;
  auditSmb1: boolean;
  // SMBv1 auditing was switched on at some point.
  audited: boolean;
  // SMBv1 was last turned off before anyone audited who uses it.
  disabledUnaudited: boolean;
  // The scanner test passed (and has not been invalidated since).
  scanTest: boolean;
  audit: Record<string, AuditSetting>;
};

// Windows deployment on one server: Windows Deployment Services (image store, PXE answer policy, boot and install
// images), the WIM files DISM can read, images mounted for servicing, the reference computer's disk and the test laptop.
export type WimImage = {
  index: number;
  name: string;
  // True when the image was captured from a computer that had been generalized with Sysprep (or came from Microsoft media).
  generalized: boolean;
  // The computer the image was captured from, or "Media" for Microsoft's own install.wim.
  source: string;
  apps: string[];
  updates: string[];
  drivers: string[];
};
export type DeployState = {
  wds: {
    initialized: boolean;
    remInst: string;
    answerClients: "None" | "Known" | "All";
    bootImages: Array<{ name: string; file: string; architecture: string }>;
    installImages: Array<{ name: string; group: string; file: string; image: WimImage }>;
    groups: string[];
  };
  // Every WIM file the simulator knows, keyed by lower-case path. kind "boot" files are Windows PE, "install" files are Windows.
  wims: Record<string, { path: string; kind: "boot" | "install"; images: WimImage[] }>;
  // Images mounted with DISM or Mount-WindowsImage. `pending` holds changes made since the mount.
  mounts: Array<{ wim: string; index: number; dir: string; pending: { updates: string[]; drivers: string[]; features: string[] } }>;
  // The reference computer HQ-REF01, whose system disk is attached to this server as R:.
  reference: { name: string; generalized: boolean; bootedSinceSysprep: boolean; apps: string[]; updates: string[] };
  // The test laptop: null until it has been started over the network.
  laptop: null | { name: string; deployed: null | { image: string; source: string; generalized: boolean; updates: string[]; apps: string[] }; lastError: string | null };
};

// Active Directory Certificate Services on one server: the certification authority once it is configured, the
// templates that exist in the forest, the ones this CA issues, the certificates it has issued to this computer,
// and whether a CRL has been published since the CA was installed.
export type PkiState = {
  ca: null | {
    name: string;
    type: "EnterpriseRootCa" | "EnterpriseSubordinateCa" | "StandaloneRootCa" | "StandaloneSubordinateCa";
    keyLength: number;
    hash: string;
    years: number;
    thumbprint: string;
  };
  templates: PkiTemplate[];
  published: string[];
  issued: PkiCertificate[];
  crlPublished: boolean;
};
export type IisBinding = { protocol: "http" | "https"; address: string; port: number; hostHeader: string; sslFlags: number; thumbprint: string | null };

export type IisSite = {
  id: number;
  name: string;
  physicalPath: string;
  state: "Started" | "Stopped";
  appPool: string;
  bindings: IisBinding[];
  logDirectory: string;
  logPeriod: string;
  redirect: null | { enabled: boolean; destination: string };
};

export type IisPool = { name: string; state: "Started" | "Stopped"; runtime: "" | "v4.0" | "v2.0" };

export type IisCertificate = { thumbprint: string; subject: string; dns: string[]; issuer: string; notAfter: string; expired: boolean };

// Internet Information Services on one server: the sites, the application pools, the certificates in the computer's
// Personal store, and the host names that resolve to this server (so Invoke-WebRequest can reach them).
export type IisState = { sites: IisSite[]; pools: IisPool[]; certificates: IisCertificate[]; dnsNames: string[] };

export type FsrmThreshold = { percentage: number; actions: string[] };

export type FsrmTemplate = { name: string; size: number; softLimit: boolean; thresholds: FsrmThreshold[]; description: string };

export type FsrmQuota = { path: string; template: string; size: number; softLimit: boolean; thresholds: FsrmThreshold[] };

export type FsrmFileScreen = { path: string; includeGroups: string[]; active: boolean };

// What New-FsrmAction and New-FsrmQuotaThreshold return, kept in a PowerShell variable until a cmdlet uses it.
export type FsrmValue = { kind: "action"; text: string } | { kind: "threshold"; percentage: number; actions: string[] };

// DFS Namespaces and File Server Resource Manager on a file server.
export type FileServicesState = {
  roots: Array<{ path: string; type: "DomainV2" | "Standalone"; targets: string[]; abe: boolean }>;
  folders: Array<{ path: string; targets: string[] }>;
  templates: FsrmTemplate[];
  quotas: FsrmQuota[];
  screens: FsrmFileScreen[];
  values: Record<string, FsrmValue>;
};

export type MachineState = {
  version: number;
  hostname: string;
  pendingHostname: string | null;
  osEdition: string;
  currentUser: string;
  domain: string;
  adapters: Adapter[];
  features: Feature[];
  registry: Record<string, Record<string, string | number>>;
  firewall: FirewallGroup[];
  // Present on machines where the learner runs PowerShell scripts: the execution policy and what has been run.
  scripting?: { policy: string; runs: number; whatIfRuns: number };
  // Present on machines where WinRM (PowerShell remoting) has to be switched on by the learner.
  remoting?: { listener: boolean };
  // Present on machines where the learner publishes a Just Enough Administration endpoint.
  jea?: JeaState;
  // Present on machines where the learner manages a VMware vSphere environment with PowerCLI.
  vsphere?: VsphereState;
  services: Service[];
  // Local accounts that exist on the machine and their passwords (only set for projects that need them).
  localAccounts?: Record<string, string>;
  // Running processes. Machines that do not list any keep the default Get-Process output.
  processes?: Process[];
  // How many times the learner restarted the computer.
  restarts?: number;
  env: Record<string, string>;
  fs: FileSystem;
  desktop: {
    windows: SimWindow[];
    nextId: number;
    nextZ: number;
    cascade: number;
  };
  workspace: WorkspaceState;
  accounts?: LocalAccounts;
  hotfixes?: HotFix[];
  psVars?: Record<string, PsVariable>;
  storage?: StorageState;
  fleet?: FleetPc[];
  setup?: SetupState;
  tasks?: ScheduledTask[];
  // The "All Tasks History" switch: the Task Scheduler operational log is off by default.
  taskHistory?: boolean;
  taskEvents?: TaskEvent[];
  software?: SoftwareState;
  sharing?: SharingState;
  // Machines on a small office network: the addresses of the other devices that answer ping when this machine is on their subnet.
  lan?: {
    peers: string[];
    // Addresses on other subnets that answer only while the default gateway works.
    routed?: string[];
    // Names the DNS servers can resolve, keyed by lower-case full name.
    names?: Record<string, { address: string; external?: boolean }>;
    // Reverse names of the DNS servers, keyed by address.
    dnsNames?: Record<string, string>;
    // Open connections to other machines, shown by netstat.
    sessions?: Array<{ foreign: string; port: number; localPort: number; pid: number }>;
  };
  drivers?: DriverState;
  directory?: DirectoryState;
  topology?: AdTopology;
  time?: TimeState;
  gpo?: GpoState;
  dns?: DnsState;
  dhcp?: DhcpState;
  fileServices?: FileServicesState;
  pki?: PkiState;
  rds?: RdsState;
  hyperv?: HyperVState;
  cluster?: ClusterState;
  iscsi?: IscsiState;
  backup?: BackupState;
  defender?: DefenderState;
  hardening?: HardeningState;
  forest?: ForestState;
  cm?: CmState;
  fw?: FwState;
  applocker?: AppLockerState;
  wsus?: WsusState;
  adcs?: AdcsState;
  hybrid?: HybridState;
  intune?: IntuneState;
  exchange?: ExchangeState;
  acctsec?: AccountSecState;
  iis?: IisState;

  deploy?: DeployState;
};

export type FsCreate = {
  type: "fs.create";
  path: string;
  cwd: string;
  item: "file" | "directory" | "junction";
  target?: string;
  content?: string;
  force?: boolean;
  channel?: FsChannel;
};

export type FsWrite = {
  type: "fs.write";
  path: string;
  cwd: string;
  content: string;
  append?: boolean;
  channel?: FsChannel;
};

export type FsRemove = {
  type: "fs.remove";
  path: string;
  cwd: string;
  recurse?: boolean;
  force?: boolean;
  channel?: FsChannel;
};

export type FsTransfer = {
  type: "fs.copy" | "fs.move";
  from: string;
  to: string;
  cwd: string;
  recurse?: boolean;
  force?: boolean;
  channel?: FsChannel;
};

export type FsRename = {
  type: "fs.rename";
  path: string;
  cwd: string;
  newName: string;
  channel?: FsChannel;
};

export type FsRecycle = { type: "fs.recycle"; path: string; cwd: string };
export type FsRestore = { type: "fs.restore"; id: string };
export type FsPurge = { type: "fs.purge"; id?: string };

export type FsAttributes = {
  type: "fs.attributes";
  path: string;
  cwd: string;
  readOnly?: boolean;
  hidden?: boolean;
  system?: boolean;
  archive?: boolean;
  compressed?: boolean;
  recurse?: boolean;
  channel?: FsChannel;
};

export type FsAcl = {
  type: "fs.acl";
  path: string;
  cwd: string;
  grant?: string;
  deny?: string;
  replace?: boolean;
  removePrincipal?: string;
  inheritance?: "e" | "d" | "r";
  reset?: boolean;
  setOwner?: string;
  recurse?: boolean;
  channel?: FsChannel;
};

export type Action =
  | FsCreate
  | FsWrite
  | FsRemove
  | FsTransfer
  | FsRename
  | FsRecycle
  | FsRestore
  | FsPurge
  | FsAttributes
  | FsAcl
  | {
      type: "net.configure";
      alias?: string;
      ifIndex?: number;
      address?: string;
      prefix?: number;
      gateway?: string;
      dhcp?: boolean;
      dns?: string[] | "reset";
      clearAddress?: boolean;
      clearGateway?: boolean;
      ipv6?: boolean;
    }
  | { type: "computer.pending"; name: string }
  | { type: "computer.restart" }
  | { type: "feature.install"; name: string; tools?: boolean }
  | { type: "feature.uninstall"; name: string }
  | { type: "reg.set"; path: string; name: string; value: string | number; create?: boolean }
  | { type: "fw.set"; group: string; enabled: boolean }
  | {
      type: "svc.set";
      name: string;
      status?: ServiceStatus;
      startup?: StartupType;
      account?: string;
      passwordOk?: boolean;
      dependsOn?: string[];
      recovery?: ServiceRecovery;
      exitCode?: number;
      bootStarted?: boolean;
    }
  | { type: "pc.inspect"; id: string }
  | { type: "pc.firmware"; id: string; settings: FleetSettings }
  | { type: "setup.set"; setup: SetupState }
  | { type: "proc.stop"; pid: number }
  | { type: "ui.open"; title: string; x: number; y: number; width: number; height: number; payload: WindowPayload }
  | { type: "ui.close"; id: string }
  | { type: "ui.focus"; id: string }
  | { type: "ui.bounds"; id: string; x: number; y: number; width: number; height: number }
  | { type: "ui.minimize"; id: string }
  | { type: "ui.maximize"; id: string }
  | { type: "ui.restore"; id: string }
  | { type: "ui.patch"; id: string; title?: string; payload?: WindowPayload }
  | { type: "workspace.ticket"; patch: Partial<TicketPlacement> }
  | { type: "replace"; state: MachineState };

export type ShellContext = {
  cwd: string;
  history: string[];
  now: Date;
};

export type ShellResult = {
  state: MachineState;
  cwd: string;
  lines: string[];
  clear?: boolean;
  exit?: boolean;
  restart?: boolean;
  confirm?: { prompt: string; action: Action };
  launch?: ConsoleLaunch;
};

// Just Enough Administration: the session configurations registered on the machine and the one
// restricted session the learner has open. Present only on machines used for the JEA project.
export type JeaEndpoint = {
  name: string;
  path: string;
  sessionType: string;
  runAsVirtualAccount: boolean;
  transcriptDirectory: string;
  // Group (or user) that may connect, mapped to the role capabilities it receives.
  roleDefinitions: Record<string, string[]>;
};

export type JeaLogEntry = { user: string; endpoint: string; command: string; allowed: boolean };

export type JeaState = {
  // Domain groups and their members, so a session can be opened as a particular user.
  groups: Record<string, string[]>;
  // Domain accounts the help desk can act on.
  accounts: { name: string; locked: boolean; passwordResets: number }[];
  endpoints: JeaEndpoint[];
  session: { endpoint: string; user: string; transcript: string } | null;
  log: JeaLogEntry[];
};

// A small VMware vSphere environment driven through PowerCLI. Present only on machines used for the
// VMware project. Snapshot ages are whole days before the simulation's clock.
export type VsHost = { name: string; state: "Connected" | "NotResponding" | "Maintenance"; ip: string; dhcp: boolean; dnsIp: string; mask: string };
export type VsDatastore = { name: string; type: "VMFS" | "NFS"; capacityGB: number; otherGB: number };
export type VsVm = {
  name: string;
  host: string;
  datastore: string;
  power: "PoweredOn" | "PoweredOff";
  numCpu: number;
  memoryGB: number;
  usedGB: number;
  provisionedGB: number;
  consolidationNeeded: boolean;
};
export type VsSnapshot = { vm: string; name: string; description: string; ageDays: number; sizeGB: number };
export type VsRef = { kind: "host" | "datastore" | "vm" | "snapshot" | "nic" | "cluster"; key: string };

export type VsphereState = {
  // The server the PowerCLI session is connected to (vCenter or a single ESXi host), or null.
  connected: string | null;
  usedVCenter: boolean;
  viewedDatastores: boolean;
  viewedVmSpace: boolean;
  viewedSnapshots: boolean;
  movedVms: string[];
  hosts: VsHost[];
  datastores: VsDatastore[];
  vms: VsVm[];
  snapshots: VsSnapshot[];
  // PowerShell variables holding PowerCLI objects ($old = Get-VM | Get-Snapshot ...).
  variables: Record<string, VsRef[]>;
};
