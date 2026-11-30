"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  errorLines,
  formatClock,
  parseClock,
  SHADOWING_LEVELS,
  type AdminLesson,
  type Rights,
  type ShadowingSegment,
  type SourceKind,
} from "@/components/learn/shadowing-types";

/**
 * Admin `/admin/shadowing` (NP-703, plan-shadowing §4.2): list lessons, create /
 * edit one (type sentences, or paste / upload SRT-VTT and preview it with
 * errors by line), suggest readings, draft → publish. Every write is audited
 * by the API.
 */

const fieldClass =
  "rounded-lg border border-[var(--border)] bg-[var(--background-1)] px-3 py-2 text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] focus:border-[var(--primary-focus)] focus:outline-none focus:ring-1 focus:ring-[var(--primary-focus)]";
const cellClass =
  "w-full rounded-md border border-transparent bg-transparent px-1.5 py-1 text-sm text-[var(--foreground)] hover:border-[var(--border)] focus:border-[var(--primary-focus)] focus:outline-none";
const button =
  "rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs font-semibold text-[var(--foreground)] hover:bg-[var(--layer-hover)] disabled:cursor-not-allowed disabled:opacity-40";
const primary =
  "rounded-lg bg-[var(--primary)] px-3 py-1.5 text-xs font-semibold text-[var(--primary-foreground)] hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40";

const RIGHTS: { value: Rights; label: string }[] = [
  { value: "own", label: "Của mình (own)" },
  { value: "licensed", label: "Có giấy phép (licensed)" },
  { value: "reference", label: "Chỉ tham khảo — không xuất bản (reference)" },
];

function StatusBadge({ status }: { status: AdminLesson["status"] }) {
  return status === "published" ? (
    <span className="rounded-md bg-emerald-100 px-1.5 py-0.5 text-[11px] font-semibold text-emerald-800">Đã xuất bản</span>
  ) : (
    <span className="rounded-md bg-amber-100 px-1.5 py-0.5 text-[11px] font-semibold text-amber-800">Nháp</span>
  );
}

export function ShadowingAdminConsole() {
  const [editing, setEditing] = useState<{ id: string | null } | null>(null);
  if (editing) return <LessonEditor key={editing.id ?? "new"} id={editing.id} onClose={() => setEditing(null)} onCreated={(id) => setEditing({ id })} />;
  return <LessonList onOpen={(id) => setEditing({ id })} />;
}

// ------------------------------------------------------------------- list

function LessonList({ onOpen }: { onOpen: (id: string | null) => void }) {
  const [status, setStatus] = useState("");
  const [level, setLevel] = useState("");
  const [q, setQ] = useState("");
  const [lessons, setLessons] = useState<AdminLesson[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    const params = new URLSearchParams();
    if (status) params.set("status", status);
    if (level) params.set("level", level);
    if (q.trim()) params.set("q", q.trim());
    const t = setTimeout(() => {
      fetch(`/api/admin/shadowing/lessons?${params}`, { cache: "no-store" })
        .then(async (res) => {
          if (!res.ok) throw new Error((await errorLines(res, "Không tải được danh sách bài"))[0]);
          const list = (await res.json()) as AdminLesson[];
          if (alive) {
            setLessons(Array.isArray(list) ? list : []);
            setError(null);
          }
        })
        .catch((e: Error) => alive && setError(e.message));
    }, 250);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [status, level, q]);

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--foreground)]">Bài shadowing</h1>
          <p className="mt-1 text-sm text-[var(--muted-foreground)]">
            Bài học = âm thanh + danh sách câu có mốc thời gian. Người học chỉ thấy bài đã xuất bản.
          </p>
        </div>
        <button type="button" className={primary} onClick={() => onOpen(null)}>
          + Tạo bài mới
        </button>
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        <select className={fieldClass} value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Trạng thái">
          <option value="">Mọi trạng thái</option>
          <option value="draft">Nháp</option>
          <option value="published">Đã xuất bản</option>
        </select>
        <select className={fieldClass} value={level} onChange={(e) => setLevel(e.target.value)} aria-label="Cấp độ">
          <option value="">Mọi cấp</option>
          {SHADOWING_LEVELS.map((l) => (
            <option key={l}>{l}</option>
          ))}
        </select>
        <input className={`${fieldClass} min-w-56 flex-1`} placeholder="Tìm theo tên bài…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      {error && <p role="alert" className="mt-4 rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {!error && lessons === null && <p className="py-10 text-center text-sm text-[var(--muted-foreground)]">Đang tải…</p>}
      {lessons && lessons.length === 0 && (
        <p className="mt-6 rounded-2xl border border-dashed border-[var(--border)] p-8 text-center text-sm text-[var(--muted-foreground)]">Chưa có bài nào.</p>
      )}
      {lessons && lessons.length > 0 && (
        <div className="mt-4 overflow-x-auto rounded-2xl border border-[var(--border)]">
          <table className="w-full text-sm">
            <thead className="bg-[var(--background-1)] text-left text-xs text-[var(--muted-foreground)]">
              <tr>
                <th className="px-3 py-2 font-medium">Tên bài</th>
                <th className="px-3 py-2 font-medium">Cấp</th>
                <th className="px-3 py-2 font-medium">Nguồn</th>
                <th className="px-3 py-2 font-medium">Số câu</th>
                <th className="px-3 py-2 font-medium">Trạng thái</th>
                <th className="px-3 py-2 font-medium">Sửa lúc</th>
              </tr>
            </thead>
            <tbody>
              {lessons.map((l) => (
                <tr key={l._id} className="cursor-pointer border-t border-[var(--border)] hover:bg-[var(--layer-hover)]" onClick={() => onOpen(l._id)}>
                  <td className="px-3 py-2 font-medium text-[var(--foreground)]">{l.title}</td>
                  <td className="px-3 py-2">{l.level}</td>
                  <td className="px-3 py-2 text-xs">
                    {l.source.kind === "audio" ? "Âm thanh" : l.source.kind === "tts" ? "Giọng máy" : "YouTube"}
                    {l.source.rights === "reference" ? " · reference" : ""}
                  </td>
                  <td className="px-3 py-2 tabular-nums">{l.segmentCount}</td>
                  <td className="px-3 py-2"><StatusBadge status={l.status} /></td>
                  <td className="px-3 py-2 text-xs text-[var(--muted-foreground)]">{l.updatedAt ? new Date(l.updatedAt).toLocaleString("vi-VN") : ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ----------------------------------------------------------------- editor

type Row = { key: number; text: string; reading: string; translation: string; start: string; end: string };
type Asset = { _id: string; fileName: string; label?: string; level?: string; size: number };
type Form = { title: string; description: string; level: string; tags: string; kind: SourceKind; assetId: string; rights: Rights; attribution: string };

let rowKey = 0;
const toRow = (s: ShadowingSegment): Row => ({
  key: ++rowKey,
  text: s.text,
  reading: s.reading ?? "",
  translation: s.translation ?? "",
  start: s.startMs !== undefined ? formatClock(s.startMs, true) : "",
  end: s.endMs !== undefined ? formatClock(s.endMs, true) : "",
});

const EMPTY_FORM: Form = { title: "", description: "", level: "N5", tags: "", kind: "tts", assetId: "", rights: "own", attribution: "" };

function LessonEditor({ id, onClose, onCreated }: { id: string | null; onClose: () => void; onCreated: (id: string) => void }) {
  const [form, setForm] = useState<Form>(EMPTY_FORM);
  const [rows, setRows] = useState<Row[]>([]);
  const [status, setStatus] = useState<AdminLesson["status"] | null>(null);
  const [loading, setLoading] = useState(!!id);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [subtitle, setSubtitle] = useState("");
  const [parseErrors, setParseErrors] = useState<{ line: number; message: string }[]>([]);
  const [parsed, setParsed] = useState<ShadowingSegment[] | null>(null);
  const [quick, setQuick] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const audioRef = useRef<HTMLAudioElement>(null);
  const stopAt = useRef<number | null>(null);

  const set = (patch: Partial<Form>) => setForm((f) => ({ ...f, ...patch }));
  const timed = form.kind !== "tts";

  const loadAssets = useCallback(async () => {
    const res = await fetch("/api/exam-audio", { cache: "no-store" }).catch(() => null);
    const list = res?.ok ? ((await res.json()) as Asset[]) : [];
    setAssets(Array.isArray(list) ? list : []);
  }, []);

  useEffect(() => {
    // Upload list for the audio picker; the state is set once the request settles.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadAssets();
  }, [loadAssets]);

  useEffect(() => {
    if (!id) return;
    let alive = true;
    fetch(`/api/admin/shadowing/lessons/${id}`, { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new Error((await errorLines(res, "Không tải được bài"))[0]);
        const l = (await res.json()) as AdminLesson;
        if (!alive) return;
        setForm({
          title: l.title,
          description: l.description ?? "",
          level: l.level,
          tags: l.tags.join(", "),
          kind: l.source.kind,
          assetId: l.source.assetId ?? "",
          rights: l.source.rights,
          attribution: l.source.attribution ?? "",
        });
        setRows((l.segments ?? []).map(toRow));
        setStatus(l.status);
      })
      .catch((e: Error) => alive && setErrors([e.message]))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [id]);

  // ----- sentences

  const updateRow = (key: number, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const removeRow = (key: number) => setRows((rs) => rs.filter((r) => r.key !== key));
  const addRow = () => setRows((rs) => [...rs, toRow({ text: "" })]);

  const addQuick = () => {
    const lines = quick
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l) => {
        const [text, ...rest] = l.split("|");
        return toRow({ text: text.trim(), translation: rest.join("|").trim() || undefined });
      });
    setRows((rs) => [...rs, ...lines]);
    setQuick("");
  };

  const parse = async () => {
    setBusy(true);
    setParseErrors([]);
    setParsed(null);
    try {
      const res = await fetch("/api/admin/shadowing/parse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: subtitle }),
      });
      if (!res.ok) {
        setParseErrors((await errorLines(res, "Không đọc được phụ đề")).map((message) => ({ line: 0, message })));
        return;
      }
      const r = (await res.json()) as { segments: ShadowingSegment[]; errors: { line: number; message: string }[] };
      setParseErrors(r.errors);
      if (r.errors.length === 0 && rows.length === 0) setRows(r.segments.map(toRow));
      else setParsed(r.segments);
    } finally {
      setBusy(false);
    }
  };

  const suggestReadings = async () => {
    const targets = rows.filter((r) => r.text.trim() && !r.reading.trim());
    if (!targets.length) return setNotice("Mọi câu đã có cách đọc.");
    setBusy(true);
    try {
      const res = await fetch("/api/admin/shadowing/readings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ texts: targets.map((r) => r.text.trim()) }),
      });
      if (!res.ok) return setErrors(await errorLines(res, "Không gợi ý được cách đọc"));
      const { readings } = (await res.json()) as { readings: string[] };
      const byKey = new Map(targets.map((r, i) => [r.key, readings[i] ?? ""]));
      setRows((rs) => rs.map((r) => (byKey.get(r.key) ? { ...r, reading: byKey.get(r.key)! } : r)));
      setNotice(`Đã gợi ý cách đọc cho ${readings.filter(Boolean).length} câu (câu không có kanji thì để trống). Hãy soát lại.`);
    } finally {
      setBusy(false);
    }
  };

  // ----- audio

  const upload = async (file: File) => {
    setBusy(true);
    setErrors([]);
    try {
      const fd = new FormData();
      fd.set("file", file);
      fd.set("level", form.level);
      fd.set("label", form.title || file.name);
      const res = await fetch("/api/exam-audio", { method: "POST", body: fd });
      if (!res.ok) return setErrors(await errorLines(res, "Tải file âm thanh thất bại"));
      const a = (await res.json()) as Asset & { duplicate?: boolean };
      await loadAssets();
      set({ assetId: a._id });
      setNotice(a.duplicate ? "File này đã có trên máy chủ — dùng lại bản cũ." : "Đã tải file âm thanh lên.");
    } finally {
      setBusy(false);
    }
  };

  const playRow = (r: Row) => {
    const audio = audioRef.current;
    const start = parseClock(r.start);
    if (!audio || start === null) return;
    stopAt.current = parseClock(r.end);
    audio.currentTime = start / 1000;
    void audio.play();
  };
  const stampRow = (key: number, field: "start" | "end") => {
    const audio = audioRef.current;
    if (audio) updateRow(key, { [field]: formatClock(audio.currentTime * 1000, true) });
  };

  // ----- save / publish

  const payload = () => {
    const problems: string[] = [];
    const segments = rows.map((r, i) => {
      const seg: ShadowingSegment = { text: r.text.trim() };
      if (r.reading.trim()) seg.reading = r.reading.trim();
      if (r.translation.trim()) seg.translation = r.translation.trim();
      if (timed) {
        const s = parseClock(r.start);
        const e = parseClock(r.end);
        if (s === null || e === null) problems.push(`Câu ${i + 1}: mốc thời gian không đọc được (dạng 00:01.500)`);
        if (s !== null) seg.startMs = s;
        if (e !== null) seg.endMs = e;
      }
      return seg;
    });
    return {
      problems,
      body: {
        title: form.title.trim(),
        description: form.description.trim(),
        level: form.level,
        tags: form.tags.split(/[,、]/).map((t) => t.trim()).filter(Boolean),
        source: {
          kind: form.kind,
          rights: form.rights,
          attribution: form.attribution.trim(),
          ...(form.kind === "audio" && form.assetId ? { assetId: form.assetId } : {}),
        },
        segments,
      },
    };
  };

  /** Save the form; a new lesson then reopens as itself unless `stay` (publish does that after publishing). */
  const save = async (stay = false): Promise<string | null> => {
    setErrors([]);
    setNotice(null);
    const { problems, body } = payload();
    if (!body.title) problems.unshift("Thiếu tên bài");
    if (problems.length) {
      setErrors(problems);
      return null;
    }
    setBusy(true);
    try {
      const res = await fetch(id ? `/api/admin/shadowing/lessons/${id}` : "/api/admin/shadowing/lessons", {
        method: id ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        setErrors(await errorLines(res, "Lưu thất bại"));
        return null;
      }
      const saved = (await res.json()) as AdminLesson;
      setStatus(saved.status);
      setNotice("Đã lưu.");
      if (!id && !stay) onCreated(saved._id);
      return saved._id;
    } finally {
      setBusy(false);
    }
  };

  const setPublished = async (publish: boolean) => {
    const savedId = publish ? await save(true) : id;
    if (!savedId) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/shadowing/lessons/${savedId}/${publish ? "publish" : "unpublish"}`, { method: "POST" });
      if (!res.ok) setErrors(await errorLines(res, publish ? "Chưa xuất bản được" : "Chưa gỡ được"));
      else {
        setStatus(publish ? "published" : "draft");
        setNotice(publish ? "Đã xuất bản — người học thấy bài này." : "Đã chuyển về nháp — người học không còn thấy bài.");
      }
    } finally {
      setBusy(false);
    }
    // A new lesson reopens as itself (saved as a draft even when publishing failed).
    if (!id) onCreated(savedId);
  };

  const remove = async () => {
    if (!id) return onClose();
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/shadowing/lessons/${id}`, { method: "DELETE" });
      if (!res.ok) return setErrors(await errorLines(res, "Xoá thất bại"));
      onClose();
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <p className="py-16 text-center text-sm text-[var(--muted-foreground)]">Đang tải bài…</p>;

  const asset = assets.find((a) => a._id === form.assetId);

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6">
      <button type="button" className="text-sm text-[var(--muted-foreground)] hover:text-[var(--primary)]" onClick={onClose}>
        ← Danh sách bài
      </button>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-[var(--foreground)]">
          {id ? "Sửa bài shadowing" : "Bài shadowing mới"} {status && <StatusBadge status={status} />}
        </h1>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={button} disabled={busy} onClick={() => void save()}>
            Lưu{status === "published" ? "" : " nháp"}
          </button>
          {status === "published" ? (
            <button type="button" className={button} disabled={busy} onClick={() => void setPublished(false)}>
              Gỡ xuất bản
            </button>
          ) : (
            <button type="button" className={primary} disabled={busy || form.rights === "reference"} onClick={() => void setPublished(true)}>
              Lưu & xuất bản
            </button>
          )}
          {id && status === "published" && (
            <a className={button} href={`/learn/shadowing/${id}`} target="_blank" rel="noreferrer">
              Xem như người học ↗
            </a>
          )}
        </div>
      </div>

      {errors.length > 0 && (
        <ul role="alert" className="mt-4 list-disc space-y-0.5 rounded-xl border border-red-300 bg-red-50 py-3 pl-8 pr-3 text-sm text-red-700">
          {errors.map((e, i) => (
            <li key={i}>{e}</li>
          ))}
        </ul>
      )}
      {notice && <p role="status" className="mt-4 rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}

      {/* ----- lesson */}
      <section className="mt-6 grid gap-4 rounded-2xl border border-[var(--border)] p-4 md:grid-cols-2">
        <label className="flex flex-col gap-1 text-xs font-medium md:col-span-2">
          Tên bài
          <input className={fieldClass} maxLength={200} value={form.title} onChange={(e) => set({ title: e.target.value })} />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium">
          Cấp độ
          <select className={fieldClass} value={form.level} onChange={(e) => set({ level: e.target.value })}>
            {SHADOWING_LEVELS.map((l) => (
              <option key={l}>{l}</option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium">
          Chủ đề (cách nhau bằng dấu phẩy)
          <input className={fieldClass} placeholder="hội thoại, đời sống" value={form.tags} onChange={(e) => set({ tags: e.target.value })} />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium md:col-span-2">
          Mô tả ngắn
          <textarea className={fieldClass} rows={2} maxLength={1000} value={form.description} onChange={(e) => set({ description: e.target.value })} />
        </label>
      </section>

      {/* ----- source */}
      <section className="mt-4 rounded-2xl border border-[var(--border)] p-4">
        <h2 className="text-sm font-semibold text-[var(--foreground)]">Nguồn âm thanh và quyền sử dụng</h2>
        <div className="mt-3 flex flex-wrap gap-4 text-sm">
          <label className="flex items-center gap-2">
            <input type="radio" name="kind" checked={form.kind === "tts"} onChange={() => set({ kind: "tts" })} /> Giọng đọc của trình duyệt (không cần mốc thời gian)
          </label>
          <label className="flex items-center gap-2">
            <input type="radio" name="kind" checked={form.kind === "audio"} onChange={() => set({ kind: "audio" })} /> File âm thanh (mp3 / m4a / ogg)
          </label>
          <label className="flex items-center gap-2 text-[var(--muted-foreground)]" title="Chỉ nhúng YouTube sau khi chốt Q-22">
            <input type="radio" name="kind" disabled /> YouTube — chờ quyết định Q-22
          </label>
        </div>

        {form.kind === "audio" && (
          <div className="mt-4 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <select className={`${fieldClass} min-w-64 flex-1`} value={form.assetId} onChange={(e) => set({ assetId: e.target.value })} aria-label="File âm thanh">
                <option value="">— Chọn file đã tải lên —</option>
                {assets.map((a) => (
                  <option key={a._id} value={a._id}>
                    {a.label || a.fileName} · {(a.size / 1024 / 1024).toFixed(1)} MB
                  </option>
                ))}
              </select>
              <label className={`${button} cursor-pointer`}>
                Tải file mới…
                <input
                  type="file"
                  accept="audio/mpeg,audio/mp4,audio/ogg,.mp3,.m4a,.ogg"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = "";
                    if (f) void upload(f);
                  }}
                />
              </label>
            </div>
            {form.assetId && (
              <audio
                ref={audioRef}
                controls
                preload="metadata"
                src={`/api/exam-audio/${form.assetId}`}
                className="w-full"
                onTimeUpdate={(e) => {
                  if (stopAt.current !== null && e.currentTarget.currentTime * 1000 >= stopAt.current) {
                    e.currentTarget.pause();
                    stopAt.current = null;
                  }
                }}
              />
            )}
            {asset && <p className="text-xs text-[var(--muted-foreground)]">{asset.fileName}</p>}
          </div>
        )}

        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <label className="flex flex-col gap-1 text-xs font-medium">
            Quyền sử dụng
            <select className={fieldClass} value={form.rights} onChange={(e) => set({ rights: e.target.value as Rights })}>
              {RIGHTS.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium">
            Ghi nguồn (hiện cho người học)
            <input className={fieldClass} maxLength={300} placeholder="VD: Nihongo Path tự thu âm" value={form.attribution} onChange={(e) => set({ attribution: e.target.value })} />
          </label>
        </div>
      </section>

      {/* ----- import */}
      <section className="mt-4 grid gap-4 md:grid-cols-2">
        {timed ? (
          <div className="rounded-2xl border border-[var(--border)] p-4 md:col-span-2">
            <h2 className="text-sm font-semibold text-[var(--foreground)]">Nhập phụ đề SRT / VTT</h2>
            <p className="mt-1 text-xs text-[var(--muted-foreground)]">
              Mỗi đoạn phụ đề thành một câu. Dòng có chữ Nhật là câu, dòng còn lại là bản dịch. Mốc thời gian phải tăng dần và không chồng nhau.
            </p>
            <textarea
              className={`${fieldClass} mt-3 w-full font-mono text-xs`}
              rows={6}
              placeholder={"1\n00:00:01,000 --> 00:00:03,200\n今日はいい天気ですね。\nHôm nay trời đẹp nhỉ."}
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
            />
            <div className="mt-2 flex flex-wrap gap-2">
              <button type="button" className={primary} disabled={busy || !subtitle.trim()} onClick={() => void parse()}>
                Đọc phụ đề
              </button>
              <label className={`${button} cursor-pointer`}>
                Chọn file .srt / .vtt…
                <input
                  type="file"
                  accept=".srt,.vtt,text/vtt,application/x-subrip,text/plain"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    e.target.value = "";
                    if (f) setSubtitle(await f.text());
                  }}
                />
              </label>
            </div>
            {parseErrors.length > 0 && (
              <ul className="mt-3 max-h-48 list-disc overflow-y-auto rounded-xl border border-red-300 bg-red-50 py-2 pl-8 pr-3 text-xs text-red-700">
                {parseErrors.map((e, i) => (
                  <li key={i}>{e.line ? `Dòng ${e.line}: ` : ""}{e.message}</li>
                ))}
              </ul>
            )}
            {parsed && (
              <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                <span>Đọc được {parsed.length} câu hợp lệ{parseErrors.length ? " (bỏ qua các đoạn lỗi ở trên)" : ""}.</span>
                <button type="button" className={button} disabled={!parsed.length} onClick={() => { setRows(parsed.map(toRow)); setParsed(null); }}>
                  Thay bảng câu bằng {parsed.length} câu này
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="rounded-2xl border border-[var(--border)] p-4 md:col-span-2">
            <h2 className="text-sm font-semibold text-[var(--foreground)]">Nhập nhanh</h2>
            <p className="mt-1 text-xs text-[var(--muted-foreground)]">Mỗi dòng một câu. Muốn kèm bản dịch thì viết sau dấu |, ví dụ: 水をください。| Cho tôi xin nước.</p>
            <textarea className={`${fieldClass} mt-3 w-full`} rows={4} value={quick} onChange={(e) => setQuick(e.target.value)} />
            <button type="button" className={`${primary} mt-2`} disabled={!quick.trim()} onClick={addQuick}>
              Thêm vào bảng câu
            </button>
          </div>
        )}
      </section>

      {/* ----- sentences */}
      <section className="mt-4 rounded-2xl border border-[var(--border)] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-[var(--foreground)]">Danh sách câu ({rows.length}/400)</h2>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={button} disabled={busy || rows.length === 0} onClick={() => void suggestReadings()}>
              Gợi ý cách đọc cho câu còn trống
            </button>
            <button type="button" className={button} disabled={rows.length >= 400} onClick={addRow}>
              + Thêm câu
            </button>
          </div>
        </div>
        {rows.length === 0 ? (
          <p className="mt-4 rounded-xl border border-dashed border-[var(--border)] p-6 text-center text-sm text-[var(--muted-foreground)]">
            Chưa có câu. {timed ? "Dán phụ đề ở trên, hoặc thêm từng câu rồi bấm ⇤ / ⇥ khi đang nghe để lấy mốc." : "Nhập nhanh ở trên hoặc thêm từng câu."}
          </p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead className="text-left text-xs text-[var(--muted-foreground)]">
                <tr>
                  <th className="w-8 px-1 py-1 font-medium">#</th>
                  {timed && <th className="w-36 px-1 py-1 font-medium">Bắt đầu / Kết thúc</th>}
                  <th className="px-1 py-1 font-medium">Câu tiếng Nhật</th>
                  <th className="px-1 py-1 font-medium">Cách đọc (hiragana)</th>
                  <th className="px-1 py-1 font-medium">Bản dịch</th>
                  <th className="w-16 px-1 py-1" />
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={r.key} className="border-t border-[var(--border)] align-top">
                    <td className="px-1 py-1.5 text-xs tabular-nums text-[var(--muted-foreground)]">{i + 1}</td>
                    {timed && (
                      <td className="px-1 py-1">
                        <div className="flex items-center gap-1">
                          <input className={`${cellClass} font-mono text-xs`} aria-label={`Câu ${i + 1} bắt đầu`} placeholder="00:00.000" value={r.start} onChange={(e) => updateRow(r.key, { start: e.target.value })} />
                          <button type="button" title="Lấy vị trí đang nghe làm mốc bắt đầu" className="text-xs text-[var(--muted-foreground)] hover:text-[var(--primary)]" onClick={() => stampRow(r.key, "start")}>⇤</button>
                        </div>
                        <div className="flex items-center gap-1">
                          <input className={`${cellClass} font-mono text-xs`} aria-label={`Câu ${i + 1} kết thúc`} placeholder="00:00.000" value={r.end} onChange={(e) => updateRow(r.key, { end: e.target.value })} />
                          <button type="button" title="Lấy vị trí đang nghe làm mốc kết thúc" className="text-xs text-[var(--muted-foreground)] hover:text-[var(--primary)]" onClick={() => stampRow(r.key, "end")}>⇥</button>
                        </div>
                      </td>
                    )}
                    <td className="px-1 py-1">
                      <textarea lang="ja" rows={1} className={`${cellClass} resize-y`} maxLength={300} value={r.text} onChange={(e) => updateRow(r.key, { text: e.target.value })} />
                    </td>
                    <td className="px-1 py-1">
                      <textarea lang="ja" rows={1} className={`${cellClass} resize-y text-xs`} maxLength={600} value={r.reading} onChange={(e) => updateRow(r.key, { reading: e.target.value })} />
                    </td>
                    <td className="px-1 py-1">
                      <textarea rows={1} className={`${cellClass} resize-y text-xs`} maxLength={500} value={r.translation} onChange={(e) => updateRow(r.key, { translation: e.target.value })} />
                    </td>
                    <td className="px-1 py-1 text-right">
                      {timed && form.assetId && (
                        <button type="button" title="Nghe câu này" className="mr-2 text-xs text-[var(--primary)]" onClick={() => playRow(r)}>▶</button>
                      )}
                      <button type="button" title="Xoá câu" className="text-xs text-red-600" onClick={() => removeRow(r.key)}>✕</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {id && (
        <section className="mt-6 flex flex-wrap items-center gap-2 text-xs">
          {confirmDelete ? (
            <>
              <span className="text-red-700">Xoá hẳn bài này và tiến độ của mọi người học trong bài? Không hoàn tác được.</span>
              <button type="button" className="rounded-lg bg-red-600 px-3 py-1.5 font-semibold text-white disabled:opacity-40" disabled={busy} onClick={() => void remove()}>
                Xoá hẳn
              </button>
              <button type="button" className={button} onClick={() => setConfirmDelete(false)}>
                Huỷ
              </button>
            </>
          ) : (
            <button type="button" className="rounded-lg border border-red-300 px-3 py-1.5 font-semibold text-red-700 hover:bg-red-50" onClick={() => setConfirmDelete(true)}>
              Xoá bài…
            </button>
          )}
        </section>
      )}
    </div>
  );
}
