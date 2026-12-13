import { useState } from "react";
import { CategoryGlyph } from "../components/CategoryBreakdown";
import { HabitControl } from "../components/HabitControl";
import { HomeDetailsForm } from "../components/HomeDetailsForm";
import { LifestyleQuestions } from "../components/LifestyleQuestions";
import { PhoneShell } from "../components/PhoneShell";
import { dietIsComplete } from "../data/diet";
import { travelIsComplete } from "../data/travel";
import { habits } from "../data/habits";
import {
  annualChangeSentence,
  buildSnapshot,
  footprintKg,
  latestAnswers,
  sameAnswers,
  type CheckInSnapshot,
} from "../model/checkin";
import { withInheritedHomeDetails } from "../model/homeDetails";
import { lifestyleRefinement } from "../model/lifestyleDetails";
import type { Answers, Category, HomeDetails } from "../model/types";
import { categories } from "../model/types";

type Props = {
  baseline: Answers;
  checkIns: CheckInSnapshot[];
  onSave: (snapshot: CheckInSnapshot) => void;
  onRefine: (details: HomeDetails) => void;
  onRefineLifestyle: (patch: Partial<Answers>) => void;
  onBack: () => void;
  onDone: () => void;
};

export function CheckIn({ baseline, checkIns, onSave, onRefine, onRefineLifestyle, onBack, onDone }: Props) {
  const source = withInheritedHomeDetails(baseline, latestAnswers(baseline, checkIns));
  const [draft, setDraft] = useState<Answers>(source);
  const [open, setOpen] = useState<Category | null>(null);
  const [reviewAll, setReviewAll] = useState(false);
  const [savedSentence, setSavedSentence] = useState<string | null>(null);
  const [unchanged, setUnchanged] = useState(false);
  const changed = !sameAnswers(source, draft);
  const dietReady = dietIsComplete(draft.dietShare);
  const travelReady = draft.travelShare == null || travelIsComplete(draft.travelShare);

  function toggle(id: Category) {
    setReviewAll(false);
    setOpen((current) => (current === id ? null : id));
  }

  function save() {
    const comparableSource = comparableAnswers(source, draft);
    const detailsAdded = source.homeDetails == null && draft.homeDetails != null;
    const lifestyleAdded = source.lifestyleDetails == null && draft.lifestyleDetails != null;
    const lifestyleChanged = !sameAnswers(comparableSource, draft);
    if (!lifestyleChanged) {
      if (detailsAdded && draft.homeDetails) onRefine(draft.homeDetails);
      if (lifestyleAdded) onRefineLifestyle(lifestyleRefinement(draft));
      if (detailsAdded || lifestyleAdded) {
        setUnchanged(false);
        setSavedSentence("These details complete your estimate. They are not saved as a change in your habits.");
        return;
      }
      setUnchanged(true);
      setSavedSentence(null);
      return;
    }
    if (!dietReady || !travelReady) return;
    const snapshot = buildSnapshot({
      savedAt: new Date().toISOString(),
      answers: draft,
      previous: comparableSource,
      selectedRecIds: [],
      reflections: {},
    });
    if (detailsAdded && draft.homeDetails) onRefine(draft.homeDetails);
    if (lifestyleAdded) onRefineLifestyle(lifestyleRefinement(draft));
    onSave(snapshot);
    setUnchanged(false);
    setSavedSentence(annualChangeSentence(footprintKg(comparableSource), footprintKg(withInheritedHomeDetails(
      { ...baseline, homeDetails: draft.homeDetails ?? baseline.homeDetails },
      snapshot.answers,
    ))));
  }

  return (
    <PhoneShell
      onBack={onBack}
      backLabel="Your Impact"
      hero={
        <>
          <p className="kicker">My Footprint</p>
          <h2>Update My Habits</h2>
          <p className="lede">Change one category, or review them all. Only a real change is saved.</p>
        </>
      }
    >
      {savedSentence ? null : categories.map((category) => {
        const expanded = reviewAll || open === category.id;
        const fields = habits.filter((habit) => habit.category === category.id && habit.id !== "flightsPerYear");
        return (
          <section key={category.id} className="habit-group">
            <button
              className="habit-folder"
              type="button"
              aria-expanded={expanded}
              onClick={() => toggle(category.id)}
            >
              <CategoryGlyph id={category.id} size={28} />
              <span>{category.label}</span>
            </button>
            {expanded ? (
              <div className="habit-fields">
                {fields.map((habit) => (
                  <div key={habit.id} className="habit-field">
                    <h3>{habit.name}</h3>
                    <HabitControl
                      id={habit.id}
                      value={draft[habit.id]}
                      baseline={source[habit.id]}
                      showFeel={false}
                      answers={draft}
                      hideVehicle={category.id === "travel"}
                      onAnswers={(next) => {
                        setSavedSentence(null);
                        setUnchanged(false);
                        setDraft(next);
                      }}
                      onChange={(value) => {
                        setSavedSentence(null);
                        setUnchanged(false);
                        setDraft((current) => ({ ...current, [habit.id]: value }));
                      }}
                    />
                  </div>
                ))}
                {category.id === "food" || category.id === "travel" || category.id === "stuff" ? (
                  <LifestyleQuestions
                    category={category.id}
                    answers={draft}
                    onChange={(next) => {
                      setSavedSentence(null);
                      setUnchanged(false);
                      setDraft(next);
                    }}
                  />
                ) : null}
                {category.id === "home" ? (
                  <div className="habit-field">
                    <h3>Household habits</h3>
                    <HomeDetailsForm
                      value={draft.homeDetails}
                      onChange={(homeDetails) => {
                        setSavedSentence(null);
                        setUnchanged(false);
                        setDraft((current) => ({ ...current, homeDetails }));
                      }}
                    />
                  </div>
                ) : null}
              </div>
            ) : null}
          </section>
        );
      })}
      {savedSentence || reviewAll ? null : (
        <button className="btn-secondary" type="button" onClick={() => setReviewAll(true)}>
          Review all habits
        </button>
      )}
      {!savedSentence && changed && dietReady && travelReady ? (
        <p className="quiet">
          {annualChangeSentence(
            footprintKg(comparableAnswers(source, draft)),
            footprintKg(draft),
          ).replace(" is now ", " would be ")}
        </p>
      ) : null}
      {!savedSentence && !dietReady ? <p className="quiet">The diet mix needs to add up to 100% before it can be saved.</p> : null}
      {!savedSentence && !travelReady ? <p className="quiet">Everyday travel needs to add up to 100% of the distance before it can be saved.</p> : null}
      {!savedSentence && unchanged ? <p className="quiet">No answers changed, so nothing new was added to your history.</p> : null}
      {savedSentence ? <p className="habit-saved">{savedSentence}</p> : null}
      {savedSentence ? (
        <button className="btn-primary" type="button" onClick={onDone}>
          Back to Your Impact
        </button>
      ) : (
        <button className="btn-primary" type="button" disabled={!dietReady || !travelReady} onClick={save}>
          Save Changes
        </button>
      )}
    </PhoneShell>
  );
}

function comparableAnswers(source: Answers, draft: Answers): Answers {
  let next = source;
  if (source.homeDetails == null && draft.homeDetails != null) next = { ...next, homeDetails: draft.homeDetails };
  if (source.lifestyleDetails == null && draft.lifestyleDetails != null) next = { ...next, ...lifestyleRefinement(draft) };
  return next;
}
