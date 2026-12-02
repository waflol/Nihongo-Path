"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { TASK_LABELS, type BenchTask, type OrderTask } from "@/lib/ai-benchmark-score";
import { ConfirmDialog } from "@/components/learn/confirm-dialog";
import { AiTaskTabs } from "@/components/admin/ai-task-tabs";
import Link from "next/link";
import { useDragReorder } from "@/components/admin/use-drag-reorder";

interface Provider {
  id: string;
  name: string;
  defaultModel: string;
  defaultRpm: number;
  keyUrl: string;
  pricingUrl?: string;
  /** `/models` is public: the list can load without a key. */
  publicModels?: boolean;
  /** Admin-supplied endpoint (local server / any API). */
  custom?: boolean;
  /** Needs the Cloudflare account id. */
  baseUrlTemplate?: string;
  /** Runs through the Antigravity CLI: no key, the admin authorises a Google account. */
  cli?: boolean;
  note: string;
}

interface Service {
  id: string;
  provider: string;
  providerName: string;
  label: string;
  model: string;
  keyHint: string;
  baseUrl?: string | null;
  translationOnly?: boolean;
  /** Latest evaluation-benchmark score of each task (`/admin/ai-eval`). */
  benchTasks?: Partial<Record<BenchTask, { ok: boolean; accuracy: number }>>;
  rpm: number;
  enabled: boolean;
  priority: number;
  /** Own order per task (lower = tried first); falls back to `priority`. */
  taskPriority?: Partial<Record<OrderTask, number>>;
  status: string;
  lastError: string;
  lastOkAt: string | null;
  cooldownUntil: string | null;
  readOnly?: boolean;
  /** Antigravity CLI services: a Google account is signed in (which one). */
  cli?: boolean;
  authorized?: boolean;
  account?: string | null;
}

interface CliLogin {
  state: "idle" | "starting" | "awaiting_code" | "verifying" | "done" | "failed";
  url?: string;
  error?: string;
  authorized?: boolean;
  account?: string | null;
}

const API = "/api/flashcards/admin/ai";

/** One-click endpoints for the custom provider. */
const QUICK_ENDPOINTS: { name: string; url: string; format: "openai" | "anthropic"; model: string }[] = [
  { name: "Ollama", url: "http://localhost:11434/v1", format: "openai", model: "" },
  { name: "LM Studio", url: "http://localhost:1234/v1", format: "openai", model: "" },
  { name: "vLLM", url: "http://localhost:8000/v1", format: "openai", model: "" },
];

const inputClass =
  "block w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2.5 text-base text-[var(--foreground)] sm:py-2 sm:text-sm placeholder:text-[var(--muted-foreground)] focus:border-[var(--primary-focus)] focus:outline-none focus:ring-1 focus:ring-[var(--primary-focus)]";
/** Every action button: same height, never wraps, text centred. */
const btnBase =
  "inline-flex h-8 items-center justify-center whitespace-nowrap rounded-lg border border-[var(--border)] px-3 text-xs font-medium text-[var(--foreground)] hover:bg-[var(--layer-hover)] disabled:opacity-50";
const btn = `${btnBase} min-w-[5.5rem]`;
const btnPrimary =
  "inline-flex h-10 items-center justify-center rounded-lg bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-foreground)] hover:bg-[var(--primary-hover)] disabled:cursor-not-allowed disabled:opacity-60";
/** One half of the ▲▼ pair under a priority number. */
const btnMove =
  "grid h-8 w-9 place-items-center text-[0.65rem] text-[var(--muted-foreground)] hover:bg-[var(--layer-hover)] hover:text-[var(--foreground)] disabled:opacity-30";

interface ModelInfo {
  id: string;
  tier: "free" | "paid" | "unknown";
  basis: "exact" | "estimate";
  price?: string;
  note?: string;
  translationOnly?: boolean;
  isDefault?: boolean;
}

const TIER: Record<ModelInfo["tier"], { label: string; cls: string }> = {
  free: { label: "Miễn phí", cls: "bg-[#f0fdf4] text-[#15803d] dark:bg-[#0f2418] dark:text-[#86efac]" },
  paid: { label: "Tính phí", cls: "bg-[#fff7ed] text-[#c2410c] dark:bg-[#33200f] dark:text-[#fdba74]" },
  unknown: { label: "Chưa rõ", cls: "bg-[var(--layer)] text-[var(--muted-foreground)]" },
};

/**
 * Live model list of the chosen provider (its own `/models` endpoint), tagged
 * free / paid. A tag marked "~" is an estimate from the provider's free-tier
 * policy; OpenRouter publishes real prices, so its tags are exact. Clicking a
 * row fills the model field.
 */
function ModelPicker({
  providerId,
  apiKey,
  serviceId,
  value,
  onPick,
  pricingUrl,
  publicModels,
  baseUrl,
  apiFormat,
}: {
  providerId: string;
  publicModels?: boolean;
  /** Custom provider: where to list models from, and its wire format. */
  baseUrl?: string;
  apiFormat?: string;
  apiKey?: string;
  serviceId?: string;
  value: string;
  onPick: (id: string) => void;
  pricingUrl?: string;
}) {
  const [items, setItems] = useState<ModelInfo[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [onlyFree, setOnlyFree] = useState(false);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);

  // A different provider means a different list.
  useEffect(() => {
    setItems(null);
    setErr(null);
    setOpen(false);
  }, [providerId, serviceId, baseUrl, apiFormat]);

  async function load() {
    setLoading(true);
    setErr(null);
    const res = await fetch(`${API}/models`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ provider: providerId, apiKey: apiKey || undefined, serviceId, baseUrl: baseUrl || undefined, apiFormat }),
    }).catch(() => null);
    setLoading(false);
    if (!res) {
      setErr("Không kết nối được API");
      return;
    }
    const d = (await res.json().catch(() => null)) as ModelInfo[] | { message?: string | string[] } | null;
    if (!res.ok || !Array.isArray(d)) {
      const m = !Array.isArray(d) ? d?.message : undefined;
      setErr((Array.isArray(m) ? m.join(", ") : m) ?? `Không tải được danh sách (${res.status})`);
      return;
    }
    setItems(d);
    setOpen(true);
    // Never overwrite what the admin typed: a model missing from the list may
    // still exist (new, hidden by the translation filter, or just not listed).
    // An empty field takes the provider's recommendation.
    const rec = d.find((m) => m.isDefault);
    if (!value.trim() && rec) onPick(rec.id);
  }

  const recommended = items?.find((m) => m.isDefault)?.id;

  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = (items ?? []).filter(
    (m) => (!onlyFree || m.tier === "free") && terms.every((t) => m.id.toLowerCase().includes(t) || (m.note ?? "").toLowerCase().includes(t)),
  );
  const known = items?.some((m) => m.id === value);

  return (
    <div className="text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading || (!publicModels && !serviceId && (apiKey ?? "").trim().length < 8) || (providerId === "custom" && !serviceId && !baseUrl?.trim())}
          className={btn}
          title={providerId === "custom" && !serviceId && !baseUrl?.trim() ? "Nhập Base URL trước" : !publicModels && !serviceId ? "Cần nhập khoá API trước" : undefined}
        >
          {loading ? "Đang tải…" : items ? "↻ Tải lại danh sách mô hình" : "Gợi ý mô hình đang khả dụng"}
        </button>
        {items && (
          <>
            <span className="text-xs text-[var(--muted-foreground)]">
              {items.length} mô hình · {items.filter((m) => m.tier === "free").length} miễn phí
            </span>
            <label className="flex items-center gap-1 text-xs text-[var(--muted-foreground)]">
              <input type="checkbox" checked={onlyFree} onChange={(e) => setOnlyFree(e.target.checked)} />
              Chỉ hiện miễn phí
            </label>
            <button type="button" className="text-xs text-[var(--primary)] hover:underline" onClick={() => setOpen((o) => !o)}>
              {open ? "Ẩn" : "Hiện"} danh sách
            </button>
          </>
        )}
      </div>
      {err && <p className="mt-2 text-xs text-[#b91c1c]">{err}</p>}
      {items && value.trim() && !known && (
        <p className="mt-2 text-xs text-[var(--muted-foreground)]">
          “{value}” không có trong danh sách gợi ý. Bạn vẫn có thể dùng nếu chắc tên model đúng — bấm “Kiểm tra” sau khi thêm để xác nhận.
          {recommended && (
            <>
              {" "}
              <button type="button" className="font-medium text-[var(--primary)] hover:underline" onClick={() => onPick(recommended)}>
                Dùng gợi ý “{recommended}” thay thế
              </button>
            </>
          )}
        </p>
      )}
      {items && open && (
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={`Tìm mô hình (vd: llama, gemma, translate)… ${shown.length}/${items.length}`}
          aria-label="Tìm mô hình"
          className="mt-2 w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm text-[var(--foreground)]"
        />
      )}
      {items && open && (
        <ul className="mt-2 max-h-64 overflow-auto rounded-lg border border-[var(--border)] bg-[var(--background)] p-1">
          {query.trim() && !(items ?? []).some((m) => m.id.toLowerCase() === query.trim().toLowerCase()) && (
            <li>
              <button
                type="button"
                onClick={() => onPick(query.trim())}
                className="flex w-full items-center justify-between gap-2 rounded-md border border-dashed border-[var(--border)] px-3 py-1.5 text-left hover:bg-[var(--layer-hover)]"
              >
                <span className="text-xs text-[var(--foreground)]">
                  Dùng “<code className="break-all">{query.trim()}</code>” (nhập tay, không có trong danh sách)
                </span>
                <span className="rounded-full bg-[var(--layer)] px-2 py-0.5 text-[11px] font-medium text-[var(--muted-foreground)]">Tự nhập</span>
              </button>
            </li>
          )}
          {shown.length === 0 && !query.trim() && <li className="px-3 py-2 text-xs text-[var(--muted-foreground)]">Không có mô hình phù hợp.</li>}
          {shown.map((m) => (
            <li key={m.id}>
              <button
                type="button"
                onClick={() => onPick(m.id)}
                title={m.note}
                className={
                  "flex w-full flex-wrap items-center justify-between gap-2 rounded-md px-3 py-1.5 text-left hover:bg-[var(--layer-hover)] " +
                  (m.id === value ? "bg-[var(--layer)]" : "")
                }
              >
                <code className="break-all text-xs text-[var(--foreground)]">{m.id}</code>
                <span className="flex items-center gap-2">
                  {m.translationOnly && (
                    <span className="rounded-full bg-[var(--layer)] px-2 py-0.5 text-[11px] font-medium text-[var(--muted-foreground)]">Chỉ dịch</span>
                  )}
                  {m.price && <span className="text-[11px] text-[var(--muted-foreground)]">{m.price}</span>}
                  <span
                    title={m.basis === "estimate" ? "Ước lượng theo chính sách gói miễn phí của nhà cung cấp — kiểm tra bảng giá" : "Giá do nhà cung cấp công bố"}
                    className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${TIER[m.tier].cls}`}
                  >
                    {TIER[m.tier].label}
                    {m.basis === "estimate" ? "~" : ""}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {items && (
        <p className="mt-2 text-[11px] text-[var(--muted-foreground)]">
          “~” = ước lượng (chỉ OpenRouter công bố giá chính xác); mô hình có trong danh sách vẫn có thể đã đóng với tài khoản mới — bấm “Kiểm tra” để chắc.{" "}
          {pricingUrl && (
            <a href={pricingUrl} target="_blank" rel="noreferrer" className="font-medium text-[var(--primary)] hover:underline">
              Bảng giá ↗
            </a>
          )}
        </p>
      )}
    </div>
  );
}

function StatusBadge({ s }: { s: Service }) {
  const time = (iso: string) => new Date(iso).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
  let text = "Chưa kiểm tra";
  let cls = "bg-[var(--layer)] text-[var(--muted-foreground)]";
  if (!s.enabled) text = "Đã tắt";
  else if (s.status === "ok") {
    text = "Hoạt động";
    cls = "bg-[#f0fdf4] text-[#15803d] dark:bg-[#0f2418] dark:text-[#86efac]";
  } else if (s.status === "cooldown") {
    text = `Hết hạn mức — nghỉ${s.cooldownUntil ? ` đến ${time(s.cooldownUntil)}` : ""}`;
    cls = "bg-[#fef9c3] text-[#a16207] dark:bg-[#3a3210] dark:text-[#fde047]";
  } else if (s.status === "invalid") {
    text = "Key / model bị từ chối";
    cls = "bg-[#fef2f2] text-[#b91c1c] dark:bg-[#2a1215] dark:text-[#fca5a5]";
  } else if (s.status === "error") {
    text = `Lỗi tạm thời${s.cooldownUntil ? ` — thử lại sau ${time(s.cooldownUntil)}` : ""}`;
    cls = "bg-[#fef9c3] text-[#a16207] dark:bg-[#3a3210] dark:text-[#fde047]";
  }
  return <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${cls}`}>{text}</span>;
}

/**
 * Model of a Antigravity CLI service, chosen from the models the CLI accepts. Shown once the Google
 * account is authorised (which models an account may use depends on its plan: press "Kiểm tra" after).
 */
function CliModelSelect({ serviceId, current, onSaved }: { serviceId: string; current: string; onSaved: () => void }) {
  const [models, setModels] = useState<ModelInfo[]>([]);
  const [value, setValue] = useState(current);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let live = true;
    void (async () => {
      const res = await fetch(`${API}/models`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider: "antigravity", serviceId }),
      }).catch(() => null);
      if (live && res?.ok) setModels((await res.json()) as ModelInfo[]);
    })();
    return () => {
      live = false;
    };
  }, [serviceId]);

  useEffect(() => setValue(current), [current]);

  async function save() {
    setSaving(true);
    setMsg(null);
    const res = await fetch(`${API}/services/${serviceId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model: value }),
    }).catch(() => null);
    setSaving(false);
    if (res?.ok) {
      setMsg({ ok: true, text: "Đã lưu model. Bấm “Kiểm tra” để thử." });
      onSaved();
    } else {
      const d = (await res?.json().catch(() => null)) as { message?: string | string[] } | null;
      setMsg({ ok: false, text: (Array.isArray(d?.message) ? d?.message.join(", ") : d?.message) ?? "Không lưu được model" });
    }
  }

  const info = models.find((m) => m.id === value);
  return (
    <div className="space-y-2">
      <label className="block text-xs text-[var(--muted-foreground)]">
        Model
        <select className={`mt-1 ${inputClass} max-w-md`} value={value} onChange={(e) => setValue(e.target.value)}>
          {!models.some((m) => m.id === value) && <option value={value}>{value}</option>}
          {models.map((m) => (
            <option key={m.id} value={m.id}>
              {m.id}
              {m.isDefault ? " (khuyên dùng)" : ""}
            </option>
          ))}
        </select>
      </label>
      {info?.note && <p className="text-xs text-[var(--muted-foreground)]">{info.note}</p>}
      <div className="flex items-center gap-2">
        <button type="button" className={btn} disabled={saving || value === current || !value.trim()} onClick={() => void save()}>
          {saving ? "Đang lưu…" : "Lưu model"}
        </button>
        {msg && <span className={"text-xs " + (msg.ok ? "text-[#15803d] dark:text-[#86efac]" : "text-[#b91c1c]")}>{msg.text}</span>}
      </div>
    </div>
  );
}

/**
 * Authorises the Google account of a Antigravity CLI service. The server runs the
 * CLI's own sign-in; the admin opens Google's page, approves, and pastes the
 * code Google shows. The token stays on the server and is never shown here.
 */
function CliLoginPanel({ serviceId, model, onClose, onChanged }: { serviceId: string; model: string; onClose: () => void; onChanged: () => void }) {
  const [st, setSt] = useState<CliLogin | null>(null);
  const [code, setCode] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const url = `${API}/services/${serviceId}/cli-login`;

  async function request(path: string, method: string, body?: unknown): Promise<CliLogin | null> {
    const res = await fetch(`${url}${path}`, {
      method,
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    }).catch(() => null);
    if (!res) {
      setMsg("Không kết nối được API");
      return null;
    }
    if (!res.ok) {
      const d = (await res.json().catch(() => null)) as { message?: string | string[] } | null;
      setMsg((Array.isArray(d?.message) ? d?.message.join(", ") : d?.message) ?? `Lỗi (${res.status})`);
      return null;
    }
    return (await res.json().catch(() => ({}))) as CliLogin;
  }

  async function start() {
    setBusy(true);
    setMsg(null);
    setCode("");
    const r = await request("", "POST");
    setBusy(false);
    if (r) setSt(r);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const r = await request("/code", "POST", { code: code.trim() });
    setBusy(false);
    if (r) {
      setSt(r);
      setCode("");
    }
  }

  // While waiting for Google / the CLI, follow its progress.
  const state = st?.state;
  useEffect(() => {
    if (state !== "verifying" && state !== "awaiting_code") return;
    const t = setInterval(async () => {
      const res = await fetch(url, { cache: "no-store" }).catch(() => null);
      if (!res?.ok) return;
      const r = (await res.json()) as CliLogin;
      setSt(r);
      if (r.state === "done") onChanged();
    }, 1500);
    return () => clearInterval(t);
  }, [state, url, onChanged]);

  return (
    <div className="mt-3 space-y-3 border-t border-[var(--border)] pt-3 text-sm text-[var(--foreground)]">
      {(!st || st.state === "idle" || st.state === "failed") && (
        <div className="space-y-2">
          <p className="text-xs text-[var(--muted-foreground)]">
            Bạn sẽ đăng nhập Google và cho phép Antigravity CLI trên máy chủ dùng tài khoản của bạn (nên là tài khoản có gói Google AI Pro). Ứng dụng
            không đọc hay hiển thị token — nó nằm riêng cho dịch vụ này trên máy chủ, và bạn có thể đăng xuất bất cứ lúc nào.
          </p>
          <div className="flex gap-2">
            <button type="button" className={btn} disabled={busy} onClick={() => void start()}>
              {busy ? "Đang tạo liên kết…" : "Tạo liên kết đăng nhập"}
            </button>
            <button type="button" className={btn} onClick={onClose}>
              Đóng
            </button>
          </div>
        </div>
      )}
      {st?.state === "failed" && st.error && <p className="text-xs text-[#b91c1c]">Không đăng nhập được: {st.error}</p>}
      {(st?.state === "awaiting_code" || st?.state === "verifying") && st.url && (
        <div className="space-y-3">
          <ol className="list-decimal space-y-2 pl-5 text-xs text-[var(--muted-foreground)]">
            <li>
              <a href={st.url} target="_blank" rel="noreferrer" className="font-medium text-[var(--primary)] hover:underline">
                Mở trang đăng nhập Google ↗
              </a>{" "}
              và chọn đúng tài khoản có gói AI Pro.
            </li>
            <li>Bấm cho phép; Google sẽ hiện một <strong>mã uỷ quyền</strong> (authorization code).</li>
            <li>Dán mã đó vào ô dưới đây rồi bấm Xác nhận. Mã chỉ dùng được một lần và trong vài phút.</li>
          </ol>
          <form onSubmit={submit} className="flex flex-wrap items-center gap-2">
            <input
              className={`${inputClass} max-w-md`}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="Dán mã uỷ quyền"
              autoComplete="off"
              spellCheck={false}
              disabled={st.state === "verifying"}
            />
            <button type="submit" className={btn} disabled={busy || st.state === "verifying" || code.trim().length < 8}>
              {st.state === "verifying" ? "Đang xác minh…" : "Xác nhận"}
            </button>
            <button type="button" className={btn} onClick={onClose}>
              Đóng
            </button>
          </form>
          {st.error && <p className="text-xs text-[#b91c1c]">{st.error}</p>}
        </div>
      )}
      {st?.state === "done" && (
        <div className="space-y-3">
          <p className="text-xs text-[#15803d] dark:text-[#86efac]">Đã ủy quyền{st.account ? `: ${st.account}` : ""}. Chọn model rồi bấm “Kiểm tra”.</p>
          <CliModelSelect serviceId={serviceId} current={model} onSaved={onChanged} />
          <button type="button" className={btn} onClick={onClose}>
            Đóng
          </button>
        </div>
      )}
      {msg && <p className="text-xs text-[#b91c1c]">{msg}</p>}
    </div>
  );
}

export function AiServicesConsole() {
  const [providers, setProviders] = useState<Provider[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** The list itself could not be read: show that, never "0 services". */
  const [loadFailed, setLoadFailed] = useState(false);
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [testMsg, setTestMsg] = useState<Record<string, { ok: boolean; text: string }>>({});
  const [deleting, setDeleting] = useState<Service | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [task, setTask] = useState<OrderTask>("translate");
  const [authOpen, setAuthOpen] = useState<string | null>(null);
  const [edit, setEdit] = useState({ label: "", model: "", rpm: "", apiKey: "", baseUrl: "" });

  // Add form
  const [pid, setPid] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [label, setLabel] = useState("");
  const [model, setModel] = useState("");
  const [rpm, setRpm] = useState("");
  const [baseUrl, setBaseUrl] = useState("");
  const [apiFormat, setApiFormat] = useState<"openai" | "anthropic">("openai");
  const [accountId, setAccountId] = useState("");
  const provider = providers.find((p) => p.id === pid);

  const load = useCallback(async () => {
    const [p, s] = await Promise.all([
      fetch(`${API}/providers`, { cache: "no-store" }).catch(() => null),
      fetch(`${API}/services`, { cache: "no-store" }).catch(() => null),
    ]);
    let failure: string | null = null;
    if (p?.status === 403 || s?.status === 403) {
      failure = "Tài khoản hiện tại không có quyền quản trị.";
    } else if (p?.ok && s?.ok) {
      const plist = (await p.json()) as Provider[];
      setProviders(plist);
      setServices((await s.json()) as Service[]);
      setPid((cur) => cur || plist[0]?.id || "");
    } else {
      failure = "Máy chủ chưa phản hồi nên chưa đọc được danh sách dịch vụ. Nếu máy chủ đang khởi động lại, đợi vài giây rồi thử lại.";
    }
    setError(failure);
    setLoadFailed(failure !== null);
    setLoaded(true);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // Defaults follow the chosen provider.
  useEffect(() => {
    if (provider) {
      setModel(provider.defaultModel);
      setRpm(String(provider.defaultRpm));
    }
  }, [provider]);

  async function call(path: string, method: string, body?: unknown): Promise<Response | null> {
    return fetch(`${API}${path}`, {
      method,
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    }).catch(() => null);
  }

  async function message(res: Response | null, fallback: string): Promise<string> {
    if (!res) return "Không kết nối được API";
    const d = (await res.json().catch(() => null)) as { message?: string | string[] } | null;
    const m = Array.isArray(d?.message) ? d?.message.join(", ") : d?.message;
    return m ? `${fallback}: ${m}` : `${fallback} (${res.status})`;
  }

  async function test(id: string) {
    setBusy(id);
    const res = await call(`/services/${id}/test`, "POST");
    setBusy(null);
    if (res?.ok) {
      const r = (await res.json()) as { ok: boolean; message: string; ms: number };
      setTestMsg((m) => ({ ...m, [id]: { ok: r.ok, text: `${r.message} (${r.ms} ms)` } }));
    } else {
      setTestMsg((m) => ({ ...m, [id]: { ok: false, text: "Không kiểm tra được" } }));
    }
    await load();
  }

  async function add(e: FormEvent) {
    e.preventDefault();
    setBusy("add");
    setError(null);
    const res = await call("/services", "POST", {
      provider: pid,
      apiKey: provider?.cli ? "" : apiKey,
      label: label.trim() || undefined,
      model: provider?.cli ? undefined : model.trim() || undefined,
      rpm: Number(rpm) || undefined,
      baseUrl: provider?.custom ? baseUrl.trim() : undefined,
      apiFormat: provider?.custom ? apiFormat : undefined,
      accountId: provider?.baseUrlTemplate ? accountId.trim() : undefined,
    });
    setBusy(null);
    if (!res?.ok) {
      setError(await message(res, "Không thêm được dịch vụ"));
      return;
    }
    const created = (await res.json()) as Service;
    setApiKey("");
    setLabel("");
    setAdding(false);
    await load();
    if (provider?.cli) setAuthOpen(created.id); // a CLI service must be authorised before it can be tried
    else void test(created.id); // check the new key straight away
  }

  async function patch(id: string, body: Record<string, unknown>) {
    setBusy(id);
    const res = await call(`/services/${id}`, "PATCH", body);
    setBusy(null);
    if (!res?.ok) {
      setError(await message(res, "Không lưu được"));
      return false;
    }
    await load();
    return true;
  }

  async function saveEdit(id: string) {
    const ok = await patch(id, {
      label: edit.label,
      model: edit.model,
      rpm: Number(edit.rpm) || undefined,
      apiKey: edit.apiKey || undefined,
      baseUrl: services.find((x) => x.id === id)?.provider === "custom" ? edit.baseUrl || undefined : undefined,
    });
    if (ok) {
      setEditing(null);
      void test(id);
    }
  }

  async function confirmDelete() {
    if (!deleting) return;
    setBusy(deleting.id);
    const res = await call(`/services/${deleting.id}`, "DELETE");
    setBusy(null);
    setDeleting(null);
    if (!res?.ok) setError(await message(res, "Không xoá được"));
    await load();
  }

  // Each task has its own order. A translate-only model can only do "Dịch", so it is left out of the other two.
  const rank = (s: Service) => s.taskPriority?.[task] ?? s.priority;
  const shown = services
    .filter((s) => task === "translate" || !s.translationOnly)
    .map((s, k) => ({ s, k }))
    .sort((a, b) => Number(a.s.readOnly ?? false) - Number(b.s.readOnly ?? false) || rank(a.s) - rank(b.s) || a.k - b.k)
    .map((x) => x.s);
  const hiddenCount = services.length - shown.length;
  const ownIndex = (s: Service) => shown.filter((x) => !x.readOnly).findIndex((x) => x.id === s.id);
  const ownCount = shown.filter((s) => !s.readOnly).length;
  const ready = loaded && !loadFailed;
  const formOpen = ready && (adding || services.length === 0);
  const activeCount = services.filter((x) => x.enabled && x.status === "ok").length;
  const troubled = services.filter((x) => x.enabled && (x.status === "error" || x.status === "invalid" || x.status === "cooldown")).length;
  const firstId = shown.find((x) => x.enabled)?.id;
  const isPdfTask = task === "ocr-exam" || task === "ocr-vocab" || task === "exam-suggest" || task === "exam-explain" || task === "shadowing-eval";

  /** Moves the service at position `from` to `to` (own services only) and saves the task's order. */
  async function reorder(from: number, to: number) {
    const next = shown.filter((s) => !s.readOnly);
    if (from === to || to < 0 || to >= next.length) return;
    next.splice(to, 0, ...next.splice(from, 1));
    // Optimistic: give the moved services the new positions of THIS task only.
    const pos = new Map(next.map((s, k) => [s.id, k]));
    setServices((all) => all.map((s) => (pos.has(s.id) ? { ...s, taskPriority: { ...s.taskPriority, [task]: pos.get(s.id)! } } : s)));
    const res = await call("/services/reorder", "POST", { ids: next.map((s) => s.id), task });
    if (!res?.ok) setError(await message(res, "Không đổi được thứ tự"));
    await load();
  }

  const drag = useDragReorder((from, to) => void reorder(from, to));

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 sm:py-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between sm:gap-8">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--foreground)] sm:text-3xl">Dịch vụ AI</h1>
          <p className="mt-2 max-w-[60ch] text-sm leading-relaxed text-[var(--muted-foreground)]">
            Mỗi việc có thứ tự riêng. Hệ thống thử từ trên xuống; dịch vụ nào hết hạn mức hoặc bị lỗi thì chuyển sang dịch vụ kế tiếp.
          </p>
          {ready && services.length > 0 && (
            <p className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm tabular-nums text-[var(--muted-foreground)]">
              <span><strong className="font-semibold text-[var(--foreground)]">{services.length}</strong> dịch vụ</span>
              <span className="inline-flex items-center gap-1.5">
                <span aria-hidden="true" className="size-2 rounded-full bg-emerald-500" />
                <strong className="font-semibold text-[var(--foreground)]">{activeCount}</strong> đang hoạt động
              </span>
              {troubled > 0 && (
                <span className="inline-flex items-center gap-1.5">
                  <span aria-hidden="true" className="size-2 rounded-full bg-amber-500" />
                  <strong className="font-semibold text-[var(--foreground)]">{troubled}</strong> cần chú ý
                </span>
              )}
            </p>
          )}
        </div>
        {ready && services.length > 0 && (
          <button
            type="button"
            aria-expanded={adding}
            aria-controls="ai-add-service"
            onClick={() => setAdding((v) => !v)}
            className={adding ? `${btn} !h-10 shrink-0 !text-sm` : `${btnPrimary} shrink-0`}
          >
            {adding ? "Đóng" : "Thêm dịch vụ"}
          </button>
        )}
      </header>

      {error && (
        <div role="alert" className="mt-5 flex flex-col gap-3 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-[var(--foreground)] sm:flex-row sm:items-center sm:justify-between">
          <p>{error}</p>
          {loadFailed && (
            <button type="button" className={`${btn} !h-9 shrink-0`} onClick={() => void load()}>
              Thử lại
            </button>
          )}
        </div>
      )}

      <ConfirmDialog
        open={deleting !== null}
        title="Xoá dịch vụ AI?"
        message={
          deleting?.cli
            ? `“${deleting.label}” sẽ bị xoá cùng toàn bộ dữ liệu của nó trên máy chủ: đăng nhập Google (đăng xuất agy trước), thư mục làm việc, các cuộc hội thoại và nhật ký các lần gọi. Nếu không xoá hết được thì dịch vụ được giữ lại để bạn thử lại. Để thu hồi hẳn quyền của ứng dụng, vào myaccount.google.com/permissions. Các dịch vụ còn lại vẫn được dùng.`
            : `“${deleting?.label ?? ""}” sẽ bị xoá cùng khoá API đã lưu. Các dịch vụ còn lại vẫn được dùng.`
        }
        confirmLabel="Xoá"
        busyLabel="Đang xoá…"
        busy={busy === deleting?.id}
        onCancel={() => setDeleting(null)}
        onConfirm={() => void confirmDelete()}
      />

      {!loaded && <p className="mt-8 text-sm text-[var(--muted-foreground)]">Đang tải…</p>}

      {formOpen && (
        <form onSubmit={add} id="ai-add-service" className="mt-6 rounded-2xl border border-[color-mix(in_srgb,var(--primary)_40%,var(--border))] bg-[var(--background-1)] p-4 sm:p-6">
          <h2 className="text-base font-semibold text-[var(--foreground)]">{services.length === 0 ? "Thêm dịch vụ đầu tiên" : "Thêm dịch vụ AI"}</h2>
          <p className="mt-1 text-xs text-[var(--muted-foreground)]">
            Khoá API được mã hoá khi lưu và không hiển thị lại.{services.length === 0 && " Khi chưa có dịch vụ nào, câu ví dụ chỉ lấy từ Tatoeba."}
          </p>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="text-sm">
              <span className="text-[var(--muted-foreground)]">Dịch vụ (chọn từ danh sách)</span>
              <select className={`mt-1 ${inputClass}`} value={pid} onChange={(e) => setPid(e.target.value)}>
                {providers.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
            {!provider?.cli && <label className="text-sm">
              <span className="text-[var(--muted-foreground)]">
                Khoá API{provider?.custom && " (để trống nếu máy cục bộ không cần)"}
              </span>
              <input
                required={!provider?.custom}
                type="password"
                autoComplete="off"
                className={`mt-1 ${inputClass}`}
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder={provider?.custom ? "Tuỳ chọn" : "Dán khoá API"}
              />
            </label>}
            {provider?.baseUrlTemplate && (
              <label className="text-sm sm:col-span-2">
                <span className="text-[var(--muted-foreground)]">Account ID (32 ký tự, ở dash.cloudflare.com)</span>
                <input
                  required
                  className={`mt-1 ${inputClass}`}
                  value={accountId}
                  onChange={(e) => setAccountId(e.target.value)}
                  placeholder="vd: 023e105f4ecef8ad9ca31a8372d0c353"
                  spellCheck={false}
                />
              </label>
            )}
            {provider?.custom && (
              <div className="space-y-2 sm:col-span-2">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_14rem]">
                  <label className="text-sm">
                    <span className="text-[var(--muted-foreground)]">Base URL</span>
                    <input
                      required
                      className={`mt-1 ${inputClass}`}
                      value={baseUrl}
                      onChange={(e) => setBaseUrl(e.target.value)}
                      placeholder="http://localhost:11434/v1"
                      spellCheck={false}
                    />
                  </label>
                  <label className="text-sm">
                    <span className="text-[var(--muted-foreground)]">Định dạng API</span>
                    <select className={`mt-1 ${inputClass}`} value={apiFormat} onChange={(e) => setApiFormat(e.target.value as "openai" | "anthropic")}>
                      <option value="openai">OpenAI-compatible</option>
                      <option value="anthropic">Anthropic (Messages)</option>
                    </select>
                  </label>
                </div>
                <p className="flex flex-wrap items-center gap-2 text-xs text-[var(--muted-foreground)]">
                  Điền nhanh:
                  {QUICK_ENDPOINTS.map((q) => (
                    <button
                      key={q.name}
                      type="button"
                      className={btn}
                      onClick={() => {
                        setBaseUrl(q.url);
                        setApiFormat(q.format);
                      }}
                    >
                      {q.name}
                    </button>
                  ))}
                  <span>
                    (máy nội bộ dùng http; địa chỉ công khai bắt buộc https — dán URL gốc, không gồm <code>/chat/completions</code>)
                  </span>
                </p>
              </div>
            )}
            {provider?.cli ? (
              <p className="text-sm text-[var(--muted-foreground)] sm:self-end">Model: chọn sau khi ủy quyền tài khoản Google (mặc định “{provider.defaultModel}”).</p>
            ) : (
              <label className="text-sm">
                <span className="text-[var(--muted-foreground)]">Model</span>
                <input className={`mt-1 ${inputClass}`} value={model} onChange={(e) => setModel(e.target.value)} />
              </label>
            )}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="text-sm">
                <span className="text-[var(--muted-foreground)]">Tên hiển thị (tuỳ chọn)</span>
                <input className={`mt-1 ${inputClass}`} value={label} onChange={(e) => setLabel(e.target.value)} />
              </label>
              <label className="text-sm">
                <span className="text-[var(--muted-foreground)]">Yêu cầu/phút</span>
                <input className={`mt-1 ${inputClass}`} inputMode="numeric" value={rpm} onChange={(e) => setRpm(e.target.value)} />
              </label>
            </div>
          </div>
          {provider && !provider.cli && (
            <div className="mt-3">
              <ModelPicker
                providerId={provider.id}
                apiKey={apiKey}
                value={model}
                onPick={setModel}
                pricingUrl={provider.pricingUrl}
                publicModels={provider.publicModels}
                baseUrl={baseUrl}
                apiFormat={apiFormat}
              />
            </div>
          )}
          {provider && (
            <p className="mt-3 text-xs text-[var(--muted-foreground)]">
              {provider.note}{" "}
              {provider.keyUrl && <a href={provider.keyUrl} target="_blank" rel="noreferrer" className="font-medium text-[var(--primary)] hover:underline">
                Lấy khoá API ↗
              </a>}{" "}
              · Tên model có thể đổi theo thời gian — bấm “Kiểm tra” sau khi {provider.cli ? "ủy quyền" : "thêm"}. Dịch vụ mới được xếp ở cuối danh sách ưu tiên.
            </p>
          )}
          <button
            type="submit"
            disabled={
              busy === "add" ||
              (provider?.cli ? false : provider?.custom ? !baseUrl.trim() : apiKey.trim().length < 8) ||
              (Boolean(provider?.baseUrlTemplate) && accountId.trim().length !== 32)
            }
            className={`mt-4 w-full sm:w-auto ${btnPrimary}`}
          >
            {busy === "add" ? "Đang thêm…" : "Thêm dịch vụ"}
          </button>
        </form>
      )}

      {ready && services.length > 0 && (
        <section className="mt-8" aria-label="Thứ tự ưu tiên">
          <AiTaskTabs label="Thứ tự ưu tiên theo việc" value={task} onChange={setTask} />
          <h2 className="mt-6 text-base font-semibold text-[var(--foreground)]">Thứ tự cho “{TASK_LABELS[task]}”</h2>
          {ownCount > 1 && <p className="mt-1 text-xs font-medium text-[var(--foreground)]">Kéo tay nắm để đổi chỗ, thả ra là lưu.</p>}
          <p className="mt-1 max-w-[70ch] text-xs leading-relaxed text-[var(--muted-foreground)]">
            {isPdfTask ? (
              <>
                {task === "ocr-exam"
                  ? "Dùng khi nhập PDF đề thi: chép chữ từ trang scan và tách khối câu hỏi. Chép trang scan cần model đọc được ảnh; model chỉ nhận chữ bị bỏ qua ở bước đó."
                  : task === "exam-suggest"
                    ? "Dùng khi nhập PDF đề thi: gợi ý đáp án đúng cho từng khối câu hỏi."
                    : task === "exam-explain"
                      ? "Dùng khi nhập PDF đề thi: gợi ý lời giải thích cho đáp án."
                      : task === "shadowing-eval"
                        ? "Dùng khi chấm phát âm và trọng âm bài shadowing: cần model Gemini nghe được âm thanh."
                        : "Dùng khi nhập PDF từ vựng dạng scan: cần model đọc được ảnh."}
                {" Chưa chỉnh thì theo thứ tự chung; điểm đánh giá không tự đổi thứ tự này."}
              </>
            ) : (
              <>
                Thứ tự tự sắp lại theo điểm mỗi khi một lần chạy ở{" "}
                <Link href="/admin/ai-eval" className="underline underline-offset-2 hover:text-[var(--foreground)]">
                  Đánh giá AI
                </Link>{" "}
                hoàn tất (bật “cập nhật xếp hạng dịch vụ”).
              </>
            )}
            {hiddenCount > 0 && ` ${hiddenCount} dịch vụ chỉ dịch được nên không nằm trong danh sách này.`}
          </p>
          {/* The list is one fallback route: the line joins each service to the one tried after it. */}
          <ol className="mt-4 rounded-2xl border border-[var(--border)] bg-[var(--background-1)]">
            {shown.map((s, row) => {
              const i = ownIndex(s);
              const t = testMsg[s.id];
              const first = s.id === firstId;
              const last = row === shown.length - 1;
              return (
                <li
                  key={s.id}
                  ref={s.readOnly ? undefined : drag.rowRef(i)}
                  style={s.readOnly ? undefined : drag.styleOf(i)}
                  className={
                    "@container relative flex gap-3 border-b border-[var(--border)] p-3 last:border-b-0 sm:gap-4 sm:p-5 " +
                    (!s.readOnly && drag.dragging === i ? "rounded-xl bg-[var(--background-1)] shadow-xl ring-2 ring-[var(--primary)]" : "")
                  }
                >
                  <div className="relative flex w-9 shrink-0 flex-col items-center">
                    {!last && !drag.active && <span aria-hidden="true" className="absolute -bottom-8 top-9 w-0.5 bg-[color-mix(in_srgb,var(--primary)_30%,var(--border))] sm:-bottom-10" />}
                    <span
                      aria-label={s.readOnly ? "Thử sau cùng" : `Ưu tiên ${i + 1}`}
                      className={
                        "relative grid size-9 place-items-center rounded-full border-2 text-sm font-bold tabular-nums " +
                        (first
                          ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-foreground,#fff)]"
                          : s.enabled
                            ? "border-[color-mix(in_srgb,var(--primary)_55%,var(--border))] bg-[var(--background-1)] text-[var(--foreground)]"
                            : "border-dashed border-[var(--border)] bg-[var(--background-1)] text-[var(--muted-foreground)]")
                      }
                    >
                      {s.readOnly ? "·" : i + 1}
                    </span>
                    {!s.readOnly && ownCount > 1 && (
                      <button
                        type="button"
                        onPointerDown={(e) => drag.start(e, i, ownCount)}
                        onKeyDown={(e) => {
                          if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
                          e.preventDefault();
                          void reorder(i, i + (e.key === "ArrowUp" ? -1 : 1));
                        }}
                        aria-label={`Kéo để đổi thứ tự ${s.label} (hoặc bấm mũi tên lên, xuống)`}
                        title="Kéo để đổi thứ tự"
                        className="relative mt-2 grid h-10 w-9 cursor-grab touch-none place-items-center rounded-lg border border-[var(--border)] bg-[var(--background-1)] text-[var(--muted-foreground)] hover:bg-[var(--layer-hover)] hover:text-[var(--foreground)] active:cursor-grabbing"
                      >
                        <svg aria-hidden="true" viewBox="0 0 12 18" className="h-4 w-3 fill-current">
                          {[3, 9, 15].flatMap((y) => [3, 9].map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.5" />))}
                        </svg>
                      </button>
                    )}
                    {!s.readOnly && (
                      <div className="relative mt-2 flex flex-col overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--background-1)]">
                        <button type="button" disabled={i <= 0} onClick={() => void reorder(i, i - 1)} aria-label={`Đưa ${s.label} lên trên`} title="Tăng ưu tiên" className={`${btnMove} border-b border-[var(--border)]`}>
                          ▲
                        </button>
                        <button type="button" disabled={i >= ownCount - 1} onClick={() => void reorder(i, i + 1)} aria-label={`Đưa ${s.label} xuống dưới`} title="Giảm ưu tiên" className={btnMove}>
                          ▼
                        </button>
                      </div>
                    )}
                  </div>
                  <div className={"min-w-0 flex-1 " + (s.enabled ? "" : "opacity-70")}>
                    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.95rem] font-semibold text-[var(--foreground)] sm:text-base">
                      <span className="break-words">{s.label}</span>
                      <StatusBadge s={s} />
                      {s.translationOnly && (
                        <span
                          title="Chỉ dịch câu Nhật→Việt; không viết câu ví dụ, không kiểm tra nghĩa của từ — các việc đó chuyển sang dịch vụ kế tiếp"
                          className="rounded-full bg-[var(--layer)] px-2 py-0.5 text-xs font-medium text-[var(--muted-foreground)]"
                        >
                          chỉ dịch
                        </span>
                      )}
                      {first && <span className="text-xs font-medium text-[var(--primary)]">Thử đầu tiên</span>}
                      {s.readOnly && (
                        <span className="rounded-full bg-[var(--layer)] px-2 py-0.5 text-xs font-medium text-[var(--muted-foreground)]">
                          từ .env · luôn thử sau cùng
                        </span>
                      )}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] text-[var(--muted-foreground)]">
                      <span className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--background)] px-2 py-0.5">
                        <span aria-hidden="true" className="size-1.5 rounded-full bg-[var(--primary)]" />
                        {s.providerName}
                      </span>
                      <span className="inline-flex max-w-full items-center rounded-md border border-[var(--border)] bg-[var(--background)] px-2 py-0.5">
                        <code className="truncate font-mono text-[var(--foreground)]">{s.model}</code>
                      </span>
                      <span className="inline-flex items-center rounded-md border border-[var(--border)] bg-[var(--background)] px-2 py-0.5">
                        {s.cli ? (s.authorized ? `Google: ${s.account ?? "đã ủy quyền"}` : "Chưa ủy quyền Google") : s.keyHint ? `Khoá ····${s.keyHint}` : "Không dùng khoá"}
                      </span>
                      <span className="inline-flex items-center rounded-md border border-[var(--border)] bg-[var(--background)] px-2 py-0.5 tabular-nums">
                        {s.rpm} yêu cầu/phút
                      </span>
                      {s.provider === "custom" && s.baseUrl && (
                        <span className="inline-flex max-w-full items-center rounded-md border border-[var(--border)] bg-[var(--background)] px-2 py-0.5">
                          <span className="truncate">{s.baseUrl}</span>
                        </span>
                      )}
                    </div>
                    {(["translate", "write", "grammar", "verify"] as const).some((k) => s.benchTasks?.[k]?.ok) && (
                      <div className="mt-3 grid grid-cols-2 gap-x-5 gap-y-2.5 @lg:grid-cols-4" aria-label="Điểm đánh giá">
                        {(["translate", "write", "grammar", "verify"] as const)
                          .filter((k) => s.benchTasks?.[k]?.ok)
                          .map((k) => {
                            const acc = Math.max(0, Math.min(100, s.benchTasks![k]!.accuracy));
                            return (
                              <div key={k}>
                                <div className="flex items-baseline justify-between gap-2 text-[11px] text-[var(--muted-foreground)]">
                                  <span>{{ translate: "Dịch", write: "Đặt câu", grammar: "Ngữ pháp", verify: "Kiểm tra từ" }[k]}</span>
                                  <strong className="font-semibold tabular-nums text-[var(--foreground)]">{acc.toFixed(0)}</strong>
                                </div>
                                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[var(--layer)]">
                                  <div className="h-full rounded-full bg-[var(--primary)]" style={{ width: `${acc}%` }} />
                                </div>
                              </div>
                            );
                          })}
                      </div>
                    )}
                    <div className="mt-3 grid grid-cols-2 gap-2 max-sm:[&>button]:!h-10 max-sm:[&>button]:!w-full max-sm:[&>button]:!min-w-0 sm:flex sm:flex-wrap sm:items-center">
                      {!s.readOnly && (
                        <>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={s.enabled}
                            className={btn + (s.enabled ? " !border-[#16a34a]/50 !bg-[#16a34a]/10 !text-[#15803d] dark:!text-[#86efac]" : "")}
                            disabled={busy === s.id}
                            onClick={() => void patch(s.id, { enabled: !s.enabled })}
                          >
                            {s.enabled ? "Đang bật" : "Đang tắt"}
                          </button>
                        </>
                      )}
                      {s.cli && !s.readOnly && (
                        <button type="button" className={btn} onClick={() => setAuthOpen(authOpen === s.id ? null : s.id)}>
                          {s.authorized ? "Đổi tài khoản" : "Ủy quyền tài khoản Google"}
                        </button>
                      )}
                      {s.cli && s.authorized && (
                        <button
                          type="button"
                          className={btn}
                          disabled={busy === s.id}
                          title="Xoá trạng thái đăng nhập trên máy chủ. Để thu hồi hẳn quyền của ứng dụng, vào myaccount.google.com/permissions"
                          onClick={async () => {
                            setBusy(s.id);
                            const res = await call(`/services/${s.id}/cli-login`, "DELETE");
                            setBusy(null);
                            if (!res?.ok) setError(await message(res, "Không đăng xuất được"));
                            await load();
                          }}
                        >
                          Đăng xuất
                        </button>
                      )}
                      <button type="button" className={btn} disabled={busy === s.id} onClick={() => void test(s.id)}>
                        {busy === s.id ? "Đang thử…" : "Kiểm tra"}
                      </button>
                      {!s.readOnly && (
                        <>
                          <button
                            type="button"
                            className={btn}
                            onClick={() => {
                              setEditing(editing === s.id ? null : s.id);
                              setEdit({ label: s.label, model: s.model, rpm: String(s.rpm), apiKey: "", baseUrl: s.baseUrl ?? "" });
                            }}
                          >
                            Sửa
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleting(s)}
                            className="inline-flex h-8 min-w-[4rem] items-center justify-center whitespace-nowrap rounded-lg border border-transparent sm:ml-auto px-3 text-xs font-medium text-[var(--destructive)] hover:border-[var(--destructive)] max-sm:border-[var(--border)]"
                          >
                            Xoá
                          </button>
                        </>
                      )}
                    </div>
                    {t && (
                      <p className={"mt-2 text-xs " + (t.ok ? "text-[#15803d] dark:text-[#86efac]" : "text-[#b91c1c]")}>{t.text}</p>
                    )}
                    {authOpen === s.id && s.cli && <CliLoginPanel serviceId={s.id} model={s.model} onClose={() => setAuthOpen(null)} onChanged={() => void load()} />}
                    {!t && s.lastError && s.status !== "ok" && (
                      <p className="mt-2 text-xs text-[var(--muted-foreground)]">Lần lỗi gần nhất: {s.lastError}</p>
                    )}
                    {editing === s.id && (
                      <div className="mt-3 grid gap-3 border-t border-[var(--border)] pt-3 sm:grid-cols-4">
                        <label className="text-xs text-[var(--muted-foreground)]">
                          Tên hiển thị
                          <input className={`mt-1 ${inputClass}`} value={edit.label} onChange={(e) => setEdit({ ...edit, label: e.target.value })} />
                        </label>
                        {s.cli ? (
                          <div className="sm:col-span-2">
                            {s.authorized ? (
                              <CliModelSelect serviceId={s.id} current={s.model} onSaved={() => void load()} />
                            ) : (
                              <p className="text-xs text-[var(--muted-foreground)]">Ủy quyền tài khoản Google trước, rồi mới chọn được model.</p>
                            )}
                          </div>
                        ) : (
                          <label className="text-xs text-[var(--muted-foreground)]">
                            Model
                            <input className={`mt-1 ${inputClass}`} value={edit.model} onChange={(e) => setEdit({ ...edit, model: e.target.value })} />
                          </label>
                        )}
                        <label className="text-xs text-[var(--muted-foreground)]">
                          Yêu cầu/phút
                          <input className={`mt-1 ${inputClass}`} inputMode="numeric" value={edit.rpm} onChange={(e) => setEdit({ ...edit, rpm: e.target.value })} />
                        </label>
                        {s.provider === "custom" && (
                          <label className="text-xs text-[var(--muted-foreground)] sm:col-span-4">
                            Base URL
                            <input className={`mt-1 ${inputClass}`} value={edit.baseUrl} onChange={(e) => setEdit({ ...edit, baseUrl: e.target.value })} />
                          </label>
                        )}
                        {!s.cli && <label className="text-xs text-[var(--muted-foreground)]">
                          Khoá API mới (để trống = giữ nguyên)
                          <input className={`mt-1 ${inputClass}`} type="password" autoComplete="off" value={edit.apiKey} onChange={(e) => setEdit({ ...edit, apiKey: e.target.value })} />
                        </label>}
                        {!s.cli && <div className="sm:col-span-4">
                          <ModelPicker
                            providerId={s.provider}
                            apiKey={edit.apiKey}
                            serviceId={s.id}
                            value={edit.model}
                            onPick={(id) => setEdit({ ...edit, model: id })}
                            pricingUrl={providers.find((p) => p.id === s.provider)?.pricingUrl}
                            publicModels={providers.find((p) => p.id === s.provider)?.publicModels}
                            baseUrl={edit.baseUrl}
                          />
                        </div>}
                        <div className="sm:col-span-4 flex gap-2">
                          <button type="button" className={btn} disabled={busy === s.id} onClick={() => void saveEdit(s.id)}>
                            Lưu
                          </button>
                          <button type="button" className={btn} onClick={() => setEditing(null)}>
                            Huỷ
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      )}
    </div>
  );
}
