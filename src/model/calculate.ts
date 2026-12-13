import {
  assumptions,
  chickenPorkKgCo2ePerKg,
  chickenPorkLitersPerKg,
  chickenPorkMjPerKg,
  dieselKgPerKwh,
  busKgPerPassengerMile,
  electricKwhPerMile,
  flightKgPerPassengerMile,
  longHaulKgPerPassengerMile,
  shortHaulKgPerPassengerMile,
  hybridKgCo2ePerMile,
  hybridKwhPerMile,
  railKgPerPassengerMile,
  garmentKgCo2e,
  garmentLiters,
  gasKgPerKwh,
  gridKgPerKwh,
  jetKwhPerGallon,
  mjToKwh,
  published,
  vehicleKwhPerMile,
  waterHeatKwhPerGallon,
} from "../data/factors";
import { dietCategories, resolvedDiet } from "../data/diet";
import { resolvedTravelShare } from "../data/travel";
import { classifyHome, homeLabel } from "../data/home";
import { easeValue, habitsIn, resolvedNumber } from "../data/habits";
import type {
  Answers,
  Category,
  DietCategory,
  Footprint,
  HabitId,
  HeatSource,
  HomeSize,
  ImpactLine,
  Impacts,
  TravelMode,
} from "./types";
import { categories } from "./types";
import { addImpacts, emptyImpacts, plainNumber } from "./format";
import {
  dishwasherFrequencyLabel,
  dryerFraction,
  laundryFrequencyLabel,
  resolvedDishwasherCycles,
  resolvedLaundryLoads,
  washHotShare,
} from "./homeDetails";

const portion = assumptions.meatPortionKg;

export function calculate(answers: Answers): Footprint {
  const lines = [
    dietLine(answers),
    foodWasteLine(answers),
    ...travelLines(answers),
    flightLine(answers),
    heatingLine(answers),
    showerLine(answers),
    ...householdLines(answers),
    clothesLine(answers),
    ordersLine(answers),
  ];
  const totals = lines.reduce((sum, line) => addImpacts(sum, impactsOf(line)), emptyImpacts());
  const byCategory = Object.fromEntries(
    categories.map((category) => [
      category.id,
      lines
        .filter((line) => line.category === category.id)
        .reduce((sum, line) => addImpacts(sum, impactsOf(line)), emptyImpacts()),
    ]),
  ) as Record<Category, Impacts>;
  return { lines, totals, byCategory };
}

export function impactsOf(line: ImpactLine): Impacts {
  return { carbon: line.carbon, water: line.water, energy: line.energy };
}

export function lineForHabit(footprint: Footprint, habitId: HabitId): ImpactLine {
  const line = footprint.lines.find((item) => item.habitIds.includes(habitId));
  if (!line) throw new Error(`No line for ${habitId}`);
  return line;
}

export function replaceAnswer<K extends HabitId>(
  answers: Answers,
  id: K,
  value: Answers[K],
): Answers {
  return { ...answers, [id]: value };
}

/** Where a modest step saves the most carbon, and the habit inside that area that does the most of it. */
export function bestSmallMove(baseline: Answers): {
  category: Category;
  habitId: HabitId;
  categorySaved: number;
  habitSaved: number;
} {
  const base = calculate(baseline);
  let category: Category = "food";
  let categorySaved = -Infinity;
  let habitId: HabitId = "dietShare";
  let habitSaved = -Infinity;

  for (const area of categories) {
    const group = habitsIn(area.id);
    if (group.length === 0) continue;
    let scenario = baseline;
    let areaHabit: HabitId = group[0].id;
    let areaHabitSaved = -Infinity;
    for (const habit of group) {
      const eased = easeValue(habit.id, baseline[habit.id]);
      scenario = replaceAnswer(scenario, habit.id, eased);
      const solo = replaceAnswer(baseline, habit.id, eased);
      const saved = base.totals.carbon - calculate(solo).totals.carbon;
      if (saved > areaHabitSaved) {
        areaHabit = habit.id;
        areaHabitSaved = saved;
      }
    }
    const saved = base.totals.carbon - calculate(scenario).totals.carbon;
    if (saved > categorySaved) {
      category = area.id;
      categorySaved = saved;
      habitId = areaHabit;
      habitSaved = areaHabitSaved;
    }
  }

  if (categorySaved <= 0) {
    let largest: Category = "food";
    let largestCarbon = -Infinity;
    for (const area of categories) {
      if (base.byCategory[area.id].carbon > largestCarbon) {
        largest = area.id;
        largestCarbon = base.byCategory[area.id].carbon;
      }
    }
    const line = [...base.lines]
      .filter((item) => item.category === largest)
      .sort((a, b) => b.carbon - a.carbon)[0];
    return {
      category: largest,
      habitId: line?.habitIds[0] ?? "dietShare",
      categorySaved: 0,
      habitSaved: 0,
    };
  }

  return { category, habitId, categorySaved, habitSaved };
}

function dietLine(answers: Answers): ImpactLine {
  const share = resolvedDiet(answers.dietShare);
  const meals = assumptions.typicalDietMealsPerWeek * assumptions.weeksPerYear;
  const kgYear = meals * portion;
  let carbon = 0;
  let water = 0;
  let energy = 0;
  const mixSteps: string[] = [];
  for (const category of dietCategories) {
    const kg = kgYear * (share[category.id] / 100);
    const factors = dietFactors[category.id];
    const sliceCarbon = kg * factors.kgCo2e;
    const sliceWater = kg * factors.liters;
    const sliceEnergy =
      factors.mj === null ? sliceCarbon / dieselKgPerKwh : kg * factors.mj * mjToKwh;
    carbon += sliceCarbon;
    water += sliceWater;
    energy += sliceEnergy;
    if (share[category.id] > 0) {
      mixSteps.push(
        `${plainNumber(share[category.id], 0)}% ${category.label}: ${plainNumber(kg, 1)} kg × ${plainNumber(factors.kgCo2e, 2)} kg CO2e per kg = ${plainNumber(sliceCarbon, 0)} kg CO2e.`,
      );
    }
  }
  return {
    id: "diet",
    habitIds: ["dietShare"],
    category: "food",
    title: "Your diet",
    carbon,
    water,
    energy,
    waterKind: "virtual",
    energyKind: "embodied",
    factorIds: [
      "diet-mix",
      "plant-carbon",
      "poultry-carbon",
      "pork-carbon",
      "fish-carbon",
      "beef-carbon",
      "plant-water",
      "poultry-water",
      "pork-water",
      "fish-water",
      "beef-water",
      "portion",
    ],
    steps: [
      `${plainNumber(assumptions.typicalDietMealsPerWeek, 0)} meals a week × ${assumptions.weeksPerYear} weeks = ${plainNumber(meals, 0)} meals a year. Each meal counts ${plainNumber(portion * 1000, 0)} g, so ${plainNumber(kgYear, 1)} kg of food is split by your percentages.`,
      ...mixSteps,
      `Together: ${plainNumber(carbon, 0)} kg CO2e, ${plainNumber(water, 0)} L of virtual water, and ${plainNumber(energy, 0)} kWh of farm or derived energy.`,
      "Chicken/pork uses the average of poultry and pig meat. Plant and fish energy is translated from carbon using diesel, because those foods do not have a farm-energy figure in this model.",
    ],
  };
}

function foodWasteLine(answers: Answers): ImpactLine {
  const eaten = impactsOf(dietLine(answers));
  const extra = assumptions.wasteExtra[answers.foodWaste];
  const carbon = eaten.carbon * extra;
  const water = eaten.water * extra;
  const energy = eaten.energy * extra;
  const label =
    answers.foodWaste === "rarely" ? "Rarely" : answers.foodWaste === "sometimes" ? "Sometimes" : "Often";
  return {
    id: "food-waste",
    habitIds: ["foodWaste"],
    category: "food",
    title: "Food thrown out",
    carbon,
    water,
    energy,
    waterKind: "virtual",
    energyKind: "embodied",
    factorIds: ["food-waste", "diet-mix"],
    steps: [
      `Diet above, before waste: ${plainNumber(eaten.carbon, 0)} kg CO2e, ${plainNumber(eaten.water, 0)} L, ${plainNumber(eaten.energy, 0)} kWh.`,
      `${label} thrown out means about ${plainNumber(extra * 100, 0)}% more of that food is produced than eaten.`,
      `${plainNumber(eaten.carbon, 0)} kg × ${plainNumber(extra, 2)} = ${plainNumber(carbon, 0)} kg CO2e from food that is wasted.`,
      `The same share applies to virtual water and farm energy.`,
    ],
  };
}

function travelLines(answers: Answers): ImpactLine[] {
  if (!answers.travelShare) return [drivingLine(answers, null)];
  const weekly = resolvedNumber(answers.milesPerWeek, assumptions.typicalMilesPerWeek);
  const share = resolvedTravelShare(answers.travelShare);
  const modes: TravelMode[] = ["walking", "cycling", "transit", "driving"];
  return modes
    .filter((mode) => share[mode] > 0)
    .map((mode) => (mode === "driving" ? drivingLine(answers, share.driving) : modeLine(answers, mode, share[mode], weekly)));
}

function drivingLine(answers: Answers, drivingPercent: number | null): ImpactLine {
  const weekly = resolvedNumber(answers.milesPerWeek, assumptions.typicalMilesPerWeek);
  const portion = drivingPercent === null ? weekly : (weekly * drivingPercent) / 100;
  const miles = portion * assumptions.weeksPerYear;
  const vehicle = drivingPercent === null ? "gasoline" : answers.vehicleType ?? "gasoline";
  const perMile = vehicleKg(vehicle);
  const perKwh = vehicle === "electric" ? electricKwhPerMile : vehicle === "hybrid" ? hybridKwhPerMile : vehicleKwhPerMile;
  const carbon = miles * perMile;
  const energy = miles * perKwh;
  const factorIds =
    vehicle === "electric"
      ? ["electric-vehicle-carbon"]
      : vehicle === "hybrid"
        ? ["hybrid-carbon", "vehicle-energy"]
        : ["vehicle-carbon", "vehicle-energy"];
  return {
    id: "driving",
    habitIds: ["milesPerWeek"],
    category: "travel",
    title: vehicle === "electric" ? "Driving, electric" : vehicle === "hybrid" ? "Driving, hybrid" : "Driving",
    carbon,
    water: 0,
    energy,
    waterKind: "none",
    energyKind: vehicle === "electric" ? "site" : "fuel",
    factorIds,
    steps: [
      distanceStep(answers, weekly, drivingPercent, miles),
      `${plainNumber(miles, 0)} miles × ${plainNumber(perMile, 3)} kg CO2e per mile = ${plainNumber(carbon, 0)} kg CO2e.`,
      vehicle === "electric"
        ? `${plainNumber(miles, 0)} miles ÷ ${plainNumber(published.electricMilesPerKwh, 1)} miles per kWh = ${plainNumber(energy, 0)} kWh of grid electricity.`
        : `${plainNumber(miles, 0)} miles × ${plainNumber(perKwh, 2)} kWh of gasoline per mile = ${plainNumber(energy, 0)} kWh.`,
      drivingPercent === null
        ? "No travel mix is saved, so every recorded mile uses the gasoline car. Walking, cycling, and public transportation are not given a second copy of these miles."
        : "This is the driving share of the weekly distance. It is not added again as a separate mileage total. Flights stay in their own row.",
      unpricedCarNote(answers),
    ].filter((step): step is string => step !== ""),
  };
}

function modeLine(answers: Answers, mode: "walking" | "cycling" | "transit", percent: number, weekly: number): ImpactLine {
  const portion = (weekly * percent) / 100;
  const miles = portion * assumptions.weeksPerYear;
  const transit = answers.transitType ?? "bus";
  const perMile = mode === "transit" ? transitKg(transit) : 0;
  const carbon = miles * perMile;
  return {
    id: mode,
    habitIds: ["milesPerWeek"],
    category: "travel",
    title: mode === "walking" ? "Walking" : mode === "cycling" ? "Cycling" : "Public transportation",
    carbon,
    water: 0,
    energy: 0,
    waterKind: "none",
    energyKind: "none",
    factorIds:
      mode === "transit" ? (transit === "rail" ? ["rail-travel"] : transit === "mixed" ? ["bus-travel", "rail-travel"] : ["bus-travel"]) : [],
    steps: [
      distanceStep(answers, weekly, percent, miles),
      mode === "transit"
        ? `${plainNumber(miles, 0)} passenger-miles × ${plainNumber(perMile, 3)} kg CO2e per passenger-mile = ${plainNumber(carbon, 0)} kg CO2e.`
        : "No fuel is added. The food that powers a walk or ride is already in the diet, so it is not counted again here.",
      "This share is part of the same weekly distance as driving. It is not an extra trip, and flights are not included.",
    ],
  };
}

function distanceStep(answers: Answers, weekly: number, percent: number | null, miles: number): string {
  const year =
    answers.milesPerWeek === null
      ? `Distance was left blank, so this uses the typical ${plainNumber(assumptions.typicalMilesPerWeek, 0)} miles a week.`
      : `${plainNumber(weekly, 0)} miles a week.`;
  if (percent === null) {
    return weekly === 0
      ? "No miles, so this row is zero."
      : `${year} × ${assumptions.weeksPerYear} weeks = ${plainNumber(miles, 0)} miles a year.`;
  }
  return `${year} ${plainNumber(percent, 0)}% of that distance × ${assumptions.weeksPerYear} weeks = ${plainNumber(miles, 0)} miles a year.`;
}

function vehicleKg(vehicle: Answers["vehicleType"]): number {
  if (vehicle === "hybrid") return hybridKgCo2ePerMile;
  if (vehicle === "electric") return published.electricVehicleKgCo2ePerMile;
  return published.vehicleKgCo2ePerMile;
}

function transitKg(transit: Answers["transitType"]): number {
  if (transit === "rail") return railKgPerPassengerMile;
  if (transit === "mixed") return (busKgPerPassengerMile + railKgPerPassengerMile) / 2;
  return busKgPerPassengerMile;
}


function flightLine(answers: Answers): ImpactLine {
  const split = answers.lifestyleDetails?.flightsSplit ? answers.lifestyleDetails : null;
  if (split) {
    const shortTrips = split.shortHaulFlights ?? 0;
    const longTrips = split.longHaulFlights ?? 0;
    const shortMiles = shortTrips * assumptions.shortHaulOneWayMiles * 2;
    const longMiles = longTrips * assumptions.longHaulOneWayMiles * 2;
    const miles = shortMiles + longMiles;
    const carbon = shortMiles * shortHaulKgPerPassengerMile + longMiles * longHaulKgPerPassengerMile;
    const co2 = shortMiles * published.shortHaulKgCo2PerPassengerMile + longMiles * published.longHaulKgCo2PerPassengerMile;
    const gallons = co2 / published.jetKgCo2PerGallon;
    const energy = gallons * jetKwhPerGallon;
    return {
      id: "flights",
      habitIds: ["flightsPerYear"],
      category: "travel",
      title: "Flights",
      carbon,
      water: 0,
      energy,
      waterKind: "none",
      energyKind: "fuel",
      factorIds: ["short-haul", "long-haul", "flight-energy"],
      steps: [
        `${plainNumber(shortTrips, 0)} short-haul round trips × ${plainNumber(assumptions.shortHaulOneWayMiles * 2, 0)} passenger-miles = ${plainNumber(shortMiles, 0)} passenger-miles.`,
        `${plainNumber(longTrips, 0)} long-haul round trips × ${plainNumber(assumptions.longHaulOneWayMiles * 2, 0)} passenger-miles = ${plainNumber(longMiles, 0)} passenger-miles.`,
        "The older single round-trip total is not added on top of these counts.",
        `${plainNumber(miles, 0)} passenger-miles across both bands = ${plainNumber(carbon, 0)} kg CO2e.`,
        `Fuel from the CO2 portion: ${plainNumber(co2, 0)} kg CO2 ÷ ${published.jetKgCo2PerGallon} kg per gallon = ${plainNumber(gallons, 0)} gallons.`,
        `${plainNumber(gallons, 0)} gallons × ${plainNumber(jetKwhPerGallon, 1)} kWh per gallon = ${plainNumber(energy, 0)} kWh of jet fuel.`,
        "Contrails are not in this number. Water is not included.",
      ],
    };
  }
  const trips = resolvedNumber(answers.flightsPerYear, assumptions.typicalFlightsPerYear);
  const miles = trips * assumptions.domesticRoundTripMiles;
  const carbon = miles * flightKgPerPassengerMile;
  const gallons =
    (miles * published.flightKgCo2PerPassengerMile) / published.jetKgCo2PerGallon;
  const energy = gallons * jetKwhPerGallon;
  return {
    id: "flights",
    habitIds: ["flightsPerYear"],
    category: "travel",
    title: "Flights",
    carbon,
    water: 0,
    energy,
    waterKind: "none",
    energyKind: "fuel",
    factorIds: ["flight-carbon", "flight-distance", "flight-energy"],
    steps: [
      answers.flightsPerYear === null
        ? `Flights were left blank, so this uses the typical ${plainNumber(assumptions.typicalFlightsPerYear, 0)} round trips × ${plainNumber(assumptions.domesticRoundTripMiles, 0)} passenger-miles = ${plainNumber(miles, 0)} passenger-miles.`
        : `${plainNumber(trips, 0)} round trips × ${plainNumber(assumptions.domesticRoundTripMiles, 0)} passenger-miles = ${plainNumber(miles, 0)} passenger-miles.`,
      `That distance is the app's typical US domestic round trip: 1,000 miles each way. Short-haul and long-haul counts, once saved, replace this total instead of adding to it.`,
      `${plainNumber(miles, 0)} passenger-miles × ${plainNumber(flightKgPerPassengerMile, 3)} kg CO2e per passenger-mile = ${plainNumber(carbon, 0)} kg CO2e.`,
      `Fuel from the CO2 portion: ${plainNumber(miles * published.flightKgCo2PerPassengerMile, 0)} kg CO2 ÷ ${published.jetKgCo2PerGallon} kg per gallon = ${plainNumber(gallons, 0)} gallons.`,
      `${plainNumber(gallons, 0)} gallons × ${plainNumber(jetKwhPerGallon, 1)} kWh per gallon = ${plainNumber(energy, 0)} kWh of jet fuel.`,
      "Contrails are not in this number. Water is not included.",
    ],
  };
}

function unpricedCarNote(answers: Answers): string {
  const choice = answers.lifestyleDetails?.carChoice;
  if (choice === "diesel" || choice === "plugin" || choice === "other") {
    return "This car type is saved with your habits. The model has no separate diesel, plug-in hybrid, or other factor, so these miles keep the car factor already in your estimate.";
  }
  return "";
}

function heatingLine(answers: Answers): ImpactLine {
  const size = categorizeHome(answers.homeType);
  const envelope = resolvedInsulation(answers.insulationFactor);
  const load = assumptions.heatingLoadKwh[size] * envelope;
  const heatNeed = scaledHeat(load, answers.winterTempF);
  const source = resolvedHeat(answers.heatSource);
  const site = source === "heatPump" ? heatNeed / assumptions.heatPumpCop : heatNeed;
  const carbon = source === "gas" ? heatNeed * gasKgPerKwh : site * gridKgPerKwh;
  const sourceLabel =
    source === "gas" ? "Gas furnace" : source === "resistance" ? "Electric resistance" : "Heat pump";
  const carbonStep =
    source === "gas"
      ? `${plainNumber(heatNeed, 0)} kWh of gas × ${plainNumber(gasKgPerKwh, 3)} kg CO2e per kWh = ${plainNumber(carbon, 0)} kg CO2e.`
      : `${plainNumber(site, 0)} kWh of electricity × ${plainNumber(gridKgPerKwh, 3)} kg CO2e per kWh = ${plainNumber(carbon, 0)} kg CO2e.`;
  const factorIds = ["heating-load", "insulation-saving", "thermostat", "gas-carbon", "grid-carbon", "heat-pump"];
  if (answers.heatSource === "unknown") factorIds.unshift("unknown-heat");
  return {
    id: "heating",
    habitIds: ["homeType", "winterTempF"],
    category: "home",
    title: "Heating the home",
    carbon,
    water: 0,
    energy: site,
    waterKind: "none",
    energyKind: "site",
    factorIds,
    steps: [
      answers.heatSource === "unknown"
        ? "I don't know, so this uses a gas furnace. That is the default here, and natural gas is the most common main heating fuel in US homes."
        : `${sourceLabel} is the system doing most of the winter work.`,
      `${homeAssumptionStep(answers.homeType, size, assumptions.heatingLoadKwh[size])}`,
      envelope < 1
        ? `Air sealing and insulation: ${plainNumber(assumptions.heatingLoadKwh[size], 0)} kWh × ${plainNumber(envelope, 2)} = ${plainNumber(load, 0)} kWh after a ${plainNumber(assumptions.insulationHeatingShare * 100, 0)}% heating cut.`
        : "No extra insulation step is applied to that load yet.",
      thermostatStep(load, answers.winterTempF, heatNeed),
      source === "heatPump"
        ? `${sourceLabel}, assumed COP ${assumptions.heatPumpCop}: ${plainNumber(heatNeed, 0)} ÷ ${assumptions.heatPumpCop} = ${plainNumber(site, 0)} kWh of electricity.`
        : `${sourceLabel} meets that need with ${plainNumber(site, 0)} kWh on site.`,
      carbonStep,
      "No water total. Tap water is not in this version, and these sources do not include water used to produce the fuel.",
    ],
  };
}

function showerLine(answers: Answers): ImpactLine {
  const details = answers.homeDetails;
  const minutes = resolvedNumber(details?.showerMinutes ?? answers.showerMinutes, assumptions.typicalShowerMinutes);
  const perYear = assumptions.showersPerDay * assumptions.daysPerYear;
  const gallons = minutes * assumptions.showerGallonsPerMinute * perYear;
  const energy = gallons * waterHeatKwhPerGallon;
  const source = resolvedHeat(answers.heatSource);
  const carbon = source === "gas" ? energy * gasKgPerKwh : energy * gridKgPerKwh;
  const sourceLabel = source === "gas" ? "gas" : "electricity";
  const factor = source === "gas" ? gasKgPerKwh : gridKgPerKwh;
  const frequency = `${plainNumber(assumptions.showersPerDay, 2)} showers a day × ${assumptions.daysPerYear} days`;
  return {
    id: "showers",
    habitIds: [],
    category: "home",
    title: "Hot showers",
    carbon,
    water: 0,
    energy,
    waterKind: "none",
    energyKind: "site",
    factorIds: ["shower-hot-water", source === "gas" ? "gas-carbon" : "grid-carbon"],
    steps: [
      `EPA WaterSense figures: ${plainNumber(minutes, 0)} minutes × ${plainNumber(assumptions.showerGallonsPerMinute, 1)} gallons per minute × ${frequency} = ${plainNumber(gallons, 0)} gallons of hot water a year. The survey asks for length, so how often stays at this 0.67-a-day assumption.`,
      minutes < assumptions.typicalShowerMinutes
        ? `That is ${plainNumber(assumptions.typicalShowerMinutes - minutes, 0)} minutes shorter than the typical ${plainNumber(assumptions.typicalShowerMinutes, 0)}-minute shower.`
        : `The typical shower in this model is ${plainNumber(assumptions.typicalShowerMinutes, 0)} minutes. A shorter-shower change cuts two minutes.`,
      `${plainNumber(gallons, 0)} gallons × ${plainNumber(assumptions.waterLbPerGallon, 2)} lb × ${plainNumber(assumptions.waterHeatRiseF, 0)}°F ÷ ${plainNumber(published.btuPerKwh, 0)} Btu/kWh = ${plainNumber(energy, 0)} kWh to heat the water.`,
      `${plainNumber(energy, 0)} kWh of ${sourceLabel} × ${plainNumber(factor, 3)} kg CO2e per kWh = ${plainNumber(carbon, 0)} kg CO2e.`,
      "Tap-water volume is not added to the water total. This is one person's showers, not the home's space heating, laundry, or dishwasher.",
    ],
  };
}

function householdLines(answers: Answers): ImpactLine[] {
  if (!answers.homeDetails) return [];
  return [laundryLine(answers), dishwasherLine(answers)];
}

function laundryLine(answers: Answers): ImpactLine {
  const details = answers.homeDetails;
  const loadsPerWeek = resolvedNumber(
    details ? resolvedLaundryLoads(details) : null,
    assumptions.typicalLaundryLoadsPerWeek,
  );
  const loads = loadsPerWeek * assumptions.weeksPerYear;
  const hotShare = washHotShare(details?.washTemp ?? null);
  const gallons = loads * assumptions.washGallonsPerLoad * hotShare;
  const waterKwh = gallons * waterHeatKwhPerGallon;
  const machineKwh = loads * assumptions.washerKwhPerLoad;
  const dryShare = dryerFraction(details?.dryMethod ?? null, details?.dryerPercent ?? null);
  const dryerKwh = loads * dryShare * assumptions.dryerKwhPerLoad;
  const source = resolvedHeat(answers.heatSource);
  const waterCarbon = source === "gas" ? waterKwh * gasKgPerKwh : waterKwh * gridKgPerKwh;
  const electricCarbon = (machineKwh + dryerKwh) * gridKgPerKwh;
  const carbon = waterCarbon + electricCarbon;
  const energy = waterKwh + machineKwh + dryerKwh;
  const tempLabel = details?.washTemp ?? "warm";
  const dryLabel = details?.dryMethod ?? "mixed";
  return {
    id: "laundry",
    habitIds: [],
    category: "home",
    title: "Laundry",
    carbon,
    water: 0,
    energy,
    waterKind: "none",
    energyKind: "site",
    factorIds: ["laundry-energy", ...(source === "gas" ? ["gas-carbon", "grid-carbon"] : ["grid-carbon"])],
    steps: [
      details?.laundryFrequency
        ? `${laundryFrequencyLabel(details.laundryFrequency)} is ${plainNumber(loadsPerWeek, 2)} loads a week × ${assumptions.weeksPerYear} weeks = ${plainNumber(loads, 0)} loads a year.`
        : details?.laundryLoadsPerWeek === null || details?.laundryLoadsPerWeek === undefined
          ? `How often was left blank, so this uses ${plainNumber(assumptions.typicalLaundryLoadsPerWeek, 0)} loads a week × ${assumptions.weeksPerYear} weeks = ${plainNumber(loads, 0)} loads a year. A blank is not zero.`
          : `An earlier answer of ${plainNumber(loadsPerWeek, 1)} loads a week × ${assumptions.weeksPerYear} weeks = ${plainNumber(loads, 0)} loads a year.`,
      `${plainNumber(loads, 0)} loads × ${plainNumber(assumptions.washerKwhPerLoad, 1)} kWh to run the washer = ${plainNumber(machineKwh, 0)} kWh of electricity.`,
      `${tempLabel} water heats ${plainNumber(hotShare * 100, 0)}% of ${plainNumber(assumptions.washGallonsPerLoad, 0)} gallons a load: ${plainNumber(gallons, 0)} gallons, ${plainNumber(waterKwh, 0)} kWh.`,
      `${dryLabel} drying uses a tumble dryer for ${plainNumber(dryShare * 100, 0)}% of loads × ${plainNumber(assumptions.dryerKwhPerLoad, 0)} kWh = ${plainNumber(dryerKwh, 0)} kWh of electricity.`,
      `Washer and dryer electricity: ${plainNumber(machineKwh + dryerKwh, 0)} kWh × ${plainNumber(gridKgPerKwh, 3)} kg CO2e per kWh = ${plainNumber(electricCarbon, 0)} kg CO2e.`,
      `Hot water uses the home's ${source === "gas" ? "gas" : "electric"} heat: ${plainNumber(waterKwh, 0)} kWh × ${plainNumber(source === "gas" ? gasKgPerKwh : gridKgPerKwh, 3)} = ${plainNumber(waterCarbon, 0)} kg CO2e.`,
      "These loads are the ones you wash. They are not divided again, and they are not added to space heating.",
    ],
  };
}

function dishwasherLine(answers: Answers): ImpactLine {
  const perWeek = resolvedNumber(
    answers.homeDetails ? resolvedDishwasherCycles(answers.homeDetails) : null,
    assumptions.typicalDishwasherPerWeek,
  );
  const cycles = perWeek * assumptions.weeksPerYear;
  const energy = cycles * assumptions.dishwasherKwhPerCycle;
  const carbon = energy * gridKgPerKwh;
  return {
    id: "dishwasher",
    habitIds: [],
    category: "home",
    title: "Dishwasher",
    carbon,
    water: 0,
    energy,
    waterKind: "none",
    energyKind: "site",
    factorIds: ["dishwasher-energy", "grid-carbon"],
    steps: [
      answers.homeDetails?.dishwasherFrequency
        ? `${dishwasherFrequencyLabel(answers.homeDetails.dishwasherFrequency)} is ${plainNumber(perWeek, 2)} cycles a week × ${assumptions.weeksPerYear} weeks = ${plainNumber(cycles, 0)} cycles a year.`
        : answers.homeDetails?.dishwasherPerWeek === null || answers.homeDetails?.dishwasherPerWeek === undefined
          ? `How often was left blank, so this uses ${plainNumber(assumptions.typicalDishwasherPerWeek, 0)} cycles a week × ${assumptions.weeksPerYear} weeks = ${plainNumber(cycles, 0)} cycles a year. A blank is not zero.`
          : `An earlier answer of ${plainNumber(perWeek, 1)} cycles a week × ${assumptions.weeksPerYear} weeks = ${plainNumber(cycles, 0)} cycles a year.`,
      `${plainNumber(cycles, 0)} × ${plainNumber(assumptions.dishwasherKwhPerCycle, 1)} kWh of electricity, including water the machine heats = ${plainNumber(energy, 0)} kWh.`,
      `${plainNumber(energy, 0)} kWh × ${plainNumber(gridKgPerKwh, 3)} kg CO2e per kWh = ${plainNumber(carbon, 0)} kg CO2e.`,
      "This electricity is not added to space heating or to the laundry line.",
    ],
  };
}

function clothesLine(answers: Answers): ImpactLine {
  const perSeason = resolvedNumber(answers.clothesPerSeason, assumptions.typicalClothesPerSeason);
  const items = perSeason * assumptions.seasonsPerYear;
  const secondhand = resolvedShare(answers.secondhandShare);
  const newItems = items * (1 - secondhand);
  const carbon = newItems * garmentKgCo2e;
  const water = newItems * garmentLiters;
  const energy = carbon / dieselKgPerKwh;
  return {
    id: "clothes",
    habitIds: ["clothesPerSeason"],
    category: "stuff",
    title: "New clothes",
    carbon,
    water,
    energy,
    waterKind: "virtual",
    energyKind: "derived",
    factorIds: ["garment-carbon", "garment-mass", "garment-water", "garment-energy", "diesel-energy", "secondhand-clothes"],
    steps: [
      answers.clothesPerSeason === null
        ? `New clothes were left blank, so this uses the typical ${plainNumber(assumptions.typicalClothesPerSeason, 0)} items a season × ${assumptions.seasonsPerYear} seasons = ${plainNumber(items, 0)} items a year.`
        : `${plainNumber(perSeason, 0)} new items a season × ${assumptions.seasonsPerYear} seasons = ${plainNumber(items, 0)} items a year.`,
      `Each item is assumed to weigh ${plainNumber(assumptions.garmentKg, 1)} kg, half cotton and half polyester fiber.`,
      secondhand > 0
        ? `${plainNumber(secondhand * 100, 0)}% of those items are treated as secondhand, so ${plainNumber(newItems, 1)} new items still carry fiber.`
        : "All of those items are counted as new fiber.",
      `${plainNumber(newItems, 1)} × ${plainNumber(garmentKgCo2e, 1)} kg CO2e of fiber = ${plainNumber(carbon, 0)} kg CO2e.`,
      `${plainNumber(newItems, 1)} × ${plainNumber(garmentLiters, 0)} L of fiber water = ${plainNumber(water, 0)} L of virtual water.`,
      `Energy is not published beside that fiber carbon. ${plainNumber(carbon, 0)} kg CO2e ÷ ${plainNumber(dieselKgPerKwh, 3)} kg CO2 per kWh of diesel ≈ ${plainNumber(energy, 0)} kWh. That translation is rough.`,
      clothesSourceNote(answers),
    ].filter((step): step is string => step !== ""),
  };
}

function clothesSourceNote(answers: Answers): string {
  const sources = answers.lifestyleDetails?.clothesSources ?? [];
  const used = sources.some((item) => item === "secondhand" || item === "swap");
  const boughtNew = sources.some((item) => item === "fast-fashion" || item === "other-retail");
  if (used && boughtNew) {
    return "You selected both new and secondhand sources. This estimate does not guess that mix, so it keeps the secondhand share already saved.";
  }
  if (answers.lifestyleDetails?.clothesRepair) {
    return "How often you repair clothes is saved with your habits. It does not add a second cut on top of buying fewer new items.";
  }
  return "";
}

function ordersLine(answers: Answers): ImpactLine {
  const perMonth = resolvedNumber(answers.ordersPerMonth, assumptions.typicalOrdersPerMonth);
  const orders = perMonth * assumptions.monthsPerYear;
  const carbon = orders * published.parcelKgCo2e;
  const energy = carbon / dieselKgPerKwh;
  return {
    id: "orders",
    habitIds: ["ordersPerMonth"],
    category: "stuff",
    title: "Online orders",
    carbon,
    water: 0,
    energy,
    waterKind: "none",
    energyKind: "derived",
    factorIds: ["parcel-carbon", "diesel-energy"],
    steps: [
      answers.ordersPerMonth === null
        ? `Orders were left blank, so this uses the typical ${plainNumber(assumptions.typicalOrdersPerMonth, 0)} orders a month × ${assumptions.monthsPerYear} months = ${plainNumber(orders, 0)} orders a year.`
        : `${plainNumber(perMonth, 0)} orders a month × ${assumptions.monthsPerYear} months = ${plainNumber(orders, 0)} orders a year.`,
      `${plainNumber(orders, 0)} × ${plainNumber(published.parcelKgCo2e, 3)} kg CO2e to deliver a parcel = ${plainNumber(carbon, 0)} kg CO2e.`,
      "The thing inside the box is not included. Packaging water is not included.",
      `Energy is translated from that carbon: ${plainNumber(carbon, 0)} kg ÷ ${plainNumber(dieselKgPerKwh, 3)} kg CO2 per kWh ≈ ${plainNumber(energy, 0)} kWh. Delivery is not pure diesel, so this is a rough reading.`,
    ],
  };
}

function resolvedHeat(source: HeatSource): Exclude<HeatSource, "unknown"> {
  return source === "unknown" || !source ? "gas" : source;
}

function resolvedInsulation(value: number | undefined): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return 1;
  return Math.min(1, Math.max(0, value));
}

function resolvedShare(value: number | undefined): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

function scaledHeat(load: number, tempF: number | null): number {
  const winterF = resolvedNumber(tempF, assumptions.typicalWinterF);
  const delta = winterF - assumptions.typicalWinterF;
  return (load * (100 + delta * assumptions.percentPerDegree)) / 100;
}

function thermostatStep(load: number, tempF: number | null, heatNeed: number): string {
  const winterF = resolvedNumber(tempF, assumptions.typicalWinterF);
  const delta = winterF - assumptions.typicalWinterF;
  if (tempF === null) {
    return `Winter temperature was left blank, so this uses the typical ${plainNumber(assumptions.typicalWinterF, 0)}°F setpoint: no change to that load.`;
  }
  if (Math.abs(delta) < 0.05) {
    return `Typical winter setpoint (${plainNumber(assumptions.typicalWinterF, 0)}°F): no change to that load.`;
  }
  const direction = delta > 0 ? "higher" : "lower";
  const signed = delta > 0 ? "+" : "−";
  return `${plainNumber(winterF, 0)}°F is about ${plainNumber(Math.abs(delta), 1)}°F ${delta > 0 ? "above" : "below"} ${plainNumber(assumptions.typicalWinterF, 0)}°F: ${plainNumber(load, 0)} kWh × (1 ${signed} ${plainNumber(Math.abs(delta), 1)} × ${assumptions.percentPerDegree}%) = ${plainNumber(heatNeed, 0)} kWh of heat (${direction}).`;
}

function homeAssumptionStep(text: string, size: HomeSize, load: number): string {
  const assumed = homeLabel(size);
  const trimmed = text.trim();
  const mappedCustom =
    trimmed !== "" &&
    trimmed.toLowerCase() !== "other" &&
    trimmed.toLowerCase() !== assumed.toLowerCase();
  if (mappedCustom) {
    return `"${trimmed}" is treated as a ${assumed.toLowerCase()}, the closest size this model has a heating load for: ${plainNumber(load, 0)} kWh a year.`;
  }
  return `${assumed} assumed heating need: ${plainNumber(load, 0)} kWh a year.`;
}

export function categorizeHome(text: string): HomeSize {
  return classifyHome(text);
}

const dietFactors: Record<
  DietCategory,
  { kgCo2e: number; liters: number; mj: number | null }
> = {
  plant: {
    kgCo2e: published.plantKgCo2ePerKg,
    liters: published.plantLitersPerKg,
    mj: null,
  },
  chickenPork: {
    kgCo2e: chickenPorkKgCo2ePerKg,
    liters: chickenPorkLitersPerKg,
    mj: chickenPorkMjPerKg,
  },
  fish: {
    kgCo2e: published.fishKgCo2ePerKg,
    liters: published.fishLitersPerKg,
    mj: null,
  },
  beef: {
    kgCo2e: published.beefKgCo2ePerKg,
    liters: published.beefLitersPerKg,
    mj: published.beefMjPerKg,
  },
};
