import fs from "node:fs";
import { DateTime } from "luxon";

export async function fetchReport(day: string) {
  const url = `http://127.0.0.1:8000/report?date=${day}`;
  const response = await fetch(url);
  const text = await response.text();

  fs.mkdirSync("raw", { recursive: true });
  fs.writeFileSync(`raw/report_${day}.json`, text);

  return JSON.parse(text);
}

export async function fetchAll(days: string[]) {
  const allRows = [];
  for (const day of days) {
    const report = await fetchReport(day);
    allRows.push(...report.rows);
  }
  return allRows;
}

export function eachDate(start: string, end: string): string[] {
  const days: string[] = [];
  let current = DateTime.fromISO(start);
  const last = DateTime.fromISO(end);

  while (current <= last) {
    days.push(current.toISODate()!);
    current = current.plus({ days: 1 });
  }
  return days;
}