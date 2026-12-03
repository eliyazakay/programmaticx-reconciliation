SELECT * FROM daily_gaps
WHERE date = (SELECT MAX(date) FROM server_revenue)
  AND status <> 'OK';