-- When is demand highest?
SELECT hour_of_day, COUNT(*) AS attempts,
       SUM(transaction_status='FAILED') AS failures
FROM payments GROUP BY hour_of_day
ORDER BY attempts DESC LIMIT 1;

-- Which network records the highest failure rate?
SELECT network_type, COUNT(*) AS attempts,
       ROUND(100.0 * AVG(transaction_status='FAILED'), 3) AS failure_pct
FROM payments GROUP BY network_type
ORDER BY failure_pct DESC;

-- How many flagged payments succeeded?
SELECT transaction_status, COUNT(*) AS flagged
FROM payments WHERE fraud_flag = 1
GROUP BY transaction_status;

-- Which sender banks handle the most transactions?
WITH volumes AS (
    SELECT sender_bank, COUNT(*) AS attempts
    FROM payments GROUP BY sender_bank
)
SELECT DENSE_RANK() OVER (ORDER BY attempts DESC) AS position,
       sender_bank, attempts FROM volumes ORDER BY position;

-- How does successful payment value vary by type?
SELECT "transaction type", SUM("amount (INR)") AS successful_inr,
       ROUND(AVG("amount (INR)"), 2) AS mean_inr
FROM payments WHERE transaction_status = 'SUCCESS'
GROUP BY "transaction type" ORDER BY successful_inr DESC;
