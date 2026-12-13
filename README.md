# PayPulse — UPI Payment Intelligence & Risk Analytics

**[Open the live PayPulse dashboard](https://kantamani67.github.io/PayPulse-UPI-Payment-Intelligence-Risk-Analytics/)**

**Where should a payments team investigate first?** In this synthetic sample, 4G accounts for 7,464 of 12,376 failures, largely because it carries about 60% of all attempts. The highest observed failure rate belongs to 3G, which carries only 5% of volume. The difference in rates is too small to justify blaming a network.

[Download the project](https://github.com/kantamani67/PayPulse-UPI-Payment-Intelligence-Risk-Analytics/archive/refs/heads/main.zip) · [Dashboard source](index.html) · [Network breakdown](reports/network_type.csv) · [Hourly demand](reports/hour_of_day.csv) · [SQL](analysis.sql) · [Python](build.py)

![Dashboard showing payment volume and failure rates across four networks](reports/dashboard.png)

## Explore five dashboards

| Dashboard | Question | CSV breakdown |
|---|---|---|
| Executive | How do volume and value differ by payment type? | Payment type |
| Transactions | When is demand highest? | Recorded hour |
| Fraud flags | Where do flagged attempts concentrate? | Device |
| Banks | Which banks handle the most attempts on each side? | Sender bank |
| Demographics | How do sender and receiver groups compare? | Sender state |

Combine month, payment type, network, device, sender state and sender bank. Filters persist across tabs. **Export CSV** saves the selected breakdown with its filters. The hero, insights and statistical tests describe the full sample.

**Try this example.** Select January, P2P, 4G, Android, Maharashtra and SBI. The intersection contains 175 attempts. Switch tabs or export any breakdown and verify that its counts sum to 175.

## Results

| Metric | Observed |
|---|---:|
| Unique attempts | 250,000 |
| Successful payments | 237,624 (95.05%) |
| Successful payment value | ₹31,11,81,812 |
| Failed attempts | 12,376 (4.95%) |
| Fraud flags | 480 (0.192%) |

Of 480 flagged attempts, 459 succeeded. A flag alone does not establish fraud or financial loss. Successful value sums the amounts marked SUCCESS.

| Network | Attempts | Failures | Failure rate |
|---|---:|---:|---:|
| 3G | 12,471 | 651 | 5.22% |
| 4G | 149,813 | 7,464 | 4.98% |
| 5G | 62,582 | 3,039 | 4.86% |
| WiFi | 25,134 | 1,222 | 4.86% |

A Pearson chi-square test of network and payment outcome gives χ²(3) = 3.853, p = 0.278. At the 5% threshold, this sample provides insufficient evidence of an association. This assumes independent attempts, which cannot be verified without customer IDs.

**Operational follow-up.** The busiest recorded hour was 19:00–19:59 with 21,232 attempts. Compare that hour with adjacent hours by bank and transaction type, and request error codes before assigning a cause. The source gives no time zone.

## Explore and reproduce

Extract the project ZIP and open `index.html` locally in a browser. Keep the assets folder, app.js and style.css alongside index.html. Rates are recalculated from counts for each selection. The dashboard embeds only aggregated data.

To rebuild with Python 3.11 or 3.12, run these commands in the project folder.

```bash
python -m pip install -r requirements.txt
python build.py
```

The script checks the archive digest, validates nine data conditions, runs SQLite in memory and reconciles the totals against pandas. It rewrites the dashboard and seven CSV reports. The first run downloads the dataset from Kaggle and caches it in `data/upi.zip`. Later runs can use that copy offline. If Kaggle changes the archive, review the version before changing its checksum.

Additional tables cover [payment type](reports/transaction_type.csv), [sender bank](reports/sender_bank.csv), [sender state](reports/sender_state.csv) and [monthly segments](reports/segments.csv).

[Five SQL questions](questions.sql) run against the same SQLite table on each build. [Statistical results](reports/tests.csv) include tests for payment type, network and device. The [encoder](pack.py) stores each attempt in seven bytes without identifiers. The dashboard decodes the records locally and recalculates totals from matching rows.

Run `python test_dashboard.py` after installing Playwright with `python -m pip install playwright` and `python -m playwright install chromium` to compare browser results with pandas.

## Scope and credits

- Project owner **kantamani67**. Implementation, validation and documentation prepared with OpenAI Codex.
- Source [Krypton, UPI Transactions 2024 Dataset, version 2](https://www.kaggle.com/datasets/skullagos5246/upi-transactions-2024-dataset), CC0 public domain. The data is synthetic and cannot estimate national UPI performance.
- 17 fields spanning 1 January through 30 December 2024. December excludes the 31st. All transaction IDs are unique and no cells were missing. Customer retention and merchant rankings require identifiers absent from this file.
