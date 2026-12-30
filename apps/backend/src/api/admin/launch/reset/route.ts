import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import stockSheetSync from "../../../../jobs/stock-sheet-sync"
import { previewReset, resetBlocked, runReset } from "../../../../lib/trial-reset"

/** GET: what the trial reset would delete. Changes nothing. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.json({ blocked: resetBlocked(), ...(await previewReset(req.scope)) })
}

/** POST { confirm: "RESET", orders: <count shown in the preview> }: deletes the trial orders for good. */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const blocked = resetBlocked()
  if (blocked) return res.status(403).json({ message: blocked })
  const b = (req.body ?? {}) as { confirm?: string; orders?: number }
  if (b.confirm !== "RESET" || !Number.isInteger(b.orders)) return res.status(400).json({ message: "Type RESET to confirm." })
  try {
    await runReset(req.scope, b.orders as number)
  } catch (e: any) {
    return res.status(409).json({ message: e.message })
  }
  await stockSheetSync(req.scope) // logs its own errors; the 10-minute job retries
  res.json({ ok: true, ...(await previewReset(req.scope)) })
}
