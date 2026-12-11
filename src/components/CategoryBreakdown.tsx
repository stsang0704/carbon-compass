import { Car, House, Leaf, Shirt, type LucideIcon } from "lucide-react";
import { formatCarbon } from "../model/format";
import { formatPotentialKg, formatPotentialPair, potentialCategoryBar } from "../model/potentialBar";
import type { Category, Footprint } from "../model/types";
import { categories } from "../model/types";

const outlineIcons: Record<Category, LucideIcon> = {
  travel: Car,
  food: Leaf,
  home: House,
  stuff: Shirt,
};

const iconSize = 40;
const iconStroke = 1.75;

type Props = {
  title: string;
  footprint: Footprint;
  before?: Footprint;
};

export function CategoryBreakdown({ title, footprint, before }: Props) {
  if (before) return <PotentialBars title={title} footprint={footprint} before={before} />;
  return <ShareBreakdown title={title} footprint={footprint} />;
}

function PotentialBars({ title, footprint, before }: { title: string; footprint: Footprint; before: Footprint }) {
  return (
    <section className="breakdown potential-savings">
      <h3>{title}</h3>
      <div className="breakdown-list">
        {categories.map((category) => {
          const originalKg = before.byCategory[category.id].carbon;
          const scenarioKg = footprint.byCategory[category.id].carbon;
          const bar = potentialCategoryBar(originalKg, scenarioKg);
          const tonnes = formatPotentialPair(bar.originalKg, bar.nextKg);
          return (
            <article key={category.id} className="breakdown-card">
              <div className="breakdown-head is-static">
                <CategoryGlyph id={category.id} />
                <span className="breakdown-copy">
                  <span className="breakdown-title">
                    {category.label}: {tonnes.original} → {tonnes.next} CO₂e/year
                  </span>
                  <span className={`bar bar-${category.id} bar-potential`} aria-hidden="true">
                    {bar.coloredPercent > 0 ? (
                      <span className="is-next" style={{ width: `${bar.coloredPercent}%` }} />
                    ) : null}
                    {bar.greyPercent > 0 ? (
                      <span className="is-cut" style={{ width: `${bar.greyPercent}%` }} />
                    ) : null}
                  </span>
                  <span className="breakdown-meta">
                    Potential reduction: {formatPotentialKg(bar.savingsKg)} kg CO₂e/year
                  </span>
                  {bar.inconsistent ? (
                    <span className="quiet">
                      This potential reduction is larger than the original {category.label} footprint, so the bar stops
                      at that original amount. The estimate needs another look.
                    </span>
                  ) : null}
                </span>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

function ShareBreakdown({ title, footprint }: { title: string; footprint: Footprint }) {
  const rows = categories
    .map((category) => ({ ...category, value: footprint.byCategory[category.id].carbon }))
    .sort((left, right) => right.value - left.value);
  const total = rows.reduce((sum, row) => sum + row.value, 0);

  return (
    <section className="breakdown">
      <h3>{title}</h3>
      <div className="breakdown-list">
        {rows.map((row) => {
          const value = Number.isFinite(row.value) ? row.value : 0;
          const parts = formatCarbon(value);
          const share = categorySharePercent(value, total);
          const amount = `${parts.value} ${parts.unit} CO₂e`;
          return (
            <article
              key={row.id}
              className={`breakdown-card breakdown-share breakdown-share-${row.id}`}
              aria-label={`${row.label}, ${amount}, ${share}% of your footprint`}
            >
              <div className="breakdown-share-layout">
                <CategoryGlyph id={row.id} size={36} />
                <div className="breakdown-share-body">
                  <div className="breakdown-share-top">
                    <p className="breakdown-share-name">{row.label}</p>
                    <p className="breakdown-share-amount">{amount}</p>
                  </div>
                  <p className="breakdown-share-line">
                    <span className="breakdown-share-percent">{share}%</span>
                    <span className="breakdown-share-note">of your footprint</span>
                  </p>
                  <span className={`bar bar-${row.id}`} aria-hidden="true">
                    <span style={{ width: `${share}%` }} />
                  </span>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

function categorySharePercent(value: number, total: number): number {
  if (!Number.isFinite(value) || !Number.isFinite(total) || total <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((value / total) * 100)));
}

export function CategoryGlyph({ id, size = iconSize }: { id: Category; size?: number }) {
  const Icon = outlineIcons[id];
  return (
    <span className={`glyph glyph-${id} glyph-outline`} aria-hidden="true">
      <Icon size={size} strokeWidth={iconStroke} absoluteStrokeWidth />
    </span>
  );
}
