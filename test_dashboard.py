"""Check the browser's combined filters and exported totals against pandas."""
import os
from pathlib import Path

import pandas as pd
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent


def totals(df):
    ok = df.transaction_status.eq("SUCCESS")
    return [len(df), ok.sum(), df.fraud_flag.sum(), df.loc[ok, "amount (INR)"].sum()]


def main():
    source = pd.read_csv(ROOT / "data/upi.zip", parse_dates=["timestamp"])
    source["month"] = source.timestamp.dt.strftime("%b")
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
        page = browser.new_page(reduced_motion="reduce")
        page.goto((ROOT / "index.html").as_uri())
        subset = source
        for key, column, value in [
            (3, "network_type", "4G"), (5, "sender_state", "Maharashtra"),
            (2, "transaction type", "P2P"), (4, "device_type", "Android"),
            (6, "sender_bank", "SBI"), (0, "month", "Jan")
        ]:
            page.select_option(f"#f{key}", label=value)
            subset = subset[subset[column] == value]
            actual = page.evaluate("() => {const t=aggregate(active).total; return [t.n,t.ok,t.flag,t.value]}")
            assert actual == totals(subset), column
        assert len(subset) == 175
        for tab in range(5):
            page.locator("#tabs button").nth(tab).click()
            assert page.locator("#charts article").count() == 4
            with page.expect_download() as download:
                page.click("#export")
            result = pd.read_csv(download.value.path())
            assert result[["Attempts", "Successful", "Flagged", "Successful INR"]].sum().tolist() == totals(subset)
        page.click("#reset")
        assert page.inner_text("#kpis strong:first-of-type >> nth=0") == "2,50,000"
        browser.close()
    print("Combined filters, five exports and reset passed.")


if __name__ == "__main__":
    main()
