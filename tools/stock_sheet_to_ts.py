"""Convert AJ's Stock_Sheet.xlsm into apps/backend/src/lib/stock-data.ts.

One row per pair on sheet "Stock"; a pair is available while "Use Date" is blank.
Usage:  python3 tools/stock_sheet_to_ts.py path/to/Stock_Sheet.xlsm
"""
import collections, json, sys, datetime
import openpyxl

src = sys.argv[1]
wb = openpyxl.load_workbook(src, data_only=True, read_only=True)
c = collections.Counter()
for row in wb["Stock"].iter_rows(min_row=2, values_only=True):
    article, colour, size, _carton, _tier, used = (list(row) + [None] * 6)[:6]
    if article is None or used is not None:
        continue
    c[(str(article), str(colour).strip().title(), str(size))] += 1
out = {}
for (a, col, sz), n in sorted(c.items()):
    out.setdefault(a, {}).setdefault(col, {})[sz] = n
stamp = datetime.date.today().isoformat()
ts = (
    f"// Generated from Stock_Sheet.xlsm on {stamp} by tools/stock_sheet_to_ts.py. Do not edit by hand.\n"
    f"// article -> colour -> EU size -> pairs available\n"
    f"export const STOCK: Record<string, Record<string, Record<string, number>>> = {json.dumps(out, indent=2)}\n"
)
open("apps/backend/src/lib/stock-data.ts", "w").write(ts)
print("pairs:", sum(c.values()))
