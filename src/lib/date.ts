/** "2026-03-11" */
export function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** "2026年3月11日" */
export function formatDate(date: Date): string {
  return new Intl.DateTimeFormat("ja-JP", {
    dateStyle: "long",
    timeZone: "UTC",
  }).format(date);
}

/** "2026-03" */
export function toIsoYearMonth(date: Date): string {
  return date.toISOString().slice(0, 7);
}

/** "2026年3月" */
export function formatYearMonth(date: Date): string {
  return new Intl.DateTimeFormat("ja-JP", {
    month: "long",
    timeZone: "UTC",
    year: "numeric",
  }).format(date);
}
