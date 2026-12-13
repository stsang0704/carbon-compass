import { barShare } from "../model/checkin";
import { lifestyleCompare } from "../model/compare";
import { formatCarbonPerYear } from "../model/format";

export function UsCompareChart({ carbonKg, typicalKg }: { carbonKg: number; typicalKg?: number }) {
  const compare = lifestyleCompare(carbonKg, typicalKg);
  const max = Math.max(carbonKg, compare.typicalKg, 0);
  const yours = formatCarbonPerYear(carbonKg);
  const typical = formatCarbonPerYear(compare.typicalKg);

  return (
    <article className="calc calc-summary us-compare">
      <h3>U.S. comparison</h3>
      <p className="us-compare-sub">How your estimate compares</p>
      <div className="us-compare-chart">
        <Bar label="Your estimate" value={yours} share={barShare(carbonKg, max)} tone="yours" />
        <Bar label="Typical U.S. year" value={typical} share={barShare(compare.typicalKg, max)} tone="typical" />
      </div>
      <p className="us-compare-takeaway">{compare.percentLine}</p>
    </article>
  );
}

function Bar({
  label,
  value,
  share,
  tone,
}: {
  label: string;
  value: string;
  share: number;
  tone: "yours" | "typical";
}) {
  return (
    <div className="us-compare-row">
      <div className="us-compare-label">
        <span>{label}</span>
        <strong>{value}</strong>
      </div>
      <div className="us-compare-track" aria-hidden="true">
        <span className={`us-compare-fill is-${tone}`} style={{ width: `${share}%` }} />
      </div>
    </div>
  );
}
