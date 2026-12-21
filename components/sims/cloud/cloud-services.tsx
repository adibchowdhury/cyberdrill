"use client";

import { useId, useState } from "react";
import type { ReactNode } from "react";
import { X } from "lucide-react";
import { KNOWN_PRINCIPALS, LOCATIONS, METRICS, ROLES, VM_SIZES, canDo, costRows, metricSeries, rid, runOp, scopeCovers } from "@/lib/sims/cloud/ops";
import type { CloudAction, CloudNsg, CloudState, CloudStorage, CloudVm, CloudVnet } from "@/lib/sims/cloud/types";

export const th = "border-b border-[#d1d1d1] bg-[#f3f2f1] px-3 py-2 text-left text-xs font-semibold text-[#323130]";
export const td = "border-b border-[#edebe9] px-3 py-2 text-sm";
export const button = "inline-flex h-8 items-center gap-1.5 rounded border border-[#8a8886] bg-white px-3 text-sm text-[#201f1e] outline-none hover:bg-[#f3f2f1] focus-visible:ring-2 focus-visible:ring-[#0078d4]";
const primary = "inline-flex h-8 items-center gap-1.5 rounded bg-[#0f6cbd] px-3 text-sm font-semibold text-white outline-none hover:bg-[#115ea3] focus-visible:ring-2 focus-visible:ring-[#0078d4] focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:bg-[#8a8886]";
const input = "h-8 w-full rounded border border-[#8a8886] bg-white px-2 text-sm text-[#201f1e] outline-none focus-visible:ring-2 focus-visible:ring-[#0078d4]";

type Dispatch = (action: CloudAction) => void;
export type Field = { name: string; label: string; options?: string[]; placeholder?: string; initial?: string; optional?: boolean; type?: "text" | "password" };

function Table({ label, head, children }: { label: string; head: string[]; children: ReactNode }) {
  return (
    <div className="mt-3 overflow-x-auto">
      <table aria-label={label} className="w-full min-w-[32rem] border-collapse bg-white">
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

function Heading({ id, children }: { id: string; children: ReactNode }) {
  return (
    <h2 id={id} className="text-xl font-semibold">
      {children}
    </h2>
  );
}

function subName(state: CloudState, id: string) {
  return state.subscriptions.find((item) => item.id === id)?.name ?? id;
}

/**
 * A form that runs one operation. With `review`, it has Basics and Review + create tabs like the portal's
 * create flow: the review tab validates the request (the same checks the shell runs) before anything is created.
 */
export function OpForm({ op, fields, state, dispatch, sub, fixed = {}, review = false, submit, onDone }: { op: string; fields: Field[]; state: CloudState; dispatch: Dispatch; sub: string; fixed?: Record<string, string>; review?: boolean; submit: string; onDone?: () => void }) {
  const base = useId();
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(fields.map((field) => [field.name, field.initial ?? ""])));
  const [tab, setTab] = useState<"basics" | "review">("basics");
  const [error, setError] = useState<string | null>(null);
  const params = { ...Object.fromEntries(Object.entries(values).filter(([, value]) => value.trim())), ...fixed, subscription: sub };
  const preview = runOp(state, op, params);
  const missing = fields.filter((field) => !field.optional && !values[field.name]?.trim()).map((field) => field.label);

  function send() {
    const result = runOp(state, op, params);
    if (!result.ok) {
      setError(result.error);
      setTab("review");
      return;
    }
    setError(null);
    dispatch({ type: "portal.op", op, params });
    onDone?.();
  }

  const body = (
    <div className="grid max-w-xl gap-2">
      {fields.map((field) => (
        <div key={field.name}>
          <label htmlFor={`${base}-${field.name}`} className="text-xs font-semibold text-[#323130]">
            {field.label}
            {field.optional ? "" : " *"}
          </label>
          {field.options ? (
            <select id={`${base}-${field.name}`} className={input} value={values[field.name]} onChange={(event) => setValues({ ...values, [field.name]: event.target.value })}>
              <option value="">Select…</option>
              {field.options.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          ) : (
            <input id={`${base}-${field.name}`} type={field.type ?? "text"} className={input} value={values[field.name]} placeholder={field.placeholder} autoComplete="off" onChange={(event) => setValues({ ...values, [field.name]: event.target.value })} />
          )}
        </div>
      ))}
    </div>
  );

  if (!review) {
    return (
      <form
        className="mt-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (missing.length) setError(`Fill in: ${missing.join(", ")}.`);
          else send();
        }}
      >
        {body}
        <div className="mt-3 flex items-center gap-3">
          <button type="submit" className={primary}>
            {submit}
          </button>
        </div>
        {error ? (
          <p role="alert" className="mt-2 max-w-xl whitespace-pre-wrap rounded border border-[#d13438] bg-[#fdf3f4] px-3 py-2 text-sm text-[#a4262c]">
            {error}
          </p>
        ) : null}
      </form>
    );
  }

  return (
    <div className="mt-2">
      <div role="tablist" aria-label="Create steps" className="flex gap-1 border-b border-[#d1d1d1]">
        {(["basics", "review"] as const).map((item) => (
          <button key={item} type="button" role="tab" aria-selected={tab === item} className={`px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0078d4] ${tab === item ? "border-b-2 border-[#0f6cbd] font-semibold" : ""}`} onClick={() => setTab(item)}>
            {item === "basics" ? "Basics" : "Review + create"}
          </button>
        ))}
      </div>
      <div role="tabpanel" className="pt-3">
        {tab === "basics" ? (
          body
        ) : (
          <div className="max-w-xl text-sm">
            {missing.length ? (
              <p role="alert" className="rounded border border-[#d13438] bg-[#fdf3f4] px-3 py-2 text-[#a4262c]">
                Validation failed. Required on Basics: {missing.join(", ")}.
              </p>
            ) : preview.ok ? (
              <p role="status" className="rounded border border-[#107c10] bg-[#dff6dd] px-3 py-2 text-[#0b5a0b]">
                Validation passed.
              </p>
            ) : (
              <p role="alert" className="whitespace-pre-wrap rounded border border-[#d13438] bg-[#fdf3f4] px-3 py-2 text-[#a4262c]">
                Validation failed. {preview.error}
              </p>
            )}
            <dl className="mt-3 grid grid-cols-[10rem_1fr] gap-y-1">
              {fields.filter((field) => values[field.name]?.trim()).map((field) => (
                <div key={field.name} className="contents">
                  <dt className="text-[#605e5c]">{field.label}</dt>
                  <dd className="break-all">{field.type === "password" ? "••••••••" : values[field.name]}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}
      </div>
      <div className="mt-3 flex items-center gap-3">
        <button type="button" className={primary} disabled={Boolean(missing.length) || !preview.ok} onClick={send}>
          {submit}
        </button>
        {tab === "basics" ? (
          <button type="button" className={button} onClick={() => setTab("review")}>
            Review + create
          </button>
        ) : null}
      </div>
      {error ? (
        <p role="alert" className="mt-2 max-w-xl whitespace-pre-wrap text-sm text-[#a4262c]">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function ListHeader({ id, title, creating, onCreate, note }: { id: string; title: string; creating: boolean; onCreate: () => void; note?: string }) {
  return (
    <>
      <Heading id={id}>{title}</Heading>
      {note ? <p className="mt-1 text-sm text-[#323130]">{note}</p> : null}
      <div className="mt-3">
        <button type="button" className={primary} onClick={onCreate} aria-expanded={creating}>
          {creating ? "Cancel" : "+ Create"}
        </button>
      </div>
    </>
  );
}

const groupNames = (state: CloudState, sub: string) => state.resourceGroups.filter((item) => item.subscriptionId === sub).map((item) => item.name);
const link = "text-[#005a9e] underline outline-none focus-visible:ring-2 focus-visible:ring-[#0078d4]";

// ---------- scope panels shared by every resource page ----------

function ScopePanels({ state, scope, subscriptionId }: { state: CloudState; scope: string; subscriptionId: string }) {
  const assignments = state.roleAssignments.filter((item) => scopeCovers(item.scope, scope));
  const events = state.activity.filter((item) => item.subscriptionId === subscriptionId && scopeCovers(scope, item.resourceId)).slice(-8).reverse();
  return (
    <div className="mt-5 grid gap-5 lg:grid-cols-2">
      <section aria-label="Access control (IAM)">
        <h3 className="text-sm font-semibold">Access control (IAM)</h3>
        {assignments.length ? (
          <Table label="Role assignments at this scope" head={["Principal", "Role", "Scope"]}>
            {assignments.map((item) => (
              <tr key={item.id}>
                <td className={td}>{item.principal}</td>
                <td className={td}>{item.role}</td>
                <td className={td}>{item.scope.toLowerCase() === scope.toLowerCase() ? "This resource" : "Inherited"}</td>
              </tr>
            ))}
          </Table>
        ) : (
          <p className="mt-1 text-sm text-[#605e5c]">No role assignments cover this scope.</p>
        )}
      </section>
      <section aria-label="Activity log">
        <h3 className="text-sm font-semibold">Activity log</h3>
        {events.length ? (
          <ul className="mt-1 space-y-1 text-sm">
            {events.map((item) => (
              <li key={item.seq}>
                {item.operation} · {item.status} · {item.caller}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-1 text-sm text-[#605e5c]">No events for this resource yet.</p>
        )}
      </section>
    </div>
  );
}

function BladeFrame({ title, type, onClose, children }: { title: string; type: string; onClose: () => void; children: ReactNode }) {
  return (
    <section className="p-4" aria-label={`${title} overview`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">{title}</h2>
          <p className="text-xs text-[#605e5c]">{type}</p>
        </div>
        <button type="button" className={button} onClick={onClose}>
          <X className="h-4 w-4" aria-hidden="true" />
          Close
        </button>
      </div>
      {children}
    </section>
  );
}

function Essentials({ rows }: { rows: [string, string][] }) {
  return (
    <dl className="mt-3 grid max-w-2xl grid-cols-[10rem_1fr] gap-y-1 text-sm">
      {rows.map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="text-[#605e5c]">{label}</dt>
          <dd className="break-all">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

const sections = (title: string) => <h3 className="mt-5 text-sm font-semibold">{title}</h3>;

// ---------- virtual networks ----------

export function VnetBlade({ item, state, dispatch, onClose }: { item: CloudVnet; state: CloudState; dispatch: Dispatch; onClose: () => void }) {
  const sub = item.subscriptionId;
  const fixed = { "resource-group": item.resourceGroup, vnet: item.name };
  const nsgs = state.nsgs.filter((nsg) => nsg.subscriptionId === sub && nsg.location === item.location).map((nsg) => nsg.name);
  const others = state.vnets.filter((vnet) => vnet.subscriptionId === sub && vnet !== item).map((vnet) => vnet.name);
  return (
    <BladeFrame title={item.name} type="Virtual network" onClose={onClose}>
      <Essentials rows={[["Resource group", item.resourceGroup], ["Location", item.location], ["Subscription", subName(state, sub)], ["Address space", item.addressSpace.join(", ")]]} />
      {sections("Subnets")}
      <Table label="Subnets" head={["Name", "IP address range", "Network security group"]}>
        {item.subnets.map((subnet) => (
          <tr key={subnet.name}>
            <td className={td}>{subnet.name}</td>
            <td className={td}>{subnet.prefix}</td>
            <td className={td}>{subnet.nsg ?? "None"}</td>
          </tr>
        ))}
      </Table>
      <h4 className="mt-3 text-xs font-semibold uppercase text-[#605e5c]">Add a subnet</h4>
      <OpForm op="subnet.create" sub={sub} state={state} dispatch={dispatch} fixed={fixed} submit="Add subnet" fields={[{ name: "name", label: "Subnet name" }, { name: "address-prefixes", label: "Address range (CIDR)", placeholder: "10.10.3.0/24" }, { name: "network-security-group", label: "Network security group", options: nsgs, optional: true }]} />
      {item.subnets.length && nsgs.length ? (
        <>
          <h4 className="mt-3 text-xs font-semibold uppercase text-[#605e5c]">Associate a network security group</h4>
          <OpForm op="subnet.nsg" sub={sub} state={state} dispatch={dispatch} fixed={fixed} submit="Save" fields={[{ name: "name", label: "Subnet", options: item.subnets.map((subnet) => subnet.name) }, { name: "network-security-group", label: "Network security group", options: nsgs }]} />
        </>
      ) : null}
      {sections("Peerings")}
      <Table label="Peerings" head={["Name", "Remote network", "Peering status"]}>
        {item.peerings.map((peering) => (
          <tr key={peering.name}>
            <td className={td}>{peering.name}</td>
            <td className={td}>{peering.remoteVnet}</td>
            <td className={td}>{peering.state}</td>
          </tr>
        ))}
      </Table>
      {others.length ? (
        <OpForm op="peering.create" sub={sub} state={state} dispatch={dispatch} fixed={fixed} submit="Add peering" fields={[{ name: "name", label: "Peering name" }, { name: "remote-vnet", label: "Remote virtual network", options: others }]} />
      ) : null}
      <ScopePanels state={state} scope={rid(sub, item.resourceGroup, "Microsoft.Network/virtualNetworks", item.name)} subscriptionId={sub} />
    </BladeFrame>
  );
}

// ---------- network security groups ----------

export function NsgBlade({ item, state, dispatch, onClose }: { item: CloudNsg; state: CloudState; dispatch: Dispatch; onClose: () => void }) {
  const sub = item.subscriptionId;
  const fixed = { "resource-group": item.resourceGroup, "nsg-name": item.name };
  const attached = state.vnets.flatMap((vnet) => vnet.subnets.filter((subnet) => subnet.nsg === item.name).map((subnet) => `${vnet.name}/${subnet.name}`));
  return (
    <BladeFrame title={item.name} type="Network security group" onClose={onClose}>
      <Essentials rows={[["Resource group", item.resourceGroup], ["Location", item.location], ["Subscription", subName(state, sub)], ["Associated subnets", attached.join(", ") || "None"]]} />
      {sections("Security rules")}
      <Table label="Security rules" head={["Priority", "Name", "Direction", "Port", "Protocol", "Source", "Action", ""]}>
        {[...item.rules].sort((a, b) => a.priority - b.priority).map((rule) => (
          <tr key={rule.name}>
            <td className={td}>{rule.priority}</td>
            <td className={td}>{rule.name}</td>
            <td className={td}>{rule.direction}</td>
            <td className={td}>{rule.destinationPort}</td>
            <td className={td}>{rule.protocol}</td>
            <td className={td}>{rule.source}</td>
            <td className={td}>{rule.access}</td>
            <td className={td}>
              <button type="button" className={button} aria-label={`Delete rule ${rule.name}`} onClick={() => dispatch({ type: "portal.op", op: "nsg.rule.delete", params: { ...fixed, name: rule.name, subscription: sub } })}>
                Delete
              </button>
            </td>
          </tr>
        ))}
      </Table>
      <h4 className="mt-3 text-xs font-semibold uppercase text-[#605e5c]">Add a rule</h4>
      <OpForm
        op="nsg.rule.create"
        sub={sub}
        state={state}
        dispatch={dispatch}
        fixed={fixed}
        submit="Add rule"
        fields={[
          { name: "name", label: "Name" },
          { name: "priority", label: "Priority (100 to 4096)", initial: "200" },
          { name: "direction", label: "Direction", options: ["Inbound", "Outbound"], initial: "Inbound" },
          { name: "access", label: "Action", options: ["Allow", "Deny"], initial: "Allow" },
          { name: "protocol", label: "Protocol", options: ["Tcp", "Udp", "Icmp", "*"], initial: "Tcp" },
          { name: "source-address-prefixes", label: "Source (address or *)", initial: "*", optional: true },
          { name: "destination-port-ranges", label: "Destination port", placeholder: "443", initial: "*" },
        ]}
      />
      <ScopePanels state={state} scope={rid(sub, item.resourceGroup, "Microsoft.Network/networkSecurityGroups", item.name)} subscriptionId={sub} />
    </BladeFrame>
  );
}

// ---------- virtual machines ----------

export function VmBlade({ item, state, dispatch, onClose }: { item: CloudVm; state: CloudState; dispatch: Dispatch; onClose: () => void }) {
  const sub = item.subscriptionId;
  const id = rid(sub, item.resourceGroup, "Microsoft.Compute/virtualMachines", item.name);
  const power = (action: string) => dispatch({ type: "portal.op", op: "vm.power", params: { name: item.name, "resource-group": item.resourceGroup, action, subscription: sub } });
  const cpu = metricSeries(state, id, "Percentage CPU");
  const status = item.powerState === "running" ? "Running" : item.powerState === "stopped" ? "Stopped" : "Stopped (deallocated)";
  return (
    <BladeFrame title={item.name} type="Virtual machine" onClose={onClose}>
      <Essentials rows={[["Status", status], ["Resource group", item.resourceGroup], ["Location", item.location], ["Subscription", subName(state, sub)], ["Size", item.size], ["Operating system", item.os], ["Virtual network / subnet", item.vnet ? `${item.vnet} / ${item.subnet}` : "None"]]} />
      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Power actions">
        <button type="button" className={button} onClick={() => power("start")} disabled={item.powerState === "running"}>
          Start
        </button>
        <button type="button" className={button} onClick={() => power("stop")} disabled={item.powerState !== "running"}>
          Stop
        </button>
        <button type="button" className={button} onClick={() => power("deallocate")} disabled={item.powerState === "deallocated"}>
          Deallocate
        </button>
      </div>
      {item.powerState === "stopped" ? <p className="mt-2 max-w-xl text-sm text-[#8a3b00]">This VM is stopped but still allocated, so compute is still billed. Deallocate it to stop the compute charge.</p> : null}
      {sections("Resize")}
      <OpForm op="vm.resize" sub={sub} state={state} dispatch={dispatch} fixed={{ name: item.name, "resource-group": item.resourceGroup }} submit="Resize" fields={[{ name: "size", label: "Size", options: Object.keys(VM_SIZES), initial: item.size }]} />
      {sections("Metrics: Percentage CPU")}
      {cpu && cpu.length ? <p className="text-sm">Hourly average: {cpu.map((point) => `${point.average}%`).join(", ")}</p> : <p className="text-sm text-[#605e5c]">No data. A VM that is not running reports no metrics.</p>}
      <ScopePanels state={state} scope={id} subscriptionId={sub} />
    </BladeFrame>
  );
}

// ---------- storage ----------

export function StorageBlade({ item, state, dispatch, onClose }: { item: CloudStorage; state: CloudState; dispatch: Dispatch; onClose: () => void }) {
  const sub = item.subscriptionId;
  return (
    <BladeFrame title={item.name} type="Storage account" onClose={onClose}>
      <Essentials rows={[["Resource group", item.resourceGroup], ["Location", item.location], ["Subscription", subName(state, sub)], ["Replication (SKU)", item.sku], ["Access tier", item.accessTier]]} />
      {sections("Access tier")}
      <OpForm op="storage.tier" sub={sub} state={state} dispatch={dispatch} fixed={{ name: item.name }} submit="Apply" fields={[{ name: "access-tier", label: "Default access tier", options: ["Hot", "Cool"], initial: item.accessTier }]} />
      {sections("Containers")}
      <Table label="Containers" head={["Name", "Public access level"]}>
        {item.containers.map((container) => (
          <tr key={container.name}>
            <td className={td}>{container.name}</td>
            <td className={td}>{container.publicAccess === "blob" ? "Blob (anonymous read)" : "Private (no anonymous access)"}</td>
          </tr>
        ))}
      </Table>
      <OpForm op="container.create" sub={sub} state={state} dispatch={dispatch} fixed={{ "account-name": item.name }} submit="Create container" fields={[{ name: "name", label: "Container name" }, { name: "public-access", label: "Public access level", options: ["off", "blob"], initial: "off" }]} />
      <ScopePanels state={state} scope={rid(sub, item.resourceGroup, "Microsoft.Storage/storageAccounts", item.name)} subscriptionId={sub} />
    </BladeFrame>
  );
}

// ---------- list pages ----------

export type OpenBlade = (kind: "vnet" | "nsg" | "vm" | "storage", name: string, subscriptionId: string) => void;

export function VnetsView({ state, dispatch, sub, open }: { state: CloudState; dispatch: Dispatch; sub: string; open: OpenBlade }) {
  const [creating, setCreating] = useState(false);
  const items = state.vnets.filter((item) => item.subscriptionId === sub);
  return (
    <section className="p-4" aria-labelledby="v-vnets">
      <ListHeader id="v-vnets" title="Virtual networks" creating={creating} onCreate={() => setCreating(!creating)} />
      {creating ? (
        <OpForm op="vnet.create" sub={sub} state={state} dispatch={dispatch} review submit="Create" onDone={() => setCreating(false)} fields={[{ name: "resource-group", label: "Resource group", options: groupNames(state, sub) }, { name: "name", label: "Name" }, { name: "location", label: "Region", options: LOCATIONS, optional: true }, { name: "address-prefixes", label: "Address space (CIDR)", initial: "10.0.0.0/16" }, { name: "subnet-name", label: "First subnet name", optional: true }, { name: "subnet-prefixes", label: "First subnet range", optional: true }, { name: "tags", label: "Tags (name=value, space separated)", optional: true }]} />
      ) : null}
      <Table label="Virtual networks" head={["Name", "Resource group", "Location", "Address space", "Subnets"]}>
        {items.map((item) => (
          <tr key={item.name + item.resourceGroup}>
            <td className={td}>
              <button type="button" className={link} onClick={() => open("vnet", item.name, sub)}>
                {item.name}
              </button>
            </td>
            <td className={td}>{item.resourceGroup}</td>
            <td className={td}>{item.location}</td>
            <td className={td}>{item.addressSpace.join(", ")}</td>
            <td className={td}>{item.subnets.length}</td>
          </tr>
        ))}
      </Table>
    </section>
  );
}

export function NsgsView({ state, dispatch, sub, open }: { state: CloudState; dispatch: Dispatch; sub: string; open: OpenBlade }) {
  const [creating, setCreating] = useState(false);
  return (
    <section className="p-4" aria-labelledby="v-nsgs">
      <ListHeader id="v-nsgs" title="Network security groups" creating={creating} onCreate={() => setCreating(!creating)} />
      {creating ? <OpForm op="nsg.create" sub={sub} state={state} dispatch={dispatch} review submit="Create" onDone={() => setCreating(false)} fields={[{ name: "resource-group", label: "Resource group", options: groupNames(state, sub) }, { name: "name", label: "Name" }, { name: "location", label: "Region", options: LOCATIONS, optional: true }, { name: "tags", label: "Tags (name=value, space separated)", optional: true }]} /> : null}
      <Table label="Network security groups" head={["Name", "Resource group", "Location", "Rules"]}>
        {state.nsgs.filter((item) => item.subscriptionId === sub).map((item) => (
          <tr key={item.name + item.resourceGroup}>
            <td className={td}>
              <button type="button" className={link} onClick={() => open("nsg", item.name, sub)}>
                {item.name}
              </button>
            </td>
            <td className={td}>{item.resourceGroup}</td>
            <td className={td}>{item.location}</td>
            <td className={td}>{item.rules.length}</td>
          </tr>
        ))}
      </Table>
    </section>
  );
}

export function VmsView({ state, dispatch, sub, open }: { state: CloudState; dispatch: Dispatch; sub: string; open: OpenBlade }) {
  const [creating, setCreating] = useState(false);
  const vnets = state.vnets.filter((item) => item.subscriptionId === sub);
  return (
    <section className="p-4" aria-labelledby="v-vms">
      <ListHeader id="v-vms" title="Virtual machines" creating={creating} onCreate={() => setCreating(!creating)} />
      {creating ? (
        <OpForm op="vm.create" sub={sub} state={state} dispatch={dispatch} review submit="Create" onDone={() => setCreating(false)} fixed={{ "generate-ssh-keys": "true" }} fields={[{ name: "resource-group", label: "Resource group", options: groupNames(state, sub) }, { name: "name", label: "Virtual machine name" }, { name: "location", label: "Region", options: LOCATIONS, optional: true }, { name: "zone", label: "Availability zone", options: ["1", "2", "3"], optional: true }, { name: "image", label: "Image", options: ["Ubuntu2204", "Win2022Datacenter"], initial: "Ubuntu2204" }, { name: "size", label: "Size", options: Object.keys(VM_SIZES), initial: "Standard_B2s" }, { name: "admin-username", label: "Administrator username" }, { name: "admin-password", label: "Password (Windows images)", type: "password", optional: true }, { name: "vnet", label: "Virtual network", options: vnets.map((item) => item.name), optional: true }, { name: "subnet", label: "Subnet", options: [...new Set(vnets.flatMap((item) => item.subnets.map((subnet) => subnet.name)))], optional: true }, { name: "tags", label: "Tags (name=value, space separated)", optional: true }]} />
      ) : null}
      <Table label="Virtual machines" head={["Name", "Resource group", "Location", "Size", "Status"]}>
        {state.vms.filter((item) => item.subscriptionId === sub).map((item) => (
          <tr key={item.name + item.resourceGroup}>
            <td className={td}>
              <button type="button" className={link} onClick={() => open("vm", item.name, sub)}>
                {item.name}
              </button>
            </td>
            <td className={td}>{item.resourceGroup}</td>
            <td className={td}>{item.location}</td>
            <td className={td}>{item.size}</td>
            <td className={td}>{item.powerState === "running" ? "Running" : item.powerState === "stopped" ? "Stopped" : "Stopped (deallocated)"}</td>
          </tr>
        ))}
      </Table>
    </section>
  );
}

export function StorageView({ state, dispatch, sub, open }: { state: CloudState; dispatch: Dispatch; sub: string; open: OpenBlade }) {
  const [creating, setCreating] = useState(false);
  return (
    <section className="p-4" aria-labelledby="v-storage">
      <ListHeader id="v-storage" title="Storage accounts" creating={creating} onCreate={() => setCreating(!creating)} />
      {creating ? <OpForm op="storage.create" sub={sub} state={state} dispatch={dispatch} review submit="Create" onDone={() => setCreating(false)} fields={[{ name: "resource-group", label: "Resource group", options: groupNames(state, sub) }, { name: "name", label: "Storage account name", placeholder: "3 to 24 lower-case letters and digits" }, { name: "location", label: "Region", options: LOCATIONS, optional: true }, { name: "sku", label: "Redundancy", options: ["Standard_LRS", "Standard_GRS", "Standard_ZRS", "Premium_LRS"], initial: "Standard_LRS" }, { name: "access-tier", label: "Default access tier", options: ["Hot", "Cool"], initial: "Hot" }, { name: "tags", label: "Tags (name=value, space separated)", optional: true }]} /> : null}
      <Table label="Storage accounts" head={["Name", "Resource group", "Location", "Redundancy", "Access tier"]}>
        {state.storage.filter((item) => item.subscriptionId === sub).map((item) => (
          <tr key={item.name}>
            <td className={td}>
              <button type="button" className={link} onClick={() => open("storage", item.name, sub)}>
                {item.name}
              </button>
            </td>
            <td className={td}>{item.resourceGroup}</td>
            <td className={td}>{item.location}</td>
            <td className={td}>{item.sku}</td>
            <td className={td}>{item.accessTier}</td>
          </tr>
        ))}
      </Table>
    </section>
  );
}

export function IamView({ state, dispatch, sub }: { state: CloudState; dispatch: Dispatch; sub: string }) {
  const scopes = [`/subscriptions/${sub}`, ...state.resourceGroups.filter((item) => item.subscriptionId === sub).map((item) => `/subscriptions/${sub}/resourceGroups/${item.name}`)];
  const [scope, setScope] = useState(scopes[0]);
  const [who, setWho] = useState(KNOWN_PRINCIPALS[1]);
  const [action, setAction] = useState("Microsoft.Compute/virtualMachines/write");
  const here = scopes.includes(scope) ? scope : scopes[0];
  const covering = state.roleAssignments.filter((item) => scopeCovers(item.scope, here));
  const allowed = canDo(state, who, action, here);
  return (
    <section className="p-4" aria-labelledby="v-iam">
      <Heading id="v-iam">Access control (IAM)</Heading>
      <label htmlFor="iam-scope" className="mt-3 block text-xs font-semibold">
        Scope
      </label>
      <select id="iam-scope" className={`${input} max-w-xl`} value={here} onChange={(event) => setScope(event.target.value)}>
        {scopes.map((item) => (
          <option key={item} value={item}>
            {item.replace(`/subscriptions/${sub}`, subName(state, sub))}
          </option>
        ))}
      </select>
      <Table label="Role assignments" head={["Principal", "Role", "Assigned at", ""]}>
        {covering.map((item) => (
          <tr key={item.id}>
            <td className={td}>{item.principal}</td>
            <td className={td}>{item.role}</td>
            <td className={td}>{item.scope.toLowerCase() === here.toLowerCase() ? "This scope" : "Inherited"}</td>
            <td className={td}>
              <button type="button" className={button} aria-label={`Remove ${item.role} from ${item.principal}`} onClick={() => dispatch({ type: "portal.op", op: "role.delete", params: { assignee: item.principal, role: item.role, scope: item.scope, subscription: sub } })}>
                Remove
              </button>
            </td>
          </tr>
        ))}
      </Table>
      <h3 className="mt-5 text-sm font-semibold">Add role assignment</h3>
      <OpForm key={here} op="role.create" sub={sub} state={state} dispatch={dispatch} fixed={{ scope: here }} submit="Review + assign" fields={[{ name: "role", label: "Role", options: ROLES }, { name: "assignee", label: "Member", options: KNOWN_PRINCIPALS }]} />
      <h3 className="mt-5 text-sm font-semibold">Check access</h3>
      <div className="mt-2 grid max-w-xl gap-2">
        <label htmlFor="iam-who" className="text-xs font-semibold">
          User
        </label>
        <select id="iam-who" className={input} value={who} onChange={(event) => setWho(event.target.value)}>
          {KNOWN_PRINCIPALS.map((item) => (
            <option key={item}>{item}</option>
          ))}
        </select>
        <label htmlFor="iam-action" className="text-xs font-semibold">
          Action
        </label>
        <select id="iam-action" className={input} value={action} onChange={(event) => setAction(event.target.value)}>
          {["Microsoft.Compute/virtualMachines/read", "Microsoft.Compute/virtualMachines/write", "Microsoft.Network/virtualNetworks/write", "Microsoft.Storage/storageAccounts/write", "Microsoft.Authorization/roleAssignments/write"].map((item) => (
            <option key={item}>{item}</option>
          ))}
        </select>
        <p role="status" className={`rounded px-3 py-2 text-sm ${allowed ? "bg-[#dff6dd] text-[#0b5a0b]" : "bg-[#fdf3f4] text-[#a4262c]"}`}>
          {who} {allowed ? "can" : "cannot"} perform this action at this scope.
        </p>
      </div>
    </section>
  );
}

export function PolicyView({ state, dispatch, sub }: { state: CloudState; dispatch: Dispatch; sub: string }) {
  const scopes = [`/subscriptions/${sub}`, ...state.resourceGroups.filter((item) => item.subscriptionId === sub).map((item) => `/subscriptions/${sub}/resourceGroups/${item.name}`)];
  return (
    <section className="p-4" aria-labelledby="v-policy">
      <Heading id="v-policy">Policy</Heading>
      <p className="mt-1 text-sm text-[#323130]">An assignment applies a policy at a scope. Deny stops a deployment that breaks the rule; Audit only reports it.</p>
      <Table label="Policy assignments" head={["Name", "Policy", "Scope", "Effect", "Parameter"]}>
        {state.policies.filter((item) => item.scope.includes(sub)).map((item) => (
          <tr key={item.name + item.scope}>
            <td className={td}>{item.name}</td>
            <td className={td}>{item.definition === "allowed-locations" ? "Allowed locations" : "Require a tag on resources"}</td>
            <td className={td}>{item.scope.replace(`/subscriptions/${sub}`, subName(state, sub))}</td>
            <td className={td}>{item.effect}</td>
            <td className={td}>{item.parameter}</td>
          </tr>
        ))}
      </Table>
      <h3 className="mt-5 text-sm font-semibold">Assign a policy</h3>
      <OpForm op="policy.create" sub={sub} state={state} dispatch={dispatch} submit="Assign" fields={[{ name: "name", label: "Assignment name" }, { name: "policy", label: "Policy", options: ["allowed-locations", "require-tag"] }, { name: "parameter", label: "Parameter (locations, or the tag name)" }, { name: "scope", label: "Scope", options: scopes }, { name: "effect", label: "Effect", options: ["Deny", "Audit"], initial: "Deny" }]} />
    </section>
  );
}

export function MonitorView({ state, dispatch, sub }: { state: CloudState; dispatch: Dispatch; sub: string }) {
  const vmIds = state.vms.filter((item) => item.subscriptionId === sub).map((item) => rid(sub, item.resourceGroup, "Microsoft.Compute/virtualMachines", item.name));
  return (
    <section className="p-4" aria-labelledby="v-monitor">
      <Heading id="v-monitor">Monitor</Heading>
      <h3 className="mt-3 text-sm font-semibold">Alert rules</h3>
      <Table label="Alert rules" head={["Name", "Resource group", "Condition", "Severity", "Status"]}>
        {state.alerts.filter((item) => item.subscriptionId === sub).map((item) => (
          <tr key={item.name + item.resourceGroup}>
            <td className={td}>{item.name}</td>
            <td className={td}>{item.resourceGroup}</td>
            <td className={td}>{`${item.metric} ${item.operator === "GreaterThan" ? ">" : "<"} ${item.threshold}`}</td>
            <td className={td}>Sev {item.severity}</td>
            <td className={td}>{item.enabled ? "Enabled" : "Disabled"}</td>
          </tr>
        ))}
      </Table>
      <h3 className="mt-4 text-sm font-semibold">Create an alert rule</h3>
      <OpForm op="alert.create" sub={sub} state={state} dispatch={dispatch} submit="Create alert rule" fields={[{ name: "resource-group", label: "Resource group", options: groupNames(state, sub) }, { name: "name", label: "Alert rule name" }, { name: "scopes", label: "Target virtual machine (resource ID)", options: vmIds }, { name: "condition", label: "Condition", initial: `avg ${METRICS[0]} > 80` }, { name: "severity", label: "Severity (0 critical to 4 verbose)", initial: "2" }]} />
      <h3 className="mt-5 text-sm font-semibold">Activity log</h3>
      <Table label="Activity log" head={["Operation", "Status", "Caller", "Resource"]}>
        {state.activity.filter((item) => item.subscriptionId === sub).slice(-15).reverse().map((item) => (
          <tr key={item.seq}>
            <td className={td}>{item.operation}</td>
            <td className={td}>{item.status}</td>
            <td className={td}>{item.caller}</td>
            <td className={`${td} break-all`}>{item.resourceId.split("/").slice(-1)[0]}</td>
          </tr>
        ))}
      </Table>
    </section>
  );
}

export function CostView({ state, sub }: { state: CloudState; sub: string }) {
  const rows = costRows(state, sub);
  const total = rows.reduce((sum, row) => sum + row.cost, 0);
  const byGroup = new Map<string, number>();
  for (const row of rows) byGroup.set(row.resourceGroup, (byGroup.get(row.resourceGroup) ?? 0) + row.cost);
  return (
    <section className="p-4" aria-labelledby="v-cost">
      <Heading id="v-cost">Cost analysis</Heading>
      <p className="mt-1 text-sm text-[#323130]">Monthly cost in sample units. These are teaching figures, not real prices.</p>
      <p role="status" className="mt-3 text-lg font-semibold">
        {subName(state, sub)}: {total} units a month
      </p>
      <Table label="Cost by resource group" head={["Resource group", "Cost (units)"]}>
        {[...byGroup].map(([group, cost]) => (
          <tr key={group}>
            <td className={td}>{group}</td>
            <td className={td}>{cost}</td>
          </tr>
        ))}
      </Table>
      <Table label="Cost by resource" head={["Resource", "Meter", "Resource group", "Cost (units)"]}>
        {rows.map((row) => (
          <tr key={`${row.resource}-${row.meter}`}>
            <td className={td}>{row.resource}</td>
            <td className={td}>{row.meter}</td>
            <td className={td}>{row.resourceGroup}</td>
            <td className={td}>{row.cost}</td>
          </tr>
        ))}
      </Table>
    </section>
  );
}
