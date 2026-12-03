# Partner Revenue Reconciliation

A small daily check that compares **our revenue** with **each partner's reported revenue**, per day and per partner, and raises an alert for "yesterday" (the most recent day in our data) when:

- a partner's revenue is **more than 10% away** from ours, or
- a partner sent **no revenue at all** for that day (reported as `MISSING`, never as zero).

Written in TypeScript, with SQLite for storage and SQL for the gap calculation.

```
Alerts for 2026-10-31 (threshold: 10%)
  [MISSING] OpenX: no revenue received from partner (our revenue: 579.86)
  [GAP]     Sovrn: partner reported 347.08 vs our 417.08 (-16.78%)
```

---

## How to run

**Requirements:** Node.js 20 or newer, and Python 3.10 or newer (only to run the provided mock API, unchanged).

```bash
npm install
```

**Terminal 1** – start the mock partner API:

```bash
python mock_api/server.py      # or python3 on macOS / Linux
```

**Terminal 2** – run the reconciliation:

```bash
npm start
```

This will:

1. Read our revenue from `data/server_revenue.csv`.
2. Call the partner API for every day in our data, plus the day before the first one (see "Dates" below), and save each response **unchanged** to `raw/report_<date>.json`.
3. Clean the partner rows.
4. Load both sides into `reconcile.db` (SQLite).
5. Run the SQL and print the alerts for yesterday.

Other commands:

```bash
npm test            # unit tests (Vitest)
npm run typecheck   # TypeScript type check
```

To look at the full gap table for every day:

```bash
python -m sqlite3 reconcile.db
sqlite> SELECT * FROM daily_gaps ORDER BY date, partner;
```

---

## Project structure

```
sql/
  schema.sql        tables for our revenue and partner revenue
  daily_gaps.sql    view: gap per day and partner, as amount and %, with a status
  alerts.sql        yesterday's rows whose status is not OK
src/
  fetch.ts          calls the API, saves raw responses, builds the date range
  clean.ts          reads the CSV and cleans partner rows
  db.ts             creates the database, loads rows, runs the SQL files
  main.ts           runs the whole flow and prints the alerts
tests/
  clean.test.ts     tests for the date and partner-name cleaning
```

The SQL lives in its own files so it can be read on its own, without digging through the TypeScript.

---

## Data issues I found, and what I decided

Before writing code, I looked at the API responses by hand in the browser and compared them with our CSV. The starter script reports four alerts for 31 October; two of them are false, caused by the issues below.

| Issue | What I saw | Decision |
|---|---|---|
| **Partner names** | Magnite appears as `Magnite`, `magnite inc.` and `MGNI`. Joining on the raw name made Magnite look missing. | Map known spellings to one name. The lookup is case-insensitive and ignores surrounding spaces. |
| **PubMatic in cents** | Every PubMatic value is a whole number about 100 times ours (for example `28457` vs `285.95`). | Divide by 100 using a **fixed list of partners that report in cents**, applied after the name is cleaned. This is an **assumption**: nothing in the brief says so, but the ratio is close to 100 on all 14 days, and after dividing, PubMatic's daily gap stays within about ±1.5%, like the other partners. I chose a fixed rule over guessing from the shape of the number (for example "whole and large"), because a guess can fail silently: a real whole-dollar amount would be divided by mistake, and a small cents amount would be missed. With a fixed rule, if PubMatic ever starts sending dollars, its gap jumps to about −99% and the check itself raises an alert. |
| **Which day a row belongs to** | The `date` in the API URL is not the revenue day. The real day is the `timestamp`, converted to Israel time. Most rows are stamped around 21:00–22:00 UTC, which is already the next day in Israel. | Take the day from the timestamp in `Asia/Jerusalem`, using Luxon, which handles the clock change on 25 October (UTC+3 before, UTC+2 after). |
| **The "empty" 24 October** | `GET /report?date=2026-10-24` returns no rows, and the 25 October response has 22 rows instead of 11. | Nothing is actually missing: the 24 October rows are in the 23 October response, and the 25 October response holds both the 25th and the 26th. Grouping by the timestamp's Israel date gives exactly 11 rows for every day. This is also why I fetch from the day **before** our first date. |
| **Missing partner is not zero** | OpenX sent nothing for 31 October. | `LEFT JOIN` from our side, so OpenX stays in the result with `NULL` partner revenue and status `MISSING`. Because SQL arithmetic with `NULL` gives `NULL`, its gap is empty rather than −100%. |

Other decisions:

- **Totals before the join.** Each side is summed per day and partner first, then joined. Joining the app-level rows directly would multiply rows (2 apps × 2 apps = 4 rows) and double the totals.
- **"Yesterday" comes from our data**, as `MAX(date)` of our revenue, and the alert query filters on our date. If every partner skipped the last day, taking the date from the partner side would silently check the wrong day.
- **Threshold is strictly more than 10%**, on the absolute gap, so it covers both directions.
- **Rounding is for display only.** Amounts and percentages are shown with two decimals, but the decision `ABS(gap %) > 10` uses the exact value, so a change in how numbers are shown can never change which alerts fire.
- **Integer division.** The percentage multiplies by `100.0` before dividing, so SQLite uses decimal division (with whole numbers, `-50 / 200` would be `0`).
- **Our data is the reference.** Our CSV decides which days and partners are expected; the partner data is what gets checked against it.

---

## How I made sure the numbers are correct

- **Checked the starter's alerts by hand.** For the two alerts that looked wrong on 31 October, I opened the raw API response and recalculated. Magnite: 324 + 203.01 = 527.01 against our 520.56, a gap of +1.24%, so not an alert. PubMatic: a units problem, about −1% after dividing by 100. The other two (OpenX missing, Sovrn −16.78%) are confirmed by my own pipeline's output.
- **Row counts.** Our CSV has 154 rows (14 days × 11). The partner side has 152 after cleaning; the difference is exactly OpenX's two apps on 31 October. I also predicted the counts for single days before running the code (23–25 October: 11 + 0 + 22 = 33) and compared.
- **The whole period, not only yesterday.** Across all 70 day-and-partner rows in `daily_gaps`, 68 are `OK`, and the largest gap among them is 1.78%. Only the two real problems on 31 October are flagged.
- **Forcing the missing case.** In a small practice database, I deleted one partner's row for the last day and confirmed that it shows as `MISSING` instead of disappearing from the report.
- **Unit tests** (`npm test`) for the cleaning:
  - a 21:52 UTC timestamp on 21 October belongs to 22 October in Israel (UTC+3);
  - a 21:30 UTC timestamp on 26 October stays on 26 October (UTC+2 after the clock change). I picked this time on purpose: with a fixed +3 hours it would become the 27th, so this test catches that mistake;
  - all Magnite spellings map to `Magnite`.
- **Checking that the tests can fail.** I temporarily switched the time zone in the code and confirmed that a date test failed, then switched it back.

---

## Known limitations and what I would do next

- **Unknown spellings.** A new spelling of a partner name would not match, and that partner would show as `MISSING`. That is loud, not silent, but the alert should also list any partner names it did not recognise.
- **API errors.** `fetch` does not check the HTTP status, and if the API is down the error is not friendly. I would check `response.ok`, retry a couple of times, and print a clear message.
- **Partners only on the partner side** (not in our CSV) are not reported, because the join starts from our data. A `FULL OUTER JOIN` or a separate check would catch them.
- **Zero revenue on our side** would make the percentage undefined (`NULL` in SQLite, an error in PostgreSQL). It does not happen in this data; I would report it as its own case.
- **Money as integer cents.** Revenue is stored as `REAL`. For real money I would store integer cents to avoid floating-point surprises such as `0.1 + 0.2 = 0.30000000000000004`.
- **Configuration.** The threshold, API URL, name map and cents list are in the code; I would move them to a config file.
- **More tests:** the cents rule, the CSV reader, and the SQL itself (load a few known rows and check the statuses).
- **PostgreSQL.** For production I would move to PostgreSQL; the SQL here is standard and should need few changes.
- `better-sqlite3` installs a prebuilt binary. On an unusual setup it may need to compile; Node's built-in `node:sqlite` would remove that dependency.

---

## Part 2 – one feature I would build: re-check missing partners later in the day

**What.** When a partner is `MISSING` in the morning run, don't stop there. Re-check that partner automatically a few times later in the day (for example every two hours until the evening). If its data arrives, run the comparison for that partner and post a follow-up: either "OpenX data arrived, gap 0.8%, resolved" or a real `GAP` alert. If it is still missing at the end of the day, escalate once.

**Why.** This data shows that partners deliver late: the 24 October rows arrived in a different response, and the 25 October response held two days. A missing partner in the morning is often just late, not a real problem. Re-checking cuts false alarms, makes sure the team hears when the problem is resolved, and keeps attention on the partners that are really missing.

**How, roughly.**

- Save each day's alerts in an `alerts` table: date, partner, type, first seen, last checked, status (`open` / `resolved` / `escalated`).
- A scheduled job (cron, or a scheduled task in the cloud) reads the open `MISSING` alerts, fetches only those partners and days, cleans the rows with the same functions, and re-runs `daily_gaps` for them.
- Send a message only when something changes (resolved, turned into a gap, or escalated), to Slack or email, so the channel stays quiet.

---

## Where I used AI, and how I checked it

I used Claude (Anthropic) throughout, as a tutor and reviewer:

- **SQL.** I refreshed SQL with short exercises on practice tables (filtering, grouping, `LEFT JOIN`, `CASE`, CTEs) and wrote the queries in `sql/` myself, with hints and corrections.
- **TypeScript.** I am new to TypeScript (my background is mainly Java). Claude explained the syntax and the library calls (`fetch`, `fs`, Luxon, `better-sqlite3`, Vitest) and gave me code skeletons with gaps, which I filled in and ran. The project setup files (`tsconfig.json`, `.gitignore`, npm scripts) were provided by Claude.
- **Finding the data issues.** Claude pointed me to where to look (names, number sizes, timestamps versus the URL date, which days return data); I found the issues by opening the API responses in the browser, and I made the decisions in the table above.
- **This README** was drafted by Claude from my code and my decisions, and I reviewed and edited it.

**How I checked the output:** every step was run and compared with a value I worked out by hand first (row counts, the Magnite and PubMatic recalculations, the Israel dates of specific timestamps). The AI also made mistakes along the way, for example a wrong expected result in one exercise and a test case that would not have caught the error it was meant to catch. I found these by running the code, which is why I relied on my own checks and on tests that I confirmed can fail.