import { describe, expect, it } from "vitest";
import { starterAnswers } from "./habits";
import {
  applyRecommendations,
  attributedSavedKg,
  categorySavingsLabel,
  exploreRecommendations,
  potentialFootprint,
  eligibleRecommendations,
  personalizedRecommendations,
  suggestedChanges,
  recommendationById,
  recommendationNote,
  recommendationSavedKg,
  recommendations,
  sortRecommendations,
  stackedSavedKg,
} from "./recommendations";
import { shareOfTypicalYear, typicalUsLifestyleKg } from "../model/compare";
import { calculate } from "../model/calculate";
import { applyLifestyleChoice, blankLifestyle } from "../model/lifestyleDetails";

describe("recommendations", () => {
  it("gives every recommendation a modeled carbon estimate from a defined apply function", () => {
    for (const rec of recommendations) {
      const saved = recommendationSavedKg(starterAnswers, rec);
      expect(saved).toBeGreaterThanOrEqual(0);
      expect(Number.isFinite(saved)).toBe(true);
    }
  });

  it("lowers carbon when wasting less food", () => {
    const saved = recommendationSavedKg(starterAnswers, recommendationById("food-waste-less"));
    expect(saved).toBeGreaterThan(1);
  });

  it("personalizes a beef swap and does not invent savings when there is no beef to replace", () => {
    const withBeef = recommendationSavedKg(starterAnswers, recommendationById("food-one-beef"));
    const noBeef = {
      ...starterAnswers,
      dietShare: { plant: 50, chickenPork: 50, fish: 0, beef: 0 },
    };
    const withoutBeef = recommendationSavedKg(noBeef, recommendationById("food-one-beef"));
    expect(withBeef).toBeGreaterThan(1);
    expect(withoutBeef).toBe(0);
    expect(recommendationNote(noBeef, recommendationById("food-one-beef"))).toMatch(/beef or lamb/);
  });

  it("keeps an unselected category at the original survey and stacks overlapping diet cuts once", () => {
    const original = calculate(starterAnswers);
    const untouched = potentialFootprint(starterAnswers, []);
    expect(untouched.byCategory.food.carbon).toBeCloseTo(original.byCategory.food.carbon);
    expect(untouched.byCategory.travel.carbon).toBeCloseTo(original.byCategory.travel.carbon);

    const foodOnly = potentialFootprint(starterAnswers, ["food-plant-meal", "food-meatless-monday"]);
    expect(foodOnly.byCategory.food.carbon).toBeLessThan(original.byCategory.food.carbon);
    expect(foodOnly.byCategory.travel.carbon).toBeCloseTo(original.byCategory.travel.carbon);
    expect(foodOnly.byCategory.home.carbon).toBeCloseTo(original.byCategory.home.carbon);
    expect(foodOnly.byCategory.stuff.carbon).toBeCloseTo(original.byCategory.stuff.carbon);

    const meal = stackedSavedKg(starterAnswers, ["food-plant-meal"]);
    const monday = stackedSavedKg(starterAnswers, ["food-meatless-monday"]);
    const both = stackedSavedKg(starterAnswers, ["food-plant-meal", "food-meatless-monday"]);
    expect(both).toBeGreaterThan(Math.max(meal, monday));
    expect(both).toBeLessThan(meal + monday - 0.5);

    const removed = potentialFootprint(starterAnswers, ["food-plant-meal"]);
    expect(removed.byCategory.food.carbon).toBeGreaterThan(foodOnly.byCategory.food.carbon);
    expect(removed.byCategory.food.carbon).toBeLessThan(original.byCategory.food.carbon);
  });

  it("stacks selected recommendations onto the baseline", () => {
    const both = applyRecommendations(starterAnswers, ["food-waste-less", "travel-flights"]);
    const waste = applyRecommendations(starterAnswers, ["food-waste-less"]);
    const flights = applyRecommendations(starterAnswers, ["travel-flights"]);
    const base = calculate(starterAnswers).totals.carbon;
    const stacked = base - calculate(both).totals.carbon;
    const sum =
      base - calculate(waste).totals.carbon + (base - calculate(flights).totals.carbon);
    expect(stacked).toBeCloseTo(sum, 6);
  });

  it("treats Meatless Monday as a larger plant shift than one plant-based meal", () => {
    const oneMeal = recommendationSavedKg(starterAnswers, recommendationById("food-plant-meal"));
    const monday = recommendationSavedKg(starterAnswers, recommendationById("food-meatless-monday"));
    expect(oneMeal).toBeGreaterThan(1);
    expect(monday).toBeGreaterThan(oneMeal);
    expect(recommendationById("food-meatless-monday").depth).toBe("further");
    expect(recommendationById("food-plant-meal").depth).toBe("ease");
  });

  it("models showers, insulation, repair, and secondhand as real carbon changes", () => {
    const showers = recommendationSavedKg(starterAnswers, recommendationById("home-showers"));
    const insulation = recommendationSavedKg(starterAnswers, recommendationById("home-insulation"));
    const repair = recommendationSavedKg(starterAnswers, recommendationById("clothes-repair"));
    const secondhand = recommendationSavedKg(starterAnswers, recommendationById("clothes-secondhand"));
    expect(showers).toBeGreaterThan(0);
    expect(insulation).toBeGreaterThan(showers);
    expect(repair).toBeGreaterThan(0);
    expect(secondhand).toBeGreaterThan(repair);
  });

  it("uses a deeper thermostat cut for the bigger home change", () => {
    const slight = recommendationSavedKg(starterAnswers, recommendationById("home-thermostat"));
    const further = recommendationSavedKg(starterAnswers, recommendationById("home-thermostat-further"));
    expect(further).toBeGreaterThan(slight);
    expect(slight).toBeGreaterThan(0);
  });

  it("does not claim flight savings when the user already takes none", () => {
    const none = { ...starterAnswers, flightsPerYear: 0 };
    expect(recommendationSavedKg(none, recommendationById("travel-flights"))).toBe(0);
    expect(recommendationNote(none, recommendationById("travel-flights"))).toMatch(/no flights/);
  });

  it("ranks the top lifestyle actions by additional modeled savings for this user", () => {
    const top = personalizedRecommendations(starterAnswers, [], 3);
    expect(top).toHaveLength(3);
    expect(top.every((item) => item.saved >= 1)).toBe(true);
    expect(top.every((item) => item.rec.difficulty === "easy" || item.rec.difficulty === "moderate" || item.rec.difficulty === "hard")).toBe(true);
    const ids = top.map((item) => item.rec.id);
    const stacked = stackedSavedKg(starterAnswers, ids);
    const greedySum = top.reduce((sum, item) => sum + item.saved, 0);
    expect(stacked).toBeCloseTo(greedySum, 4);
    const isolatedSum = ids.reduce(
      (sum, id) => sum + recommendationSavedKg(starterAnswers, recommendationById(id)),
      0,
    );
    expect(stacked).toBeLessThanOrEqual(isolatedSum + 0.05);
    const withoutFirst = personalizedRecommendations(starterAnswers, [top[0].rec.id], 3);
    expect(withoutFirst.some((item) => item.rec.id === top[0].rec.id)).toBe(false);
  });

  it("does not recommend actions that do not apply to the user's survey", () => {
    const noBeef = {
      ...starterAnswers,
      dietShare: { plant: 50, chickenPork: 50, fish: 0, beef: 0 },
      milesPerWeek: 0,
      flightsPerYear: 0,
      clothesPerSeason: 0,
    };
    const ids = eligibleRecommendations(noBeef).map((rec) => rec.id);
    expect(ids).not.toContain("food-one-beef");
    expect(ids).not.toContain("food-occasional-beef");
    expect(ids).not.toContain("travel-flights");
    expect(ids).not.toContain("travel-transit");
    expect(ids).not.toContain("clothes-one-fewer");
    expect(personalizedRecommendations(noBeef).every((item) => item.saved >= 1)).toBe(true);
  });

  it("counts overlapping diet and clothing cuts once when several actions are selected", () => {
    const dietIds = ["food-mostly-plant", "food-meatless-monday", "food-occasional-beef"] as const;
    const dietStacked = stackedSavedKg(starterAnswers, dietIds);
    const dietIsolated = dietIds.reduce(
      (sum, id) => sum + recommendationSavedKg(starterAnswers, recommendationById(id)),
      0,
    );
    expect(dietStacked).toBeLessThan(dietIsolated - 1);
    const attributed = attributedSavedKg(starterAnswers, [...dietIds]);
    const attributedSum = dietIds.reduce((sum, id) => sum + (attributed[id] ?? 0), 0);
    expect(attributedSum).toBeCloseTo(dietStacked, 6);

    const clothesBoth = stackedSavedKg(starterAnswers, ["clothes-one-fewer", "clothes-repair"]);
    const clothesOne = stackedSavedKg(starterAnswers, ["clothes-one-fewer"]);
    expect(clothesBoth).toBeCloseTo(clothesOne, 6);

    const bothThermostats = stackedSavedKg(starterAnswers, ["home-thermostat", "home-thermostat-further"]);
    const further = stackedSavedKg(starterAnswers, ["home-thermostat-further"]);
    expect(bothThermostats).toBeCloseTo(further, 6);
  });

  it("sorts a category by biggest savings or easiest difficulty", () => {
    const travel = recommendations.filter((rec) => rec.category === "travel");
    const bySavings = sortRecommendations(starterAnswers, travel, "savings");
    const amounts = bySavings.map((rec) => recommendationSavedKg(starterAnswers, rec));
    expect(amounts).toEqual([...amounts].sort((left, right) => right - left));
    const byEase = sortRecommendations(starterAnswers, travel, "ease");
    const rank = { easy: 0, moderate: 1, hard: 2 };
    for (let index = 1; index < byEase.length; index += 1) {
      expect(rank[byEase[index].difficulty]).toBeGreaterThanOrEqual(rank[byEase[index - 1].difficulty]);
    }
  });

  it("expresses action savings as a percent of this model's typical U.S. year", () => {
    const typical = typicalUsLifestyleKg();
    const half = shareOfTypicalYear(typical / 2);
    expect(half.percent).toBe(50);
    expect(half.label).toMatch(/comparable average person/i);
    const saved = recommendationSavedKg(starterAnswers, recommendationById("food-waste-less"));
    expect(shareOfTypicalYear(saved).typicalKg).toBeCloseTo(typical, 6);
  });

  it("prices a vegetarian plate from the existing diet factors and does not stack it on top of smaller diet cuts", () => {
    const oneMeal = recommendationSavedKg(starterAnswers, recommendationById("food-plant-meal"));
    const vegetarian = recommendationSavedKg(starterAnswers, recommendationById("food-vegetarian"));
    expect(vegetarian).toBeGreaterThan(oneMeal);
    const plant = { ...starterAnswers, dietShare: { plant: 100, chickenPork: 0, fish: 0, beef: 0 } };
    expect(recommendationSavedKg(plant, recommendationById("food-vegetarian"))).toBe(0);
    const together = stackedSavedKg(starterAnswers, ["food-one-beef", "food-vegetarian"]);
    const isolated =
      recommendationSavedKg(starterAnswers, recommendationById("food-one-beef")) +
      recommendationSavedKg(starterAnswers, recommendationById("food-vegetarian"));
    expect(together).toBeLessThan(isolated - 1);
  });

  it("prices a heat pump only when heating is gas or electric resistance", () => {
    expect(recommendationSavedKg(starterAnswers, recommendationById("home-heat-pump"))).toBeGreaterThan(1);
    const unknown = { ...starterAnswers, heatSource: "unknown" as const };
    const already = { ...starterAnswers, heatSource: "heatPump" as const };
    expect(recommendationSavedKg(unknown, recommendationById("home-heat-pump"))).toBe(0);
    expect(recommendationSavedKg(already, recommendationById("home-heat-pump"))).toBe(0);
  });

  it("offers household actions from saved habits and does not stack a larger cut on its smaller version", () => {
    const longHaul = recommendationById("travel-long-flight");
    const noCar = { ...starterAnswers, milesPerWeek: 0, flightsPerYear: 0 };
    expect(recommendationSavedKg(noCar, longHaul)).toBe(0);
    expect(recommendationSavedKg(starterAnswers, longHaul)).toBeGreaterThan(1);
    const homeIds = exploreRecommendations(starterAnswers, [], "home").map((rec) => rec.id);
    expect(homeIds as string[]).not.toContain("home-smaller");
    expect(homeIds).not.toContain("home-cold-wash");
    expect(homeIds).not.toContain("home-warm-wash");
    expect(recommendations.filter((rec) => rec.quantified !== false).length).toBeGreaterThan(0);
    expect(recommendationById("food-compost").category).toBe("food");
    expect(recommendationById("food-compost").quantified).toBe(false);
    expect(recommendationSavedKg(starterAnswers, recommendationById("food-compost"))).toBe(0);
    expect(stackedSavedKg(starterAnswers, ["food-waste-less", "food-compost"])).toBeCloseTo(
      stackedSavedKg(starterAnswers, ["food-waste-less"]),
      6,
    );
    expect(potentialFootprint(starterAnswers, ["food-compost"]).byCategory.food.carbon).toBeCloseTo(
      calculate(starterAnswers).byCategory.food.carbon,
      6,
    );
    expect(categorySavingsLabel(starterAnswers, recommendationById("food-compost"))).toBe("");
    const split = applyLifestyleChoice(starterAnswers, {
      ...blankLifestyle(),
      flightsSplit: true,
      shortHaulFlights: 2,
      longHaulFlights: 1,
    });
    const oneShort = recommendationById("travel-short-flight").apply(split, split);
    expect(oneShort.lifestyleDetails?.shortHaulFlights).toBe(1);
    expect(oneShort.lifestyleDetails?.longHaulFlights).toBe(1);
    expect(oneShort.flightsPerYear).toBe(2);
    expect(calculate(oneShort).lines.find((line) => line.id === "flights")?.carbon).toBeLessThan(
      calculate(split).lines.find((line) => line.id === "flights")?.carbon ?? 0,
    );
    expect(suggestedChanges(starterAnswers, [], "food").some((rec) => rec.quantified === false)).toBe(false);
    const warm = {
      ...starterAnswers,
      homeDetails: {
        showerMinutes: 10,
        showersPerWeek: null,
        washTemp: "warm" as const,
        dryMethod: "tumble" as const,
        dryerPercent: null,
        laundryLoadsPerWeek: null,
        laundryFrequency: "few-days" as const,
        dishwasherPerWeek: null,
        dishwasherFrequency: "few" as const,
      },
    };
    const withDetails = exploreRecommendations(warm, [], "home").map((rec) => rec.id);
    expect(withDetails).toContain("home-cold-wash");
    expect(withDetails).not.toContain("home-warm-wash");
    expect(withDetails).toContain("home-air-dry");
    expect(withDetails).toContain("home-air-dry-all");
    expect(withDetails).toContain("home-fewer-loads");
    expect(withDetails).toContain("home-fewer-dishwasher");
    expect(recommendationSavedKg(warm, recommendationById("home-cold-wash"))).toBeGreaterThan(0);
    const hot = { ...warm, homeDetails: { ...warm.homeDetails, washTemp: "hot" as const } };
    expect(exploreRecommendations(hot, [], "home").map((rec) => rec.id)).toContain("home-warm-wash");
    const cold = { ...warm, homeDetails: { ...warm.homeDetails, washTemp: "cold" as const, dryMethod: "air" as const } };
    const already = exploreRecommendations(cold, [], "home").map((rec) => rec.id);
    expect(already).not.toContain("home-cold-wash");
    expect(already).not.toContain("home-air-dry");
    expect(already).not.toContain("home-air-dry-all");
    const shortShower = { ...starterAnswers, showerMinutes: 4 };
    const showerIds = exploreRecommendations(shortShower, [], "home").map((rec) => rec.id);
    expect(showerIds).toContain("home-showers");
    expect(showerIds).not.toContain("home-showers-5");
    const five = stackedSavedKg(starterAnswers, ["home-showers", "home-showers-5"]);
    expect(five).toBeCloseTo(stackedSavedKg(starterAnswers, ["home-showers-5"]), 4);
    const degrees = stackedSavedKg(starterAnswers, ["home-thermostat", "home-thermostat-further"]);
    expect(degrees).toBeCloseTo(stackedSavedKg(starterAnswers, ["home-thermostat-further"]), 4);
    const drying = stackedSavedKg(warm, ["home-air-dry", "home-air-dry-all"]);
    expect(drying).toBeCloseTo(stackedSavedKg(warm, ["home-air-dry-all"]), 4);
    const washing = stackedSavedKg(hot, ["home-warm-wash", "home-cold-wash"]);
    expect(washing).toBeCloseTo(stackedSavedKg(hot, ["home-cold-wash"]), 4);
    const clothes = stackedSavedKg(starterAnswers, ["clothes-fewer", "clothes-one-fewer", "clothes-repair"]);
    expect(clothes).toBeCloseTo(stackedSavedKg(starterAnswers, ["clothes-fewer"]), 4);
  });

  it("drops a selected card and brings it back when it is removed", () => {
    const before = exploreRecommendations(starterAnswers, [], "food").map((rec) => rec.id);
    expect(before).toContain("food-plant-meal");
    const selected = exploreRecommendations(starterAnswers, ["food-plant-meal"], "food").map((rec) => rec.id);
    expect(selected).not.toContain("food-plant-meal");
    expect(selected.length).toBeGreaterThan(0);
    expect(selected.every((id) => before.includes(id))).toBe(true);
    const restored = exploreRecommendations(starterAnswers, [], "food").map((rec) => rec.id);
    expect(restored).toContain("food-plant-meal");
  });

  it("hides a smaller action that conflicts with a selected one", () => {
    const ids = exploreRecommendations(starterAnswers, ["home-thermostat-further"], "home").map((rec) => rec.id);
    expect(ids).not.toContain("home-thermostat");
    expect(ids).not.toContain("home-thermostat-further");
    const repair = exploreRecommendations(starterAnswers, ["clothes-one-fewer"], "stuff").map((rec) => rec.id);
    expect(repair).not.toContain("clothes-repair");
    expect(repair).not.toContain("clothes-one-fewer");
  });

  it("offers flight recommendations from the original survey even when a later check-in has no flights", () => {
    const surveyed = { ...starterAnswers, milesPerWeek: 100, flightsPerYear: 100 };
    const footprint = calculate(surveyed);
    const driving = footprint.lines.find((line) => line.id === "driving");
    const flights = footprint.lines.find((line) => line.id === "flights");
    expect(driving && flights).toBeTruthy();
    expect(footprint.byCategory.travel.carbon).toBeCloseTo((driving?.carbon ?? 0) + (flights?.carbon ?? 0));
    expect(flights?.carbon ?? 0).toBeGreaterThan((driving?.carbon ?? 0) * 5);
    const offered = exploreRecommendations(surveyed, ["food-plant-meal"], "travel").map((rec) => rec.id);
    expect(offered).toEqual(
      expect.arrayContaining([
        "travel-flights",
        "travel-short-flight",
        "travel-long-flight",
        "travel-walk",
        "travel-transit",
      ]),
    );
    expect(offered).not.toContain("food-plant-meal");
    expect(offered.every((id) => categorySavingsLabel(surveyed, recommendationById(id)) !== "")).toBe(true);
  });

  it("labels a card as a share of the original category, not a typical U.S. year", () => {
    const food = categorySavingsLabel(starterAnswers, recommendationById("food-waste-less"));
    expect(food).toMatch(/^Save ~\d+(\.\d)?% of your food footprint$/);
    const saved = recommendationSavedKg(starterAnswers, recommendationById("food-waste-less"));
    const categoryKg = calculate(starterAnswers).byCategory.food.carbon;
    const percent = (saved / categoryKg) * 100;
    const rounded = percent >= 10 ? Math.round(percent) : Math.round(percent * 10) / 10;
    expect(food).toBe(`Save ~${rounded}% of your food footprint`);
    const grounded = { ...starterAnswers, milesPerWeek: 0, flightsPerYear: 0 };
    expect(categorySavingsLabel(grounded, recommendationById("travel-flights"))).toBe("");
    expect(categorySavingsLabel(starterAnswers, recommendationById("home-showers"))).toMatch(
      /^Save ~\d+(\.\d)?% of your home footprint$/,
    );
  });

  it("prices new travel actions from published factors without double-counting a flight", () => {
    const flyer = { ...starterAnswers, milesPerWeek: 100, flightsPerYear: 4 };
    const domestic = recommendationSavedKg(flyer, recommendationById("travel-flights"));
    const short = recommendationSavedKg(flyer, recommendationById("travel-short-flight"));
    const long = recommendationSavedKg(flyer, recommendationById("travel-long-flight"));
    const rail = recommendationSavedKg(flyer, recommendationById("travel-rail"));
    const bus = recommendationSavedKg(flyer, recommendationById("travel-transit-often"));
    const walk = recommendationSavedKg(flyer, recommendationById("travel-walk"));
    expect(short).toBeGreaterThan(1);
    expect(short).toBeLessThan(domestic);
    expect(long).toBeGreaterThan(domestic);
    expect(rail).toBeGreaterThan(1);
    expect(rail).toBeLessThan(short);
    expect(bus).toBeGreaterThan(1);
    expect(bus).toBeLessThan(walk);
    const both = stackedSavedKg(flyer, ["travel-short-flight", "travel-rail"]);
    expect(both).toBeCloseTo(short, 4);
    const grounded = { ...flyer, milesPerWeek: 0, flightsPerYear: 0 };
    const hidden = exploreRecommendations(grounded, [], "travel").map((rec) => rec.id);
    expect(hidden).not.toContain("travel-short-flight");
    expect(hidden).not.toContain("travel-walk");
  });

  it("suggests two quantified actions in a category and leaves the rest for browse", () => {
    for (const category of ["food", "travel", "home", "stuff"] as const) {
      const visible = exploreRecommendations(starterAnswers, [], category);
      const suggested = suggestedChanges(starterAnswers, [], category);
      expect(suggested).toHaveLength(2);
      const ids = suggested.map((rec) => rec.id);
      expect(new Set(ids).size).toBe(ids.length);
      expect(ids.every((id) => visible.some((rec) => rec.id === id))).toBe(true);
      expect(suggested.every((rec) => recommendationSavedKg(starterAnswers, rec) >= 1)).toBe(true);
      const rest = visible.filter((rec) => !ids.includes(rec.id));
      expect(rest.some((rec) => ids.includes(rec.id))).toBe(false);
    }
    const food = suggestedChanges(starterAnswers, [], "food");
    expect(food.length).toBeGreaterThan(0);
    const again = suggestedChanges(starterAnswers, [food[0].id], "food");
    expect(again.some((rec) => rec.id === food[0].id)).toBe(false);
  });
});
