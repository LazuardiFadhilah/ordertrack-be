import openpyxl
import json
import os
from datetime import datetime, timedelta
from decimal import Decimal

path = "/Users/lazuardifadhilah/.hermes/cache/documents/native-inputs/24f8a0dc9fc87d1a5af0c502a2de767fb991bc8204a3c93be6020aae5ff88927/doc_f1102f750f07_Dummy_data.xlsx"
wb = openpyxl.load_workbook(path, data_only=True)

out_dir = "/Users/lazuardifadhilah/Code/ordertrack-be/scripts/seeds"
os.makedirs(out_dir, exist_ok=True)

def json_serializer(obj):
    if isinstance(obj, (datetime,)):
        return obj.isoformat()
    if isinstance(obj, timedelta):
        return str(obj)
    if isinstance(obj, Decimal):
        return float(obj)
    raise TypeError(f"Type {type(obj)} not serializable")

for name in wb.sheetnames:
    ws = wb[name]
    headers = [str(cell.value) for cell in ws[1]]
    data = []
    for r in range(2, ws.max_row + 1):
        row_vals = [cell.value for cell in ws[r]]
        if not any(row_vals):
            continue
        row_obj = {}
        for i, h in enumerate(headers):
            if i < len(row_vals):
                val = row_vals[i]
                if isinstance(val, (datetime,)):
                    val = val.isoformat()
                elif isinstance(val, timedelta):
                    val = str(val)
                elif isinstance(val, Decimal):
                    val = float(val)
                row_obj[h] = val
        data.append(row_obj)
    
    filename = name.lower().replace(" ", "_") + ".json"
    filepath = os.path.join(out_dir, filename)
    with open(filepath, "w") as f:
        json.dump(data, f, indent=2, default=json_serializer)
    print(f"Saved {len(data)} rows to {filepath}")
