import type { ReactNode } from "react";
import { assumptions } from "../data/factors";
import { resolvedNumber } from "../data/habits";
import { applyLifestyleChoice, blankLifestyle, travelsByCar } from "../model/lifestyleDetails";
import type {
  Answers,
  CarChoice,
  Category,
  ClothesCadence,
  ClothesSource,
  HabitFrequency,
  LifestyleDetails,
} from "../model/types";

type Props = {
  category: Category;
  answers: Answers;
  onChange: (answers: Answers) => void;
};

const frequencyOptions: { value: HabitFrequency; label: string }[] = [
  { value: "always", label: "Always" },
  { value: "often", label: "Often" },
  { value: "sometimes", label: "Sometimes" },
  { value: "rarely", label: "Rarely" },
  { value: "never", label: "Never" },
];

const carOptions: { value: CarChoice; label: string }[] = [
  { value: "gasoline", label: "Gasoline" },
  { value: "diesel", label: "Diesel" },
  { value: "hybrid", label: "Gasoline hybrid" },
  { value: "plugin", label: "Plug-in hybrid" },
  { value: "electric", label: "Electric" },
  { value: "other", label: "Other" },
  { value: "none", label: "I don't use a car" },
];

const cadenceOptions: { value: ClothesCadence; label: string }[] = [
  { value: "weekly", label: "Weekly" },
  { value: "few-weeks", label: "Every few weeks" },
  { value: "monthly", label: "Monthly" },
  { value: "few-months", label: "Every few months" },
  { value: "few-year", label: "A few times a year" },
  { value: "rarely", label: "Rarely" },
  { value: "never", label: "Never" },
];

const sourceOptions: { value: ClothesSource; label: string }[] = [
  { value: "fast-fashion", label: "Fast fashion retailers" },
  { value: "other-retail", label: "Other clothing retailers" },
  { value: "secondhand", label: "Secondhand stores" },
  { value: "swap", label: "Clothing swaps or hand-me-downs" },
];

export function LifestyleQuestions({ category, answers, onChange }: Props) {
  const details = answers.lifestyleDetails ?? blankLifestyle();

  function update(patch: Partial<LifestyleDetails>) {
    const next = { ...details, ...patch };
    if (patch.carChoice === "none") next.carpool = null;
    onChange(applyLifestyleChoice(answers, next));
  }

  if (category === "food") {
    return (
      <Question title="How often do you compost food scraps?">
        <p className="quiet">This is saved with your habits. Composting is not given a carbon number. Wasting less food is the step this estimate can price.</p>
        <Choices options={frequencyOptions} selected={details.compost} onSelect={(compost) => update({ compost })} />
      </Question>
    );
  }

  if (category === "travel") {
    const trips = answers.flightsPerYear;
    const flightNote =
      details.flightsSplit
        ? "Short-haul and long-haul counts replace your older round-trip total. They are not added on top of it."
        : trips === null
          ? `Both can stay blank. The estimate then keeps the typical ${assumptions.typicalFlightsPerYear} domestic round trips.`
          : `Both can stay blank. The estimate then keeps your saved ${plainTrips(resolvedNumber(trips, assumptions.typicalFlightsPerYear))} as typical US domestic flights.`;
    return (
      <>
        <Question title="What type of car do you use?">
          <p className="quiet">
            {details.carChoice === null
              ? `Until you choose, the estimate keeps your saved car: ${savedCarLabel(answers.vehicleType)}. Gasoline, a gasoline hybrid, and electric use factors already in this estimate. Diesel, plug-in hybrid, and other are saved without a separate number.`
              : "Gasoline, a gasoline hybrid, and electric use the factors already in this estimate. Diesel, plug-in hybrid, and other are saved without a separate number."}
          </p>
          <Choices options={carOptions} selected={details.carChoice} onSelect={(carChoice) => update({ carChoice })} />
        </Question>
        {travelsByCar(applyLifestyleChoice(answers, details)) ? (
          <Question title="How often do you carpool?">
            <p className="quiet">This is saved with your habits. The model has no carpool factor, so it does not change the carbon number.</p>
            <Choices options={frequencyOptions} selected={details.carpool} onSelect={(carpool) => update({ carpool })} />
          </Question>
        ) : null}
        <Question title="How many short-haul round-trip flights do you take per year?">
          <p className="quiet">{flightNote}</p>
          <NumberEntry
            value={details.flightsSplit ? details.shortHaulFlights : null}
            placeholder="e.g. 1"
            suffix="short-haul round trips a year"
            label="Short-haul round-trip flights per year"
            onChange={(shortHaulFlights) => setFlights(details, shortHaulFlights, details.longHaulFlights, update)}
          />
        </Question>
        <Question title="How many long-haul round-trip flights do you take per year?">
          <NumberEntry
            value={details.flightsSplit ? details.longHaulFlights : null}
            placeholder="e.g. 1"
            suffix="long-haul round trips a year"
            label="Long-haul round-trip flights per year"
            onChange={(longHaulFlights) => setFlights(details, details.shortHaulFlights, longHaulFlights, update)}
          />
        </Question>
      </>
    );
  }

  if (category === "stuff") {
    return (
      <>
        <Question title="How often do you buy new clothes?">
          <p className="quiet">How often is saved with your habits. The item count above is what this estimate uses. Never means no new items.</p>
          <Choices options={cadenceOptions} selected={details.clothesCadence} onSelect={(clothesCadence) => update({ clothesCadence })} />
        </Question>
        <Question title="Where do you usually get your clothes?">
          <p className="quiet">Choose every source that fits. Only secondhand or swaps counts as no new fiber. A mix of new and used is saved and is not given a guessed split.</p>
          <div className="stack">
            {sourceOptions.map((option) => {
              const selected = details.clothesSources.includes(option.value);
              return (
                <button
                  key={option.value}
                  className="choice"
                  type="button"
                  aria-pressed={selected}
                  onClick={() => {
                    const clothesSources = selected
                      ? details.clothesSources.filter((item) => item !== option.value)
                      : [...details.clothesSources, option.value];
                    update({ clothesSources });
                  }}
                >
                  <strong>{option.label}</strong>
                </button>
              );
            })}
          </div>
        </Question>
        <Question title="How often do you repair damaged clothing instead of replacing it?">
          <p className="quiet">This is saved with your habits. It does not add a second carbon cut on top of buying fewer clothes.</p>
          <Choices options={frequencyOptions} selected={details.clothesRepair} onSelect={(clothesRepair) => update({ clothesRepair })} />
        </Question>
      </>
    );
  }

  return null;
}

function setFlights(
  details: LifestyleDetails,
  shortHaulFlights: number | null,
  longHaulFlights: number | null,
  update: (patch: Partial<LifestyleDetails>) => void,
) {
  const flightsSplit = shortHaulFlights !== null || longHaulFlights !== null || details.flightsSplit;
  update({
    shortHaulFlights: flightsSplit ? shortHaulFlights ?? 0 : null,
    longHaulFlights: flightsSplit ? longHaulFlights ?? 0 : null,
    flightsSplit,
  });
}

function Choices<T extends string>({
  options,
  selected,
  onSelect,
}: {
  options: { value: T; label: string }[];
  selected: T | null;
  onSelect: (value: T) => void;
}) {
  return (
    <div className="stack">
      {options.map((option) => (
        <button
          key={option.value}
          className="choice"
          type="button"
          aria-pressed={selected === option.value}
          onClick={() => onSelect(option.value)}
        >
          <strong>{option.label}</strong>
        </button>
      ))}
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
  onChange,
}: {
  value: number | null;
  placeholder: string;
  suffix: string;
  label: string;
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
          if (next.trim() === "") {
            onChange(null);
            return;
          }
          const parsed = Number(next);
          if (!Number.isFinite(parsed) || parsed < 0) return;
          onChange(parsed);
        }}
      />
      <span className="entry-suffix">{suffix}</span>
    </label>
  );
}

function savedCarLabel(vehicle: Answers["vehicleType"]): string {
  if (vehicle === "hybrid") return "gasoline hybrid";
  if (vehicle === "electric") return "electric";
  return "gasoline";
}

function plainTrips(value: number): string {
  const shown = Number.isInteger(value) ? String(value) : value.toFixed(1);
  return shown === "1" ? "1 round trip" : `${shown} round trips`;
}
