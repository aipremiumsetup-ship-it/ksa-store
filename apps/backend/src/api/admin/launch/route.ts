import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { launchChecks } from "../../../lib/launch-checks"

/** GET /admin/launch: which parts of the store are ready for real customers. */
export async function GET(_req: MedusaRequest, res: MedusaResponse) {
  res.json({ checks: await launchChecks() })
}
