import { dietFromMeatDiet, isDietShare } from "../data/diet";
import { assumptions } from "../data/factors";
import { sameAnswer, withOverrides } from "../data/habits";
import { validHomeDetails } from "../model/homeDetails";
import { validLifestyleDetails } from "../model/lifestyleDetails";
import { isTransitType, isTravelShare, isVehicleType } from "../data/travel";
import { isRecId, type RecId } from "../data/recommendations";
import { calculate } from "../model/calculate";
import {
  appendAssessment,
  footprintKg,
  type CheckInSnapshot,
  type ReflectionChoice,
} from "../model/checkin";
import type { MonthRecord } from "../model/progress";
import { upsertMonth } from "../model/progress";
import { parseAvatar, type AvatarConfig } from "../model/avatar";
import type { Answers, Category, HabitId, HeatSource } from "../model/types";
import { habitOrder } from "../model/types";

export type Profile = {
  baseline: Answers;
  overrides: Partial<Answers>;
  selectedRecIds: RecId[];
  history: MonthRecord[];
  checkIns: CheckInSnapshot[];
  baselineMonth: string | null;
  avatar?: AvatarConfig;
};

const KEY = "carbon-compass-profile";

const meatDiets = ["none", "fish", "chickenPork", "mix", "beef"] as const;

export function parseProfile(value: unknown): Profile | null {
  return migrateProfile(value);
}

export function loadProfile(): Profile | null {
  const storage = browserStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    const profile = parseProfile(parsed);
    if (!profile) return null;
    if (JSON.stringify(profile) !== JSON.stringify(parsed)) saveProfile(profile);
    return profile;
  } catch {
    return null;
  }
}

export function saveProfile(profile: Profile) {
  browserStorage()?.setItem(KEY, JSON.stringify(profile));
}

export function withMonthRecord(profile: Profile): Profile {
  const scenarioKg = calculate(scenarioOf(profile)).totals.carbon;
  const history = upsertMonth(profile.history, scenarioKg);
  if (
    history.length === (profile.history?.length ?? 0) &&
    history.every((item, index) => {
      const prev = profile.history?.[index];
      return prev && prev.month === item.month && Math.abs(prev.scenarioKg - item.scenarioKg) < 0.05;
    })
  ) {
    return profile;
  }
  return { ...profile, history };
}

export function clearProfile() {
  browserStorage()?.removeItem(KEY);
}

export function recordCheckIn(profile: Profile, snapshot: CheckInSnapshot): Profile {
  return { ...profile, checkIns: appendAssessment(profile.checkIns, snapshot) };
}

export function scenarioOf(profile: Profile): Answers {
  return withOverrides(profile.baseline, profile.overrides);
}

export function setHabitOverride<K extends HabitId>(
  profile: Profile,
  id: K,
  value: Answers[K],
): Profile {
  const overrides: Partial<Answers> = { ...profile.overrides };
  if (sameAnswer(value, profile.baseline[id])) delete overrides[id];
  else overrides[id] = value;
  return { ...profile, overrides };
}

function browserStorage(): Storage | null {
  try {
    if (typeof localStorage === "undefined") return null;
    return localStorage;
  } catch {
    return null;
  }
}

function isAnswers(value: unknown): value is Answers {
  if (!value || typeof value !== "object") return false;
  const answers = value as Answers;
  if (!habitOrder.every((id) => validField(id, answers[id]))) return false;
  if (!validHeat(answers.heatSource)) return false;
  if (!validOptionalNumber(answers.showerMinutes)) return false;
  if (!("homeDetails" in answers) || !(answers.homeDetails === null || validHomeDetails(answers.homeDetails))) return false;
  if (!("travelShare" in answers) || !(answers.travelShare === null || isTravelShare(answers.travelShare))) return false;
  if (!isVehicleType(answers.vehicleType)) return false;
  if (!isTransitType(answers.transitType)) return false;
  if (!validFactor(answers.insulationFactor, 1)) return false;
  if (!validShare(answers.secondhandShare)) return false;
  return answers.lifestyleDetails === null || answers.lifestyleDetails === undefined || validLifestyleDetails(answers.lifestyleDetails);
}

function isPartialAnswers(value: unknown): value is Partial<Answers> {
  if (!value || typeof value !== "object") return false;
  return Object.entries(value).every(([key, field]) => {
    if (key === "heatSource") return validHeat(field);
    if (key === "showerMinutes") return validOptionalNumber(field);
    if (key === "homeDetails") return field === null || validHomeDetails(field);
    if (key === "travelShare") return field === null || isTravelShare(field);
    if (key === "vehicleType") return isVehicleType(field);
    if (key === "transitType") return isTransitType(field);
    if (key === "insulationFactor") return validFactor(field, 1);
    if (key === "secondhandShare") return validShare(field);
    if (key === "lifestyleDetails") return field === null || validLifestyleDetails(field);
    return habitOrder.includes(key as HabitId) ? validField(key as HabitId, field) : false;
  });
}

function migrateProfile(value: unknown): Profile | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as { baseline?: unknown; overrides?: unknown };
  const baseline = asRecord(raw.baseline);
  const overrides = asRecord(raw.overrides);
  if (!baseline || !overrides) return null;
  foldMeat(baseline, overrides);
  migrateDietShare(baseline, overrides);
  migrateHome(baseline, overrides);
  migrateWinter(baseline, overrides);
  if (!validHeat(baseline.heatSource)) baseline.heatSource = "gas";
  if ("heatSource" in overrides && !validHeat(overrides.heatSource)) delete overrides.heatSource;
  if (!validOptionalNumber(baseline.showerMinutes)) baseline.showerMinutes = null;
  if (!validHomeDetails(baseline.homeDetails)) baseline.homeDetails = null;
  if ("homeDetails" in overrides && !validHomeDetails(overrides.homeDetails)) delete overrides.homeDetails;
  if (!isTravelShare(baseline.travelShare)) baseline.travelShare = null;
  if (!isVehicleType(baseline.vehicleType)) baseline.vehicleType = "gasoline";
  if (!isTransitType(baseline.transitType)) baseline.transitType = "bus";
  if ("travelShare" in overrides && overrides.travelShare !== null && !isTravelShare(overrides.travelShare)) delete overrides.travelShare;
  if ("vehicleType" in overrides && !isVehicleType(overrides.vehicleType)) delete overrides.vehicleType;
  if ("transitType" in overrides && !isTransitType(overrides.transitType)) delete overrides.transitType;
  if (!validFactor(baseline.insulationFactor, 1)) baseline.insulationFactor = 1;
  if (!validShare(baseline.secondhandShare)) baseline.secondhandShare = 0;
  if (!validLifestyleDetails(baseline.lifestyleDetails)) baseline.lifestyleDetails = null;
  if ("lifestyleDetails" in overrides && overrides.lifestyleDetails !== null && !validLifestyleDetails(overrides.lifestyleDetails)) {
    delete overrides.lifestyleDetails;
  }
  delete baseline.meatMealsPerWeek;
  delete baseline.meatDiet;
  delete baseline.homeSize;
  delete baseline.heatingHabit;
  delete baseline.beefMealsPerWeek;
  delete baseline.otherMeatMealsPerWeek;
  delete overrides.meatMealsPerWeek;
  delete overrides.meatDiet;
  delete overrides.homeSize;
  delete overrides.heatingHabit;
  delete overrides.beefMealsPerWeek;
  delete overrides.otherMeatMealsPerWeek;
  if (!isAnswers(baseline) || !isPartialAnswers(overrides)) return null;
  const selectedRecIds = readRecIds(value);
  return {
    baseline,
    overrides: overrides as Partial<Answers>,
    selectedRecIds,
    history: readHistory(value),
    checkIns: readCheckIns(value),
    baselineMonth: readBaselineMonth(value),
    avatar: readAvatar(asRecord(value)?.avatar),
  };
}

function foldMeat(baseline: Record<string, unknown>, overrides: Record<string, unknown>) {
  const hasOld =
    "beefMealsPerWeek" in baseline ||
    "otherMeatMealsPerWeek" in baseline ||
    "beefMealsPerWeek" in overrides ||
    "otherMeatMealsPerWeek" in overrides;
  if (!hasOld || typeof baseline.meatMealsPerWeek === "number" || meatDiets.includes(baseline.meatDiet as (typeof meatDiets)[number])) {
    return;
  }
  const baseBeef = count(baseline.beefMealsPerWeek);
  const baseOther = count(baseline.otherMeatMealsPerWeek);
  const scenarioBeef = "beefMealsPerWeek" in overrides ? count(overrides.beefMealsPerWeek) : baseBeef;
  const scenarioOther =
    "otherMeatMealsPerWeek" in overrides ? count(overrides.otherMeatMealsPerWeek) : baseOther;
  baseline.meatMealsPerWeek = baseBeef + baseOther;
  if (scenarioBeef + scenarioOther !== baseBeef + baseOther) {
    overrides.meatMealsPerWeek = scenarioBeef + scenarioOther;
  }
}

function migrateDietShare(baseline: Record<string, unknown>, overrides: Record<string, unknown>) {
  if (!isDietShare(baseline.dietShare)) {
    baseline.dietShare = dietFromMeatDiet(baseline.meatDiet ?? baseline.meatMealsPerWeek);
  }
  const overrideSource =
    "dietShare" in overrides
      ? overrides.dietShare
      : "meatDiet" in overrides || "meatMealsPerWeek" in overrides
        ? overrides.meatDiet ?? overrides.meatMealsPerWeek
        : undefined;
  if (overrideSource !== undefined) {
    const next = isDietShare(overrideSource) ? overrideSource : dietFromMeatDiet(overrideSource);
    if (sameAnswer(next, baseline.dietShare)) delete overrides.dietShare;
    else overrides.dietShare = next;
  }
}

function migrateHome(baseline: Record<string, unknown>, overrides: Record<string, unknown>) {
  if (typeof baseline.homeType !== "string") {
    baseline.homeType = homeLabel(baseline.homeSize);
  }
  if ("homeType" in overrides && typeof overrides.homeType !== "string") {
    overrides.homeType = homeLabel(overrides.homeSize);
  } else if (!("homeType" in overrides) && "homeSize" in overrides) {
    overrides.homeType = homeLabel(overrides.homeSize);
  }
}

function migrateWinter(baseline: Record<string, unknown>, overrides: Record<string, unknown>) {
  if (!validTemp(baseline.winterTempF)) {
    baseline.winterTempF = tempFromHabit(baseline.heatingHabit);
  }
  if ("winterTempF" in overrides && !validTemp(overrides.winterTempF)) {
    overrides.winterTempF = tempFromHabit(overrides.heatingHabit);
  } else if (!("winterTempF" in overrides) && "heatingHabit" in overrides) {
    const next = tempFromHabit(overrides.heatingHabit);
    if (next === baseline.winterTempF) delete overrides.winterTempF;
    else overrides.winterTempF = next;
  }
}

function homeLabel(value: unknown): string {
  if (value === "apartment") return "Apartment";
  if (value === "larger") return "Larger house";
  if (value === "small") return "Small house";
  return "";
}

function tempFromHabit(value: unknown): number {
  if (value === "warmer") return assumptions.typicalWinterF + assumptions.thermostatDegrees;
  if (value === "cooler") return assumptions.typicalWinterF - assumptions.thermostatDegrees;
  return assumptions.typicalWinterF;
}

function readAvatar(value: unknown): AvatarConfig | undefined {
  if (!value || typeof value !== "object") return undefined;
  return parseAvatar(value);
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return { ...(value as Record<string, unknown>) };
}

function count(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? Math.max(0, value) : 0;
}

function validTemp(value: unknown): value is number | null {
  return value === null || (typeof value === "number" && Number.isFinite(value) && value >= 0);
}

function validHeat(value: unknown): value is HeatSource {
  return value === "gas" || value === "resistance" || value === "heatPump" || value === "unknown";
}

function validFactor(value: unknown, fallbackHigh: number): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0 && value <= fallbackHigh;
}

function validShare(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 1;
}

function validOptionalNumber(value: unknown): boolean {
  return value === null || (typeof value === "number" && Number.isFinite(value) && value >= 0);
}

function validField(id: HabitId, value: unknown): boolean {
  switch (id) {
    case "dietShare":
      return isDietShare(value);
    case "milesPerWeek":
    case "flightsPerYear":
    case "clothesPerSeason":
    case "ordersPerMonth":
    case "winterTempF":
      return validOptionalNumber(value);
    case "foodWaste":
      return value === "rarely" || value === "sometimes" || value === "often";
    case "homeType":
      return typeof value === "string";
    default:
      return false;
  }
}

function readRecIds(value: unknown): RecId[] {
  if (!value || typeof value !== "object") return [];
  const raw = (value as { selectedRecIds?: unknown }).selectedRecIds;
  if (!Array.isArray(raw)) return [];
  return raw.filter(isRecId);
}

const reflectionChoices = new Set<ReflectionChoice>(["not-yet", "trying", "habit"]);

function readCheckIns(value: unknown): CheckInSnapshot[] {
  if (!value || typeof value !== "object") return [];
  const raw = (value as { checkIns?: unknown }).checkIns;
  if (!Array.isArray(raw)) return [];
  const legacy = new Map<string, CheckInSnapshot>();
  const dated: CheckInSnapshot[] = [];
  for (const item of raw) {
    const snapshot = readSnapshot(item);
    if (!snapshot) continue;
    if (snapshot.savedAt) dated.push(snapshot);
    else legacy.set(snapshot.month, snapshot);
  }
  return [...legacy.values(), ...dated].sort((left, right) => assessmentOrder(left).localeCompare(assessmentOrder(right)));
}

function assessmentOrder(snapshot: CheckInSnapshot): string {
  if (snapshot.savedAt && !Number.isNaN(Date.parse(snapshot.savedAt))) return snapshot.savedAt;
  return `${snapshot.month}-01T00:00:00.000Z`;
}

function readSnapshot(value: unknown): CheckInSnapshot | null {
  if (!value || typeof value !== "object") return null;
  const record = value as {
    month?: unknown;
    savedAt?: unknown;
    answers?: unknown;
    carbonKg?: unknown;
    selectedRecIds?: unknown;
    reflections?: unknown;
    changedHabitIds?: unknown;
    changedCategories?: unknown;
  };
  const savedAt = typeof record.savedAt === "string" && !Number.isNaN(Date.parse(record.savedAt)) ? record.savedAt : undefined;
  const month =
    typeof record.month === "string" && /^\d{4}-\d{2}$/.test(record.month)
      ? record.month
      : savedAt
        ? savedAt.slice(0, 7)
        : "";
  if (!/^\d{4}-\d{2}$/.test(month)) return null;
  const storedAnswers = record.answers;
  if (storedAnswers && typeof storedAnswers === "object") {
    const stored = storedAnswers as Record<string, unknown>;
    if (!("homeDetails" in stored)) stored.homeDetails = null;
    if (!("travelShare" in stored)) stored.travelShare = null;
    if (!("lifestyleDetails" in stored) || (stored.lifestyleDetails !== null && !validLifestyleDetails(stored.lifestyleDetails))) {
      stored.lifestyleDetails = null;
    }
    if (!isVehicleType(stored.vehicleType)) stored.vehicleType = "gasoline";
    if (!isTransitType(stored.transitType)) stored.transitType = "bus";
  }
  if (!isAnswers(storedAnswers)) return null;
  const selectedRecIds = Array.isArray(record.selectedRecIds) ? record.selectedRecIds.filter(isRecId) : [];
  const reflections: Partial<Record<RecId, ReflectionChoice>> = {};
  if (record.reflections && typeof record.reflections === "object") {
    for (const id of selectedRecIds) {
      const choice = (record.reflections as Record<string, unknown>)[id];
      if (typeof choice === "string" && reflectionChoices.has(choice as ReflectionChoice)) {
        reflections[id] = choice as ReflectionChoice;
      }
    }
  }
  const carbonKg =
    typeof record.carbonKg === "number" && Number.isFinite(record.carbonKg) && record.carbonKg >= 0
      ? record.carbonKg
      : footprintKg(storedAnswers);
  return {
    month,
    savedAt,
    answers: storedAnswers,
    carbonKg,
    selectedRecIds,
    reflections,
    changedHabitIds: readHabitIds(record.changedHabitIds),
    changedCategories: readCategories(record.changedCategories),
  };
}

function readHabitIds(value: unknown): HabitId[] {
  if (!Array.isArray(value)) return [];
  return value.filter((id): id is HabitId => habitOrder.includes(id as HabitId));
}

function readCategories(value: unknown): Category[] {
  if (!Array.isArray(value)) return [];
  const allowed = new Set<Category>(["food", "travel", "home", "stuff"]);
  return value.filter((id): id is Category => typeof id === "string" && allowed.has(id as Category));
}

function readBaselineMonth(value: unknown): string | null {
  if (value && typeof value === "object") {
    const explicit = (value as { baselineMonth?: unknown }).baselineMonth;
    if (typeof explicit === "string" && /^\d{4}-\d{2}$/.test(explicit)) return explicit;
  }
  const earliest = readHistory(value)
    .map((item) => item.month)
    .sort()[0];
  return earliest ?? null;
}

function readHistory(value: unknown): MonthRecord[] {
  if (!value || typeof value !== "object") return [];
  const raw = (value as { history?: unknown }).history;
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => {
      if (!item || typeof item !== "object") return null;
      const record = item as { month?: unknown; scenarioKg?: unknown };
      if (typeof record.month !== "string" || !/^\d{4}-\d{2}$/.test(record.month)) return null;
      if (typeof record.scenarioKg !== "number" || !Number.isFinite(record.scenarioKg) || record.scenarioKg < 0) {
        return null;
      }
      return { month: record.month, scenarioKg: record.scenarioKg };
    })
    .filter((item): item is MonthRecord => item !== null);
}
