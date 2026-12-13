import { useEffect, useRef, useState } from "react";
import { numericPlaceholder } from "../data/habits";
import {
  allDrivingShare,
  emptyTravelShare,
  isTravelShare,
  transitOptions,
  travelIsComplete,
  travelModes,
  travelRemainder,
  travelSum,
  vehicleOptions,
} from "../data/travel";
import type { Answers, TransitType, TravelMode, TravelShare, VehicleType } from "../model/types";

type Props = {
  answers: Answers;
  onChange: (answers: Answers) => void;
  hideVehicle?: boolean;
};

export function TravelControl({ answers, onChange, hideVehicle = false }: Props) {
  const recorded = answers.travelShare;
  const share = recorded && isTravelShare(recorded) ? recorded : recorded === null ? allDrivingShare : emptyTravelShare;
  const shareRef = useRef(share);
  shareRef.current = share;
  const [drafts, setDrafts] = useState<Record<TravelMode, string>>(() => draftsFrom(share));
  const [milesDraft, setMilesDraft] = useState(answers.milesPerWeek === null ? "" : String(answers.milesPerWeek));

  useEffect(() => {
    setDrafts(draftsFrom(share));
  }, [share.walking, share.transit, share.driving, share.cycling]);

  useEffect(() => {
    setMilesDraft(answers.milesPerWeek === null ? "" : String(answers.milesPerWeek));
  }, [answers.milesPerWeek]);

  const total = travelSum(share);
  const remaining = travelRemainder(share);
  const complete = travelIsComplete(share);

  function commit(nextShare: TravelShare, patch: Partial<Answers> = {}) {
    onChange({
      ...answers,
      ...patch,
      travelShare: nextShare,
      vehicleType: patch.vehicleType ?? answers.vehicleType,
      transitType: patch.transitType ?? answers.transitType,
    });
  }

  function setMode(id: TravelMode, raw: string) {
    if (raw !== "" && !/^\d*\.?\d*$/.test(raw)) return;
    setDrafts((current) => ({ ...current, [id]: raw }));
    const parsed = raw.trim() === "" ? 0 : Number(raw);
    if (!Number.isFinite(parsed) || parsed < 0) return;
    const next = { ...shareRef.current, [id]: Math.min(100, parsed) };
    shareRef.current = next;
    commit(next);
  }

  function setMiles(raw: string) {
    if (raw !== "" && !/^\d*\.?\d*$/.test(raw)) return;
    setMilesDraft(raw);
    const miles = raw.trim() === "" ? null : Number(raw);
    if (miles !== null && (!Number.isFinite(miles) || miles < 0)) return;
    onChange({ ...answers, milesPerWeek: miles });
  }

  return (
    <div className="stack diet-control">
      <label className="stack entry-block">
        <input
          className="entry-field value-input"
          type="text"
          inputMode="decimal"
          value={milesDraft}
          placeholder={numericPlaceholder}
          aria-label="miles a week"
          onChange={(event) => setMiles(event.target.value)}
        />
        <span className="entry-suffix">miles a week, all everyday travel</span>
      </label>
      <TravelDonut share={share} />
      <p className={`diet-status ${complete ? "ok" : remaining < 0 ? "over" : "remain"}`}>
        {complete
          ? "These add up to 100% of that distance."
          : remaining > 0
            ? `${plainPercent(remaining)}% of the distance is still unassigned.`
            : `${plainPercent(Math.abs(remaining))}% over 100%. Reduce one or more methods to continue.`}
      </p>
      <div className="diet-rows">
        {travelModes.map((mode) => (
          <label key={mode.id} className="diet-row">
            <span className="diet-swatch" style={{ background: mode.color }} aria-hidden="true" />
            <span className="diet-copy">
              <span className="diet-label">{mode.label}</span>
              <strong className="diet-live">{plainPercent(share[mode.id])}%</strong>
              <input
                className="travel-slider"
                type="range"
                min={0}
                max={100}
                step={1}
                value={Math.min(100, Math.max(0, share[mode.id]))}
                aria-label={`${mode.label} share of distance`}
                onChange={(event) => setMode(mode.id, event.target.value)}
              />
            </span>
            <input
              className="diet-percent"
              type="text"
              inputMode="decimal"
              value={drafts[mode.id]}
              placeholder="0"
              aria-label={`${mode.label} percentage`}
              onChange={(event) => setMode(mode.id, event.target.value)}
              onBlur={() => setDrafts(draftsFrom(share))}
            />
          </label>
        ))}
      </div>
      <p className="quiet diet-total">Total {plainPercent(total)}% of the distance</p>
      {!hideVehicle && share.driving > 0 ? (
        <fieldset className="stack">
          <legend>What do you usually drive?</legend>
          {vehicleOptions.map((option) => (
            <button
              key={option.value}
              className="choice"
              type="button"
              aria-pressed={(answers.vehicleType ?? "gasoline") === option.value}
              onClick={() => commit(shareRef.current, { vehicleType: option.value as VehicleType })}
            >
              <strong>{option.label}</strong>
              <p className="quiet">{option.hint}</p>
            </button>
          ))}
        </fieldset>
      ) : null}
      {share.transit > 0 ? (
        <fieldset className="stack">
          <legend>What public transportation do you usually use?</legend>
          {transitOptions.map((option) => (
            <button
              key={option.value}
              className="choice"
              type="button"
              aria-pressed={(answers.transitType ?? "bus") === option.value}
              onClick={() => commit(shareRef.current, { transitType: option.value as TransitType })}
            >
              <strong>{option.label}</strong>
              <p className="quiet">{option.hint}</p>
            </button>
          ))}
        </fieldset>
      ) : null}
    </div>
  );
}

function TravelDonut({ share }: { share: TravelShare }) {
  const size = 168;
  const stroke = 26;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const center = size / 2;
  const total = travelSum(share);
  const scale = total > 100 ? 100 / total : 1;
  let offset = 0;
  const slices = travelModes.map((mode) => {
    const length = (share[mode.id] * scale * circumference) / 100;
    const slice = { ...mode, length, dashOffset: -offset };
    offset += length;
    return slice;
  });

  return (
    <svg className="diet-donut" viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`Travel mix totaling ${plainPercent(total)} percent of distance`}>
      <circle cx={center} cy={center} r={radius} fill="none" stroke="var(--card)" strokeWidth={stroke} />
      {slices
        .filter((slice) => slice.length > 0.2)
        .map((slice) => (
          <circle
            key={slice.id}
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke={slice.color}
            strokeWidth={stroke}
            strokeDasharray={`${slice.length} ${circumference}`}
            strokeDashoffset={slice.dashOffset}
            transform={`rotate(-90 ${center} ${center})`}
          />
        ))}
      <text className="diet-donut-value" x={center} y={center - 6} textAnchor="middle">
        {plainPercent(total)}%
      </text>
      <text className="diet-donut-caption" x={center} y={center + 16} textAnchor="middle">
        of distance
      </text>
    </svg>
  );
}

function draftsFrom(share: TravelShare): Record<TravelMode, string> {
  return {
    walking: share.walking === 0 ? "" : String(share.walking),
    transit: share.transit === 0 ? "" : String(share.transit),
    driving: share.driving === 0 ? "" : String(share.driving),
    cycling: share.cycling === 0 ? "" : String(share.cycling),
  };
}

function plainPercent(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}
