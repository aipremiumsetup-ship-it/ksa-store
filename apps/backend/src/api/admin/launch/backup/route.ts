import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { backupTrialData } from "../../../../lib/trial-reset"

/** GET: a JSON copy of everything the trial reset would delete. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.setHeader("Content-Disposition", `attachment; filename="ksa-trial-orders-${new Date().toISOString().slice(0, 10)}.json"`)
  res.json(await backupTrialData(req.scope))
}
