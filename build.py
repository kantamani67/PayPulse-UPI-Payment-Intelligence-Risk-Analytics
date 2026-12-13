"""Validate the Kaggle source, run the SQL and rebuild the offline dashboard."""
from pathlib import Path
from io import BytesIO
import hashlib
import json
from pack import encode
import sqlite3
import urllib.request
import pandas as pd
from scipy.stats import chi2_contingency

ROOT = Path(__file__).resolve().parent
SOURCE = ROOT / "data/upi.zip"
URL = "https://www.kaggle.com/api/v1/datasets/download/skullagos5246/upi-transactions-2024-dataset"
HASH = "ea41b15f3bc86b20d5e3d140b59a8c216e6ffdbeb8e63cb335e0e256dfdd0043"


def validate(df):
    t = df["timestamp"]
    checks = {
        "source shape": df.shape == (250000, 17),
        "complete fields": not df.isna().any().any(),
        "unique IDs": df["transaction id"].is_unique,
        "valid status": df.transaction_status.isin(["SUCCESS", "FAILED"]).all(),
        "binary flags": df.fraud_flag.isin([0, 1]).all(),
        "positive amounts": df["amount (INR)"].gt(0).all(),
        "hour": t.dt.hour.eq(df.hour_of_day).all(),
        "day": t.dt.day_name().eq(df.day_of_week).all(),
        "weekend": t.dt.weekday.ge(5).eq(df.is_weekend).all(),
    }
    problems = [key for key, ok in checks.items() if not ok]
    if problems:
        raise ValueError(problems)
    print(len(checks), "checks passed", t.min(), t.max())


def main():
    raw = SOURCE.read_bytes() if SOURCE.exists() else urllib.request.urlopen(URL, timeout=120).read()
    if hashlib.sha256(raw).hexdigest() != HASH:
        raise ValueError("Source archive changed. Check Kaggle version 2 before continuing.")
    SOURCE.parent.mkdir(exist_ok=True)
    SOURCE.write_bytes(raw)
    df = pd.read_csv(BytesIO(raw), compression="zip", parse_dates=["timestamp"])
    validate(df)
    with sqlite3.connect(":memory:") as db:
        queries = []
        df.to_sql("payments", db, index=False)
        cube = pd.read_sql_query((ROOT / "analysis.sql").read_text(), db)
        for query in (ROOT / "questions.sql").read_text().strip().split("\n\n"):
            title, sql = query.split("\n", 1)
            result = pd.read_sql_query(sql, db)
            queries.append([title[3:], sql, result.columns.tolist(), result.values.tolist()])
    expected = [len(df), df.transaction_status.eq("FAILED").sum(), df.fraud_flag.sum(),
                df.loc[df.transaction_status.eq("SUCCESS"), "amount (INR)"].sum()]
    if cube[["attempts", "failures", "flags", "successful_inr"]].sum().tolist() != expected:
        raise ValueError("SQL aggregates disagree with raw data")
    out = ROOT / "reports"
    out.mkdir(exist_ok=True)
    cube.to_csv(out / "segments.csv", index=False)
    for col in ["sender_bank", "sender_state", "hour_of_day", "transaction type", "network_type"]:
        g = df.groupby(col).agg(attempts=("transaction id", "size"), flags=("fraud_flag", "sum"),
                                failures=("transaction_status", lambda x: x.eq("FAILED").sum()))
        for metric in ["failures", "flags"]:
            g[metric + "_pct"] = (100 * g[metric] / g.attempts).round(4)
        if col == "network_type":
            chi, p, dof, _ = chi2_contingency([g.failures, g.attempts - g.failures])
            print(f"Network vs. failure: chi-square={chi:.4f}, df={dof}, p={p:.5f}")
        g.to_csv(out / (col.replace(" ", "_") + ".csv"))
    tests = []
    for column, outcome in [("network_type", "transaction_status"),
                            ("device_type", "fraud_flag"),
                            ("transaction type", "transaction_status")]:
        stat, p, dof, freq = chi2_contingency(pd.crosstab(df[column], df[outcome]))
        if freq.min() < 5:
            raise ValueError("Sparse contingency table")
        tests.append([column, outcome, float(stat), int(dof), float(p)])
    pd.DataFrame(tests, columns=["factor", "outcome", "chi2", "df", "p"]).to_csv(out/"tests.csv", index=False)
    labels, widths, scripts = encode(df, ROOT)
    template = (ROOT / "template.html").read_text(encoding="utf-8")
    meta = dict(labels=labels, widths=widths, queries=queries, tests=tests)
    import inspect
    meta["python"] = [inspect.getsource(validate), inspect.getsource(encode)]
    html = template.replace("__META__", json.dumps(meta).replace("<", r"\u003c"))
    (ROOT / "index.html").write_text(html.replace("__PARTS__", scripts), encoding="utf-8")
    print("Attempts, failures, flags, successful INR", expected)


if __name__ == "__main__":
    main()
