/**
 * Style-sync audit for /admin/ui-kit (NP-120).
 *
 * Scans app/, components/ and lib/ for style drift (hard-coded colours,
 * hand-written primary buttons, home-made dialogs…) and for how often each
 * documented component is imported, then writes the snapshot the "Đồng bộ
 * style" page reads: components/admin/ui-kit/audit.generated.json.
 *
 *   node scripts/ui-kit-audit.ts           write the snapshot
 *   node scripts/ui-kit-audit.ts --check   only verify registry.ts against the code; exit 1 on drift
 *
 * Node ≥22.18 runs this file as-is (type stripping): keep it to erasable
 * TypeScript and no dependencies. Reads ~250 small files; a few MB of RAM.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), ".."); // apps/ui
const OUT = "components/admin/ui-kit/audit.generated.json";
const SCAN_DIRS = ["app", "components", "lib"];
/** Not counted as drift: vendored code, the docs page itself (it quotes bad examples), the standard primitives. */
const SKIP_PREFIXES = ["components/reactbits/", "components/admin/ui-kit/", "app/admin/(panel)/ui-kit/", "components/ui/"];

interface RegistryEntry {
  id: string;
  name: string;
  file: string;
  exports: string[];
}

interface Allow {
  file: string;
  reason: string;
}

interface MetricDef {
  id: string;
  label: string;
  why: string;
  standard: string;
  fix: string;
  /** What "synced" means for this metric. */
  target: number;
  /** Ticket that brings the count down. */
  ticket: string;
  allow: Allow[];
  /** Files this metric reads (default: every scanned .ts/.tsx). */
  only?: (file: string) => boolean;
  count: (src: string, literals: string[], file: string) => number;
}

// ─────────────────────────── helpers ───────────────────────────

const rel = (abs: string) => relative(ROOT, abs).split("\\").join("/");

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name.startsWith(".")) continue;
    const abs = join(dir, name);
    if (statSync(abs).isDirectory()) walk(abs, out);
    else if (/\.(tsx?|mts)$/.test(name) && !name.endsWith(".d.ts")) out.push(abs);
  }
  return out;
}

/** Every quoted / template string in the source: class lists live in these. */
function stringLiterals(src: string): string[] {
  return src.match(/"[^"\n]*"|'[^'\n]*'|`[^`]*`/g) ?? [];
}

const matches = (src: string, re: RegExp) => (src.match(re) ?? []).length;

const isPrimaryFill = (s: string) => s.includes("bg-[var(--primary)]");
const hasPrimaryText = (s: string) => s.includes("text-[var(--primary-foreground)]") || /\btext-white\b/.test(s);
/** A primary *button* class list: filled + label colour + horizontal padding (skips progress bars). */
const isPrimaryButton = (s: string) => isPrimaryFill(s) && hasPrimaryText(s) && /\bpx-\d/.test(s);

function radiusOf(s: string): string {
  const m = s.match(/\brounded(?:-(none|sm|md|lg|xl|2xl|3xl|full))?\b/);
  return m ? (m[1] ? `rounded-${m[1]}` : "rounded") : "không bo";
}

// ─────────────────────────── metrics ───────────────────────────

const PALETTE =
  /\b(?:bg|text|border|ring|from|via|to|fill|stroke|outline|divide|decoration|shadow|accent|caret)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}\b/g;

const METRICS: MetricDef[] = [
  {
    id: "palette-class",
    label: "Màu Tailwind viết cứng",
    why: "Class như `text-emerald-600` không đổi theo màu nhấn và phải viết thêm `dark:` từng chỗ.",
    standard: "Dùng token: `var(--primary)`, `var(--destructive)`, `var(--muted-foreground)`…; màu thành công / cảnh báo dùng `--success` / `--warning` khi NP-119 thêm.",
    fix: "Thay class màu bằng token tương ứng; nếu chưa có token cho màu đó, ghi vào NP-119 thay vì thêm màu mới.",
    target: 0,
    ticket: "NP-119, NP-121",
    allow: [],
    count: (src) => matches(src, PALETTE),
  },
  {
    id: "hex-color",
    label: "Mã màu hex trong TSX",
    why: "Màu hex không theo sáng/tối và màu nhấn; khó tìm khi đổi bảng màu.",
    standard: "Màu giao diện lấy từ token CSS. Bảng màu có ý nghĩa riêng (cấp JLPT, mức nhớ) đặt tên một chỗ trong `lib/` hoặc đầu file.",
    fix: "Chuyển sang `var(--…)`; bảng màu dữ liệu thì gom thành hằng có tên.",
    target: 0,
    ticket: "NP-121",
    allow: [
      { file: "components/theme-toggle.tsx", reason: "Ô màu của 6 màu nhấn + màu thanh trạng thái trình duyệt (chạy trước khi CSS nạp)." },
      { file: "components/learn/level-select.tsx", reason: "Bảng màu N5–N1 có tên (`LEVEL_COLOR`), dùng cho cả sáng và tối." },
      { file: "app/opengraph-image.tsx", reason: "Ảnh OG vẽ phía server, không đọc được biến CSS." },
    ],
    only: (f) => f.endsWith(".tsx"),
    count: (src) => matches(src, /#[0-9a-fA-F]{6}(?:[0-9a-fA-F]{2})?\b/g),
  },
  {
    id: "primary-white",
    label: "Chữ trắng cứng trên nền primary",
    why: "`text-white` sai khi bảng màu nhấn có nền sáng; token `--primary-foreground` đã lo việc này.",
    standard: "`bg-[var(--primary)] text-[var(--primary-foreground)]`",
    fix: "Đổi `text-white` thành `text-[var(--primary-foreground)]` (sửa được ngay, không chờ ticket nào).",
    target: 0,
    ticket: "NP-121",
    allow: [],
    count: (_src, lits) => lits.filter((s) => isPrimaryFill(s) && /\btext-white\b/.test(s)).length,
  },
  {
    id: "primary-button",
    label: "Nút chính viết tay",
    why: "Cùng một nút được viết lại ở nhiều nơi với bo góc, padding, trạng thái disabled khác nhau.",
    standard:
      "Hiện tại: `rounded-lg bg-[var(--primary)] px-4 py-2 text-sm font-semibold text-[var(--primary-foreground)] hover:bg-[var(--primary-hover)] disabled:cursor-not-allowed disabled:opacity-60`. Sau NP-119: `<Button>` trong `components/ui/`.",
    fix: "Khi chạm vào file: thay bằng `<Button>` (sau NP-119); trước đó ít nhất đưa class về đúng chuẩn trên.",
    target: 0,
    ticket: "NP-119, NP-121",
    allow: [],
    count: (_src, lits) => lits.filter(isPrimaryButton).length,
  },
  {
    id: "own-dialog",
    label: "Hộp thoại tự cài",
    why: "Mỗi nơi tự xử lý Esc, bấm nền, focus; dễ thiếu một trong ba.",
    standard: "`ConfirmDialog` / `useConfirm` cho xác nhận; `Dialog` trong `components/ui/` (NP-119) cho hộp thoại khác.",
    fix: "Chuyển sang ConfirmDialog hoặc Dialog dùng chung.",
    target: 0,
    ticket: "NP-119, NP-121",
    allow: [{ file: "components/learn/confirm-dialog.tsx", reason: "Chính là hộp thoại chuẩn." }],
    count: (src) => matches(src, /role="(?:alert)?dialog"|<dialog\b/g),
  },
  {
    id: "native-confirm",
    label: "window.confirm / alert / prompt",
    why: "Hộp thoại của trình duyệt chặn trang, không theo giao diện, Enter có thể xoá nhầm.",
    standard: "`useConfirm()` (xác nhận) và thông báo trong trang (lỗi / thành công).",
    fix: "Thay bằng `await confirm({...})` từ `useConfirm`.",
    target: 0,
    ticket: "NP-121",
    allow: [],
    count: (src) => matches(src, /\bwindow\.(?:confirm|alert|prompt)\(/g),
  },
];

// ─────────────────────────── import graph ───────────────────────────

interface ImportUse {
  from: string;
  /** Imported names; "default" for a default import; "*" for namespace / dynamic import. */
  names: Set<string>;
}

function resolveSpec(fromFile: string, spec: string): string | null {
  let base: string;
  if (spec.startsWith("@/")) base = join(ROOT, spec.slice(2));
  else if (spec.startsWith("./") || spec.startsWith("../")) base = resolve(dirname(join(ROOT, fromFile)), spec);
  else return null;
  for (const cand of [base, `${base}.tsx`, `${base}.ts`, join(base, "index.tsx"), join(base, "index.ts")]) {
    if (existsSync(cand) && statSync(cand).isFile()) return rel(cand);
  }
  return null;
}

function importClauseNames(clause: string): Set<string> {
  const names = new Set<string>();
  let rest = clause.replace(/^type\s+/, "").trim();
  if (rest.includes("* as")) names.add("*");
  const brace = rest.match(/\{([\s\S]*)\}/);
  if (brace) {
    for (const part of brace[1].split(",")) {
      const name = part.trim().replace(/^type\s+/, "").split(/\s+as\s+/)[0].trim();
      if (name) names.add(name);
    }
    rest = rest.replace(brace[0], "");
  }
  const def = rest.replace(/,?\s*\*\s+as\s+\w+/, "").replace(/,/g, "").trim();
  if (/^[A-Za-z_$][\w$]*$/.test(def)) names.add("default");
  return names;
}

function buildImportGraph(files: { file: string; src: string }[]): Map<string, ImportUse[]> {
  const graph = new Map<string, ImportUse[]>();
  const add = (target: string, use: ImportUse) => {
    const list = graph.get(target) ?? [];
    list.push(use);
    graph.set(target, list);
  };
  for (const { file, src } of files) {
    for (const m of src.matchAll(/import\s+([\s\S]*?)\s+from\s+["']([^"']+)["']/g)) {
      const target = resolveSpec(file, m[2]);
      if (target && target !== file) add(target, { from: file, names: importClauseNames(m[1]) });
    }
    for (const m of src.matchAll(/import\(\s*["']([^"']+)["']\s*\)/g)) {
      const target = resolveSpec(file, m[1]);
      if (target && target !== file) add(target, { from: file, names: new Set(["*"]) });
    }
  }
  return graph;
}

function hasExport(src: string, name: string): boolean {
  if (name === "default") return /\bexport\s+default\b/.test(src);
  const n = name.replace(/[$]/g, "\\$");
  return new RegExp(`\\bexport\\s+(?:async\\s+)?(?:function\\*?|const|let|class|interface|type|enum)\\s+${n}\\b`).test(src) ||
    new RegExp(`\\bexport\\s*\\{[^}]*\\b${n}\\b[^}]*\\}`).test(src);
}

/** Files (other than the docs page) that import `name` from `file`. */
function importersOf(graph: Map<string, ImportUse[]>, file: string, names: string[]): string[] {
  const out = new Set<string>();
  for (const use of graph.get(file) ?? []) {
    if (use.from.startsWith("components/admin/ui-kit/") || use.from.startsWith("app/admin/(panel)/ui-kit/")) continue;
    if (use.names.has("*") || names.some((n) => use.names.has(n))) out.add(use.from);
  }
  return [...out].sort();
}

// ─────────────────────────── main ───────────────────────────

const check = process.argv.includes("--check");

const registryUrl = pathToFileURL(join(ROOT, "components/admin/ui-kit/registry.ts")).href;
const registry = (await import(registryUrl)) as { KIT_ENTRIES: RegistryEntry[] };

const all = SCAN_DIRS.flatMap((d) => walk(join(ROOT, d))).map((abs) => {
  const file = rel(abs);
  return { file, src: readFileSync(abs, "utf8") };
});
const byFile = new Map(all.map((f) => [f.file, f.src]));
const graph = buildImportGraph(all);

// Registry ↔ code.
const problems: string[] = [];
const seenIds = new Set<string>();
const components = registry.KIT_ENTRIES.map((e) => {
  if (seenIds.has(e.id)) problems.push(`${e.id}: id trùng`);
  seenIds.add(e.id);
  const src = byFile.get(e.file);
  const missing = src === undefined ? e.exports : e.exports.filter((n) => !hasExport(src, n));
  if (src === undefined) problems.push(`${e.id}: không thấy file ${e.file}`);
  else if (missing.length) problems.push(`${e.id}: ${e.file} không còn export ${missing.join(", ")}`);
  const importers = importersOf(graph, e.file, e.exports);
  return { id: e.id, file: e.file, ok: src !== undefined && missing.length === 0, missing, importCount: importers.length, importers };
});

if (check) {
  if (problems.length) {
    console.error(`ui-kit: registry lệch với code (${problems.length}):`);
    for (const p of problems) console.error(`  - ${p}`);
    process.exit(1);
  }
  console.log(`ui-kit: registry khớp code (${registry.KIT_ENTRIES.length} mục).`);
  process.exit(0);
}

// Style metrics.
const scanned = all.filter((f) => !SKIP_PREFIXES.some((p) => f.file.startsWith(p)));
const metrics = METRICS.map((m) => {
  const allowed = new Map(m.allow.map((a) => [a.file, a.reason]));
  const files: { file: string; count: number }[] = [];
  const allow: { file: string; reason: string; count: number }[] = [];
  for (const { file, src } of scanned) {
    if (m.only && !m.only(file)) continue;
    const n = m.count(src, stringLiterals(src), file);
    if (!n) continue;
    if (allowed.has(file)) allow.push({ file, reason: allowed.get(file) ?? "", count: n });
    else files.push({ file, count: n });
  }
  files.sort((a, b) => b.count - a.count || a.file.localeCompare(b.file));
  const total = files.reduce((s, f) => s + f.count, 0);
  return {
    id: m.id,
    label: m.label,
    why: m.why,
    standard: m.standard,
    fix: m.fix,
    target: m.target,
    ticket: m.ticket,
    total,
    fileCount: files.length,
    files,
    allow,
  };
});

// Radius spread of hand-written primary buttons (what the standard was picked from).
const radius: Record<string, number> = {};
for (const { src } of scanned) {
  for (const lit of stringLiterals(src).filter(isPrimaryButton)) {
    const r = radiusOf(lit);
    radius[r] = (radius[r] ?? 0) + 1;
  }
}

// Exported components that are not in the docs yet.
const documented = new Set(registry.KIT_ENTRIES.flatMap((e) => e.exports.map((n) => `${e.file}#${n}`)));
const undocumented: { file: string; name: string; importCount: number }[] = [];
let exportedTotal = 0;
for (const { file, src } of all) {
  if (!file.startsWith("components/") || !file.endsWith(".tsx") || file.startsWith("components/admin/ui-kit/")) continue;
  const names = new Set<string>();
  for (const m of src.matchAll(/\bexport\s+(?:default\s+)?function\s+([A-Z][\w$]*)/g)) names.add(m[1]);
  for (const m of src.matchAll(/\bexport\s+const\s+([A-Z][\w$]*)\s*[:=]\s*(?:\(|React\.|forwardRef|memo)/g)) names.add(m[1]);
  const defaultName = src.match(/\bexport\s+default\s+([A-Z][\w$]*)\s*;/)?.[1];
  for (const name of names) {
    exportedTotal++;
    const isDefault = name === defaultName || new RegExp(`export\\s+default\\s+function\\s+${name}\\b`).test(src);
    const key = `${file}#${isDefault ? "default" : name}`;
    if (documented.has(key) || documented.has(`${file}#${name}`)) continue;
    undocumented.push({ file, name, importCount: importersOf(graph, file, [isDefault ? "default" : name]).length });
  }
  if (defaultName && !names.has(defaultName)) {
    exportedTotal++;
    if (!documented.has(`${file}#default`)) {
      undocumented.push({ file, name: defaultName, importCount: importersOf(graph, file, ["default"]).length });
    }
  }
}
undocumented.sort((a, b) => b.importCount - a.importCount || a.file.localeCompare(b.file));

let commit = "";
try {
  commit = execFileSync("git", ["rev-parse", "--short", "HEAD"], { cwd: ROOT, encoding: "utf8" }).trim();
} catch {
  /* not a git checkout — leave empty */
}

const snapshot = {
  generatedAt: new Date().toISOString(),
  commit,
  scannedFiles: scanned.length,
  registry: { entries: registry.KIT_ENTRIES.length, problems },
  metrics,
  primaryButtonRadius: radius,
  components,
  coverage: {
    exportedComponents: exportedTotal,
    documented: exportedTotal - undocumented.length,
    undocumented,
  },
};

writeFileSync(join(ROOT, OUT), `${JSON.stringify(snapshot, null, 2)}\n`);

console.log(`ui-kit audit → ${OUT} (commit ${commit || "?"}, ${scanned.length} file)`);
for (const m of metrics) console.log(`  ${m.label.padEnd(36)} ${String(m.total).padStart(4)} chỗ / ${m.fileCount} file`);
console.log(`  Component đã có tài liệu             ${snapshot.coverage.documented}/${exportedTotal}`);
if (problems.length) {
  console.log(`  Registry lệch code: ${problems.length} — chạy với --check để xem`);
  process.exitCode = 1;
}
