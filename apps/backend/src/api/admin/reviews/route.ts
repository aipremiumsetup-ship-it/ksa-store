import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { PRODUCT_REVIEW_MODULE } from "../../../modules/product-review"

/** GET /admin/reviews?status=pending : the moderation queue (admin login required). */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const svc: any = req.scope.resolve(PRODUCT_REVIEW_MODULE)
  const status = String(req.query.status ?? "pending")
  const reviews = await svc.listProductReviews({ status }, { order: { created_at: "DESC" }, take: 200 })
  res.json({ reviews })
}
