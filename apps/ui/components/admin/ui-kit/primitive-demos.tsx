"use client";

import { useState, type FormEvent } from "react";
import { Icon } from "@/components/learn/icons";
import {
  Badge,
  Button,
  Card,
  CardHeader,
  Dialog,
  EmptyState,
  Field,
  Input,
  Notice,
  Progress,
  Select,
  Stat,
  Tabs,
  Textarea,
  type BadgeTone,
  type ButtonSize,
  type ButtonVariant,
  type DialogSize,
} from "@/components/ui";

const VARIANTS: ButtonVariant[] = ["primary", "secondary", "ghost", "danger"];
const SIZES: ButtonSize[] = ["sm", "md", "lg"];

function SearchIcon() {
  return (
    <svg aria-hidden="true" className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
      <circle cx="11" cy="11" r="7" />
      <path strokeLinecap="round" d="m20 20-3.5-3.5" />
    </svg>
  );
}

/** Full Button matrix (variant × size × states) for admin inspection. */
export function ButtonDemo() {
  const [loading, setLoading] = useState(false);
  const [clicks, setClicks] = useState(0);

  return (
    <div className="space-y-5">
      <div>
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--muted-foreground)]">
          Biến thể × Kích thước
        </p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[28rem] text-left text-xs">
            <thead>
              <tr className="text-[var(--muted-foreground)]">
                <th className="pb-2 pr-3 font-medium">Variant</th>
                {SIZES.map((s) => (
                  <th key={s} className="pb-2 pr-3 font-medium">
                    size=&quot;{s}&quot;
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {VARIANTS.map((v) => (
                <tr key={v}>
                  <td className="py-2.5 pr-3 font-mono font-semibold text-[var(--foreground)]">{v}</td>
                  {SIZES.map((s) => (
                    <td key={s} className="py-2.5 pr-3">
                      <Button variant={v} size={s} onClick={() => setClicks((c) => c + 1)}>
                        Nút {v}
                      </Button>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted-foreground)]">
          Trạng thái &amp; kiểu đặc biệt
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <Button leftIcon={<Icon name="download" />}>Có icon trái</Button>
          <Button variant="secondary" pill>
            Dạng pill
          </Button>
          <Button
            variant="primary"
            loading={loading}
            loadingLabel="Đang lưu…"
            onClick={() => setLoading((v) => !v)}
          >
            {loading ? "Đang lưu" : "Bấm thử loading"}
          </Button>
          <Button disabled>Disabled</Button>
          <Button variant="danger" disabled>
            Danger disabled
          </Button>
          <Button variant="secondary" href="/admin/ui-kit/tokens">
            Link như nút (href)
          </Button>
        </div>
        <div className="max-w-sm pt-1">
          <Button variant="primary" size="lg" fullWidth onClick={() => setClicks((c) => c + 1)}>
            Nút fullWidth (size=&quot;lg&quot;)
          </Button>
        </div>
        <p className="text-xs text-[var(--muted-foreground)]">Số lần bấm thử: {clicks}</p>
      </div>
    </div>
  );
}

/** Full Input, Select, Textarea & Field states for admin inspection. */
export function FieldDemo() {
  const [search, setSearch] = useState("日本語");
  const [term, setTerm] = useState("");
  const [level, setLevel] = useState("N3");
  const [note, setNote] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const termError = submitted && !term.trim() ? "Vui lòng nhập từ vựng mặt trước." : undefined;

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitted(true);
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Field label="Cỡ nhỏ (sm)" hint="Dùng trong thanh lọc gọn.">
          <Input size="sm" placeholder="Từ khoá…" />
        </Field>
        <Field label="Cỡ chuẩn (md)" labelRight={`${search.length}/40`} required>
          <Input
            value={search}
            maxLength={40}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm từ, kanji…"
            leading={<SearchIcon />}
            trailing={
              search ? (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  aria-label="Xoá nội dung"
                  className="rounded p-0.5 hover:bg-[var(--layer-hover)] hover:text-[var(--foreground)]"
                >
                  <Icon name="x" className="size-3.5" />
                </button>
              ) : null
            }
          />
        </Field>
        <Field label="Cỡ lớn (lg)">
          <Input size="lg" placeholder="Ô nhập nổi bật…" />
        </Field>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Field label="Trạng thái lỗi (invalid)" error="Mã bộ thẻ không được chứa ký tự đặc biệt.">
          <Input defaultValue="N5@invalid!" />
        </Field>
        <Field label="Vô hiệu hoá (disabled)">
          <Input disabled defaultValue="Không thể chỉnh sửa" />
        </Field>
        <Field label="Chỉ đọc (readOnly)">
          <Input readOnly defaultValue="system:kanji:N5" />
        </Field>
      </div>

      <form onSubmit={onSubmit} className="rounded-xl border border-[var(--border)] bg-[var(--background-1)] p-4">
        <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-[var(--muted-foreground)]">
          Form mẫu kiểm tra validation (không gọi API)
        </p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Mặt trước (tiếng Nhật)" required error={termError} hint="Nhập chữ Hán hoặc hiragana.">
            <Input
              lang="ja"
              value={term}
              onChange={(e) => setTerm(e.target.value)}
              placeholder="例: 勉強"
            />
          </Field>
          <Field label="Cấp độ JLPT">
            <Select value={level} onChange={(e) => setLevel(e.target.value)}>
              <option value="N5">N5 — Sơ cấp 1</option>
              <option value="N4">N4 — Sơ cấp 2</option>
              <option value="N3">N3 — Trung cấp</option>
              <option value="N2">N2 — Trung cao cấp</option>
              <option value="N1">N1 — Cao cấp</option>
            </Select>
          </Field>
          <div className="sm:col-span-2">
            <Field label="Ghi chú / câu ví dụ" labelRight={`${note.length}/200`}>
              <Textarea
                rows={2}
                maxLength={200}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Nhập ghi chú nhiều dòng…"
              />
            </Field>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Button type="submit">Kiểm tra form</Button>
          <Button
            variant="secondary"
            onClick={() => {
              setTerm("");
              setNote("");
              setSubmitted(false);
            }}
          >
            Đặt lại
          </Button>
          {submitted && !termError && (
            <Badge tone="success" dot>
              Hợp lệ ({term} · {level})
            </Badge>
          )}
        </div>
      </form>
    </div>
  );
}

export function CardDemo() {
  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
      <Card padding="md">
        <CardHeader
          title="Thẻ mặc định"
          description="Nền --background-1, bo góc rounded-2xl."
          actions={<Badge tone="primary">Mới</Badge>}
        />
        <p className="mt-3 text-sm text-[var(--muted-foreground)]">Nội dung bên trong thẻ chuẩn.</p>
      </Card>
      <Card padding="md" tone="interactive">
        <CardHeader title="Thẻ interactive" description="Rê chuột vào để thấy viền đổi theo --primary." />
        <p className="mt-3 text-sm text-[var(--muted-foreground)]">Dùng cho thẻ bấm được hoặc danh sách chọn.</p>
      </Card>
    </div>
  );
}

export function BadgeDemo() {
  const tones: { tone: BadgeTone; label: string }[] = [
    { tone: "neutral", label: "Trung tính" },
    { tone: "primary", label: "Thương hiệu" },
    { tone: "success", label: "Thành công" },
    { tone: "warning", label: "Cảnh báo" },
    { tone: "danger", label: "Lỗi / Xoá" },
  ];
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {tones.map((t) => (
          <Badge key={t.tone} tone={t.tone}>
            {t.label}
          </Badge>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        {tones.map((t) => (
          <Badge key={t.tone} tone={t.tone} dot>
            {t.label} (dot)
          </Badge>
        ))}
      </div>
    </div>
  );
}

export function TabsDemo() {
  const [tab, setTab] = useState("all");
  return (
    <div className="space-y-3">
      <Tabs
        ariaLabel="Demo bộ lọc"
        value={tab}
        onChange={setTab}
        items={[
          { id: "all", label: "Tất cả", count: 42 },
          { id: "vocab", label: "Từ vựng", count: 18 },
          { id: "grammar", label: "Ngữ pháp", count: 14 },
          { id: "kanji", label: "Kanji", count: 10 },
          { id: "locked", label: "Khoá", disabled: true },
        ]}
      />
      <p className="text-xs text-[var(--muted-foreground)]">
        Tab đang chọn: <code className="font-mono">{tab}</code> (hỗ trợ phím ← / → / Home / End).
      </p>
    </div>
  );
}

export function DialogDemo() {
  const [size, setSize] = useState<DialogSize | null>(null);
  const [name, setName] = useState("Bộ thẻ N4");

  return (
    <div className="flex flex-wrap gap-2">
      {(["sm", "md", "lg"] as DialogSize[]).map((s) => (
        <Button key={s} variant="secondary" onClick={() => setSize(s)}>
          Mở Dialog size=&quot;{s}&quot;
        </Button>
      ))}
      <Dialog
        open={size !== null}
        size={size ?? "md"}
        onClose={() => setSize(null)}
        title={`Hộp thoại chuẩn (${size ?? "md"})`}
        description="Hỗ trợ Esc, bấm nền để đóng, bẫy focus Tab/Shift+Tab và trả focus khi đóng."
        footer={
          <>
            <Button variant="secondary" onClick={() => setSize(null)}>
              Huỷ
            </Button>
            <Button onClick={() => setSize(null)}>Lưu thay đổi</Button>
          </>
        }
      >
        <Field label="Tên bộ thẻ">
          <Input data-autofocus value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
      </Dialog>
    </div>
  );
}

export function NoticeDemo() {
  return (
    <div className="space-y-2.5">
      <Notice tone="info" title="Thông tin">
        Dùng cho ghi chú hướng dẫn hoặc trạng thái đồng bộ.
      </Notice>
      <Notice tone="success" title="Thành công">
        Đã lưu 24 thẻ vào bộ từ vựng N5.
      </Notice>
      <Notice tone="warning" title="Cảnh báo">
        Có 3 thẻ chưa có âm Hán Việt, cần kiểm tra lại.
      </Notice>
      <Notice tone="danger" title="Lỗi" actions={<Button size="sm" variant="danger">Thử lại</Button>}>
        Không thể kết nối máy chủ, vui lòng kiểm tra lại.
      </Notice>
    </div>
  );
}

export function StatDemo() {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      <Stat label="Thẻ đã thuộc" value="1.284" note="Trong 30 ngày qua" trend={{ value: "+12%", tone: "success" }} />
      <Stat label="Đến hạn hôm nay" value="36" note="Từ vựng · Ngữ pháp · Kanji" trend={{ value: "Cần ôn", tone: "warning" }} />
      <Stat label="Tỉ lệ nhớ" value="91%" note="Trung bình FSRS" trend={{ value: "Ổn định", tone: "primary" }} />
    </div>
  );
}

export function ProgressDemo() {
  const [val, setVal] = useState(64);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5">
        {[0, 35, 64, 100].map((n) => (
          <Button key={n} size="sm" variant={val === n ? "primary" : "secondary"} onClick={() => setVal(n)}>
            {n}%
          </Button>
        ))}
      </div>
      <Progress value={val} label="Tiến độ phiên học" showValue tone="primary" />
      <Progress value={85} label="Thành công" showValue tone="success" size="sm" />
      <Progress value={45} label="Cảnh báo" showValue tone="warning" size="sm" />
      <Progress value={20} label="Nguy hiểm" showValue tone="danger" size="sm" />
    </div>
  );
}

export function EmptyStateDemo() {
  return (
    <EmptyState
      icon={<Icon name="list" className="size-5" />}
      title="Chưa có thẻ nào trong bộ này"
      description="Thêm thẻ thủ công hoặc nhập hàng loạt từ file CSV / XLSX."
      action={<Button leftIcon={<Icon name="upload" />}>Nhập từ file</Button>}
    />
  );
}
