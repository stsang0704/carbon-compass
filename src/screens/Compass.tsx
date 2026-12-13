import { Sprout, TrendingDown, TrendingUp } from "lucide-react";
import { CategoryBreakdown } from "../components/CategoryBreakdown";
import { PhoneShell } from "../components/PhoneShell";
import { ProgressChart } from "../components/ProgressChart";
import { UsCompareChart } from "../components/UsCompareChart";
import { starterAnswers } from "../data/habits";
import { calculate } from "../model/calculate";
import { describePercent, latestAnswers, latestCheckIn, surveyProgress, type ChangeDirection, type CheckInSnapshot } from "../model/checkin";
import { blankHomeDetails, withInheritedHomeDetails } from "../model/homeDetails";
import { monthKey, monthLabel } from "../model/progress";
import type { Answers } from "../model/types";
import { Sources } from "./Sources";

type Props = {
  baseline: Answers;
  scenario: Answers;
  checkIns: CheckInSnapshot[];
  baselineMonth: string | null;
  onEdit: () => void;
  onCheckIn: () => void;
  onOpenRecap: () => void;
  sourcesOpen?: boolean;
  onSourcesOpenChange?: (open: boolean) => void;
};

export function Compass({
  baseline,
  scenario,
  checkIns,
  baselineMonth,
  onEdit,
  onCheckIn,
  onOpenRecap,
  sourcesOpen,
  onSourcesOpenChange,
}: Props) {
  const currentAnswers = withInheritedHomeDetails(baseline, latestAnswers(baseline, checkIns));
  const current = calculate(currentAnswers);
  const typicalKg = calculate({
    ...starterAnswers,
    homeDetails: currentAnswers.homeDetails ? blankHomeDetails() : null,
  }).totals.carbon;
  const progress = surveyProgress(baseline, checkIns, baselineMonth);
  const latestPoint = [...progress.points].reverse().find((point) => point.kind === "check-in") ?? progress.points[0];
  const startingPoint = progress.points.find((point) => point.kind === "baseline");
  const reviewMonth = latestCheckIn(checkIns)?.month || baselineMonth || monthKey();
  const chartReady = progress.points.length > 1;

  return (
    <PhoneShell
      heroTone="teal"
      hero={
        <>
          <p className="kicker">My Footprint</p>
          <h2 className="hero-gallons footprint-hero-title">Your Impact</h2>
        </>
      }
    >
      <UsCompareChart carbonKg={current.totals.carbon} typicalKg={typicalKg} />
      <article className="plant-card progress-card">
        <h3 className="footprint-trend-title">Your Footprint Over Time</h3>
        {chartReady ? (
          <>
            <p className="progress-axis">Estimated carbon footprint</p>
            <ProgressChart points={progress.points} />
          </>
        ) : (
          <div className="trend-empty">
            <p className="trend-empty-title">One estimate so far</p>
            <p>Update a habit to see how your estimated year changes.</p>
          </div>
        )}
        <p className="progress-note">Each point shows your estimated carbon footprint at that time.</p>
        <ImpactSummary
          originalKg={progress.originalKg}
          currentKg={progress.currentKg}
          percent={progress.percent}
          startingMonth={startingPoint?.month ?? ""}
          currentMonth={latestPoint?.month ?? ""}
          currentSavedAt={latestPoint?.savedAt ?? null}
        />
      </article>
      <MonthReview month={reviewMonth} onOpen={onOpenRecap} />
      <button className="btn-primary" type="button" onClick={onCheckIn}>
        Update My Habits
      </button>
      <CategoryBreakdown title="By category" footprint={current} />
      <Sources
        embedded
        baseline={baseline}
        scenario={scenario}
        onClose={() => undefined}
        sourcesOpen={sourcesOpen}
        onSourcesOpenChange={onSourcesOpenChange}
      />
      <button className="btn-secondary" type="button" onClick={onEdit}>
        Edit My Footprint
      </button>
    </PhoneShell>
  );
}

function MonthReview({ month, onOpen }: { month: string; onOpen: () => void }) {
  return (
    <article className="month-review">
      <span className="month-review-art" aria-hidden="true">
        <Sprout size={36} strokeWidth={1.75} absoluteStrokeWidth />
      </span>
      <div className="month-review-copy">
        <p className="month-review-kicker">{monthLabel(month)}</p>
        <h3>Your Month in Review</h3>
        <p>Three short chapters about this month.</p>
        <button className="btn-secondary month-review-action" type="button" onClick={onOpen}>
          View recap
        </button>
      </div>
    </article>
  );
}

function ImpactSummary({
  originalKg,
  currentKg,
  percent,
  startingMonth,
  currentMonth,
  currentSavedAt,
}: {
  originalKg: number;
  currentKg: number;
  percent: number | null;
  startingMonth: string;
  currentMonth: string;
  currentSavedAt: string | null;
}) {
  const change = changeSummary(percent);
  const Icon = change.direction === "decrease" ? TrendingDown : change.direction === "increase" ? TrendingUp : null;
  const starting = formatTonnes(originalKg);
  const current = formatTonnes(currentKg);
  const startingDate = shortMonth(startingMonth);
  const currentDate = currentSavedAt ? savedDate(currentSavedAt) : shortMonth(currentMonth);

  return (
    <section
      className="impact-summary"
      aria-label={`${change.figure} ${change.word}. Starting footprint ${starting}, ${startingDate}. Current footprint ${current}, ${currentDate}.`}
    >
      <div className="impact-change">
        <div className="impact-change-figure">
          <p className="impact-change-percent">{change.figure}</p>
          {Icon ? <Icon size={22} strokeWidth={1.75} absoluteStrokeWidth aria-hidden="true" /> : null}
        </div>
        {change.word ? <p className="impact-change-word">{change.word}</p> : null}
        <p className="impact-change-sentence">{change.sentence}</p>
      </div>
      <div className="impact-pair">
        <article className="impact-pair-card">
          <p className="impact-pair-label">Starting footprint</p>
          <p className="impact-pair-value">{starting}</p>
          <p className="impact-pair-date">{startingDate}</p>
        </article>
        <article className="impact-pair-card">
          <p className="impact-pair-label">Current footprint</p>
          <p className="impact-pair-value">{current}</p>
          <p className="impact-pair-date">{currentDate}</p>
        </article>
      </div>
      <p className="impact-units">All footprint values shown in tonnes CO₂e per year.</p>
    </section>
  );
}

function changeSummary(percent: number | null): {
  direction: ChangeDirection;
  figure: string;
  word: string;
  sentence: string;
} {
  const described = describePercent(percent);
  if (described.direction === "unavailable") {
    return {
      direction: "unavailable",
      figure: "—",
      word: "",
      sentence: described.label,
    };
  }
  if (described.direction === "same") {
    return {
      direction: "same",
      figure: "0%",
      word: "no change",
      sentence: "Your estimated carbon footprint is the same as when you started.",
    };
  }
  const figure = described.label.replace(/ (decrease|increase)$/, "");
  return {
    direction: described.direction,
    figure,
    word: described.direction,
    sentence:
      described.direction === "decrease"
        ? "Your estimated carbon footprint is lower than when you started."
        : "Your estimated carbon footprint is higher than when you started.",
  };
}

function formatTonnes(kg: number): string {
  if (!Number.isFinite(kg)) return "—";
  const sign = kg < 0 || Object.is(kg, -0) ? "-" : "";
  const tonnes = Math.abs(kg) / 1000;
  if (tonnes >= 10) return `${sign}${Math.round(tonnes).toLocaleString("en-US")} t`;
  const digits = tonnes >= 1 ? 1 : 2;
  return `${sign}${tonnes.toFixed(digits).replace(/\.0+$/, "")} t`;
}

function shortMonth(month: string): string {
  if (!/^\d{4}-\d{2}$/.test(month)) return "Baseline";
  const [year, part] = month.split("-");
  const date = new Date(Number(year), Number(part) - 1, 1);
  return date.toLocaleString("en-US", { month: "short", year: "numeric" });
}

function savedDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Latest";
  return date.toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric" });
}
