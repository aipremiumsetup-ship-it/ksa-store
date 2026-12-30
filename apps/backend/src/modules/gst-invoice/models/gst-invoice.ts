import { model } from "@medusajs/framework/utils"

/** One tax invoice (or credit note) per order event, numbered per financial year. */
const GstInvoice = model.define("gst_invoice", {
  id: model.id({ prefix: "ginv" }).primaryKey(),
  order_id: model.text().index(),
  kind: model.enum(["invoice", "credit_note"]).default("invoice"),
  number: model.text().unique(), // e.g. KSA/26-27/000123 or CN/26-27/000004 (16 characters at most)
  fy: model.text(),
  seq: model.number(),
  /** Frozen snapshot: seller, buyer, lines with HSN, rates and CGST/SGST/IGST. */
  data: model.json(),
})

export default GstInvoice
