import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { PRODUCT_REVIEW_MODULE } from "../../../modules/product-review"
import { reviewItems, reviewableOrder } from "../../../lib/reviews"

const clean = (s: unknown, max: number) => String(s ?? "").replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim().slice(0, max)

/**
 * GET /store/reviews?product_id=...  -> approved reviews for one product, newest first, with the average.
 * GET /store/reviews                 -> latest approved reviews across the store (home page).
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const svc: any = req.scope.resolve(PRODUCT_REVIEW_MODULE)
  const filters: any = { status: "approved" }
  if (req.query.product_id) filters.product_id = String(req.query.product_id)
  const [all, count] = await svc.listAndCountProductReviews(filters, { order: { created_at: "DESC" }, take: 200 })
  const avg = count ? Math.round((all.reduce((a: number, r: any) => a + r.rating, 0) / count) * 10) / 10 : null
  res.json({
    count, average: avg,
    reviews: all.slice(0, Number(req.query.limit ?? 20)).map((r: any) => ({
      id: r.id, product_id: r.product_id, rating: r.rating, body: r.body, name: r.name, city: r.city,
      variant: r.variant_title, created_at: r.created_at, verified: true,
    })),
  })
}

/**
 * POST /store/reviews { no, t, reviews: [{ product_id, rating, body, name, city }] }
 * Only from the WhatsApp review link of a delivered order. Saved as pending until approved in admin.
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const b: any = req.body ?? {}
  const o = await reviewableOrder(req.scope, b.no, b.t)
  if (!o) return res.status(404).json({ message: "This review link isn't valid, or the order isn't delivered yet." })
  const items = new Map(reviewItems(o).map((i) => [i.product_id, i]))
  const svc: any = req.scope.resolve(PRODUCT_REVIEW_MODULE)
  const existing = new Set((await svc.listProductReviews({ order_id: o.id })).map((r: any) => r.product_id))
  const toCreate = (Array.isArray(b.reviews) ? b.reviews : [])
    .filter((r: any) => items.has(r.product_id) && !existing.has(r.product_id))
    .map((r: any) => ({
      product_id: r.product_id, order_id: o.id,
      rating: Math.min(5, Math.max(1, Math.round(Number(r.rating) || 0))),
      body: clean(r.body, 1000) || null,
      name: clean(r.name, 40) || o.shipping_address?.first_name || "Verified buyer",
      city: clean(r.city, 40) || o.shipping_address?.city || null,
      variant_title: items.get(r.product_id)?.variant ?? null,
      status: "pending",
    }))
    .filter((r: any) => r.rating >= 1)
  if (!toCreate.length) return res.status(400).json({ message: "Nothing to save. Each product can be reviewed once." })
  await svc.createProductReviews(toCreate)
  res.json({ saved: toCreate.length })
}
