import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { getOrder, orderNoMatches, parseOrderNo } from "../../../lib/order-helpers"
import { validInvoiceToken } from "../../../lib/review-token"
import { GST_INVOICE_MODULE } from "../../../modules/gst-invoice"

/**
 * GET /documents/invoice?no=KSA-100012-261218&t=<token>  -> the buyer's GST invoice (PDF).
 * The token comes only in the buyer's own WhatsApp link, because an invoice shows a name and
 * address and order numbers are easy to guess. The browser that placed the order can use
 * ?id=<order id> instead: that id is long, random and shown to nobody else.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const q = req.query as Record<string, string>
  const notFound = () => res.status(404).send("This invoice link isn't valid. Message us on WhatsApp at +91 76782 32899 and we'll send your invoice.")
  let o: any
  if (q.id) {
    if (!/^order_[0-9A-Z]{26}$/.test(q.id)) return notFound()
    o = await getOrder(req.scope, { id: q.id })
  } else {
    const parsed = parseOrderNo(q.no)
    if (!parsed) return notFound()
    o = await getOrder(req.scope, { display_id: parsed.displayId })
    if (o && (!orderNoMatches(o, q.no) || !validInvoiceToken(o.id, q.t))) return notFound()
  }
  if (!o) return notFound()
  const svc: any = req.scope.resolve(GST_INVOICE_MODULE)
  const [inv] = await svc.listGstInvoices({ order_id: o.id, kind: "invoice" })
  if (!inv) return res.status(404).send("Your GST invoice is made once the order is paid, or once you confirm a cash on delivery order. Please try again after that.")
  res.setHeader("Content-Type", "application/pdf")
  res.setHeader("Cache-Control", "private, no-store")
  res.setHeader("X-Robots-Tag", "noindex")
  res.setHeader("Content-Disposition", `inline; filename="${inv.number.replace(/\//g, "-")}.pdf"`)
  res.send(await svc.pdf(inv.id))
}
