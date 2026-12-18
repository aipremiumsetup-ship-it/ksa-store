import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { PRODUCT_REVIEW_MODULE } from "../../../modules/product-review"
import { orderNo } from "../../../lib/order-no"
import { reviewItems, reviewableOrder } from "../../../lib/reviews"

/** GET /store/review-order?no=KSA12&t=<token>: what the review page shows for this order. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const o = await reviewableOrder(req.scope, req.query.no, req.query.t)
  if (!o) return res.status(404).json({ message: "This review link isn't valid, or the order isn't delivered yet." })
  const svc: any = req.scope.resolve(PRODUCT_REVIEW_MODULE)
  const done = await svc.listProductReviews({ order_id: o.id })
  const doneIds = new Set(done.map((r: any) => r.product_id))
  res.json({
    no: orderNo(o),
    name: o.shipping_address?.first_name ?? "",
    city: o.shipping_address?.city ?? "",
    items: reviewItems(o).map((i) => ({ ...i, reviewed: doneIds.has(i.product_id) })),
  })
}
