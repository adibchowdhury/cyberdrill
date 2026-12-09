import { Activity, ClipboardList, Cloud, GitBranch, Monitor, Network, Route, Server, Settings, ShieldCheck, Wifi, type LucideIcon } from "lucide-react";
import type { PhaseIcon } from "@/lib/path/data";

const icons: Record<PhaseIcon, LucideIcon> = {
  Activity,
  ClipboardList,
  Cloud,
  GitBranch,
  Monitor,
  Network,
  Route,
  Server,
  Settings,
  ShieldCheck,
  Wifi,
};

export function PathIcon({ name, className }: { name: PhaseIcon; className?: string }) {
  const Icon = icons[name];
  return <Icon className={className} strokeWidth={1.75} aria-hidden="true" />;
}
