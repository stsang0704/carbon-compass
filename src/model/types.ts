export type Category = "food" | "travel" | "home" | "stuff";

export type Metric = "carbon" | "water" | "energy";

export type WaterKind = "virtual" | "none";

export type EnergyKind = "site" | "embodied" | "fuel" | "derived" | "none";

export type Waste = "rarely" | "sometimes" | "often";

export type DietCategory = "plant" | "chickenPork" | "fish" | "beef";

export type DietShare = Record<DietCategory, number>;

export type TravelMode = "walking" | "transit" | "driving" | "cycling";

export type TravelShare = Record<TravelMode, number>;

export type VehicleType = "gasoline" | "hybrid" | "electric";

export type TransitType = "bus" | "rail" | "mixed";

export type OptionalNumber = number | null;

export type HomeSize = "apartment" | "small" | "larger";

export type HeatSource = "gas" | "resistance" | "heatPump" | "unknown";

export type WashTemp = "cold" | "warm" | "hot";

export type DryMethod = "tumble" | "air" | "mixed";

export type LaundryFrequency = "daily" | "few-days" | "weekly" | "biweekly" | "monthly";

export type DishwasherFrequency = "daily" | "few" | "weekly" | "rarely" | "never";

/** Optional household detail. Null fields use a typical, not zero. Absent `homeDetails` means the estimate does not include these lines yet. */
export type HomeDetails = {
  showerMinutes: OptionalNumber;
  /** Kept for older snapshots. The estimate uses EPA's shower frequency, not this field. */
  showersPerWeek: OptionalNumber;
  washTemp: WashTemp | null;
  dryMethod: DryMethod | null;
  /** Share of loads dried in a tumble dryer, 0–100. Used when drying is mixed. */
  dryerPercent: OptionalNumber;
  /** Older numeric answer. Used only when `laundryFrequency` is absent. */
  laundryLoadsPerWeek: OptionalNumber;
  laundryFrequency: LaundryFrequency | null;
  /** Older numeric answer. Used only when `dishwasherFrequency` is absent. */
  dishwasherPerWeek: OptionalNumber;
  dishwasherFrequency: DishwasherFrequency | null;
};

export type HabitId =
  | "dietShare"
  | "foodWaste"
  | "milesPerWeek"
  | "flightsPerYear"
  | "homeType"
  | "winterTempF"
  | "clothesPerSeason"
  | "ordersPerMonth";

export type Answers = {
  dietShare: DietShare;
  foodWaste: Waste;
  milesPerWeek: OptionalNumber;
  /** Null means every recorded mile is still the old gasoline-car line. A saved mix splits that same weekly distance. */
  travelShare: TravelShare | null;
  vehicleType: VehicleType;
  transitType: TransitType;
  flightsPerYear: OptionalNumber;
  homeType: string;
  heatSource: HeatSource;
  winterTempF: OptionalNumber;
  clothesPerSeason: OptionalNumber;
  ordersPerMonth: OptionalNumber;
  /** Null uses the typical EPA shower length until household details replace it. */
  showerMinutes: OptionalNumber;
  /** Null means these habits are not in the estimate yet. */
  homeDetails: HomeDetails | null;
  /** 1 is the current envelope. A recommendation may lower this. */
  insulationFactor: number;
  /** Share of new items treated as secondhand (zero fiber). */
  secondhandShare: number;
  /** Null until Update My Habits saves the optional lifestyle questions. */
  lifestyleDetails: LifestyleDetails | null;
};

export type HabitFrequency = "always" | "often" | "sometimes" | "rarely" | "never";

export type CarChoice = "gasoline" | "diesel" | "hybrid" | "plugin" | "electric" | "other" | "none";

export type ClothesCadence = "weekly" | "few-weeks" | "monthly" | "few-months" | "few-year" | "rarely" | "never";

export type ClothesSource = "fast-fashion" | "other-retail" | "secondhand" | "swap";

/** Optional answers from Update My Habits. Absent on older snapshots. */
export type LifestyleDetails = {
  compost: HabitFrequency | null;
  carChoice: CarChoice | null;
  carpool: HabitFrequency | null;
  shortHaulFlights: OptionalNumber;
  longHaulFlights: OptionalNumber;
  /** True once short-haul and long-haul counts replace the single round-trip total. */
  flightsSplit: boolean;
  clothesCadence: ClothesCadence | null;
  clothesSources: ClothesSource[];
  clothesRepair: HabitFrequency | null;
};

export type Impacts = {
  carbon: number;
  water: number;
  energy: number;
};

export type ImpactLine = {
  id: string;
  habitIds: HabitId[];
  category: Category;
  title: string;
  carbon: number;
  water: number;
  energy: number;
  waterKind: WaterKind;
  energyKind: EnergyKind;
  steps: string[];
  factorIds: string[];
};

export type Footprint = {
  lines: ImpactLine[];
  totals: Impacts;
  byCategory: Record<Category, Impacts>;
};

export type Factor = {
  id: string;
  name: string;
  valueLabel: string;
  source: string;
  year: string;
  url: string;
  region: string;
  includes: string;
  excludes: string;
};

export type Depth = "close" | "ease" | "further";

export const categories: { id: Category; label: string; bearing: string }[] = [
  { id: "food", label: "Food", bearing: "N" },
  { id: "travel", label: "Travel", bearing: "E" },
  { id: "home", label: "Home", bearing: "S" },
  { id: "stuff", label: "Clothing", bearing: "W" },
];

export const habitOrder: HabitId[] = [
  "dietShare",
  "foodWaste",
  "milesPerWeek",
  "flightsPerYear",
  "homeType",
  "winterTempF",
  "clothesPerSeason",
  "ordersPerMonth",
];

export const AVERAGES_NOTE =
  "These are averages for a typical case, not a personal audit.";

export const ENERGY_MIX_NOTE =
  "The energy total mixes electricity, fuel, and rough embodied energy. Open a row to see which is which.";
