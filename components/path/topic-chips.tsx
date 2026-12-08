export function TopicChips({ topics }: { topics: string[] }) {
  const shown = topics.slice(0, 6);
  const extra = topics.length - shown.length;
  return (
    <ul className="mt-2 flex flex-wrap gap-1.5">
      {shown.map((topic) => (
        <li key={topic} className="rounded-full bg-surface px-2 py-0.5 text-xs text-muted">
          {topic}
        </li>
      ))}
      {extra > 0 ? <li className="px-1 py-0.5 text-xs text-muted">+{extra}</li> : null}
    </ul>
  );
}
