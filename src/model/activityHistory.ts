import type { CheckInSnapshot } from "./checkin";

const monthId = /^\d{4}-\d{2}$/;

/** Snapshots from the chosen month and earlier. Later lifestyle updates stay out. */
export function snapshotsThrough(checkIns: CheckInSnapshot[], throughMonth: string): CheckInSnapshot[] {
  if (!monthId.test(throughMonth)) return [];
  return checkIns.filter((item) => monthId.test(item.month) && item.month <= throughMonth);
}

/** Months the person actually recorded, newest first. No invented months. */
export function recapMonths(checkIns: CheckInSnapshot[], baselineMonth: string | null): string[] {
  const months = new Set<string>();
  for (const item of checkIns) {
    if (monthId.test(item.month)) months.add(item.month);
  }
  if (baselineMonth && monthId.test(baselineMonth)) months.add(baselineMonth);
  return [...months].sort((a, b) => (a < b ? 1 : a > b ? -1 : 0));
}

export function joinedLabel(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
}
