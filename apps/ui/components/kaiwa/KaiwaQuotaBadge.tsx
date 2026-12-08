"use client";

import Link from "next/link";
import type { QuotaStatus } from "@/lib/kaiwa/types";

interface KaiwaQuotaBadgeProps {
  quota: QuotaStatus;
  variant?: "compact" | "card";
}

export function KaiwaQuotaBadge({ quota, variant = "compact" }: KaiwaQuotaBadgeProps) {
  const remaining = Math.max(0, quota.limitMinutes - quota.usedMinutes);
  const pct = Math.min(100, Math.round((quota.usedMinutes / quota.limitMinutes) * 100));
  const isExceeded = remaining <= 0;
  const isLow = !isExceeded && remaining <= 5;

  if (variant === "compact") {
    return (
      <div
        className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium ${
          isExceeded
            ? "border-red-200 bg-red-50 text-red-700"
            : isLow
              ? "border-amber-200 bg-amber-50 text-amber-800"
              : "border-gray-200 bg-white text-gray-700"
        }`}
      >
        <span
          className={`h-2 w-2 rounded-full ${
            isExceeded ? "bg-red-500" : isLow ? "bg-amber-500" : "bg-indigo-600"
          }`}
        />
        <span>
          {isExceeded ? "Hết quota" : `${remaining} / ${quota.limitMinutes} phút`}
        </span>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wide text-gray-500">
          Quota tháng này
        </span>
        <span
          className={`text-xs font-semibold ${
            isExceeded ? "text-red-600" : isLow ? "text-amber-700" : "text-indigo-600"
          }`}
        >
          {remaining} / {quota.limitMinutes} phút còn lại
        </span>
      </div>
      <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-gray-100">
        <div
          className={`h-full rounded-full transition-all ${
            isExceeded ? "bg-red-500" : isLow ? "bg-amber-500" : "bg-indigo-600"
          }`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <div className="mt-2 flex items-center justify-between text-xs text-gray-500">
        <span>Làm mới vào {quota.resetDateLabel}</span>
        {(isExceeded || isLow) && (
          <Link href="/pricing" className="font-semibold text-indigo-600 hover:underline">
            Nâng gói →
          </Link>
        )}
      </div>
    </div>
  );
}
