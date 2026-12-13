import { useState } from "react";
import { CategoryGlyph } from "./CategoryBreakdown";
import { difficultyLabel, recommendationBasis, recommendationNote, recommendationSavedKg, showsPersonalEstimate, type Recommendation } from "../data/recommendations";
import { shareOfTypicalYear } from "../model/compare";
import type { Answers } from "../model/types";
import { categories } from "../model/types";

type Props = {
  rec: Recommendation;
  baseline: Answers;
  added: boolean;
  rank?: number;
  savedKg?: number;
  showDifficulty?: boolean;
  showCategory?: boolean;
  impactAsPill?: boolean;
  /** When set, replaces the typical U.S. year badge. An empty string hides the badge. */
  shareLabel?: string;
  onMethod?: () => void;
  onToggle: () => void;
};

export function RecommendationCard({
  rec,
  baseline,
  added,
  rank,
  savedKg,
  showDifficulty = true,
  showCategory = true,
  impactAsPill = false,
  shareLabel,
  onMethod,
  onToggle,
}: Props) {
  const [open, setOpen] = useState(false);
  const saved = savedKg ?? recommendationSavedKg(baseline, rec);
  const personal = savedKg !== undefined ? savedKg >= 1 && rec.quantified !== false : showsPersonalEstimate(baseline, rec);
  const share = shareOfTypicalYear(personal ? saved : 0);
  const note = recommendationNote(baseline, rec);
  const basis = recommendationBasis(baseline, rec);
  const shareTag = shareLabel !== undefined ? shareLabel : personal ? shortShare(share.percent) : "";
  const categoryLabel = categories.find((item) => item.id === rec.category)?.label;
  const impactLabel = personal
    ? `↓ ${Math.round(saved).toLocaleString("en-US")} kg CO₂e / year`
    : "No personal carbon estimate";
  return (
    <article className={`rec-card ${open ? "is-open" : ""} ${added ? "is-added" : ""}`}>
      <button className="rec-head" type="button" onClick={() => setOpen((current) => !current)} aria-expanded={open}>
        <CategoryGlyph id={rec.category} size={20} />
        <span className="rec-title">
          {rank ? <span className="rec-rank">{rank}</span> : null}
          {rec.title}
        </span>
        <span className="rec-details">{open ? "Hide" : "Details"}</span>
      </button>
      <div className="rec-tags">
        {showCategory && categoryLabel ? <p className="rec-category">{categoryLabel}</p> : null}
        {showDifficulty ? (
          <p className={`difficulty-pill difficulty-${rec.difficulty}`}>{difficultyLabel[rec.difficulty]}</p>
        ) : null}
        {shareTag ? <p className="rec-share-tag">{shareTag}</p> : null}
      </div>
      {impactAsPill ? null : <p className="rec-impact">{impactLabel}</p>}
      <div className="rec-panel">
        <div className="rec-panel-inner" inert={!open}>
          {impactAsPill && rec.quantified !== false ? <p className="rec-detail-impact">{impactLabel}</p> : null}
          <h4>How to start</h4>
          <p>{rec.how}</p>
          <h4>Why it helps</h4>
          <p>{rec.why}</p>
          {note ? <p>{note}</p> : null}
          {rec.quantified === false ? (
            <p>Choosing this does not change your potential savings. The survey cannot support a reliable number for it.</p>
          ) : basis ? (
            <p>{basis}</p>
          ) : (
            <p>Overlapping cuts are counted once.</p>
          )}
          {onMethod && personal ? (
            <button className="method-link" type="button" onClick={onMethod}>
              How was this calculated?
            </button>
          ) : null}
          <div className="rec-actions">
            <button
              className={`btn-primary rec-add ${added ? "is-added" : ""}`}
              type="button"
              aria-pressed={added}
              onClick={onToggle}
            >
              {added ? "Added to my changes" : "Try this change"}
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}

function shortShare(percent: number): string {
  if (!Number.isFinite(percent) || percent <= 0) return "";
  const shown = percent < 0.1 ? "<0.1" : String(percent);
  return `~${shown}% of a typical U.S. year`;
}
