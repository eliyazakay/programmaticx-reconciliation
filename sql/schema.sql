DROP TABLE IF EXISTS server_revenue;
DROP TABLE IF EXISTS partner_revenue;

CREATE TABLE server_revenue (
  date   TEXT NOT NULL,
  partner TEXT NOT NULL,
  bundle  TEXT NOT NULL,
  revenue REAL NOT NULL
);
CREATE TABLE partner_revenue (
  date    TEXT NOT NULL,
  partner TEXT NOT NULL,
  bundle  TEXT NOT NULL,
  revenue REAL NOT NULL
);