-- Counts are additive. Recalculate rates after filtering to avoid averaging percentages.
SELECT substr(timestamp, 1, 7) AS month, "transaction type" AS kind,
       network_type AS network, count(*) AS attempts,
       sum(transaction_status = 'FAILED') AS failures,
       sum(fraud_flag) AS flags,
       sum(CASE WHEN transaction_status='SUCCESS' THEN "amount (INR)" ELSE 0 END) AS successful_inr
FROM payments
GROUP BY month, kind, network
ORDER BY month, kind, network;
