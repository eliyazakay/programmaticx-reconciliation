import { DateTime } from "luxon";
import { readServerCsv, cleanPartnerRow } from "./clean";
import { eachDate, fetchAll } from "./fetch";
import { buildDb, getAlerts } from "./db";

interface GapRow {
  partner: string;
  date: string;
  our_rev: number;
  partner_rev: number | null;
  gap: number | null;
  gap_pct: number | null;
  status: string;
}

// 1. קריאת הנתונים שלכם
const ours = readServerCsv("data/server_revenue.csv");

// 2. טווח התאריכים
const dates = ours.map(r => r.date).sort();
const firstDay = dates[0];
const lastDay = dates[dates.length - 1];
const fetchStart = DateTime.fromISO(firstDay).minus({ days: 1 }).toISODate()!;

// 3. משיכה מהשרת וניקוי
const rawRows = await fetchAll(eachDate(fetchStart, lastDay));
const partnerRows = rawRows.map(cleanPartnerRow);

// 4. מסד הנתונים וההתרעות
const db = buildDb(ours, partnerRows);

const alerts = getAlerts(db) as GapRow[];

console.log(`Alerts for ${lastDay} (threshold: 10%)`);
if (alerts.length === 0) {
  console.log("  No alerts");
}
for (const a of alerts) {
  if (a.status === "MISSING") {
    console.log(`  [MISSING] ${a.partner}: no revenue received from partner (our revenue: ${a.our_rev})`);
  } else {
    console.log(`  [GAP]     ${a.partner}: partner reported ${a.partner_rev} vs our ${a.our_rev} (${a.gap_pct}%)`);
  }
}