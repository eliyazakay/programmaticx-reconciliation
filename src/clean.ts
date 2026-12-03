import { DateTime } from "luxon";
import fs from "node:fs";

const PARTNER_ALIASES: Record<string, string> = {
  "magnite inc.": "Magnite",
  "mgni": "Magnite",
};


export function normalizePartner(name: string): string {
  const key = name.trim().toLowerCase();
  return PARTNER_ALIASES[key] ?? name.trim();
}

const PARTNERS_IN_CENTS = new Set(["PubMatic"]);

export function normalizeRevenue(partner: string, revenue: number): number {
  if (PARTNERS_IN_CENTS.has(partner)) {
    return revenue / 100;
  }
  return revenue;
}

export function dateFromTimestamp(timestamp: string): string {
  return DateTime.fromISO(timestamp)
    .setZone("Asia/Jerusalem")
    .toISODate()!;
}

export interface RawPartnerRow {
  partner: string;
  bundle: string;
  revenue: number;
  timestamp: string;
}

export interface CleanRow {
  date: string;
  partner: string;
  bundle: string;
  revenue: number;
}

export function cleanPartnerRow(raw: RawPartnerRow): CleanRow {
  const partner = normalizePartner(raw.partner);
  return {
    date: dateFromTimestamp(raw.timestamp),
    partner: partner,
    bundle: raw.bundle.trim(),
    revenue: normalizeRevenue(partner, raw.revenue),
  };
}

export function readServerCsv(path: string): CleanRow[] {
  const text = fs.readFileSync(path, "utf-8");
  const lines = text.split(/\r?\n/).slice(1);
  const rows: CleanRow[] = [];

  for (const line of lines) {
    if (line.trim() === "") continue;
    const [date, partner, bundle, revenueText] = line.split(",");
    const revenue = Number.parseFloat(revenueText);
    if (Number.isNaN(revenue)) {
      throw new Error(`Bad revenue in line: ${line}`);
    }
    rows.push({ date: date.trim(), partner: partner.trim(), bundle: bundle.trim(), revenue });
  }
  return rows;
}