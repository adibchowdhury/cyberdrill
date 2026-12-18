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
  cli: Session;
  powershell: Session;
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
  | { type: "notifications.clear" };
