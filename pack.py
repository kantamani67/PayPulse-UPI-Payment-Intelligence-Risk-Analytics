"""Encode dimension indices and amounts for fast local filtering in a browser."""
import base64
import calendar
import numpy as np

def encode(df, root):
    fields = {
        "Month": (df.timestamp.dt.month, 4), "Hour": (df.hour_of_day, 5),
        "Payment type": (df["transaction type"], 2), "Network": (df.network_type, 2),
        "Device": (df.device_type, 2), "Sender state": (df.sender_state, 4),
        "Sender bank": (df.sender_bank, 3), "Receiver bank": (df.receiver_bank, 3),
        "Sender age": (df.sender_age_group, 3), "Status": (df.transaction_status, 1),
        "Flag": (df.fraud_flag, 1), "Weekday": (df.timestamp.dt.weekday, 3),
        "Category": (df.merchant_category, 4), "Receiver age": (df.receiver_age_group, 3)
    }
    labels, widths = {}, []
    packed = np.zeros(len(df), dtype=np.uint64)
    shift = 0
    for name, (values, width) in fields.items():
        cats = values.astype("category").cat
        if len(cats.categories) > 2**width:
            raise ValueError(name)
        labels[name] = cats.categories.tolist()
        widths.append(width)
        packed |= cats.codes.to_numpy(dtype=np.uint64) << shift
        shift += width
    labels["Month"] = list(calendar.month_abbr)[1:]
    labels["Weekday"] = list(calendar.day_abbr)
    labels["Hour"] = [f"{h:02}:00" for h in range(24)]
    labels["Flag"] = ["Unflagged", "Flagged"]
    if shift != 40 or not df["amount (INR)"].between(1,65535).all():
        raise ValueError("Unsupported record format")
    packed |= df["amount (INR)"].to_numpy(dtype=np.uint64) << 40
    data = packed.astype("<u8").view("u1").reshape(-1,8)[:,:7]
    folder = root / "assets"
    folder.mkdir(exist_ok=True)
    scripts = []
    for i, block in enumerate(np.array_split(data, 16)):
        payload = base64.b64encode(block.tobytes()).decode("ascii")
        path = f"assets/part{i:02}.js"
        (root/path).write_text(f'decode("{payload}");\n')
        scripts.append(f'<script src="{path}"></script>')
    return labels, widths, "\n".join(scripts)
