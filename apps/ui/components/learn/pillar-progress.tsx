import { ProgressPanel } from "@/components/learn/progress-panel";
import { ReviewChart } from "@/components/learn/review-chart";
import type { PillarId } from "@/components/learn/pillar-nav";

/**
 * Progress + activity charts of one pillar, on top of its landing page. Below lg
 * the activity chart sits inside the progress card.
 */
export function PillarProgress({ pillar, className = "", slim = false }: { pillar: PillarId; className?: string; slim?: boolean }) {
  return (
    <div className={"mx-auto w-full px-4 pt-4 sm:px-6 " + className}>
      <div className={"grid gap-3 lg:grid-cols-[26rem_minmax(0,1fr)] " + (slim ? "lg:h-80 lg:grid-rows-[minmax(0,1fr)]" : "")}>
        <div className="flex min-h-0 min-w-0 flex-col">
          <ProgressPanel compact pillar={pillar} />
        </div>
        <ReviewChart pillar={pillar} className="hidden min-h-0 lg:flex" />
      </div>
    </div>
  );
}
