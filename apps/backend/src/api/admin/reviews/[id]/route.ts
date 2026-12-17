import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { PRODUCT_REVIEW_MODULE } from "../../../../modules/product-review"

/**
 * POST /admin/reviews/:id { status: "approved" | "rejected" }
 * Approve every honest review, good or bad. Reject only abuse, spam or personal details:
 * hiding negative reviews is itself an unfair trade practice under the CCPA guidelines.
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const status = (req.body as any)?.status
  if (!["approved", "rejected"].includes(status)) return res.status(400).json({ message: "status must be approved or rejected" })
  const svc: any = req.scope.resolve(PRODUCT_REVIEW_MODULE)
  const [review] = await svc.updateProductReviews([{ id: req.params.id, status }])
  res.json({ review })
}
