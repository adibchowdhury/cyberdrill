import type { TicketPriority } from "@/lib/path/data";
import { ticketTypeLabel } from "@/lib/path/apps";

export function TypeChip({ type, light = false }: { type: string; light?: boolean }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${light ? "bg-[#f3f3f3] text-[#1b1b1b]" : "bg-raised text-foreground"}`}>
      {ticketTypeLabel(type)}
    </span>
  );
}

export function PriorityChip({ priority, light = false }: { priority: TicketPriority | string; light?: boolean }) {
  const tone = light
    ? priority === "Critical"
      ? "bg-[#fee2e2] text-[#991b1b]"
      : priority === "High"
        ? "bg-[#fef3c7] text-[#92400e]"
        : "bg-[#f3f3f3] text-[#1b1b1b]"
    : priority === "Critical"
      ? "bg-danger/15 text-danger"
      : priority === "High"
        ? "bg-warning/15 text-warning-text"
        : "bg-raised text-foreground";
  return <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${tone}`}>{priority}</span>;
}
