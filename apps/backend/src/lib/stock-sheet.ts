import ExcelJS from "exceljs"
import { COLOUR_CODE, skuOf } from "./catalog-data"

/**
 * AJ's Stock_Sheet.xlsm, sheet "Stock": one row per pair.
 * Columns: Article | Colour | Size (EU) | Carton | Tier | Use Date.
 * A pair is in the warehouse while "Use Date" is blank. Rule for the team: fill
 * Use Date when a pair is DISPATCHED (website, Amazon or B2B), not when it is ordered,
 * because website orders are already held back by Medusa reservations until dispatch.
 */
export type SheetCounts = Map<string, number> // sku -> pairs available

const cellText = (v: any): string => {
  if (v == null) return ""
  if (typeof v === "object" && "result" in v) return cellText(v.result) // formula cell
  if (typeof v === "object" && "richText" in v) return v.richText.map((r: any) => r.text).join("")
  if (v instanceof Date) return v.toISOString()
  return String(v).trim()
}
const titleCase = (s: string) => s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase())

/**
 * Text codes in "Use Date" that still mean the pair is in the warehouse (e.g. a shelf or
 * person code). Set STOCK_IN_HAND_CODES=AK,Spx once confirmed. Dates always mean gone.
 */
const inHandCodes = () =>
  new Set((process.env.STOCK_IN_HAND_CODES ?? "").split(",").map((x) => x.trim().toLowerCase()).filter(Boolean))

function addRow(counts: SheetCounts, unknown: Set<string>, row: string[]) {
  const [article, colour, size, , , used] = row
  if (!article) return
  if (used && !inHandCodes().has(used.toLowerCase())) return
  const c = titleCase(colour)
  if (!COLOUR_CODE[c]) { unknown.add(`${article} ${colour} ${size}`); return }
  const sku = skuOf(article, c, String(Number(size) || size))
  counts.set(sku, (counts.get(sku) ?? 0) + 1)
}

/** Parses an .xlsx/.xlsm workbook buffer, or CSV text with the same columns. */
export async function parseStockSheet(buf: Buffer, kind: "xlsx" | "csv" = "xlsx") {
  const counts: SheetCounts = new Map()
  const unknown = new Set<string>()
  if (kind === "csv") {
    const lines = buf.toString("utf8").split(/\r?\n/).slice(1)
    for (const l of lines) if (l.trim()) addRow(counts, unknown, l.split(",").map((x) => x.replace(/^"|"$/g, "").trim()))
  } else {
    const wb = new ExcelJS.Workbook()
    await wb.xlsx.load(buf as any)
    const ws = wb.getWorksheet("Stock")
    if (!ws) throw new Error('Sheet "Stock" not found in the workbook')
    ws.eachRow((r, i) => {
      if (i === 1) return
      const vals = [1, 2, 3, 4, 5, 6].map((c) => cellText(r.getCell(c).value))
      addRow(counts, unknown, vals)
    })
  }
  const total = [...counts.values()].reduce((a, b) => a + b, 0)
  return { counts, total, unknown: [...unknown] }
}
