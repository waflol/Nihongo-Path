import raw from "./audit.generated.json";

/** Shape of audit.generated.json (written by scripts/ui-kit-audit.ts). */
export interface AuditFileCount {
  file: string;
  count: number;
}

export interface AuditMetric {
  id: string;
  label: string;
  why: string;
  standard: string;
  fix: string;
  target: number;
  ticket: string;
  total: number;
  fileCount: number;
  files: AuditFileCount[];
  allow: (AuditFileCount & { reason: string })[];
}

export interface AuditComponent {
  id: string;
  file: string;
  ok: boolean;
  missing: string[];
  importCount: number;
  importers: string[];
}

export interface AuditSnapshot {
  generatedAt: string;
  commit: string;
  scannedFiles: number;
  registry: { entries: number; problems: string[] };
  metrics: AuditMetric[];
  primaryButtonRadius: Record<string, number>;
  components: AuditComponent[];
  coverage: {
    exportedComponents: number;
    documented: number;
    undocumented: { file: string; name: string; importCount: number }[];
  };
}

export const AUDIT = raw as unknown as AuditSnapshot;

/** Sum of every drift metric (the "how far from synced" number). */
export const driftTotal = (a: AuditSnapshot = AUDIT) => a.metrics.reduce((s, m) => s + m.total, 0);

export function formatScanTime(iso: string): string {
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(iso));
}

export const AUDIT_COMMAND = "pnpm --filter @nihongo/ui ui-kit:audit";
export const CHECK_COMMAND = "pnpm --filter @nihongo/ui ui-kit:check";
