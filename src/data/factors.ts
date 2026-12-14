import type { Factor } from "../model/types";

/** Published inputs and the few assumptions required to turn them into a year. */
export const published = {
  beefKgCo2ePerKg: 99.48,
  poultryKgCo2ePerKg: 9.87,
  porkKgCo2ePerKg: 12.31,
  fishKgCo2ePerKg: 13.63,
  plantKgCo2ePerKg: 0.53,
  beefLitersPerKg: 15400,
  poultryLitersPerKg: 4300,
  porkLitersPerKg: 6000,
  fishLitersPerKg: 1974,
  plantLitersPerKg: 322,
  beefMjPerKg: 43,
  poultryMjPerKg: 22,
  porkMjPerKg: 31.5,
  vehicleKgCo2ePerMile: 0.393,
  /** EPA passenger-vehicle method: CO2 is 0.994 of CO2e, so methane and nitrous oxide can be added the same way as gasoline. */
  vehicleCo2ShareOfGhg: 0.994,
  /** Representative combined hybrid economy. EPA does not publish one hybrid-per-mile factor. */
  hybridMpg: 50,
  /** January 2024 EPA equivalency: miles driven by the average electric passenger vehicle. */
  electricVehicleKgCo2ePerMile: 0.108,
  /** DOE figure used in that EPA electric-vehicle note. */
  electricMilesPerKwh: 3.6,
  gasolineKgCo2PerGallon: 8.89,
  vehicleKgCo2ePerYear: 4290,
  urbanTreeKgCo2ePerYear: 60,
  vehicleMpg: 22.8,
  gasolineBtuPerGallon: 114000,
  btuPerKwh: 3412,
  egridLbCo2ePerMwh: 770.9,
  lbPerKg: 2.2046226218,
  gasKgCo2PerMmbtu: 53.06,
  gasCh4GramsPerMmbtu: 1,
  gasN2oGramsPerMmbtu: 0.1,
  gwpCh4: 28,
  gwpN2o: 265,
  btuPerMmbtu: 1_000_000,
  flightKgCo2PerPassengerMile: 0.129,
  flightCh4GramsPerPassengerMile: 0.0006,
  flightN2oGramsPerPassengerMile: 0.0041,
  shortHaulKgCo2PerPassengerMile: 0.207,
  shortHaulCh4GramsPerPassengerMile: 0.0064,
  shortHaulN2oGramsPerPassengerMile: 0.0066,
  longHaulKgCo2PerPassengerMile: 0.163,
  longHaulCh4GramsPerPassengerMile: 0.0006,
  longHaulN2oGramsPerPassengerMile: 0.0052,
  busKgCo2PerPassengerMile: 0.071,
  busCh4GramsPerPassengerMile: 0.005,
  busN2oGramsPerPassengerMile: 0.0021,
  railKgCo2PerPassengerMile: 0.113,
  railCh4GramsPerPassengerMile: 0.0092,
  railN2oGramsPerPassengerMile: 0.0026,
  jetKgCo2PerGallon: 9.75,
  jetBtuPerGallon: 135000,
  cottonKgCo2ePerKgFibre: 28,
  polyesterKgCo2ePerKgFibre: 21,
  cottonLitersPerKgFibre: 3100,
  polyesterLitersPerKgFibre: 80,
  dieselKgCo2PerGallon: 10.21,
  dieselBtuPerGallon: 137381,
  parcelKgCo2e: 1.075,
  usInventoryMtCo2e2022: 6343.2,
  usPopulation2022: 333_287_557,
} as const;

/** Gross EPA 2022 inventory divided by Census 2022 population. Wider than this app's lifestyle year. */
export const usPerCapitaKgCo2e =
  (published.usInventoryMtCo2e2022 * 1_000_000_000) / published.usPopulation2022;

export const assumptions = {
  meatPortionKg: 0.1,
  meatSharePoultry: 0.5,
  meatSharePork: 0.3,
  meatShareBeef: 0.2,
  weeksPerYear: 52,
  monthsPerYear: 12,
  seasonsPerYear: 4,
  domesticRoundTripMiles: 2000,
  /** One way, inside the EPA short-haul band of under 300 miles. */
  shortHaulOneWayMiles: 250,
  /** One way, the start of the EPA long-haul band. The survey does not record the route. */
  longHaulOneWayMiles: 2300,
  /** Miles a week moved onto a bus for the smaller transit action. */
  frequentTransitMilesPerWeek: 10,
  heatPumpCop: 2.8,
  thermostatDegrees: 3,
  percentPerDegree: 3,
  typicalDietMealsPerWeek: 21,
  typicalMilesPerWeek: 100,
  typicalFlightsPerYear: 2,
  typicalClothesPerSeason: 6,
  typicalOrdersPerMonth: 4,
  typicalWinterF: 66,
  minWinterF: 50,
  garmentKg: 0.4,
  daysPerYear: 365,
  typicalShowerMinutes: 8,
  shorterShowerMinutes: 6,
  showerGallonsPerMinute: 2.1,
  showersPerDay: 0.67,
  /** Personal loads, not the 300-load household test. Used only after household details are added and the field is left blank. */
  typicalLaundryLoadsPerWeek: 3,
  /** Loads a week for each laundry answer. A blank still uses the typical above. */
  laundryLoadsByFrequency: {
    daily: 7,
    "few-days": 2.5,
    weekly: 1,
    biweekly: 0.5,
    monthly: 0.25,
  },
  /** Cycles a week for each dishwasher answer. Never is zero. A blank still uses the typical below. */
  dishwasherCyclesByFrequency: {
    daily: 7,
    few: 3,
    weekly: 1,
    rarely: 0.25,
    never: 0,
  },
  /** ENERGY STAR's dishwasher test is 215 cycles a year, about 4 a week. Used only when the field is left blank. */
  typicalDishwasherPerWeek: 4,
  /** ENERGY STAR certified washers use about 14 gallons a load. This is a representative load, not one machine. */
  washGallonsPerLoad: 14,
  /** About 90 kWh a year across 300 loads. The motor, not the water heat. */
  washerKwhPerLoad: 0.3,
  /** A representative electric dryer cycle. Gas dryers are not in the survey. */
  dryerKwhPerLoad: 3,
  /** About 260 kWh a year across the 215-cycle test, including the machine's own water heat. */
  dishwasherKwhPerCycle: 1.2,
  waterLbPerGallon: 8.34,
  waterHeatRiseF: 70,
  insulationHeatingShare: 0.15,
  secondhandShare: 0.5,
  heatingLoadKwh: {
    apartment: 4500,
    small: 11000,
    larger: 18000,
  },
  wasteExtra: {
    rarely: 0.05,
    sometimes: 0.15,
    often: 0.3,
  },
} as const;

export const mixedMeatKgCo2ePerKg =
  assumptions.meatSharePoultry * published.poultryKgCo2ePerKg +
  assumptions.meatSharePork * published.porkKgCo2ePerKg +
  assumptions.meatShareBeef * published.beefKgCo2ePerKg;

export const mixedMeatLitersPerKg =
  assumptions.meatSharePoultry * published.poultryLitersPerKg +
  assumptions.meatSharePork * published.porkLitersPerKg +
  assumptions.meatShareBeef * published.beefLitersPerKg;

export const mixedMeatMjPerKg =
  assumptions.meatSharePoultry * published.poultryMjPerKg +
  assumptions.meatSharePork * published.porkMjPerKg +
  assumptions.meatShareBeef * published.beefMjPerKg;

export const chickenPorkKgCo2ePerKg =
  (published.poultryKgCo2ePerKg + published.porkKgCo2ePerKg) / 2;

export const chickenPorkLitersPerKg =
  (published.poultryLitersPerKg + published.porkLitersPerKg) / 2;

export const chickenPorkMjPerKg = (published.poultryMjPerKg + published.porkMjPerKg) / 2;

export const gridKgPerKwh =
  published.egridLbCo2ePerMwh / published.lbPerKg / 1000;

export const gasKgCo2ePerMmbtu =
  published.gasKgCo2PerMmbtu +
  (published.gasCh4GramsPerMmbtu / 1000) * published.gwpCh4 +
  (published.gasN2oGramsPerMmbtu / 1000) * published.gwpN2o;

export const gasKgPerKwh =
  (gasKgCo2ePerMmbtu * published.btuPerKwh) / published.btuPerMmbtu;

function passengerKg(co2PerMile: number, ch4Grams: number, n2oGrams: number): number {
  return co2PerMile + (ch4Grams / 1000) * published.gwpCh4 + (n2oGrams / 1000) * published.gwpN2o;
}

export const flightKgPerPassengerMile = passengerKg(
  published.flightKgCo2PerPassengerMile,
  published.flightCh4GramsPerPassengerMile,
  published.flightN2oGramsPerPassengerMile,
);

export const shortHaulKgPerPassengerMile = passengerKg(
  published.shortHaulKgCo2PerPassengerMile,
  published.shortHaulCh4GramsPerPassengerMile,
  published.shortHaulN2oGramsPerPassengerMile,
);

export const longHaulKgPerPassengerMile = passengerKg(
  published.longHaulKgCo2PerPassengerMile,
  published.longHaulCh4GramsPerPassengerMile,
  published.longHaulN2oGramsPerPassengerMile,
);

export const busKgPerPassengerMile = passengerKg(
  published.busKgCo2PerPassengerMile,
  published.busCh4GramsPerPassengerMile,
  published.busN2oGramsPerPassengerMile,
);

export const railKgPerPassengerMile = passengerKg(
  published.railKgCo2PerPassengerMile,
  published.railCh4GramsPerPassengerMile,
  published.railN2oGramsPerPassengerMile,
);

/** Average of the EPA bus and intercity rail passenger-mile factors. The survey no longer asks which one. */
export const publicTransitKgPerPassengerMile = (busKgPerPassengerMile + railKgPerPassengerMile) / 2;

export const gasolineKwhPerGallon =
  published.gasolineBtuPerGallon / published.btuPerKwh;

export const vehicleKwhPerMile = gasolineKwhPerGallon / published.vehicleMpg;

export const hybridKgCo2ePerMile =
  published.gasolineKgCo2PerGallon / published.hybridMpg / published.vehicleCo2ShareOfGhg;

export const hybridKwhPerMile = gasolineKwhPerGallon / published.hybridMpg;

export const electricKwhPerMile = 1 / published.electricMilesPerKwh;

export const jetKwhPerGallon = published.jetBtuPerGallon / published.btuPerKwh;

export const dieselKwhPerGallon =
  published.dieselBtuPerGallon / published.btuPerKwh;

export const dieselKgPerKwh =
  published.dieselKgCo2PerGallon / dieselKwhPerGallon;

export const garmentKgCo2e =
  assumptions.garmentKg *
  ((published.cottonKgCo2ePerKgFibre + published.polyesterKgCo2ePerKgFibre) / 2);

export const garmentLiters =
  assumptions.garmentKg *
  ((published.cottonLitersPerKgFibre + published.polyesterLitersPerKgFibre) / 2);

/** kWh to raise one gallon of water by the assumed hot-water rise. */
export const waterHeatKwhPerGallon =
  (assumptions.waterLbPerGallon * assumptions.waterHeatRiseF) / published.btuPerKwh;

export const mjToKwh = 1 / 3.6;

const epaEquivalencies =
  "https://www.epa.gov/energy/greenhouse-gas-equivalencies-calculator-calculations-and-references";
const epaHub = "https://www.epa.gov/climateleadership/ghg-emission-factors-hub";
const egrid = "https://www.epa.gov/egrid/summary-data";
const poore = "https://ourworldindata.org/grapher/ghg-per-kg-poore";
const water =
  "https://www.waterfootprint.org/resources/Mekonnen-Hoekstra-2012-WaterFootprintFarmAnimalProducts_1.pdf";
const cropWater =
  "https://waterfootprint.org/resources/Reports/Report47-WaterFootprintCrops-Vol1.pdf";
const fishWater = "https://doi.org/10.1016/j.scitotenv.2015.07.045";
const wrap =
  "https://www.wrap.ngo/sites/default/files/2021-01/WRAP-valuing-our-clothes-2012-07-11.pdf";
const usda = "https://www.usda.gov/foodlossandwaste";
const oliverWyman =
  "https://www.oliverwyman.com/our-expertise/insights/2023/may/delivery-decarbonization-pathway.html";
const deVries =
  "https://iffs.earth/articles/comparing-environmental-impacts-for-livestock-products-a-review-of-life-cycle-assessments/";

export const factors: Record<string, Factor> = {
  "beef-carbon": {
    id: "beef-carbon",
    name: "Beef herd greenhouse gases",
    valueLabel: "99.48 kg CO2e per kg of beef",
    source: "Poore and Nemecek, Science, global mean via Our World in Data",
    year: "2018",
    url: poore,
    region: "Global average",
    includes:
      "Farm, land-use change, processing, transport, and packaging in the study's global mean for beef from beef herds.",
    excludes:
      "Lamb is lower, about 40 kg CO2e per kg. Meals that are mostly lamb are overstated here. Sides, drinks, and cooking at home are not included.",
  },
  "poultry-carbon": {
    id: "poultry-carbon",
    name: "Poultry greenhouse gases",
    valueLabel: "9.87 kg CO2e per kg of poultry",
    source: "Poore and Nemecek, Science, global mean via Our World in Data",
    year: "2018",
    url: poore,
    region: "Global average",
    includes: "The same supply-chain boundary as the beef figure, for poultry meat.",
    excludes:
      "Pork is a little higher, about 12 kg CO2e per kg. Sides, drinks, and cooking at home are not included.",
  },
  "beef-water": {
    id: "beef-water",
    name: "Beef virtual water",
    valueLabel: "15,400 liters per kg of beef",
    source: "Mekonnen and Hoekstra, Water Footprint Network",
    year: "2012",
    url: water,
    region: "Global average",
    includes:
      "Green, blue, and grey water for beef cattle. Most of it is rain on feed crops, not water from a tap.",
    excludes: "It is not the water you pour while cooking.",
  },
  "poultry-water": {
    id: "poultry-water",
    name: "Chicken virtual water",
    valueLabel: "4,300 liters per kg of chicken",
    source: "Mekonnen and Hoekstra, Water Footprint Network",
    year: "2012",
    url: water,
    region: "Global average",
    includes: "Green, blue, and grey water for chicken meat.",
    excludes: "Cooking water is not included. Pork is higher than chicken.",
  },
  "beef-energy": {
    id: "beef-energy",
    name: "Beef farm energy",
    valueLabel: "43 MJ per kg, the midpoint of 34–52 MJ",
    source: "de Vries and de Boer, review of livestock life-cycle studies",
    year: "2010",
    url: deVries,
    region: "Range across published studies",
    includes: "On-farm energy reported for beef in that review, converted here from megajoules to kilowatt-hours.",
    excludes:
      "It is not the full supply chain, and it is not electricity at your stove. The midpoint is a summary of a range.",
  },
  "poultry-energy": {
    id: "poultry-energy",
    name: "Chicken farm energy",
    valueLabel: "22 MJ per kg, the midpoint of 15–29 MJ",
    source: "de Vries and de Boer, review of livestock life-cycle studies",
    year: "2010",
    url: deVries,
    region: "Range across published studies",
    includes: "On-farm energy reported for chicken, converted from megajoules to kilowatt-hours.",
    excludes: "Not the full supply chain, and not your kitchen.",
  },
  "pork-carbon": {
    id: "pork-carbon",
    name: "Pork greenhouse gases",
    valueLabel: "12.31 kg CO2e per kg of pig meat",
    source: "Poore and Nemecek, Science, global mean via Our World in Data",
    year: "2018",
    url: poore,
    region: "Global average",
    includes: "The same supply-chain boundary as the beef figure, for pig meat.",
    excludes: "Sides, drinks, and cooking at home are not included.",
  },
  "pork-water": {
    id: "pork-water",
    name: "Pork virtual water",
    valueLabel: "6,000 liters per kg of pig meat",
    source: "Mekonnen and Hoekstra, Water Footprint Network",
    year: "2012",
    url: water,
    region: "Global average",
    includes: "Green, blue, and grey water for pig meat.",
    excludes: "Cooking water is not included.",
  },
  "pork-energy": {
    id: "pork-energy",
    name: "Pork farm energy",
    valueLabel: "31.5 MJ per kg, the midpoint of 18–45 MJ",
    source: "de Vries and de Boer, review of livestock life-cycle studies",
    year: "2010",
    url: deVries,
    region: "Range across published studies",
    includes: "On-farm energy reported for pork in that review, converted here from megajoules to kilowatt-hours.",
    excludes: "Not the full supply chain, and not your kitchen.",
  },
  "plant-carbon": {
    id: "plant-carbon",
    name: "Vegetables and plant-based foods",
    valueLabel: "0.53 kg CO2e per kg of other vegetables",
    source: "Poore and Nemecek, Science, global mean via Our World in Data",
    year: "2018",
    url: poore,
    region: "Global average",
    includes:
      "The study's global mean for other vegetables. This stands in for vegetables and plant-based foods on the plate.",
    excludes:
      "Tofu is higher, about 3.16 kg CO2e per kg. A tofu-heavy week is understated. Fruit, grains, dairy, and cooking at home are not modeled separately.",
  },
  "plant-water": {
    id: "plant-water",
    name: "Vegetable virtual water",
    valueLabel: "322 liters per kg of vegetables",
    source: "Mekonnen and Hoekstra, The green, blue and grey water footprint of crops",
    year: "2011",
    url: cropWater,
    region: "Global average",
    includes: "Green, blue, and grey water for vegetables as a crop group.",
    excludes: "It is not the water you pour while cooking.",
  },
  "fish-carbon": {
    id: "fish-carbon",
    name: "Farmed fish greenhouse gases",
    valueLabel: "13.63 kg CO2e per kg of farmed fish",
    source: "Poore and Nemecek, Science, global mean via Our World in Data",
    year: "2018",
    url: poore,
    region: "Global average",
    includes: "The study's global mean for farmed fish, with the same supply-chain boundary as the meat figures.",
    excludes:
      "Wild-caught fish can be lower. Farmed prawns are higher, about 27 kg CO2e per kg. A prawn-heavy week is understated.",
  },
  "fish-water": {
    id: "fish-water",
    name: "Farmed fish virtual water",
    valueLabel: "1,974 liters per kg of farmed fish",
    source: "Pahlow, van Oel, Mekonnen and Hoekstra, Science of the Total Environment",
    year: "2015",
    url: fishWater,
    region: "Global average for fed aquaculture",
    includes: "The water footprint of feed crops for farmed fish, as reported for marine animal products.",
    excludes: "Wild-caught fish are not in this number. Cooking water is not included.",
  },
  "diet-mix": {
    id: "diet-mix",
    name: "Diet as four shares of the plate",
    valueLabel: "21 meals a week, 100 g each, split by the percentages you entered",
    source: "Carbon Compass method, using Poore and Nemecek greenhouse gases for each food group",
    year: "2026",
    url: poore,
    region: "Your mix, with global average factors",
    includes:
      "The four percentages always stand in for 100% of the modeled diet. Each share is 21 meals a week × 100 g × 52 weeks × that percentage, then multiplied by that food's published factor. Vegetables use other vegetables (0.53 kg CO2e/kg). Chicken/pork is the average of poultry (9.87) and pig meat (12.31). Fish uses farmed fish (13.63). Beef uses beef from beef herds (99.48).",
    excludes:
      "Drinks, dairy as its own group, cooking at home, and restaurant meals as a separate system are not included. The 21 meals and 100 g portion are an assumption so a week can use per-kilogram factors.",
  },
  "mixed-meat": {
    id: "mixed-meat",
    name: "A meal with meat, type unknown",
    valueLabel: "Half poultry, 30% pork, 20% beef or lamb",
    source: "Poore and Nemecek greenhouse gases, Mekonnen and Hoekstra water, de Vries and de Boer energy",
    year: "2018",
    url: poore,
    region: "Global averages, mixed with a US-style share of meats",
    includes:
      "Each meal is 100 g of meat. The mix stands in for a meal that contains meat without saying which kind. Poultry is about half, pork about 30%, and beef or lamb about 20%.",
    excludes:
      "A steak is higher than this mix. A chicken meal is lower. Sides, drinks, and cooking at home are not included.",
  },
  "portion": {
    id: "portion",
    name: "Food on the plate",
    valueLabel: "100 grams of food per meal",
    source: "Carbon Compass assumption, so a meal can use a per-kilogram factor",
    year: "2026",
    url: poore,
    region: "Assumption",
    includes: "A fixed portion so weekly meals become kilograms, then split by the diet percentages.",
    excludes: "A large steak is more than this. A salad plate can be more volume and less mass.",
  },
  "food-waste": {
    id: "food-waste",
    name: "Food thrown out at home",
    valueLabel: "Rarely 5%, sometimes 15%, often 30% extra food produced",
    source: "USDA food loss and waste scale, mapped onto three household answers",
    year: "2026",
    url: usda,
    region: "United States, simplified",
    includes:
      "USDA discusses roughly 30–40% of the US food supply lost or wasted. The three answers are a household scale inspired by that range.",
    excludes:
      "Only the diet modeled above is scaled. The percentages are not a measurement of your kitchen.",
  },
  "vehicle-carbon": {
    id: "vehicle-carbon",
    name: "Gasoline car or light truck",
    valueLabel: "0.393 kg CO2e per mile",
    source: "US EPA Greenhouse Gas Equivalencies Calculator",
    year: "2024",
    url: epaEquivalencies,
    region: "United States average",
    includes:
      "Fuel burned by an average gasoline car and light truck, at 22.8 miles per gallon, including methane and nitrous oxide.",
    excludes: "Building the car, the road, and most of the work of refining the fuel.",
  },
  "hybrid-carbon": {
    id: "hybrid-carbon",
    name: "Hybrid car",
    valueLabel: "About 0.179 kg CO2e per mile",
    source: "US EPA gasoline method, at a representative 50 mpg hybrid",
    year: "2024",
    url: epaEquivalencies,
    region: "United States, representative hybrid",
    includes:
      "The same gasoline CO2e method as the 0.393 kg car, using 50 miles per gallon. That is near a 2024 compact hybrid on fueleconomy.gov, not a measured fleet average.",
    excludes: "A plug-in hybrid, building the car, and the road. EPA does not publish one hybrid-per-mile factor.",
  },
  "electric-vehicle-carbon": {
    id: "electric-vehicle-carbon",
    name: "Electric car",
    valueLabel: "0.108 kg CO2e per mile",
    source: "US EPA Greenhouse Gas Equivalencies Calculator, average electric passenger vehicle",
    year: "2024",
    url: "https://www.epa.gov/energy/greenhouse-gas-equivalencies-calculator-revision-history",
    region: "United States average grid",
    includes:
      "1.08 × 10⁻⁴ metric tons CO2e per mile, from EPA's January 2024 electric-vehicle equivalency. Charging uses the national grid in that note, about 3.6 miles per kWh.",
    excludes: "Building the car and a cleaner or dirtier local grid. This is not added on top of home electricity.",
  },
  "driving-equivalent": {
    id: "driving-equivalent",
    name: "A carbon saving as miles of driving avoided",
    valueLabel: "kg CO2e saved ÷ 0.393 kg CO2e per mile",
    source: "US EPA Greenhouse Gas Equivalencies Calculator, gasoline car and light truck factor",
    year: "2024",
    url: epaEquivalencies,
    region: "United States average",
    includes:
      "The same 0.393 kg CO2e per mile used for driving in this app, so a carbon reduction can be pictured as an equivalent distance not driven in a typical gasoline passenger vehicle. Used when the saving is smaller than one urban tree.",
    excludes:
      "This is an emissions equivalence, not a claim that you skipped that drive. Building the car, the road, and electric vehicles are not in this translation.",
  },
  "vehicle-year": {
    id: "vehicle-year",
    name: "A typical gasoline car over one year",
    valueLabel: "4.29 metric tons CO2e per gasoline passenger vehicle per year (4,290 kg)",
    source: "US EPA Greenhouse Gas Equivalencies Calculator, gasoline-powered passenger vehicles per year",
    year: "2024",
    url: epaEquivalencies,
    region: "United States average",
    includes:
      "10,917 miles a year at 22.8 miles per gallon, with methane and nitrous oxide included so the total is CO2e. Used only to picture a year of carbon as a number of cars.",
    excludes:
      "Electric vehicles, building the car, and the road. This is a comparison for the year you entered, not extra cars added to the model.",
  },
  "gasoline-equivalent": {
    id: "gasoline-equivalent",
    name: "A year of carbon as gallons of gasoline",
    valueLabel: "8.89 kg CO2 per gallon of gasoline (8.89 × 10⁻³ metric tons)",
    source: "US EPA Greenhouse Gas Equivalencies Calculator, gallons of gasoline consumed",
    year: "2024",
    url: epaEquivalencies,
    region: "United States factor",
    includes:
      "Carbon dioxide from burning one gallon of motor gasoline. Your year of CO2e is divided by this factor so it can be pictured as gallons burned.",
    excludes:
      "This is an emissions equivalence, not a claim that you burned that gasoline. Methane, nitrous oxide, making the fuel, and electric vehicles are not in this gallon factor.",
  },
  "urban-tree": {
    id: "urban-tree",
    name: "Carbon an urban tree takes up in a year",
    valueLabel: "0.060 metric tons CO2 per urban tree per year (60 kg)",
    source: "US EPA Greenhouse Gas Equivalencies Calculator, urban tree seedlings grown for 10 years",
    year: "2024",
    url: epaEquivalencies,
    region: "United States urban average",
    includes:
      "A probability-weighted average for a medium-growth coniferous or deciduous tree planted in an urban setting, expressed as an annual rate over ten years of growth.",
    excludes:
      "A wild forest, a specific species, or a carbon offset you can buy. This is a comparison so a reduction can be pictured as trees, not extra trees planted in the model.",
  },
  "vehicle-energy": {
    id: "vehicle-energy",
    name: "Energy in a gallon of gasoline",
    valueLabel: "114,000 Btu per gallon, at 22.8 miles per gallon",
    source: "US EPA gasoline gallon equivalent, with the equivalencies calculator's fuel economy",
    year: "2024",
    url: epaEquivalencies,
    region: "United States average",
    includes: "Chemical energy in the gasoline burned each mile.",
    excludes: "This is not electricity, and it is not the energy used to manufacture the car.",
  },
  "flight-carbon": {
    id: "flight-carbon",
    name: "Medium-haul flight",
    valueLabel: "0.129 kg CO2 per passenger-mile, plus a little methane and nitrous oxide",
    source: "US EPA GHG Emission Factors Hub, medium haul (300 to 2,300 miles)",
    year: "2024",
    url: epaHub,
    region: "United States factors",
    includes:
      "Aircraft fuel greenhouse gases per passenger-mile. Methane and nitrous oxide use IPCC AR5 factors (28 and 265) so they can sit in the CO2e total.",
    excludes:
      "Extra warming from contrails and high-altitude effects. Those can be large and are not in this EPA table.",
  },
  "flight-distance": {
    id: "flight-distance",
    name: "A domestic round trip",
    valueLabel: "1,000 miles each way, 2,000 passenger-miles",
    source: "Carbon Compass definition of a typical US domestic round trip",
    year: "2026",
    url: epaHub,
    region: "Assumption",
    includes: "One distance so a count of trips can use the per-mile factor. It falls in the EPA medium-haul band.",
    excludes: "A short hop is less. A coast-to-coast or overseas trip is more, and overseas trips are long haul.",
  },
  "short-haul": {
    id: "short-haul",
    name: "Short-haul flight",
    valueLabel: "0.207 kg CO2 per passenger-mile, plus methane and nitrous oxide",
    source: "US EPA GHG Emission Factors Hub, air travel short haul (under 300 miles)",
    year: "2024",
    url: epaHub,
    region: "United States factors",
    includes:
      "Aircraft fuel greenhouse gases per passenger-mile for a hop under 300 miles. One recommendation uses 250 miles each way, 500 passenger-miles, because the survey does not record the route.",
    excludes: "Contrails, and any trip of 300 miles or more. Those use the medium-haul or long-haul factor.",
  },
  "long-haul": {
    id: "long-haul",
    name: "Long-haul flight",
    valueLabel: "0.163 kg CO2 per passenger-mile, plus methane and nitrous oxide",
    source: "US EPA GHG Emission Factors Hub, air travel long haul (2,300 miles or more)",
    year: "2024",
    url: epaHub,
    region: "United States factors",
    includes:
      "Aircraft fuel greenhouse gases per passenger-mile. The recommendation uses 2,300 miles each way, the start of this band, because the survey does not record the route.",
    excludes: "Contrails, and a specific overseas itinerary. A longer route would be higher.",
  },
  "bus-travel": {
    id: "bus-travel",
    name: "Bus",
    valueLabel: "0.071 kg CO2 per passenger-mile, plus methane and nitrous oxide",
    source: "US EPA GHG Emission Factors Hub, business travel and commuting, bus",
    year: "2024",
    url: epaHub,
    region: "United States factors",
    includes: "Greenhouse gases per passenger-mile for bus travel. Transit recommendations subtract this from the gasoline-car mile they replace.",
    excludes: "A particular city bus, crowding, and the walk to the stop. Building the bus is not included.",
  },
  "rail-travel": {
    id: "rail-travel",
    name: "Intercity rail",
    valueLabel: "0.113 kg CO2 per passenger-mile, plus methane and nitrous oxide",
    source: "US EPA GHG Emission Factors Hub, intercity rail national average",
    year: "2024",
    url: epaHub,
    region: "United States average",
    includes:
      "The national-average intercity rail factor. Replacing a short flight uses the same 500 passenger-miles as the short-haul trip, then keeps the rail emissions.",
    excludes: "The Northeast Corridor, a subway ride, and routes where rail is not available. The survey cannot see those.",
  },
  "flight-energy": {
    id: "flight-energy",
    name: "Jet fuel energy",
    valueLabel: "9.75 kg CO2 per gallon of jet fuel, 135,000 Btu per gallon",
    source: "US EPA GHG Emission Factors Hub and the EIA heat content of jet fuel",
    year: "2024",
    url: epaHub,
    region: "United States factors",
    includes: "Gallons implied by the CO2 per passenger-mile, turned into kilowatt-hours of fuel.",
    excludes: "Contrails, and the energy used to build the plane.",
  },
  "grid-carbon": {
    id: "grid-carbon",
    name: "US electricity",
    valueLabel: "770.9 lb CO2e per megawatt-hour",
    source: "US EPA eGRID2023, US total output emission rate",
    year: "2023",
    url: egrid,
    region: "United States average",
    includes: "Carbon dioxide, methane, and nitrous oxide from electricity generated for the US grid, as CO2e.",
    excludes:
      "Your regional grid may be cleaner or dirtier. Rhode Island is not the US average. Making the power plant itself is outside eGRID's output rate.",
  },
  "gas-carbon": {
    id: "gas-carbon",
    name: "Natural gas burned at home",
    valueLabel: "53.06 kg CO2 per million Btu, plus 1.0 g methane and 0.10 g nitrous oxide",
    source: "US EPA GHG Emission Factors Hub, natural gas combustion",
    year: "2024",
    url: epaHub,
    region: "United States factors",
    includes:
      "Carbon dioxide from burning natural gas, with methane and nitrous oxide converted using IPCC AR5 factors (28 and 265).",
    excludes: "Leaks of unburned gas on the way to the house, which can matter and are not in this combustion factor.",
  },
  "heating-load": {
    id: "heating-load",
    name: "Heat a home of this size needs",
    valueLabel: "Apartment 4,500 kWh, small house 11,000 kWh, larger house 18,000 kWh per year",
    source: "Carbon Compass assumed loads, so home size has a scale",
    year: "2026",
    url: egrid,
    region: "Assumption for a US-style winter",
    includes: "A round annual heating need for three sizes, treated as energy that must be met.",
    excludes: "Your bill, climate, and furnace efficiency. These are not meter readings. A later insulation step can reduce this load.",
  },
  "thermostat": {
    id: "thermostat",
    name: "Degrees on the thermostat",
    valueLabel: "3% of heating energy per degree Fahrenheit, for a 3 degree shift",
    source: "A stated rule of thumb at the high end of the common 1–3% range",
    year: "2026",
    url: "https://www.energy.gov/energysaver/thermostats",
    region: "Rule of thumb",
    includes:
      "Warmer means about 3°F above a typical winter setpoint. Cooler means about 3°F below. Each degree changes heating energy by 3%.",
    excludes: "Setbacks only at night, heat pumps in mild weather, and homes that barely heat. The percentage is a rule of thumb, not a simulation.",
  },
  "unknown-heat": {
    id: "unknown-heat",
    name: "Heating when you don't know the system",
    valueLabel: "Counted as a gas furnace",
    source: "US Energy Information Administration, Residential Energy Consumption Survey",
    year: "2020",
    url: "https://www.eia.gov/consumption/residential/",
    region: "United States",
    includes:
      "Natural gas is the most common main heating fuel in US homes, so I don't know uses the same gas-furnace math as an explicit gas answer.",
    excludes: "It is not a blend of gas, electric resistance, and heat pumps. If your home is electric, this overstates the fuel burned on site.",
  },
  "heat-pump": {
    id: "heat-pump",
    name: "Heat pump efficiency",
    valueLabel: "2.8 units of heat per unit of electricity",
    source: "Carbon Compass assumed seasonal performance",
    year: "2026",
    url: "https://www.energy.gov/energysaver/heat-pump-systems",
    region: "Assumption",
    includes: "A single coefficient of performance so a heat pump can be compared with a furnace and with electric resistance.",
    excludes: "Cold-climate performance, backup heat, and the particular model. Real seasonal numbers vary.",
  },
  "garment-carbon": {
    id: "garment-carbon",
    name: "Fiber in a new garment",
    valueLabel: "Cotton 28 kg CO2e per kg of fiber, polyester 21 kg",
    source: "WRAP, Valuing Our Clothes, footprint per tonne of fiber",
    year: "2012",
    url: wrap,
    region: "United Kingdom fiber averages, used as a global stand-in",
    includes: "Fiber production only, averaged half cotton and half polyester.",
    excludes:
      "Spinning, dyeing, sewing, shipping, washing, and disposal. Those add more. A coat is heavier than a shirt.",
  },
  "garment-mass": {
    id: "garment-mass",
    name: "Weight of a typical new item",
    valueLabel: "400 grams, between a shirt and a pair of trousers",
    source: "Carbon Compass assumption",
    year: "2026",
    url: wrap,
    region: "Assumption",
    includes: "One weight so a count of new items can use the per-kilogram fiber factors.",
    excludes: "Shoes, coats, and jewelry. Four seasons are assumed, so a seasonal count becomes a year.",
  },
  "garment-water": {
    id: "garment-water",
    name: "Water in fiber",
    valueLabel: "Cotton 3,100 liters per kg, polyester 80 liters per kg",
    source: "WRAP, Valuing Our Clothes, water per tonne of fiber",
    year: "2012",
    url: wrap,
    region: "United Kingdom fiber averages",
    includes: "Mostly agricultural water for cotton. Polyester's figure is much smaller.",
    excludes: "Dyehouse water and washing at home.",
  },
  "garment-energy": {
    id: "garment-energy",
    name: "Fiber carbon, read as energy",
    valueLabel: "Fiber carbon divided by the diesel carbon intensity below",
    source: "Derived from the WRAP fiber carbon figure",
    year: "2012",
    url: wrap,
    region: "Translation, not a measured energy total",
    includes:
      "A rough kilowatt-hour reading of the fiber carbon, so clothing can sit beside home electricity. It uses the diesel factor as a fossil stand-in.",
    excludes: "WRAP did not publish this as kilowatt-hours. Treat it as the weakest kind of energy number.",
  },
  "parcel-carbon": {
    id: "parcel-carbon",
    name: "Getting a parcel to the door",
    valueLabel: "1.075 kg CO2e for a 1 kg parcel",
    source: "Oliver Wyman, delivery through a typical postal system",
    year: "2023",
    url: oliverWyman,
    region: "Average of the country postal systems in that study",
    includes: "Linehaul, buildings, and last-mile delivery for the parcel itself.",
    excludes:
      "The product inside the box. A US route can differ from the study average. Packaging water is not included.",
  },
  "shower-hot-water": {
    id: "shower-hot-water",
    name: "Hot water for a typical shower",
    valueLabel: "8 minutes, 2.1 gallons per minute, 0.67 showers a day",
    source: "US EPA WaterSense showerhead materials and supporting statement",
    year: "2017",
    url: "https://www.epa.gov/watersense/showerheads",
    region: "United States average",
    includes:
      "A typical person's shower length and how often they shower: 0.67 showers a day, at the 2.1 gpm average flow EPA uses in its consumer water-and-energy note. The survey asks for length only, so every estimate uses that frequency. Water is heated 70°F, 8.34 lb per gallon, using the same gas or electricity factor as the home's heat. Shorter showers in this app are 6 minutes.",
    excludes:
      "A household of several people, a different showerhead, or laundry and dishwasher water. Those are separate lines once household details are added. Tap-water volume is not added to the water total.",
  },
  "laundry-energy": {
    id: "laundry-energy",
    name: "Washing and drying a load",
    valueLabel: "14 gallons, 0.3 kWh to run the washer, 3 kWh for an electric dryer",
    source: "ENERGY STAR clothes washers and clothes dryers, with a stated temperature split",
    year: "2024",
    url: "https://www.energystar.gov/products/clothes_washers",
    region: "United States representative load",
    includes:
      "Washer electricity, hot water for the share that is warm or hot, and electric dryer energy for the share that uses a tumble dryer. Warm heats half the load. Hot heats all of it. Cold heats none. A mix left blank is half dryer and half air-dry. How often maps to loads a week: daily 7, every few days 2.5, weekly 1, every two weeks 0.5, monthly or less 0.25. An older numeric answer is kept when no frequency was saved. A blank is 3 loads a week, not zero.",
    excludes:
      "The home's space heating. A gas dryer, the exact machine, and loads someone else runs. Air-dried loads have no dryer energy. This is not added on top of the heating line.",
  },
  "dishwasher-energy": {
    id: "dishwasher-energy",
    name: "One dishwasher cycle",
    valueLabel: "1.2 kWh of electricity per cycle",
    source: "ENERGY STAR dishwashers, near the 215-cycle annual test",
    year: "2024",
    url: "https://www.energystar.gov/products/dishwashers",
    region: "United States representative cycle",
    includes:
      "Electricity for the cycle, including water the machine heats itself. How often maps to cycles a week: daily 7, a few times a week 3, weekly 1, rarely 0.25 (about once a month), never 0. An older numeric answer is kept when no frequency was saved.",
    excludes:
      "Hand-washing instead, the home's furnace, and a second water-heat line on top of this electricity. A blank is about 4 cycles a week, not zero.",
  },
  "insulation-saving": {
    id: "insulation-saving",
    name: "Air sealing and insulation",
    valueLabel: "15% of the home's heating energy",
    source: "ENERGY STAR / EPA, national average savings from air sealing and adding insulation",
    year: "2024",
    url: "https://www.energystar.gov/saveathome/seal_insulate/methodology",
    region: "United States national average",
    includes:
      "EPA's modeled 15% average reduction in heating and cooling from sealing leaks and adding insulation in attics, floors, and rim joists. This app applies that 15% only to the heating load already in the model.",
    excludes:
      "Cooling, a specific house, and a contractor's audit. Real savings vary by climate and how leaky the house was.",
  },
  "secondhand-clothes": {
    id: "secondhand-clothes",
    name: "Secondhand instead of new fiber",
    valueLabel: "Half of the year's new items counted as already-made clothes",
    source: "WRAP fiber factors already used for new garments; secondhand avoids growing that fiber again",
    year: "2012",
    url: wrap,
    region: "Assumption on top of the WRAP fiber figures",
    includes:
      "A defined bigger clothing shift: half of the items you still buy new are treated as secondhand, so their fiber carbon, water, and derived energy drop out.",
    excludes:
      "The trip to the shop, cleaning a used garment, and a claim that every other purchase is actually thrifted.",
  },
  "us-typical-year": {
    id: "us-typical-year",
    name: "A typical U.S. year in this model",
    valueLabel: "The same defaults this app uses when a question is left blank",
    source: "Carbon Compass typical U.S. lifestyle answers, using the same EPA and food factors as your year",
    year: "2026",
    url: epaEquivalencies,
    region: "United States-style defaults",
    includes:
      "A mixed diet, some food waste, 100 driving miles a week, two domestic round trips, a small house on gas heat, and typical clothing and orders. It is the same scope as your year, so the percent comparison is like-for-like.",
    excludes:
      "The EPA national inventory per person, which includes industry and power. This typical year is not a grade, and it is not a claim that everyone in the U.S. lives this way.",
  },
  "us-inventory-capita": {
    id: "us-inventory-capita",
    name: "U.S. greenhouse gases per person",
    valueLabel: "6,343.2 million metric tons CO2e in 2022 ÷ 333,287,557 people ≈ 19.0 t CO2e per person",
    source: "US EPA Inventory of U.S. Greenhouse Gas Emissions and Sinks: 1990–2022, and U.S. Census vintage 2022 population",
    year: "2022",
    url: "https://www.epa.gov/ghgemissions/inventory-us-greenhouse-gas-emissions-and-sinks-1990-2022",
    region: "United States",
    includes:
      "Gross national emissions of carbon dioxide, methane, nitrous oxide, and fluorinated gases, divided by the 2022 U.S. population.",
    excludes:
      "This is much wider than a household lifestyle year. It includes industry, freight, and power for the whole economy, so it is background context, not a score for the year this app models.",
  },
  "diesel-energy": {
    id: "diesel-energy",
    name: "Diesel as a fossil stand-in",
    valueLabel: "10.21 kg CO2 per gallon, about 137,381 Btu per gallon",
    source: "US EPA GHG Emission Factors Hub and EIA distillate heat content",
    year: "2024",
    url: epaHub,
    region: "United States factors",
    includes: "Used only to translate a carbon figure into rough kilowatt-hours when a source did not publish energy.",
    excludes: "It is not a claim that the parcel or the garment was made entirely from diesel.",
  },
};

export const factorList = Object.values(factors);
