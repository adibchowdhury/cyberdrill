export function WorkplaceLoading({ progress }: { progress: number }) {
  const width = Math.max(8, Math.min(100, progress));
  return (
    <div className="grid justify-items-center gap-3 rounded-xl border border-line bg-surface px-6 py-5 text-center shadow-sm">
      <p className="text-sm font-medium text-foreground">Loading workplace...</p>
      <div className="h-1.5 w-40 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(width)}>
        <div className="h-full rounded-full bg-primary" style={{ width: `${width}%` }} />
      </div>
    </div>
  );
}
