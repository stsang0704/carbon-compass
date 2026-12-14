import { useState } from "react";
import { HabitControl } from "../components/HabitControl";
import { PhoneShell } from "../components/PhoneShell";
import { dietIsComplete } from "../data/diet";
import { travelIsComplete } from "../data/travel";
import { blankAnswers, habits } from "../data/habits";
import { categories } from "../model/types";
import type { Answers, HabitId } from "../model/types";

export function Baseline({
  initial,
  onDone,
  onBack,
  backLabel = "Back to welcome",
  doneLabel = "See your results",
}: {
  initial?: Answers;
  onDone: (answers: Answers) => void;
  onBack?: () => void;
  backLabel?: string;
  doneLabel?: string;
}) {
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<Answers>(initial ?? blankAnswers);
  const habit = habits[step];
  const category = categories.find((item) => item.id === habit.category);
  const last = step === habits.length - 1;
  const blocked =
    (habit.id === "dietShare" && !dietIsComplete(draft.dietShare)) ||
    (habit.id === "milesPerWeek" && draft.travelShare != null && !travelIsComplete(draft.travelShare));

  function setValue(value: Answers[HabitId]) {
    setDraft((current) => ({ ...current, [habit.id]: value }));
  }

  return (
    <PhoneShell
      onBack={step > 0 ? () => setStep((current) => current - 1) : onBack}
      backLabel={step === 0 ? backLabel : "Previous question"}
      hero={
        <>
          <p className="kicker">
            {category?.label ?? "Now"} · {step + 1} of {habits.length}
          </p>
          <h2>{habit.id === "milesPerWeek" ? habit.name : habit.question}</h2>
          <p className="lede">{habit.detail}</p>
        </>
      }
      overlap={
        <HabitControl
          id={habit.id}
          value={draft[habit.id]}
          baseline={draft[habit.id]}
          onChange={setValue}
          answers={draft}
          onAnswers={setDraft}
          showFeel={false}
        />
      }
    >
      <button
        className="btn-primary"
        type="button"
        disabled={blocked}
        onClick={() => {
          if (last) onDone(draft);
          else setStep((current) => current + 1);
        }}
      >
        {last ? doneLabel : "Next"}
      </button>
    </PhoneShell>
  );
}
