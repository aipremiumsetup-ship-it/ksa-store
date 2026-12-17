import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { GST_INVOICE_MODULE } from "../../../../../modules/gst-invoice"
import { getOrder } from "../../../../../lib/order-helpers"

/** GET /store/orders/:id/invoice -> PDF, only for the logged-in customer who owns the order. */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const o = await getOrder(req.scope, { id: req.params.id })
  const customerId = req.auth_context?.actor_id
  if (!o || !customerId || (o.customer_id && o.customer_id !== customerId)) return res.sendStatus(404)
  const svc: any = req.scope.resolve(GST_INVOICE_MODULE)
  const [inv] = await svc.listGstInvoices({ order_id: o.id, kind: "invoice" })
  if (!inv) return res.status(404).json({ message: "Invoice is issued once the order is confirmed" })
  const pdf = await svc.pdf(inv.id)
  res.setHeader("Content-Type", "application/pdf")
  res.setHeader("Content-Disposition", `attachment; filename="${inv.number.replace(/\//g, "-")}.pdf"`)
  res.send(pdf)
}
