import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { GST_INVOICE_MODULE } from "../../../../../modules/gst-invoice"

/** GET /admin/gst/invoice/:order_id -> the order's tax invoice as PDF (admin login required). */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const svc: any = req.scope.resolve(GST_INVOICE_MODULE)
  const [inv] = await svc.listGstInvoices({ order_id: req.params.order_id, kind: "invoice" })
  if (!inv) return res.status(404).json({ message: "No invoice yet. It is issued when a prepaid order is paid, or a COD order is confirmed." })
  const pdf = await svc.pdf(inv.id)
  res.setHeader("Content-Type", "application/pdf")
  res.setHeader("Content-Disposition", `inline; filename="${inv.number.replace(/\//g, "-")}.pdf"`)
  res.send(pdf)
}
