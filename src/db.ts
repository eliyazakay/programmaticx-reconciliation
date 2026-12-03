import Database from "better-sqlite3";
import fs from "node:fs";
import type { CleanRow } from "./clean";

function runSqlFile(db: Database.Database, path: string) {
  db.exec(fs.readFileSync(path, "utf-8"));
}

export function buildDb(ours: CleanRow[], partners: CleanRow[]) {
  const db = new Database("reconcile.db");

  // 1. טבלאות ריקות
  runSqlFile(db, "sql/schema.sql");

  // 2. הכנסת השורות
  const insertOurs = db.prepare(
    "INSERT INTO server_revenue (date, partner, bundle, revenue) VALUES (@date, @partner, @bundle, @revenue)"
  );
  const insertPartner = db.prepare(
    "INSERT INTO partner_revenue (date, partner, bundle, revenue) VALUES (@date, @partner, @bundle, @revenue)"
  );
  for (const row of ours) insertOurs.run(row);
  for (const row of partners) insertPartner.run(row);

  // 3. הטבלה הווירטואלית של הפערים
  runSqlFile(db, "sql/daily_gaps.sql");

  return db;
}

export function getAlerts(db: Database.Database) {
  const sql = fs.readFileSync("sql/alerts.sql", "utf-8");
  return db.prepare(sql).all();
}