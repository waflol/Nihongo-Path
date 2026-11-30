import type { Metadata } from "next";
import { Suspense } from "react";
import { PdfJobLogPanel } from "@/components/admin/pdf-job-log-panel";

export const metadata: Metadata = { title: "Log đọc PDF từ vựng", robots: { index: false, follow: false } };

export default function AdminPdfJobLogPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<p className="py-16 text-center text-sm text-[var(--muted-foreground)]">Đang tải…</p>}>
      <AsyncPanel params={params} />
    </Suspense>
  );
}

// Awaiting `params` inside Suspense keeps the page shell instant (Next.js "URL data outside of Suspense").
async function AsyncPanel({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PdfJobLogPanel jobId={id} base="/admin/import" />;
}
