import {
  assumptions,
  publicTransitKgPerPassengerMile,
  flightKgPerPassengerMile,
  longHaulKgPerPassengerMile,
  published,
  railKgPerPassengerMile,
  shortHaulKgPerPassengerMile,
} from "./factors";
import { resolvedDiet, shiftDietPoints, shiftTowardPlants, dietSum } from "./diet";
import { resolvedNumber } from "./habits";
import { allDrivingShare, moveDrivingShare, resolvedTravelShare } from "./travel";
import { dryerFraction, resolvedDishwasherCycles, resolvedLaundryLoads } from "../model/homeDetails";
import { unpricedCar } from "../model/lifestyleDetails";
import { calculate } from "../model/calculate";
import type { Answers, Category, Footprint, Waste } from "../model/types";
import { categories } from "../model/types";

export type RecId =
  | "food-waste-less"
  | "food-one-beef"
  | "food-plant-meal"
  | "food-meatless-monday"
  | "food-mostly-plant"
  | "food-occasional-beef"
  | "food-vegetarian"
  | "food-compost"
  | "travel-combine"
  | "travel-walk"
  | "travel-transit-often"
  | "travel-transit"
  | "travel-flights"
  | "travel-short-flight"
  | "travel-rail"
  | "travel-long-flight"
  | "travel-hybrid"
  | "travel-ev"
  | "home-showers"
  | "home-showers-5"
  | "home-warm-wash"
  | "home-cold-wash"
  | "home-air-dry"
  | "home-air-dry-all"
  | "home-fewer-loads"
  | "home-fewer-dishwasher"
  | "home-thermostat"
  | "home-thermostat-further"
  | "home-insulation"
  | "home-heat-pump"
  | "home-led"
  | "home-reusable"
  | "clothes-one-fewer"
  | "clothes-repair"
  | "clothes-fewer"
  | "clothes-secondhand"
  | "clothes-fast-fashion";

export type Difficulty = "easy" | "moderate" | "hard";

export type Recommendation = {
  id: RecId;
  category: Category;
  depth: "ease" | "further";
  difficulty: Difficulty;
  title: string;
  how: string;
  why: string;
  apply: (current: Answers, baseline: Answers) => Answers;
  /** False when this idea must not show a personal carbon number. */
  quantified?: boolean;
  /** Shown instead of a percent when this idea has no personal carbon number. */
  benefit?: string;
  /** Latest lifestyle gate. Quantified actions still need a modeled saving of at least 1 kg. */
  relevant?: (life: Answers) => boolean;
};

export const difficultyLabel: Record<Difficulty, string> = {
  easy: "Easy",
  moderate: "Moderate",
  hard: "Hard",
};

const oneMealPoints = 100 / assumptions.typicalDietMealsPerWeek;
const meatlessMondayPoints = oneMealPoints * 3;

export const recommendations: Recommendation[] = [
  {
    id: "food-waste-less",
    category: "food",
    depth: "ease",
    difficulty: "easy",
    title: "Waste less food",
    how: "Take only what you can finish, plan portions before you shop, and save leftovers for another meal.",
    why: "Food that is never eaten still took land, feed, and energy to produce. Eating what you already bought avoids that production. Composting scraps is a separate step for what you truly cannot eat.",
    apply: (current) => setField(current, "foodWaste", stepWasteDown(current.foodWaste)),
  },
  {
    id: "food-one-beef",
    category: "food",
    depth: "ease",
    difficulty: "easy",
    title: "Replace one beef or lamb meal a week",
    how: "Swap one usual beef or lamb dinner for beans, eggs, chicken, or fish. If you already eat fewer than one of those meals a week, only the beef you do eat is moved.",
    why: "Beef and lamb have far higher greenhouse gases per serving than other proteins.",
    apply: (current) =>
      setField(current, "dietShare", shiftDietPoints(current.dietShare, "beef", "plant", oneMealPoints)),
  },
  {
    id: "food-plant-meal",
    category: "food",
    depth: "ease",
    difficulty: "easy",
    title: "Try a plant-based meal",
    how: "Pick one meal this week and build it from vegetables, grains, and legumes.",
    why: "Plant-based meals skip the farm emissions of raising animals.",
    apply: (current) =>
      setField(current, "dietShare", shiftTowardPlants(current.dietShare, oneMealPoints)),
  },
  {
    id: "food-meatless-monday",
    category: "food",
    depth: "further",
    difficulty: "moderate",
    title: "Try Meatless Monday",
    how: "Pick one day each week and skip meat and seafood at every meal. That is three meals, about a seventh of the week, built from plants.",
    why: "One meat-free day is a larger plant shift than swapping a single meal.",
    apply: (current) =>
      setField(current, "dietShare", shiftTowardPlants(current.dietShare, meatlessMondayPoints)),
  },
  {
    id: "food-mostly-plant",
    category: "food",
    depth: "further",
    difficulty: "hard",
    title: "Eat mostly plant-based meals",
    how: "Let plants be the default, with meat as a side or only a few meals a week.",
    why: "Most of a diet's climate impact sits in animal foods, especially beef and lamb.",
    apply: (current) => setField(current, "dietShare", shiftTowardPlants(current.dietShare, 40)),
  },
  {
    id: "food-occasional-beef",
    category: "food",
    depth: "further",
    difficulty: "hard",
    title: "Eat less beef and lamb",
    how: "Keep beef and lamb for special days, not the weekly rotation. For example, swap a steak night for beans, lentils, or chicken. This model moves any beef share above 5% of the plate to plants.",
    why: "A small share of beef still dominates the carbon from a mixed diet.",
    apply: (current) => {
      const extra = Math.max(0, resolvedDiet(current.dietShare).beef - 5);
      return setField(current, "dietShare", shiftDietPoints(current.dietShare, "beef", "plant", extra));
    },
  },
  {
    id: "food-vegetarian",
    category: "food",
    depth: "further",
    difficulty: "hard",
    title: "Shift toward a vegetarian plate",
    how: "Let plants replace chicken, pork, fish, and beef. Dairy and eggs are not separate questions in the survey, so a vegan plate is not given its own number.",
    why: "The existing diet factors give animal foods, especially beef and lamb, a higher footprint than plants. Moving the animal share you already entered onto plants uses those same factors. Ivanova et al. (2020) and Project Drawdown discuss vegetarian and vegan diets; this app only estimates the part the survey can see.",
    relevant: (life) => dietSum(life.dietShare) > 0 && animalPoints(life.dietShare) > 1,
    apply: (current) => {
      if (dietSum(current.dietShare) <= 0 || animalPoints(current.dietShare) <= 1) return current;
      return setField(current, "dietShare", shiftTowardPlants(current.dietShare, animalPoints(current.dietShare)));
    },
  },
  {
    id: "travel-combine",
    category: "travel",
    depth: "ease",
    difficulty: "easy",
    title: "Take fewer trips",
    how: "Batch nearby stops into one outing instead of several short drives. This model cuts weekly miles by 15%.",
    why: "Cold starts and extra miles add fuel use even when each trip feels small.",
    apply: (current) => {
      const miles = resolvedNumber(current.milesPerWeek, assumptions.typicalMilesPerWeek);
      return setField(current, "milesPerWeek", Math.max(0, Math.round(miles * 0.85)));
    },
  },
  {
    id: "travel-walk",
    category: "travel",
    depth: "ease",
    difficulty: "easy",
    title: "Walk or cycle for short journeys",
    how: "Choose a trip under a couple of miles and walk or bike it this week. This model drops 10 driving miles a week.",
    why: "Walking and cycling add no fuel in this model, so the whole car mile comes out.",
    relevant: (life) => drivingMiles(life) > 0,
    apply: (current) => {
      const weekly = resolvedNumber(current.milesPerWeek, assumptions.typicalMilesPerWeek);
      if (!current.travelShare) return setField(current, "milesPerWeek", Math.max(0, weekly - 10));
      return { ...current, travelShare: moveDrivingShare(current.travelShare, weekly, 10, "walking") };
    },
  },
  {
    id: "travel-transit",
    category: "travel",
    depth: "further",
    difficulty: "moderate",
    title: "Use public transportation",
    how: "Use public transportation for about half the miles you still drive. That ride stays in the total, so only the difference between the car and public transportation is saved.",
    why: "Public transportation uses the average of the EPA bus and intercity rail factors. The saving is that difference, not the whole car mile.",
    apply: (current) => shiftHalfTheMilesToBus(current),
  },
  {
    id: "travel-transit-often",
    category: "travel",
    depth: "ease",
    difficulty: "easy",
    title: "Use public transportation more frequently",
    how: "Move 10 miles a week that you still drive onto public transportation. Those passenger-miles stay in the year.",
    why: "A smaller shift than replacing half your driving. The model uses the average of the EPA bus and intercity rail factors and keeps those passenger-miles.",
    apply: (current) => shiftMilesToBus(current, assumptions.frequentTransitMilesPerWeek),
  },
  {
    id: "travel-short-flight",
    category: "travel",
    depth: "further",
    difficulty: "moderate",
    title: "Take one fewer short-haul round-trip flight per year",
    how: "Skip one hop under 300 miles. This model uses 250 miles each way and removes that much carbon from the flights you entered.",
    why: "Short flights burn more fuel per mile than longer ones. If you have entered short-haul trips, this removes one of them. Otherwise it removes one representative short trip from the flights already in your year, and it cannot exceed those flights.",
    apply: (current) => removeCountedFlight(current, "short"),
  },
  {
    id: "travel-long-flight",
    category: "travel",
    depth: "further",
    difficulty: "hard",
    title: "Take one fewer long-haul round-trip flight per year",
    how: "Skip one long flight. This uses 2,300 miles each way, the start of the EPA long-haul band, and removes that much from the flights you entered.",
    why: "The survey counts flights but not distance. A long-haul trip is priced at the shortest distance in that EPA band, and the saving stops when the flights in your year run out.",
    apply: (current) => removeCountedFlight(current, "long"),
  },
  {
    id: "travel-rail",
    category: "travel",
    depth: "further",
    difficulty: "moderate",
    title: "Replace a short-haul flight with rail travel",
    how: "Take the train for one 250-mile-each-way trip instead of flying it. The train ride stays in the total.",
    why: "Intercity rail emits less per passenger-mile than a short flight, on the national average. Skipping that flight entirely is a separate action, so the two are not added together.",
    apply: (current) => removeCountedFlight(current, "rail"),
  },
  {
    id: "travel-flights",
    category: "travel",
    depth: "further",
    difficulty: "moderate",
    title: "Take fewer flights",
    how: "Skip one round trip you are unsure about, or choose a closer gathering. This model removes one typical US domestic round trip.",
    why: "A single domestic round trip is hundreds of kilograms of fuel.",
    apply: (current) => removeCountedFlight(current, "any"),
  },
  {
    id: "travel-hybrid",
    category: "travel",
    depth: "further",
    difficulty: "hard",
    title: "Use a gasoline hybrid car",
    how: "On the miles you still drive, a gasoline hybrid replaces the typical gasoline car.",
    why: "This uses the same EPA gasoline method at 50 mpg. It changes only the driving share. Walking, cycling, public transportation, and flights stay as they are.",
    relevant: (life) => drivingMiles(life) > 0 && (life.vehicleType ?? "gasoline") === "gasoline" && !unpricedCar(life),
    apply: (current) => ({
      ...current,
      travelShare: current.travelShare ?? { ...allDrivingShare },
      vehicleType: "hybrid",
    }),
  },
  {
    id: "travel-ev",
    category: "travel",
    depth: "further",
    difficulty: "hard",
    title: "Switch to an electric vehicle",
    how: "On the miles you still drive, an electric car uses the average US grid instead of gasoline.",
    why: "EPA's electric-vehicle equivalency is about 0.108 kg CO2e per mile. Charging is travel, not home electricity, and the other modes are not changed.",
    benefit: "An electric car can use cleaner energy",
    relevant: (life) => drivingMiles(life) > 0 && life.vehicleType !== "electric" && !unpricedCar(life),
    apply: (current) => ({
      ...current,
      travelShare: current.travelShare ?? { ...allDrivingShare },
      vehicleType: "electric",
    }),
  },
  {
    id: "home-showers",
    category: "home",
    depth: "ease",
    difficulty: "easy",
    title: "Shorten showers by 2 minutes",
    how: "Finish each shower 2 minutes sooner than you do now.",
    why: "Heating shower water uses the home's gas or electricity. Two fewer minutes means less hot water. How often stays at EPA's 0.67 showers a day. The 5-minute cut is the same change, so the two are not added.",
    relevant: (life) => showerMinutesNow(life) > 2,
    apply: (current, baseline) => shortenShower(current, baseline, 2),
  },
  {
    id: "home-showers-5",
    category: "home",
    depth: "ease",
    difficulty: "easy",
    title: "Shorten showers by 5 minutes",
    how: "Finish each shower 5 minutes sooner than you do now.",
    why: "This uses the same shower water-heat factors as the 2-minute cut, from the length already in your year. It replaces that smaller cut rather than stacking on it.",
    relevant: (life) => showerMinutesNow(life) > 5,
    apply: (current, baseline) => shortenShower(current, baseline, 5),
  },
  {
    id: "home-warm-wash",
    category: "home",
    depth: "ease",
    difficulty: "easy",
    title: "Switch from hot to warm laundry",
    how: "Turn the wash temperature from hot to warm for the loads you already do.",
    why: "Hot water is the heated share of each load. Warm heats about half of that water. The washer motor and dryer stay the same, and this is not added to a later switch to cold.",
    relevant: (life) => life.homeDetails?.washTemp === "hot",
    apply: (current) =>
      current.homeDetails ? { ...current, homeDetails: { ...current.homeDetails, washTemp: "warm" } } : current,
  },
  {
    id: "home-cold-wash",
    category: "home",
    depth: "ease",
    difficulty: "easy",
    title: "Switch to cold-water laundry",
    how: "Wash the loads you already do in cold water.",
    why: "Cold water drops the heated share of each load to zero. Washer and dryer electricity stay. Space heating does not change. Choosing this replaces a hot-to-warm step.",
    relevant: (life) => life.homeDetails?.washTemp === "warm" || life.homeDetails?.washTemp === "hot",
    apply: (current) =>
      current.homeDetails ? { ...current, homeDetails: { ...current.homeDetails, washTemp: "cold" } } : current,
  },
  {
    id: "home-air-dry",
    category: "home",
    depth: "ease",
    difficulty: "easy",
    title: "Air-dry half of your laundry",
    how: "Line-dry or rack-dry about half the loads you already wash, and tumble-dry the rest.",
    why: "An electric dryer uses about 3 kWh a load. Air-drying half of the loads cuts that dryer electricity in half. It does not change the furnace, and air-drying all of the laundry replaces this step.",
    relevant: (life) => {
      const share = dryerShareNow(life);
      return share != null && share > 0.5;
    },
    apply: (current) =>
      current.homeDetails
        ? { ...current, homeDetails: { ...current.homeDetails, dryMethod: "mixed", dryerPercent: 50 } }
        : current,
  },
  {
    id: "home-air-dry-all",
    category: "home",
    depth: "further",
    difficulty: "moderate",
    title: "Air-dry all of your laundry",
    how: "Line-dry or rack-dry every load you already wash.",
    why: "Skipping the dryer removes its electricity. The washer and the water heat stay. This replaces air-drying half, so the two are not added.",
    relevant: (life) => {
      const share = dryerShareNow(life);
      return share != null && share > 0;
    },
    apply: (current) =>
      current.homeDetails
        ? { ...current, homeDetails: { ...current.homeDetails, dryMethod: "air", dryerPercent: 0 } }
        : current,
  },
  {
    id: "home-fewer-loads",
    category: "home",
    depth: "ease",
    difficulty: "easy",
    title: "Combine laundry into fewer loads",
    how: "Wash one fewer load a week by combining partial loads.",
    why: "One fewer load drops a washer cycle, its hot water, and its share of dryer time. The count starts from the loads already in your household habits. Space heating stays separate.",
    relevant: (life) => knownLoads(life) != null,
    apply: (current) => {
      const loads = knownLoads(current);
      if (loads == null || !current.homeDetails) return current;
      return {
        ...current,
        homeDetails: {
          ...current.homeDetails,
          laundryFrequency: null,
          laundryLoadsPerWeek: Math.max(0, loads - 1),
        },
      };
    },
  },
  {
    id: "home-fewer-dishwasher",
    category: "home",
    depth: "ease",
    difficulty: "easy",
    title: "Run the dishwasher one fewer time a week",
    how: "Wait for a full load so you run the dishwasher once less each week.",
    why: "Each cycle uses about 1.2 kWh, including the water the machine heats. The cut starts from the cycles already in your household habits and does not change laundry or space heating.",
    relevant: (life) => knownCycles(life) != null,
    apply: (current) => {
      const cycles = knownCycles(current);
      if (cycles == null || !current.homeDetails) return current;
      return {
        ...current,
        homeDetails: {
          ...current.homeDetails,
          dishwasherFrequency: null,
          dishwasherPerWeek: Math.max(0, cycles - 1),
        },
      };
    },
  },
  {
    id: "home-thermostat",
    category: "home",
    depth: "ease",
    difficulty: "easy",
    title: "Lower the winter thermostat by 1°F",
    how: "Set the winter temperature 1°F lower and use a sweater.",
    why: "The heating model changes about 3% per degree around the temperature you entered. One degree is not added on top of a 2°F cut.",
    relevant: (life) => canLowerThermostat(life, 1),
    apply: (current, baseline) => setField(current, "winterTempF", coolerWinter(baseline, 1)),
  },
  {
    id: "home-thermostat-further",
    category: "home",
    depth: "ease",
    difficulty: "easy",
    title: "Lower the winter thermostat by 2°F",
    how: "Set the winter temperature 2°F lower than you do now.",
    why: "This is the same heating curve as the 1°F cut, taken from your original winter temperature. Selecting both keeps the 2°F result only.",
    relevant: (life) => canLowerThermostat(life, 2),
    apply: (current, baseline) => setField(current, "winterTempF", coolerWinter(baseline, 2)),
  },
  {
    id: "home-insulation",
    category: "home",
    depth: "further",
    difficulty: "hard",
    title: "Improve home insulation",
    how: "Seal drafts, add weatherstripping, or insulate the attic and windows if you can change the building.",
    why: "ENERGY STAR's average heating saving for sealing and insulation is 15% of the heating load already in your year. It is not applied again if that step is already in the model.",
    relevant: (life) => life.insulationFactor > 1 - assumptions.insulationHeatingShare + 0.001,
    apply: (current) =>
      setField(current, "insulationFactor", 1 - assumptions.insulationHeatingShare),
  },
  {
    id: "home-heat-pump",
    category: "home",
    depth: "further",
    difficulty: "hard",
    title: "Switch to a heat pump",
    how: "If you heat with a gas furnace or electric resistance and you can choose the equipment, a heat pump is the lower-carbon system already in this model.",
    why: "The model already compares gas, electric resistance, and a heat pump with a fixed efficiency. It does not know your utility, climate, or whether you can alter the building. Ivanova et al. (2020) and Project Drawdown discuss heat pumps; the number here is only this model's difference for the heating you entered.",
    relevant: (life) => life.heatSource === "gas" || life.heatSource === "resistance",
    apply: (current) => {
      if (current.heatSource !== "gas" && current.heatSource !== "resistance") return current;
      return setField(current, "heatSource", "heatPump");
    },
  },
  {
    id: "clothes-one-fewer",
    category: "stuff",
    depth: "ease",
    difficulty: "easy",
    title: "Buy one fewer new item this season",
    how: "Pause one planned purchase this season. Wear what you already have.",
    why: "Most of a garment's impact is in the fiber, before you put it on.",
    apply: (current) => {
      const items = resolvedNumber(current.clothesPerSeason, assumptions.typicalClothesPerSeason);
      return setField(current, "clothesPerSeason", Math.max(0, items - 1));
    },
  },
  {
    id: "clothes-repair",
    category: "stuff",
    depth: "ease",
    difficulty: "easy",
    title: "Repair an item you already own",
    how: "Mend a tear, replace a button, or take shoes to a cobbler instead of replacing them. This model avoids one new item this season.",
    why: "Extending a piece you own avoids the carbon of a new one.",
    relevant: (life) => life.lifestyleDetails?.clothesRepair !== "always",
    apply: (current, baseline) => {
      const items = resolvedNumber(current.clothesPerSeason, assumptions.typicalClothesPerSeason);
      const start = resolvedNumber(baseline.clothesPerSeason, assumptions.typicalClothesPerSeason);
      if (items < start) return current;
      return setField(current, "clothesPerSeason", Math.max(0, items - 1));
    },
  },
  {
    id: "clothes-fewer",
    category: "stuff",
    depth: "further",
    difficulty: "moderate",
    title: "Buy fewer new clothes",
    how: "Set a lower seasonal cap, or skip a sale you usually shop. This model halves the new items you buy each season.",
    why: "Fewer new items each season cuts fiber carbon year after year.",
    apply: (current) => {
      const items = resolvedNumber(current.clothesPerSeason, assumptions.typicalClothesPerSeason);
      return setField(current, "clothesPerSeason", Math.floor(items / 2));
    },
  },
  {
    id: "clothes-secondhand",
    category: "stuff",
    depth: "further",
    difficulty: "moderate",
    title: "Choose secondhand more often",
    how: "Check a thrift, swap, or resale listing before buying new. This model treats half of the items you still buy as secondhand, with no new fiber.",
    why: "Secondhand uses clothes that already exist, so the fiber isn't grown again.",
    apply: (current) => setField(current, "secondhandShare", assumptions.secondhandShare),
  },
  {
    id: "food-compost",
    category: "food",
    depth: "ease",
    difficulty: "easy",
    title: "Compost food waste",
    how: "After you have eaten what you can, compost the scraps you cannot finish, such as peels, cores, coffee grounds, and eggshells.",
    why: "Composting changes what happens to scraps you could not eat. It does not undo the emissions of growing food that was thrown away. Wasting less food is the larger step, and this model prices that production, not the compost pile, so composting has no personal percentage.",
    benefit: "Compost scraps you could not eat. Wasting less food helps more.",
    quantified: false,
    relevant: (life) => life.lifestyleDetails?.compost !== "always",
    apply: (current) => current,
  },
  {
    id: "home-led",
    category: "home",
    depth: "ease",
    difficulty: "easy",
    title: "Switch to LED light bulbs",
    how: "Replace the bulbs you use most, such as kitchen and living-room lights, when one burns out or when you can swap a few this week.",
    why: "An LED uses less electricity than an incandescent or halogen bulb for the same light. This model has no lighting line and does not know how many bulbs you have, so it does not assign a percentage.",
    benefit: "LEDs use less electricity than older bulbs.",
    quantified: false,
    apply: (current) => current,
  },
  {
    id: "home-reusable",
    category: "home",
    depth: "ease",
    difficulty: "easy",
    title: "Use reusable bags, bottles, and containers",
    how: "Bring a bag, a water bottle, and a food container you already own instead of taking a disposable one.",
    why: "Reusing something you own avoids making another bag, bottle, or box. Those products are not in this footprint, so the action has no personal percentage.",
    benefit: "Reusing what you own avoids a new disposable item.",
    quantified: false,
    apply: (current) => current,
  },
  {
    id: "clothes-fast-fashion",
    category: "stuff",
    depth: "ease",
    difficulty: "easy",
    title: "Avoid buying fast fashion",
    how: "Wear clothes you already own for longer, mend a seam or a button, and buy one piece you will keep instead of several new ones. Buying fewer, repairing, and choosing secondhand are the numbered versions of this habit.",
    why: "Most of a garment's emissions are in new fiber. Fewer new pieces, kept in use longer, avoid growing that fiber again. This card is not given its own percentage, because those clothing actions already count the same cut.",
    benefit: "Fewer new garments, worn longer, cut fiber emissions.",
    quantified: false,
    relevant: (life) => {
      if (life.clothesPerSeason === 0 || life.lifestyleDetails?.clothesCadence === "never") return false;
      const sources = life.lifestyleDetails?.clothesSources ?? [];
      if (sources.length > 0 && !sources.includes("fast-fashion")) return false;
      return life.clothesPerSeason === null || life.clothesPerSeason > 0;
    },
    apply: (current) => current,
  },
];

let recIds = new Set(recommendations.map((item) => item.id));

export function isRecId(value: unknown): value is RecId {
  return typeof value === "string" && recIds.has(value as RecId);
}

/** Existing footprint line that explains this suggestion. No new sources. */
const methodSectionByRec: Partial<Record<RecId, string>> = {
  "food-waste-less": "food-waste",
  "food-one-beef": "diet",
  "food-plant-meal": "diet",
  "food-meatless-monday": "diet",
  "food-mostly-plant": "diet",
  "food-occasional-beef": "diet",
  "food-vegetarian": "diet",
  "travel-combine": "driving",
  "travel-walk": "driving",
  "travel-transit": "driving",
  "travel-transit-often": "driving",
  "travel-hybrid": "driving",
  "travel-ev": "driving",
  "travel-flights": "flights",
  "travel-short-flight": "flights",
  "travel-long-flight": "flights",
  "travel-rail": "flights",
  "home-showers": "showers",
  "home-showers-5": "showers",
  "home-warm-wash": "laundry",
  "home-cold-wash": "laundry",
  "home-air-dry": "laundry",
  "home-air-dry-all": "laundry",
  "home-fewer-loads": "laundry",
  "home-fewer-dishwasher": "dishwasher",
  "home-thermostat": "heating",
  "home-thermostat-further": "heating",
  "home-insulation": "heating",
  "home-heat-pump": "heating",
  "clothes-one-fewer": "clothes",
  "clothes-repair": "clothes",
  "clothes-fewer": "clothes",
  "clothes-secondhand": "clothes",
};

export function methodSectionFor(id: RecId): string | null {
  return methodSectionByRec[id] ?? null;
}

export function recommendationById(id: RecId): Recommendation {
  const rec = recommendations.find((item) => item.id === id);
  if (!rec) throw new Error(`Unknown recommendation ${id}`);
  return rec;
}

export function recommendationsIn(category: Category, depth?: Recommendation["depth"]): Recommendation[] {
  return recommendations.filter(
    (item) => item.category === category && (depth === undefined || item.depth === depth),
  );
}

export type RecSort = "savings" | "ease";

const difficultyOrder: Record<Difficulty, number> = { easy: 0, moderate: 1, hard: 2 };

/** Biggest Carbon Reduction ranks by modeled annual savings. Easiest to Adopt ranks easy, then moderate, then hard. */
export function sortRecommendations(
  baseline: Answers,
  recs: readonly Recommendation[],
  sort: RecSort,
): Recommendation[] {
  return [...recs].sort((left, right) => {
    if (sort === "ease") {
      const ease = difficultyOrder[left.difficulty] - difficultyOrder[right.difficulty];
      if (ease !== 0) return ease;
    }
    const saved = recommendationSavedKg(baseline, right) - recommendationSavedKg(baseline, left);
    if (Math.abs(saved) > 0.05) return saved;
    return left.title.localeCompare(right.title);
  });
}

export function applyRecommendations(baseline: Answers, ids: readonly string[]): Answers {
  const selected = new Set(ids.filter(isRecId));
  if (selected.has("home-thermostat-further")) selected.delete("home-thermostat");
  if (selected.has("home-showers-5")) selected.delete("home-showers");
  if (selected.has("home-cold-wash")) selected.delete("home-warm-wash");
  if (selected.has("home-air-dry-all")) selected.delete("home-air-dry");
  if (selected.has("clothes-fewer")) {
    selected.delete("clothes-one-fewer");
    selected.delete("clothes-repair");
  }
  if (selected.has("clothes-one-fewer")) selected.delete("clothes-repair");
  if (selected.has("travel-short-flight")) selected.delete("travel-rail");
  let next = { ...baseline, dietShare: { ...baseline.dietShare } };
  for (const rec of recommendations) {
    if (selected.has(rec.id)) next = rec.apply(next, baseline);
  }
  return next;
}

/**
 * Projected footprint for Your Potential Savings.
 * Starts from the original survey and applies only the selected actions.
 * A category with nothing selected keeps that survey estimate.
 */
export function potentialFootprint(baseline: Answers, ids: readonly string[]): Footprint {
  const original = calculate(baseline);
  const projected = calculate(applyRecommendations(baseline, ids));
  const touched = new Set(
    ids
      .filter(isRecId)
      .filter((id) => recommendationById(id).quantified !== false)
      .map((id) => recommendationById(id).category),
  );
  return {
    ...projected,
    byCategory: Object.fromEntries(
      categories.map((category) => [
        category.id,
        touched.has(category.id) ? projected.byCategory[category.id] : original.byCategory[category.id],
      ]),
    ) as Footprint["byCategory"],
  };
}

export function stackedSavedKg(baseline: Answers, ids: readonly string[]): number {
  return Math.max(0, calculate(baseline).totals.carbon - calculate(applyRecommendations(baseline, ids)).totals.carbon);
}

/** Extra kg this action still saves after the other selected actions are already applied. */
export function marginalSavedKg(baseline: Answers, selected: readonly string[], rec: Recommendation): number {
  const others = selected.filter((id) => id !== rec.id);
  return Math.max(0, stackedSavedKg(baseline, [...others, rec.id]) - stackedSavedKg(baseline, others));
}

/** Split a combined scenario into each selected action's additional cut, in selection order. */
export function attributedSavedKg(baseline: Answers, ids: readonly string[]): Partial<Record<RecId, number>> {
  const selected = ids.filter(isRecId);
  const result: Partial<Record<RecId, number>> = {};
  const running: RecId[] = [];
  let previous = calculate(baseline).totals.carbon;
  for (const id of selected) {
    running.push(id);
    const next = calculate(applyRecommendations(baseline, running)).totals.carbon;
    result[id] = Math.max(0, previous - next);
    previous = next;
  }
  return result;
}

export function recommendationSavedKg(baseline: Answers, rec: Recommendation): number {
  return stackedSavedKg(baseline, [rec.id]);
}

export function showsPersonalEstimate(baseline: Answers, rec: Recommendation): boolean {
  return rec.quantified !== false && recommendationSavedKg(baseline, rec) >= 1;
}

export function isRelevantRecommendation(baseline: Answers, rec: Recommendation): boolean {
  return recommendationSavedKg(baseline, rec) >= 1;
}

export function eligibleRecommendations(baseline: Answers): Recommendation[] {
  return recommendations.filter((rec) => isRelevantRecommendation(baseline, rec));
}

export function recommendationStillApplies(
  life: Answers,
  selected: readonly string[],
  rec: Recommendation,
): boolean {
  if (selected.includes(rec.id)) return true;
  if (rec.relevant && !rec.relevant(life)) return false;
  if (rec.quantified === false) return true;
  return marginalSavedKg(life, selected, rec) >= 1;
}

/** A selected action already covers this one, so the browse list should not offer both. */
const supersededBy: Partial<Record<RecId, readonly RecId[]>> = {
  "home-thermostat": ["home-thermostat-further"],
  "home-showers": ["home-showers-5"],
  "home-warm-wash": ["home-cold-wash"],
  "home-air-dry": ["home-air-dry-all"],
  "clothes-one-fewer": ["clothes-fewer"],
  "clothes-repair": ["clothes-one-fewer", "clothes-fewer"],
  "travel-rail": ["travel-short-flight"],
};

/**
 * Recommendations still offered in a category.
 * Pass the original survey. A later check-in does not hide a card.
 * Selected cards leave the list. A conflicting smaller action stays hidden while the larger one is selected.
 */
export function exploreRecommendations(
  life: Answers,
  selected: readonly string[],
  category: Category,
): Recommendation[] {
  return recommendationsIn(category).filter((rec) => {
    if (selected.includes(rec.id)) return false;
    const blockers = supersededBy[rec.id];
    if (blockers?.some((id) => selected.includes(id))) return false;
    return recommendationStillApplies(life, selected, rec);
  });
}

/**
 * Up to two quantified actions for one category.
 * Easier and moderate actions are chosen first, by the carbon they still save
 * after earlier picks, so a realistic change leads. A harder action fills a slot
 * only when fewer than two easier ones still apply. Actions with no personal
 * number stay under Additional sustainable habits.
 */
export function suggestedChanges(
  baseline: Answers,
  selected: readonly string[],
  category: Category,
  limit = 2,
): Recommendation[] {
  const pool = exploreRecommendations(baseline, selected, category);
  const picked: Recommendation[] = [];
  const pickedIds: RecId[] = [];
  const already = selected.filter(isRecId);
  const bands: Difficulty[][] = [["easy", "moderate"], ["hard"]];
  for (const band of bands) {
    while (picked.length < limit) {
      let best: { rec: Recommendation; saved: number } | null = null;
      for (const rec of pool) {
        if (rec.quantified === false || pickedIds.includes(rec.id)) continue;
        if (!band.includes(rec.difficulty)) continue;
        const saved = marginalSavedKg(baseline, [...already, ...pickedIds], rec);
        if (saved < 1) continue;
        if (!best || saved > best.saved + 0.05) best = { rec, saved };
      }
      if (!best) break;
      picked.push(best.rec);
      pickedIds.push(best.rec.id);
    }
  }
  return picked;
}

/** This action's modeled saving as a share of the original survey emissions in its category. */
export function categorySavingsLabel(baseline: Answers, rec: Recommendation): string {
  if (!showsPersonalEstimate(baseline, rec)) return "";
  const saved = recommendationSavedKg(baseline, rec);
  const categoryKg = calculate(baseline).byCategory[rec.category].carbon;
  if (!(categoryKg > 0) || !(saved > 0)) return "";
  const raw = Math.min(100, (saved / categoryKg) * 100);
  if (!Number.isFinite(raw) || raw <= 0) return "";
  const percent = raw >= 10 ? Math.round(raw) : Math.round(raw * 10) / 10;
  if (percent <= 0) return "";
  const shown = percent < 0.1 ? "<0.1" : String(percent);
  const noun = rec.category === "stuff" ? "clothing" : rec.category;
  return `Save ~${shown}% of your ${noun} footprint`;
}

/** Shown in Details for a numbered action. The badge and the kilograms are the same cut. */
export function recommendationBasis(baseline: Answers, rec: Recommendation): string | null {
  const label = categorySavingsLabel(baseline, rec);
  if (!label) return null;
  const noun = rec.category === "stuff" ? "clothing" : rec.category;
  return `${label} compares this action on its own with your original ${noun} survey. The kilogram figure is that same annual cut. The assumptions are in the notes above, and the sources are under How was this calculated? Your Potential Savings counts overlapping actions once.`;
}

export type RankedRec = {
  rec: Recommendation;
  saved: number;
};

/**
 * Three eligible actions with the greatest additional annual cuts for this survey.
 * Each pick is scored on remaining carbon after earlier picks, so overlapping diet or
 * travel changes are not counted twice.
 */
export function personalizedRecommendations(
  baseline: Answers,
  selected: readonly string[] = [],
  limit = 3,
): RankedRec[] {
  const taken = new Set(selected.filter(isRecId));
  const pool = eligibleRecommendations(baseline).filter((rec) => !taken.has(rec.id));
  const picked: RankedRec[] = [];
  const pickedIds: RecId[] = [];
  while (picked.length < limit) {
    let best: RankedRec | null = null;
    for (const rec of pool) {
      if (pickedIds.includes(rec.id)) continue;
      const saved = marginalSavedKg(baseline, pickedIds, rec);
      if (saved < 1) continue;
      if (!best || saved > best.saved + 0.05) best = { rec, saved };
    }
    if (!best) break;
    picked.push(best);
    pickedIds.push(best.rec.id);
  }
  return picked;
}

export function recommendationNote(baseline: Answers, rec: Recommendation): string | null {
  if (Math.round(recommendationSavedKg(baseline, rec)) > 0) return null;
  switch (rec.id) {
    case "food-one-beef":
    case "food-occasional-beef":
      return "You already eat little or no beef or lamb, so this swap does not change your year.";
    case "food-vegetarian":
      return "Your meals are already plant-based, so this shift does not change your year.";
    case "food-plant-meal":
    case "food-meatless-monday":
    case "food-mostly-plant":
      return "Your meals are already plant-based enough that this shift does not change your year.";
    case "food-waste-less":
      return "You already waste food rarely, so this step does not change your year.";
    case "travel-combine":
    case "travel-walk":
    case "travel-transit":
      return "You already drive little or not at all, so this trip change does not change your year.";
    case "travel-flights":
    case "travel-short-flight":
    case "travel-long-flight":
    case "travel-rail":
      return "You already take no flights, so this flight change does not change your year.";
    case "clothes-one-fewer":
    case "clothes-repair":
    case "clothes-fewer":
    case "clothes-secondhand":
      return "You already buy no new clothes, so this clothing change does not change your year.";
    case "home-insulation":
      return "Your home heating is already low enough that this insulation step does not change your year.";
    case "home-heat-pump":
      return "A heat pump number is only shown when the survey says you heat with gas or electric resistance.";
    default:
      return rec.quantified === false ? null : "This change does not currently apply to your habits.";
  }
}

function domesticTripKg(): number {
  return assumptions.domesticRoundTripMiles * flightKgPerPassengerMile;
}

function shortHaulTripKg(): number {
  return assumptions.shortHaulOneWayMiles * 2 * shortHaulKgPerPassengerMile;
}

function longHaulTripKg(): number {
  return assumptions.longHaulOneWayMiles * 2 * longHaulKgPerPassengerMile;
}

function railTripKg(): number {
  return assumptions.shortHaulOneWayMiles * 2 * railKgPerPassengerMile;
}

function removeCountedFlight(current: Answers, which: "any" | "short" | "long" | "rail"): Answers {
  const details = current.lifestyleDetails;
  if (details?.flightsSplit) {
    let short = details.shortHaulFlights ?? 0;
    let long = details.longHaulFlights ?? 0;
    if (which === "short") {
      if (short < 1) return current;
      short -= 1;
    } else if (which === "long") {
      if (long < 1) return current;
      long -= 1;
    } else if (which === "rail") {
      if (short < 1) return current;
      const trip = shortHaulTripKg();
      short = Math.max(0, short - (trip > 0 ? Math.max(0, trip - railTripKg()) / trip : 0));
    } else if (short >= 1) short -= 1;
    else if (long >= 1) long -= 1;
    else return current;
    return {
      ...current,
      flightsPerYear: short + long,
      lifestyleDetails: { ...details, shortHaulFlights: short, longHaulFlights: long, flightsSplit: true },
    };
  }
  if (which === "any") {
    const trips = resolvedNumber(current.flightsPerYear, assumptions.typicalFlightsPerYear);
    return setField(current, "flightsPerYear", Math.max(0, trips - 1));
  }
  const carbon =
    which === "short" ? shortHaulTripKg() : which === "long" ? longHaulTripKg() : Math.max(0, shortHaulTripKg() - railTripKg());
  return removeFlightCarbon(current, carbon);
}

/** Removes carbon from the flights already in the year. One modeled domestic trip is the unit. */
function removeFlightCarbon(current: Answers, carbonKg: number): Answers {
  const trips = resolvedNumber(current.flightsPerYear, assumptions.typicalFlightsPerYear);
  const tripKg = domesticTripKg();
  if (trips <= 0 || carbonKg <= 0 || tripKg <= 0) return current;
  return setField(current, "flightsPerYear", Math.max(0, trips - carbonKg / tripKg));
}

function shiftMilesToBus(current: Answers, milesShifted: number): Answers {
  const miles = resolvedNumber(current.milesPerWeek, assumptions.typicalMilesPerWeek);
  if (current.travelShare) {
    return { ...current, travelShare: moveDrivingShare(current.travelShare, miles, milesShifted, "transit") };
  }
  const moved = Math.min(miles, Math.max(0, milesShifted));
  const kept = publicTransitKgPerPassengerMile / published.vehicleKgCo2ePerMile;
  const avoided = moved * Math.max(0, 1 - kept);
  return setField(current, "milesPerWeek", Math.max(0, miles - avoided));
}

function drivingMiles(life: Answers): number {
  const weekly = resolvedNumber(life.milesPerWeek, assumptions.typicalMilesPerWeek);
  if (!life.travelShare) return weekly;
  return (weekly * resolvedTravelShare(life.travelShare).driving) / 100;
}

function shiftHalfTheMilesToBus(current: Answers): Answers {
  const miles = resolvedNumber(current.milesPerWeek, assumptions.typicalMilesPerWeek);
  return shiftMilesToBus(current, miles * 0.5);
}

function stepWasteDown(value: Waste): Waste {
  if (value === "often") return "sometimes";
  return "rarely";
}

function coolerWinter(baseline: Answers, degrees: number): number {
  const temp = resolvedNumber(baseline.winterTempF, assumptions.typicalWinterF);
  return Math.max(assumptions.minWinterF, temp - degrees);
}

function knownLoads(life: Answers): number | null {
  if (!life.homeDetails) return null;
  const loads = resolvedLaundryLoads(life.homeDetails);
  return loads != null && loads > 0 ? loads : null;
}

function knownCycles(life: Answers): number | null {
  if (!life.homeDetails) return null;
  const cycles = resolvedDishwasherCycles(life.homeDetails);
  return cycles != null && cycles > 0 ? cycles : null;
}

function dryerShareNow(life: Answers): number | null {
  const details = life.homeDetails;
  if (!details || details.dryMethod === null) return null;
  return dryerFraction(details.dryMethod, details.dryerPercent);
}

function showerMinutesNow(life: Answers): number {
  return resolvedNumber(life.homeDetails?.showerMinutes ?? life.showerMinutes, assumptions.typicalShowerMinutes);
}

function shortenShower(current: Answers, baseline: Answers, minutesCut: number): Answers {
  const next = Math.max(0, showerMinutesNow(baseline) - minutesCut);
  return {
    ...current,
    showerMinutes: next,
    homeDetails: current.homeDetails ? { ...current.homeDetails, showerMinutes: next } : current.homeDetails,
  };
}

function canLowerThermostat(life: Answers, degrees: number): boolean {
  const temp = resolvedNumber(life.winterTempF, assumptions.typicalWinterF);
  return temp - degrees >= assumptions.minWinterF;
}

function setField<K extends keyof Answers>(answers: Answers, id: K, value: Answers[K]): Answers {
  return { ...answers, [id]: value };
}

function animalPoints(share: Answers["dietShare"]): number {
  const diet = resolvedDiet(share);
  return diet.beef + diet.chickenPork + diet.fish;
}
