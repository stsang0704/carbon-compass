import { useEffect, useState } from "react";
import { CategoryGlyph } from "./CategoryBreakdown";
import { ForestArt } from "./Illustrations";
import { type CollectiveSavingsView, type SavingsShare } from "../model/collective";
import { treesFromCarbonSaved } from "../model/format";
import type { Category } from "../model/types";
import { fetchCollectiveSavings } from "../state/collectiveImpact";

const sampleKg = 1280;
const sampleRows: SavingsShare[] = [
  { id: "food", label: "Food", kg: 0, percent: 45 },
  { id: "travel", label: "Travel", kg: 0, percent: 25 },
  { id: "home", label: "Home", kg: 0, percent: 18 },
  { id: "stuff", label: "Clothing", kg: 0, percent: 12 },
];

export function CollectiveImpactCard() {
  const [view, setView] = useState<CollectiveSavingsView | null>(null);

  useEffect(() => {
    let cancel = false;
    void fetchCollectiveSavings().then((result) => {
      if (cancel) return;
      setView(result.view);
    });
    return () => {
      cancel = true;
    };
  }, []);

  const kg = view?.ready === true ? view.kg : null;
  const real = kg !== null;
  const rows = orderedShares(real && view ? view.categories : sampleRows);
  const figureKg = real && kg !== null ? kg : sampleKg;
  const figure = real ? Math.round(figureKg).toLocaleString("en-US") : "1,280";
  const trees = collectiveTreeCopy(figureKg);

  return (
    <article className="calc cc-collective-card" aria-labelledby="collective-heading">
      <h3 id="collective-heading">Our impact together</h3>
      {view ? (
        <p className="cc-savings-figure">
          <strong>{figure}</strong>
          <span>kg CO₂e/year saved together</span>
          {real ? null : <span className="cc-sample-label">Sample data</span>}
        </p>
      ) : null}
      {view ? (
        <div className="cc-tree-eq">
          <ForestArt />
          <div className="cc-tree-copy">
            <p className="cc-tree-heading">{trees.heading}</p>
            <p className="cc-tree-line">{trees.line}</p>
          </div>
        </div>
      ) : null}
      <section className="cc-savings-block" aria-labelledby="collective-difference-heading">
        <h4 id="collective-difference-heading">Where we're making a difference</h4>
        {view ? <CollectiveDonut rows={rows} /> : null}
      </section>
    </article>
  );
}

const categoryOrder: Category[] = ["food", "travel", "home", "stuff"];

function orderedShares(shares: SavingsShare[]): SavingsShare[] {
  return categoryOrder.map((id) => {
    const found = shares.find((share) => share.id === id);
    return found ?? { id, label: id === "stuff" ? "Clothing" : id, kg: 0, percent: 0 };
  });
}

function CollectiveDonut({ rows }: { rows: SavingsShare[] }) {
  const size = 84;
  const stroke = 12;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const gap = 3.5;
  const total = rows.reduce((sum, row) => sum + Math.max(0, row.percent), 0);
  const drawn = rows.filter((row) => row.percent > 0).length;
  const usable = Math.max(0, circumference - gap * (drawn > 1 ? drawn : 0));
  let cursor = 0;
  const segments = rows.map((row) => {
    const share = total > 0 ? Math.max(0, row.percent) / total : 0;
    const length = share > 0 ? share * usable : 0;
    const segment = {
      id: row.id,
      length,
      offset: cursor,
    };
    if (length > 0) cursor += length + (drawn > 1 ? gap : 0);
    return segment;
  });

  return (
    <div className="cc-collective-chart">
      <div className="cc-collective-donut">
        <svg className="cc-collective-donut-ring" viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
          <g transform={`rotate(-90 ${size / 2} ${size / 2})`}>
            {segments.map((segment) =>
              segment.length > 0 ? (
                <circle
                  key={segment.id}
                  className={`cc-collective-seg is-${segment.id}`}
                  cx={size / 2}
                  cy={size / 2}
                  r={radius}
                  fill="none"
                  strokeWidth={stroke}
                  strokeDasharray={`${segment.length} ${circumference - segment.length}`}
                  strokeDashoffset={-segment.offset}
                />
              ) : null,
            )}
          </g>
        </svg>
      </div>
      <ul className="cc-collective-legend">
        {rows.map((category) => (
          <li key={category.id}>
            <CategoryGlyph id={category.id} size={18} />
            <span className="cc-savings-name">{category.label}</span>
            <span className="cc-savings-percent">{category.percent}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function collectiveTreeCopy(savedKg: number): { heading: string; line: string } {
  const count = Math.max(0, Math.round(treesFromCarbonSaved(savedKg)));
  const label = count.toLocaleString("en-US");
  const noun = count === 1 ? "tree" : "trees";
  const young = count === 1 ? "young tree" : "young trees";
  return {
    heading: `About ${label} ${noun}`,
    line: `Equivalent to the carbon absorbed by ${label} ${young} grown for 10 years.`,
  };
}
