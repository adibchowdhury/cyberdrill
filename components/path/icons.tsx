import {
  AlertTriangle,
  ClipboardList,
  Cloud,
  Code,
  Cpu,
  Download,
  Folder,
  HardDrive,
  Key,
  LayoutGrid,
  Lock,
  Mail,
  Monitor,
  Network,
  RefreshCw,
  Search,
  Server,
  Shield,
  Terminal,
  Users,
  Wifi,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import type { IconName } from "@/lib/path/data";

const icons: Record<IconName, LucideIcon> = {
  AlertTriangle,
  ClipboardList,
  Cloud,
  Code,
  Cpu,
  Download,
  Folder,
  HardDrive,
  Key,
  LayoutGrid,
  Lock,
  Mail,
  Monitor,
  Network,
  RefreshCw,
  Search,
  Server,
  Shield,
  Terminal,
  Users,
  Wifi,
  Wrench,
};

export function PathIcon({ name, className }: { name: IconName; className?: string }) {
  const Icon = icons[name];
  return <Icon className={className} strokeWidth={1.75} aria-hidden="true" />;
}
