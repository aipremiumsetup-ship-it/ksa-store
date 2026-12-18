import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { kindOf, lastSync, rememberSync, syncStockFromFile } from "../../../lib/stock-sync"

/**
 * POST /admin/stock-sync (admin login required)
 * Body: { file_base64, filename?, dry_run?, force? }  -> upload Stock_Sheet.xlsm by hand.
 * dry_run shows what would change without touching stock.
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const b: any = req.body ?? {}
  if (!b.file_base64) return res.status(400).json({ message: "file_base64 is required" })
  const out = await syncStockFromFile(req.scope, Buffer.from(b.file_base64, "base64"), kindOf(b.filename ?? "xlsx"), {
    dryRun: !!b.dry_run,
    force: !!b.force,
  })
  if (!b.dry_run) rememberSync(out)
  res.status(out.ok ? 200 : 409).json(out)
}

/** GET /admin/stock-sync -> the last sync: website orders waiting to be marked in the sheet, etc. */
export async function GET(_req: MedusaRequest, res: MedusaResponse) {
  res.json({ configured: !!process.env.STOCK_SHEET_URL, last: lastSync })
}
