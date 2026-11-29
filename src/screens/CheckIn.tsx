import { useState } from "react";
import { CategoryGlyph } from "../components/CategoryBreakdown";
import { HabitControl } from "../components/HabitControl";
import { PhoneShell } from "../components/PhoneShell";
import { dietIsComplete } from "../data/diet";
import { habits } from "../data/habits";
import {
  annualChangeSentence,
  buildSnapshot,
  footprintKg,
  latestAnswers,
  sameAnswers,
  type CheckInSnapshot,
} from "../model/checkin";
import type { Answers, Category } from "../model/types";
import { categories } from "../model/types";

type Props = {
  baseline: Answers;
  checkIns: CheckInSnapshot[];
  onSave: (snapshot: CheckInSnapshot) => void;
  onBack: () => void;
  onDone: () => void;
};

export function CheckIn({ baseline, checkIns, onSave, onBack, onDone }: Props) {
  const source = latestAnswers(baseline, checkIns);
  const [draft, setDraft] = useState<Answers>(source);
  const [open, setOpen] = useState<Category | null>(null);
  const [reviewAll, setReviewAll] = useState(false);
  const [savedSentence, setSavedSentence] = useState<string | null>(null);
  const [unchanged, setUnchanged] = useState(false);
  const sourceKg = footprintKg(source);
  const draftKg = footprintKg(draft);
  const changed = !sameAnswers(source, draft);
  const dietReady = dietIsComplete(draft.dietShare);

  function toggle(id: Category) {
    setReviewAll(false);
    setOpen((current) => (current === id ? null : id));
  }

  function save() {
    if (!changed) {
      setUnchanged(true);
      setSavedSentence(null);
      return;
    }
    if (!dietReady) return;
    const snapshot = buildSnapshot({
      savedAt: new Date().toISOString(),
      answers: draft,
      previous: source,
      selectedRecIds: [],
      reflections: {},
    });
    onSave(snapshot);
    setUnchanged(false);
    setSavedSentence(annualChangeSentence(sourceKg, footprintKg(snapshot.answers)));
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
      {categories.map((category) => {
        const expanded = reviewAll || open === category.id;
        const fields = habits.filter((habit) => habit.category === category.id);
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
                      onChange={(value) => {
                        setSavedSentence(null);
                        setUnchanged(false);
                        setDraft((current) => ({ ...current, [habit.id]: value }));
                      }}
                    />
                  </div>
                ))}
              </div>
            ) : null}
          </section>
        );
      })}
      {reviewAll ? null : (
        <button className="btn-secondary" type="button" onClick={() => setReviewAll(true)}>
          Review all habits
        </button>
      )}
      {changed && dietReady ? <p className="quiet">{annualChangeSentence(sourceKg, draftKg).replace(" is now ", " would be ")}</p> : null}
      {!dietReady ? <p className="quiet">The diet mix needs to add up to 100% before it can be saved.</p> : null}
      {unchanged ? <p className="quiet">No answers changed, so nothing new was added to your history.</p> : null}
      {savedSentence ? <p className="habit-saved">{savedSentence}</p> : null}
      {savedSentence ? (
        <button className="btn-primary" type="button" onClick={onDone}>
          Back to Your Impact
        </button>
      ) : (
        <button className="btn-primary" type="button" disabled={!dietReady} onClick={save}>
          Save Changes
        </button>
      )}
    </PhoneShell>
  );
}
