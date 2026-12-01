/** Three totals of my shadowing practice. */
export function PracticeStats({ videos, sentences, finished }: { videos: number; sentences: number; finished: number }) {
  const items = [
    { label: "Video đã học", value: videos },
    { label: "Câu đã luyện nói", value: sentences },
    { label: "Video đã học xong", value: finished },
  ];
  return (
    <dl className="grid grid-cols-3 gap-3">
      {items.map((s) => (
        <div key={s.label} className="flex flex-col-reverse rounded-3xl border border-[var(--border)] bg-[var(--background-1)] p-4 text-center">
          <dt className="mt-1 text-xs text-[var(--muted-foreground)]">{s.label}</dt>
          <dd className="text-3xl font-extrabold tabular-nums text-[var(--primary)]">{s.value}</dd>
        </div>
      ))}
    </dl>
  );
}
