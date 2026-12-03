DROP VIEW IF EXISTS daily_gaps;
CREATE VIEW daily_gaps AS
WITH our_tot AS (
  SELECT partner, SUM(revenue) AS revenue, date
  FROM server_revenue
  GROUP BY date, partner
),
partner_tot AS (
  SELECT partner, SUM(revenue) AS revenue, date
  FROM partner_revenue
  GROUP BY date, partner
)
SELECT our_tot.partner, our_tot.date, ROUND(our_tot.revenue, 2) AS our_rev, ROUND(partner_tot.revenue, 2) AS partner_rev,
ROUND((partner_tot.revenue - our_tot.revenue), 2) AS gap,
ROUND((partner_tot.revenue - our_tot.revenue) * 100.0 / our_tot.revenue, 2) AS gap_pct,
CASE
  WHEN partner_tot.revenue IS NULL THEN 'MISSING'
  WHEN ABS((partner_tot.revenue - our_tot.revenue) * 100.0 / our_tot.revenue) > 10 THEN 'GAP'
  ELSE 'OK'
END AS status
FROM our_tot
LEFT JOIN partner_tot
  ON partner_tot.date = our_tot.date
 AND partner_tot.partner = our_tot.partner;
