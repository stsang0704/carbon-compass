import type { TransitType, TravelMode, TravelShare, VehicleType } from "../model/types";

export const travelModes: {
  id: TravelMode;
  label: string;
  color: string;
}[] = [
  { id: "walking", label: "Walking", color: "#6b8f71" },
  { id: "transit", label: "Public transportation", color: "#9575b8" },
  { id: "driving", label: "Driving", color: "#5c6b7a" },
  { id: "cycling", label: "Cycling", color: "#c4a15a" },
];

export const emptyTravelShare: TravelShare = {
  walking: 0,
  transit: 0,
  driving: 0,
  cycling: 0,
};

export const allDrivingShare: TravelShare = {
  walking: 0,
  transit: 0,
  driving: 100,
  cycling: 0,
};

export const vehicleOptions: { value: VehicleType; label: string; hint: string }[] = [
  { value: "gasoline", label: "Gasoline", hint: "A typical car or light truck." },
  { value: "hybrid", label: "Hybrid", hint: "A gasoline hybrid, about 50 mpg." },
  { value: "electric", label: "Electric", hint: "Charged from the average US grid." },
];

export const transitOptions: { value: TransitType; label: string; hint: string }[] = [
  { value: "bus", label: "Bus", hint: "City or intercity bus." },
  { value: "rail", label: "Train or subway", hint: "EPA's average passenger rail." },
  { value: "mixed", label: "A mix", hint: "Half bus and half rail." },
];

export function travelSum(share: TravelShare): number {
  return share.walking + share.transit + share.driving + share.cycling;
}

export function travelIsComplete(share: TravelShare): boolean {
  return Math.abs(travelSum(share) - 100) < 0.05;
}

export function travelRemainder(share: TravelShare): number {
  return 100 - travelSum(share);
}

export function isTravelShare(value: unknown): value is TravelShare {
  if (!value || typeof value !== "object") return false;
  const share = value as TravelShare;
  return (["walking", "transit", "driving", "cycling"] as const).every(
    (key) => typeof share[key] === "number" && Number.isFinite(share[key]) && share[key] >= 0,
  );
}

export function sanitizeTravelShare(value: unknown): TravelShare {
  if (!isTravelShare(value)) return { ...emptyTravelShare };
  return {
    walking: clampShare(value.walking),
    transit: clampShare(value.transit),
    driving: clampShare(value.driving),
    cycling: clampShare(value.cycling),
  };
}

/** An incomplete mix is scaled to 100% so the missing remainder is not dropped as zero miles. */
export function resolvedTravelShare(share: TravelShare): TravelShare {
  const clean = sanitizeTravelShare(share);
  const sum = travelSum(clean);
  if (sum <= 0) return { ...allDrivingShare };
  if (Math.abs(sum - 100) < 0.5) return clean;
  return {
    walking: (clean.walking / sum) * 100,
    transit: (clean.transit / sum) * 100,
    driving: (clean.driving / sum) * 100,
    cycling: (clean.cycling / sum) * 100,
  };
}

export function isVehicleType(value: unknown): value is VehicleType {
  return value === "gasoline" || value === "hybrid" || value === "electric";
}

export function isTransitType(value: unknown): value is TransitType {
  return value === "bus" || value === "rail" || value === "mixed";
}

export function moveDrivingShare(share: TravelShare | null, weeklyMiles: number, miles: number, to: TravelMode): TravelShare {
  const base = share ? resolvedTravelShare(share) : { ...allDrivingShare };
  if (weeklyMiles <= 0 || miles <= 0 || to === "driving") return base;
  const driveMiles = (weeklyMiles * base.driving) / 100;
  const moved = Math.min(driveMiles, miles);
  const next: TravelShare = { ...base };
  next.driving = ((driveMiles - moved) / weeklyMiles) * 100;
  next[to] = ((weeklyMiles * base[to]) / 100 + moved) / weeklyMiles * 100;
  return roundTravel(next);
}

function roundTravel(share: TravelShare): TravelShare {
  const rounded: TravelShare = {
    walking: Math.round(share.walking),
    transit: Math.round(share.transit),
    driving: Math.round(share.driving),
    cycling: Math.round(share.cycling),
  };
  rounded.driving += 100 - travelSum(rounded);
  if (rounded.driving < 0) {
    rounded.walking += rounded.driving;
    rounded.driving = 0;
  }
  return rounded;
}

function clampShare(value: number): number {
  if (!Number.isFinite(value) || value < 0) return 0;
  return value;
}
