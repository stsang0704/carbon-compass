import type { ReactNode } from "react";
import { blankHomeDetails } from "../model/homeDetails";
import type { DishwasherFrequency, DryMethod, HomeDetails, LaundryFrequency, WashTemp } from "../model/types";

type Props = {
  value: HomeDetails | null;
  onChange: (value: HomeDetails) => void;
};

const laundryOptions: { value: LaundryFrequency; label: string; hint: string }[] = [
  { value: "daily", label: "Daily", hint: "" },
  { value: "few-days", label: "Every few days", hint: "about 2–3 times a week" },
  { value: "weekly", label: "Weekly", hint: "about once a week" },
  { value: "biweekly", label: "Every two weeks", hint: "" },
  { value: "monthly", label: "Monthly or less", hint: "about once a month or less" },
];

const washOptions: { value: WashTemp; label: string }[] = [
  { value: "cold", label: "Cold" },
  { value: "warm", label: "Warm" },
  { value: "hot", label: "Hot" },
];

const dryOptions: { value: DryMethod; label: string }[] = [
  { value: "tumble", label: "Tumble dryer" },
  { value: "air", label: "Air-dry / hang" },
  { value: "mixed", label: "A combination of both" },
];

const dishwasherOptions: { value: DishwasherFrequency; label: string }[] = [
  { value: "daily", label: "Daily" },
  { value: "few", label: "A few times a week" },
  { value: "weekly", label: "Weekly" },
  { value: "rarely", label: "Rarely" },
  { value: "never", label: "Never / I don't use a dishwasher" },
];

export function HomeDetailsForm({ value, onChange }: Props) {
  const details = value ?? blankHomeDetails();

  function update(patch: Partial<HomeDetails>) {
    onChange({ ...details, ...patch });
  }

  return (
    <div className="home-details">
      <p className="quiet">Tell us about your everyday household habits for a more personalized estimate.</p>
      <Question title="How long is your average shower?">
        <NumberEntry
          value={details.showerMinutes}
          placeholder="e.g. 8"
          suffix="minutes"
          label="Average shower length in minutes"
          onChange={(showerMinutes) => update({ showerMinutes })}
        />
      </Question>
      <Question title="How often do you do laundry?">
        <div className="stack">
          {laundryOptions.map((option) => (
            <button
              key={option.value}
              className="choice"
              type="button"
              aria-pressed={details.laundryFrequency === option.value}
              onClick={() => update({ laundryFrequency: option.value, laundryLoadsPerWeek: null })}
            >
              <strong>{option.label}</strong>
              {option.hint ? <p className="quiet">{option.hint}</p> : null}
            </button>
          ))}
        </div>
      </Question>
      <Question title="What water temperature do you usually use to wash your clothes?">
        <div className="stack">
          {washOptions.map((option) => (
            <button
              key={option.value}
              className="choice"
              type="button"
              aria-pressed={details.washTemp === option.value}
              onClick={() => update({ washTemp: option.value })}
            >
              <strong>{option.label}</strong>
            </button>
          ))}
        </div>
      </Question>
      <Question title="How do you usually dry your clothes?">
        <div className="stack">
          {dryOptions.map((option) => (
            <button
              key={option.value}
              className="choice"
              type="button"
              aria-pressed={details.dryMethod === option.value}
              onClick={() => update({ dryMethod: option.value })}
            >
              <strong>{option.label}</strong>
            </button>
          ))}
        </div>
      </Question>
      {details.dryMethod === "mixed" ? (
        <Question title="About what percentage is dried in a tumble dryer?">
          <NumberEntry
            value={details.dryerPercent}
            placeholder="e.g. 50"
            suffix="percent"
            label="Percent tumble dryer"
            max={100}
            onChange={(dryerPercent) => update({ dryerPercent })}
          />
        </Question>
      ) : null}
      <Question title="How often do you run the dishwasher?">
        <div className="stack">
          {dishwasherOptions.map((option) => (
            <button
              key={option.value}
              className="choice"
              type="button"
              aria-pressed={details.dishwasherFrequency === option.value}
              onClick={() => update({ dishwasherFrequency: option.value, dishwasherPerWeek: null })}
            >
              <strong>{option.label}</strong>
            </button>
          ))}
        </div>
      </Question>
    </div>
  );
}

function Question({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="habit-field">
      <h3>{title}</h3>
      <div className="stack control-card">{children}</div>
    </div>
  );
}

function NumberEntry({
  value,
  placeholder,
  suffix,
  label,
  max,
  onChange,
}: {
  value: number | null;
  placeholder: string;
  suffix: string;
  label: string;
  max?: number;
  onChange: (value: number | null) => void;
}) {
  return (
    <label className="stack entry-block">
      <input
        className="entry-field value-input"
        type="text"
        inputMode="decimal"
        value={value === null ? "" : String(value)}
        placeholder={placeholder}
        aria-label={label}
        onChange={(event) => {
          const next = event.target.value;
          if (next !== "" && !/^\d*\.?\d*$/.test(next)) return;
          onChange(parseNumber(next, max));
        }}
      />
      <span className="entry-suffix">{suffix}</span>
    </label>
  );
}

function parseNumber(raw: string, max?: number): number | null {
  if (raw.trim() === "") return null;
  if (!/^\d*\.?\d*$/.test(raw)) return null;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed < 0) return null;
  return max === undefined ? parsed : Math.min(max, parsed);
}
