import { model } from "@medusajs/framework/utils"

/** A review from a verified buyer: one per product per order, shown only once approved. */
const ProductReview = model.define("product_review", {
  id: model.id({ prefix: "prev" }).primaryKey(),
  product_id: model.text().index(),
  order_id: model.text().index(),
  rating: model.number(),
  body: model.text().nullable(),
  name: model.text(),
  city: model.text().nullable(),
  variant_title: model.text().nullable(),
  status: model.enum(["pending", "approved", "rejected"]).default("pending"),
}).indexes([{ on: ["order_id", "product_id"], unique: true }])

export default ProductReview
