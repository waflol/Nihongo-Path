/** Three totals of my shadowing practice, as one slim strip. */
export function PracticeStats({ videos, sentences, finished }: { videos: number; sentences: number; finished: number }) {
  const items = [
    { label: "Video đã học", value: videos },
    { label: "Câu đã luyện nói", value: sentences },
    { label: "Video học xong", value: finished },
  ];
  return (
    <dl className="grid grid-cols-3 divide-x divide-[var(--border)] overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--background-1)] lg:w-fit">
      {items.map((s) => (
        <div key={s.label} className="flex flex-col-reverse items-center px-3 py-2.5 text-center lg:flex-row lg:gap-3 lg:px-6 lg:py-3">
          <dt className="text-xs text-[var(--muted-foreground)]">{s.label}</dt>
          <dd className="text-xl font-extrabold tabular-nums text-[var(--primary)] lg:text-2xl">{s.value}</dd>
        </div>
      ))}
    </dl>
  );
}
