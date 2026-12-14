import { Car, House, Shirt, Utensils, type LucideIcon } from "lucide-react";
import { ForestArt } from "./Illustrations";
import { formatCarbon, treesFromCarbonSaved } from "../model/format";
import { formatPotentialKg, formatPotentialPair, formatPotentialShare, potentialCategoryBar } from "../model/potentialBar";
import type { Category, Footprint } from "../model/types";
import { categories } from "../model/types";

const outlineIcons: Record<Category, LucideIcon> = {
  travel: Car,
  food: Utensils,
  home: House,
  stuff: Shirt,
};

const iconSize = 40;
const iconStroke = 1.75;

type Props = {
  title: string;
  footprint: Footprint;
  before?: Footprint;
  /** Categories with a selected Explore action. Omitted callers treat a real reduction as selected. */
  activeCategories?: readonly Category[];
};

export function CategoryBreakdown({ title, footprint, before, activeCategories }: Props) {
  if (before) {
    return (
      <PotentialBars
        title={title}
        footprint={footprint}
        before={before}
        activeCategories={activeCategories}
      />
    );
  }
  return <ShareBreakdown title={title} footprint={footprint} />;
}

function PotentialBars({
  title,
  footprint,
  before,
  activeCategories,
}: {
  title: string;
  footprint: Footprint;
  before: Footprint;
  activeCategories?: readonly Category[];
}) {
  const savedKg = Math.max(0, before.totals.carbon - footprint.totals.carbon);
  const trees = treeEquivalent(savedKg);
  const engagedIds = activeCategories ? [...new Set(activeCategories)] : null;
  const anySelected = engagedIds ? engagedIds.length > 0 : Math.round(savedKg) > 0;
  const visibleCategories = engagedIds
    ? categories.filter((category) => engagedIds.includes(category.id))
    : categories;
  return (
    <section className="breakdown potential-savings">
      <h3>{title}</h3>
      <article className="savings-celebrate">
        <h4>Your small changes add up</h4>
        {Math.round(savedKg) > 0 ? (
          <>
            <p className="savings-total">
              <strong>{formatPotentialKg(savedKg)}</strong>
              <span>kg CO₂e/year you could save</span>
            </p>
            {trees ? (
              <div className="cc-tree-eq">
                <ForestArt />
                <div className="cc-tree-copy">
                  <p className="cc-tree-heading">{trees.heading}</p>
                  <p className="cc-tree-line">{trees.line}</p>
                </div>
              </div>
            ) : null}
            <p className="savings-note">
              Possible if you put these changes into practice. This is not carbon you have already saved.
            </p>
          </>
        ) : anySelected ? (
          <p className="savings-note">
            Choose a change above. What you could save will show up here once it lowers the original survey.
          </p>
        ) : (
          <p className="savings-note">Explore changes that work for you. Every small step makes a difference.</p>
        )}
      </article>
      {visibleCategories.length > 0 ? (
      <div className="breakdown-list">
        {visibleCategories.map((category) => {
          const originalKg = before.byCategory[category.id].carbon;
          const scenarioKg = footprint.byCategory[category.id].carbon;
          const bar = potentialCategoryBar(originalKg, scenarioKg);
          const engaged = engagedIds ? true : Math.round(bar.savingsKg) > 0;
          const showReduction = engaged && Math.round(bar.savingsKg) > 0;
          const share = formatPotentialShare(bar.savingsKg, bar.originalKg);
          const tonnes = formatPotentialPair(bar.originalKg, bar.nextKg);
          const savingsWidth = Math.min(100, bar.greyPercent);
          if (!engaged) return null;
          return (
            <article key={category.id} className="breakdown-card">
              <div className="breakdown-head is-static">
                <CategoryGlyph id={category.id} />
                <span className="breakdown-copy">
                  <span className="breakdown-title">{category.label}</span>
                  {showReduction ? (
                    <>
                      <span className="savings-amount">{formatPotentialKg(bar.savingsKg)} kg CO₂e/year</span>
                      {share ? <span className="savings-share">{share} potential reduction</span> : null}
                      <span className={`bar bar-${category.id} bar-potential`} aria-hidden="true">
                        {savingsWidth > 0 ? <span className="is-saved" style={{ width: `${savingsWidth}%` }} /> : null}
                      </span>
                      <span className="breakdown-meta">
                        Original {tonnes.original} · Possible {tonnes.next} CO₂e/year
                      </span>
                    </>
                  ) : (
                    <span className="quiet">These selections do not lower this estimate.</span>
                  )}
                  {showReduction && bar.inconsistent ? (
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
      ) : null}
    </section>
  );
}

function treeEquivalent(savedKg: number): { heading: string; line: string } | null {
  const count = Math.max(0, Math.round(treesFromCarbonSaved(savedKg)));
  if (count < 1) return null;
  const label = count.toLocaleString("en-US");
  const noun = count === 1 ? "tree" : "trees";
  const young = count === 1 ? "young tree" : "young trees";
  return {
    heading: `About ${label} ${noun}`,
    line: `Equivalent to the carbon absorbed by ${label} ${young} grown for 10 years.`,
  };
}

const categoryStroke: Record<Category, string> = {
  food: "var(--food-accent)",
  travel: "var(--travel-accent)",
  home: "var(--home-accent)",
  stuff: "var(--stuff-accent)",
};

function ShareBreakdown({ title, footprint }: { title: string; footprint: Footprint }) {
  const rows = categories
    .map((category, index) => ({
      ...category,
      index,
      value: Number.isFinite(footprint.byCategory[category.id].carbon) ? footprint.byCategory[category.id].carbon : 0,
    }))
    .sort((left, right) => right.value - left.value || left.index - right.index);
  const total = rows.reduce((sum, row) => sum + row.value, 0);
  const totalParts = formatCarbon(total);
  const legend = rows
    .map((row) => {
      const parts = formatCarbon(row.value);
      return `${row.label} ${categorySharePercent(row.value, total)}%, ${parts.value} ${parts.unit} CO₂e`;
    })
    .join(". ");

  return (
    <section className="breakdown category-donut-block">
      <h3>{title}</h3>
      <CategoryDonut
        rows={rows}
        total={total}
        label={`${totalParts.value} ${totalParts.unit} CO₂e per year. ${legend}`}
        value={totalParts.value}
        caption={`${totalParts.unit} CO₂e/year`}
      />
      <ul className="category-donut-legend">
        {rows.map((row) => {
          const parts = formatCarbon(row.value);
          const share = categorySharePercent(row.value, total);
          return (
            <li key={row.id} className={`breakdown-share breakdown-share-${row.id}`}>
              <CategoryGlyph id={row.id} size={20} />
              <span className="category-donut-name">{row.label}</span>
              <span className={`category-donut-percent category-donut-percent-${row.id}`}>{share}%</span>
              <span className="category-donut-amount">
                {parts.value} {parts.unit} CO₂e
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function CategoryDonut({
  rows,
  total,
  label,
  value,
  caption,
}: {
  rows: { id: Category; value: number }[];
  total: number;
  label: string;
  value: string;
  caption: string;
}) {
  const size = 156;
  const stroke = 22;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const center = size / 2;
  let offset = 0;
  const slices = rows.map((row) => {
    const length = total > 0 && row.value > 0 ? (row.value / total) * circumference : 0;
    const slice = { ...row, length, dashOffset: -offset };
    offset += length;
    return slice;
  });

  return (
    <svg className="diet-donut category-donut" viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label}>
      <circle cx={center} cy={center} r={radius} fill="none" stroke="var(--sand)" strokeWidth={stroke} />
      {slices
        .filter((slice) => slice.length > 0)
        .map((slice) => (
          <circle
            key={slice.id}
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke={categoryStroke[slice.id]}
            strokeWidth={stroke}
            strokeDasharray={`${slice.length} ${circumference}`}
            strokeDashoffset={slice.dashOffset}
            transform={`rotate(-90 ${center} ${center})`}
          />
        ))}
      <text className="diet-donut-value category-donut-value" x={center} y={center - 4} textAnchor="middle">
        {value}
      </text>
      <text className="diet-donut-caption category-donut-caption" x={center} y={center + 16} textAnchor="middle">
        {caption}
      </text>
    </svg>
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
