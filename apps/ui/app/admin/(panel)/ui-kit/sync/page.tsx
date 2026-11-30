import type { Metadata } from "next";
import { AUDIT, AUDIT_COMMAND, CHECK_COMMAND, formatScanTime } from "@/components/admin/ui-kit/audit";
import { SyncTracker } from "@/components/admin/ui-kit/sync-tracker";

export const metadata: Metadata = {
  title: "Đồng bộ style — Tài liệu giao diện",
  robots: { index: false, follow: false },
};

/** Where the code still differs from the standard, per metric and file (NP-120). */
export default function UiKitSyncPage() {
  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight text-[var(--foreground)]">Đồng bộ style</h1>
      <p className="mt-1 max-w-3xl text-sm text-[var(--muted-foreground)]">
        Theo dõi chỗ nào còn lệch chuẩn: màu viết cứng, nút viết tay, hộp thoại tự cài, hộp thoại của trình duyệt. Số liệu từ script quét code,
        không phải ước lượng; mục tiêu của mọi dòng là 0 (trừ file được phép, có ghi lý do).
      </p>
      <div className="mt-6">
        <SyncTracker audit={AUDIT} scannedAt={formatScanTime(AUDIT.generatedAt)} auditCommand={AUDIT_COMMAND} checkCommand={CHECK_COMMAND} />
      </div>
    </div>
  );
}
