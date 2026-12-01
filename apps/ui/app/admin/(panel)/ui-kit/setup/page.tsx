import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AUDIT_COMMAND, CHECK_COMMAND } from "@/components/admin/ui-kit/audit";
import { CodeBlock, CopyButton, CopyLine } from "@/components/admin/ui-kit/code-block";
import { InlineCode } from "@/components/admin/ui-kit/inline-code";

export const metadata: Metadata = {
  title: "Set up — Tài liệu giao diện",
  robots: { index: false, follow: false },
};

const FILES: { path: string; what: string }[] = [
  { path: "apps/ui/app/themes/theme.css", what: "Toàn bộ token màu (sáng, tối, 6 màu nhấn). Nơi duy nhất sửa bảng màu." },
  { path: "apps/ui/app/globals.css", what: "`@import \"tailwindcss\"`, `@custom-variant dark`, `@theme inline` (font), chuyển động, quy tắc ô nhập 16px." },
  { path: "apps/ui/app/layout.tsx", what: "Font Geist, `themeInitScript` trong <head>, SiteHeader / SiteFooter." },
  { path: "apps/ui/next.config.ts", what: "Tailwind v4 chạy qua loader `@tailwindcss/turbopack` (không có postcss.config)." },
  { path: "apps/ui/components/theme-toggle.tsx", what: "ThemeToggle, AccentPicker, themeInitScript." },
  { path: "apps/ui/lib/cx.ts", what: "Hàm ghép class `cx(...)` không dependency." },
  { path: "apps/ui/components/ui/", what: "Bộ primitive chuẩn hoá: Button, Field/Input/Select/Textarea, Card, Badge, Tabs, Dialog, Notice, Stat, Progress, EmptyState, Flashcard." },
  { path: "apps/ui/components/learn/icons.tsx", what: "Bộ icon nét 24px." },
  { path: "apps/ui/components/admin/ui-kit/registry.ts", what: "Danh mục component của trang tài liệu này." },
  { path: "apps/ui/scripts/ui-kit-audit.ts", what: "Script quét đồng bộ style → audit.generated.json." },
];

const GLOBALS = `@import "tailwindcss";
@import "./themes/theme.css";

/* Tailwind dark: theo data-theme trên <html>, không theo hệ điều hành. */
@custom-variant dark (&:where([data-theme="dark"], [data-theme="dark"] *));

:root[data-theme="dark"] { color-scheme: dark; }

@layer base {
  * { border-color: var(--border); }
}

@theme inline {
  --font-sans: var(--font-geist-sans);
  --font-mono: var(--font-geist-mono);
}

/* iOS Safari phóng to trang khi focus ô nhập < 16px. */
@media (max-width: 639px) {
  input:not([type="checkbox"]):not([type="radio"]):not([type="range"]), select, textarea { font-size: 16px; }
}`;

const NEXT_CONFIG = `// next.config.ts — Tailwind v4 qua Turbopack
turbopack: {
  rules: {
    "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
  },
},`;

const LAYOUT = `import { Geist, Geist_Mono } from "next/font/google";
import { themeInitScript } from "@/components/theme-toggle";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="vi" suppressHydrationWarning className={\`\${geistSans.variable} \${geistMono.variable} h-full antialiased\`}>
      <head>
        <meta name="theme-color" content="#ffffff" />
        {/* Đặt data-theme / data-accent trước khi vẽ: không nháy màu. */}
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="flex min-h-full flex-col bg-[var(--background)] font-sans text-[var(--foreground)]">
        {children}
      </body>
    </html>
  );
}`;

const BRAND = `/* app/themes/theme.css — đổi màu thương hiệu: chỉ sửa thang này */
:root {
  --primary-50:  #eef2ff;
  /* … 100 → 900 … */
  --primary-950: #1e1b4b;

  --primary: var(--primary-600);        /* nút chính, link */
  --primary-hover: var(--primary-700);
  --primary-foreground: #ffffff;        /* chữ trên nền primary */
}

/* Thêm một màu nhấn mới: ghi đè đúng thang 50–950 */
:root[data-accent="yuzu"] {
  --primary-50: #fefce8; /* … */ --primary-950: #422006;
}
/* rồi thêm { id: "yuzu", label: "Yuzu", color: "#ca8a04" } vào ACCENTS trong theme-toggle.tsx */`;

const NEW_TOKEN = `/* 1. Khai báo ở cả sáng và tối trong theme.css */
:root { --success: #15803d; --success-foreground: #ffffff; }
:root[data-theme="dark"] { --success: #4ade80; --success-foreground: #052e16; }

/* 2. Dùng trong component */
<span className="bg-[color-mix(in_srgb,var(--success)_14%,transparent)] text-[var(--success)]">Đã lưu</span>

/* 3. Thêm tên token vào trang Nền tảng (components/admin/ui-kit/foundations.tsx) */`;

const NEW_PAGE = `// Khung một trang admin mới — dùng primitive trong @/components/ui
import { Button, Card, Field, Input } from "@/components/ui";

export default function Page() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
      <h1 className="text-2xl font-semibold tracking-tight text-[var(--foreground)]">Tiêu đề</h1>
      <p className="mt-1 text-sm text-[var(--muted-foreground)]">Mô tả một dòng.</p>

      <Card className="mt-6 space-y-4">
        <Field label="Tên mục" required>
          <Input placeholder="Nhập nội dung…" />
        </Field>
        <Button>Lưu</Button>
      </Card>
    </div>
  );
}`;

const REGISTRY_ENTRY = `// components/admin/ui-kit/registry.ts
{
  id: "level-badge",                       // duy nhất
  group: "learn",                          // primitives | flashcard | shared | learn | admin | motion | charts
  name: "LevelBadge",
  file: "components/learn/level-select.tsx",
  exports: ["LevelBadge"],                 // "default" cho export default
  summary: "Nhãn cấp JLPT có màu riêng từng cấp.",
  demo: true,                              // có demo trong demos.tsx (chỉ component thuần, không gọi API)
  props: [{ name: "level", type: "string" }],
  usage: \`<LevelBadge level="N3" />\`,
},`;

function Step({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <section className="mt-10 first:mt-6">
      <h2 className="flex items-center gap-3 text-lg font-semibold text-[var(--foreground)]">
        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--primary)_14%,transparent)] text-sm font-semibold text-[var(--primary)]">
          {n}
        </span>
        {title}
      </h2>
      <div className="mt-3 space-y-3 text-sm text-[var(--muted-foreground)] sm:pl-10">{children}</div>
    </section>
  );
}

/** How the UI kit is wired, how to start a page / project from it, how to keep the docs in sync. */
export default function UiKitSetupPage() {
  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight text-[var(--foreground)]">Set up</h1>
      <p className="mt-1 max-w-3xl text-sm text-[var(--muted-foreground)]">
        Bộ giao diện gồm token CSS + Tailwind v4 + vài component dùng chung, không có thư viện UI. Trang này nói mỗi phần nằm ở đâu,
        cách dựng màn hoặc dự án mới từ nó, và cách giữ tài liệu khớp với code.
      </p>

      <Step n={1} title="Các file nền">
        <ul className="divide-y divide-[var(--border)] rounded-2xl border border-[var(--border)] bg-[var(--background-1)]">
          {FILES.map((f) => (
            <li key={f.path} className="flex items-start justify-between gap-3 px-4 py-3">
              <span className="min-w-0">
                <code className="block break-all font-mono text-xs font-semibold text-[var(--foreground)]">{f.path}</code>
                <span className="mt-0.5 block text-xs text-[var(--muted-foreground)]">
                  <InlineCode text={f.what} />
                </span>
              </span>
              <CopyButton text={f.path} className="shrink-0" />
            </li>
          ))}
        </ul>
      </Step>

      <Step n={2} title="CSS toàn cục + Tailwind v4">
        <p>
          <InlineCode text="Tailwind v4 không có `tailwind.config`: token khai báo bằng biến CSS rồi dùng qua class tuỳ ý `bg-[var(--primary)]`. Dark mode là một custom variant đọc `data-theme`." />
        </p>
        <CodeBlock title="app/globals.css (phần đầu)" code={GLOBALS} />
        <CodeBlock title="next.config.ts" code={NEXT_CONFIG} />
      </Step>

      <Step n={3} title="Layout gốc: font + sáng/tối không nháy">
        <CodeBlock title="app/layout.tsx" code={LAYOUT} />
      </Step>

      <Step n={4} title="Đổi màu thương hiệu / thêm màu nhấn">
        <p>
          <InlineCode text="Mọi màu thương hiệu suy ra từ `--primary-50…950`. Bảng màu hiện tại là màu tạm (spec §17.2), đổi được mà không sửa component nào." />
        </p>
        <CodeBlock title="app/themes/theme.css" code={BRAND} />
      </Step>

      <Step n={5} title="Thêm token mới">
        <CodeBlock title="token mới (ví dụ --success, NP-119)" code={NEW_TOKEN} />
      </Step>

      <Step n={6} title="Dựng một trang mới theo chuẩn">
        <p>Copy khung dưới; nút, thẻ, chữ lấy đúng class ở trang Nền tảng. Khi NP-119 xong, thay nút / thẻ bằng component trong <code className="font-mono text-xs">components/ui/</code>.</p>
        <CodeBlock title="app/admin/(panel)/…/page.tsx" code={NEW_PAGE} />
      </Step>

      <Step n={7} title="Dùng bộ này cho dự án mới">
        <ol className="list-decimal space-y-1.5 pl-5">
          <li>Tạo app Next 16 + React 19, cài <code className="font-mono text-xs">tailwindcss@4</code> và <code className="font-mono text-xs">@tailwindcss/turbopack</code>.</li>
          <li>Copy <code className="font-mono text-xs">app/themes/theme.css</code> và phần đầu <code className="font-mono text-xs">globals.css</code> (bước 2), cấu hình loader trong next.config (bước 2).</li>
          <li>Copy <code className="font-mono text-xs">components/theme-toggle.tsx</code>, gắn <code className="font-mono text-xs">themeInitScript</code> vào layout (bước 3).</li>
          <li>Copy <code className="font-mono text-xs">lib/cx.ts</code> và <code className="font-mono text-xs">components/ui/*</code> (hoặc các primitive cần dùng ở trang Component).</li>
          <li>Copy <code className="font-mono text-xs">components/learn/icons.tsx</code> và các component cần dùng ở trang Component (đường dẫn có nút sao chép).</li>
          <li>Đổi thang <code className="font-mono text-xs">--primary-50…950</code> sang màu thương hiệu mới (bước 4).</li>
        </ol>
      </Step>

      <Step n={8} title="Thêm component vào tài liệu">
        <p>Thêm một mục vào registry; nếu component thuần (không gọi API, không cần đăng nhập) thì thêm demo trong <code className="font-mono text-xs">components/admin/ui-kit/demos.tsx</code> với cùng <code className="font-mono text-xs">id</code>.</p>
        <CodeBlock title="registry.ts" code={REGISTRY_ENTRY} />
      </Step>

      <Step n={9} title="Quét đồng bộ style và kiểm tra danh mục">
        <p>Quét lại sau mỗi lần sửa style hoặc thêm component, rồi commit <code className="font-mono text-xs">audit.generated.json</code> cùng thay đổi. Lệnh kiểm tra báo lỗi (thoát mã 1) khi một mục trong danh mục trỏ tới file hoặc export không còn.</p>
        <div className="flex flex-wrap gap-2">
          <CopyLine text={AUDIT_COMMAND} />
          <CopyLine text={CHECK_COMMAND} />
        </div>
      </Step>
    </div>
  );
}
