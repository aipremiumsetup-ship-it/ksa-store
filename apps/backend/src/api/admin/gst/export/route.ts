import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { GST_INVOICE_MODULE } from "../../../../modules/gst-invoice"

const esc = (v: unknown) => {
  const s = String(v ?? "")
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}
// India Standard Time date, dd-mm-yyyy
const ist = (d: Date) => new Date(d.getTime() + 330 * 60000).toISOString().slice(0, 10).split("-").reverse().join("-")

/**
 * GET /admin/gst/export?month=YYYY-MM  (or from=YYYY-MM-DD&to=YYYY-MM-DD)
 * One CSV row per invoice line, for the CA's GSTR-1 work: invoice no and date, B2B (buyer GSTIN) or B2C,
 * place of supply, HSN, rate, taxable value, CGST / SGST / IGST, invoice value. Credit notes come out
 * as negative amounts. Dates are India time. Admin login required.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const q = req.query as Record<string, string>
  let from: Date, to: Date
  if (/^\d{4}-\d{2}$/.test(q.month ?? "")) {
    const [y, m] = q.month.split("-").map(Number)
    from = new Date(Date.UTC(y, m - 1, 1) - 330 * 60000)
    to = new Date(Date.UTC(y, m, 1) - 330 * 60000)
  } else if (/^\d{4}-\d{2}-\d{2}$/.test(q.from ?? "") && /^\d{4}-\d{2}-\d{2}$/.test(q.to ?? "")) {
    from = new Date(new Date(q.from + "T00:00:00Z").getTime() - 330 * 60000)
    to = new Date(new Date(q.to + "T00:00:00Z").getTime() + 86400000 - 330 * 60000)
  } else return res.status(400).json({ message: "Use ?month=YYYY-MM or ?from=YYYY-MM-DD&to=YYYY-MM-DD" })

  const svc: any = req.scope.resolve(GST_INVOICE_MODULE)
  const docs: any[] = await svc.listGstInvoices({ created_at: { $gte: from, $lt: to } }, { order: { created_at: "ASC" }, take: 10000 })
  const head = ["Document no", "Document type", "Date", "Order no", "Customer", "Buyer GSTIN", "Sale type", "Place of supply", "HSN/SAC", "Description", "Qty", "GST rate %", "Taxable value", "CGST", "SGST", "IGST", "Line total"]
  const rows: string[] = [head.join(",")]
  for (const d of docs) {
    const sign = d.kind === "credit_note" ? -1 : 1
    const b = d.data?.buyer ?? {}
    for (const l of d.data?.lines ?? []) {
      rows.push([
        d.number, d.kind === "credit_note" ? "Credit note" : "Tax invoice", ist(new Date(d.created_at)), d.data?.order_no,
        b.company || b.name, b.gstin || "", b.gstin ? "B2B" : "B2C", d.data?.place_of_supply, l.hsn, l.title, sign * l.quantity,
        Math.round(l.rate * 10000) / 100,
        ...[l.taxable, l.cgst, l.sgst, l.igst, l.total].map((n: number) => (sign * n).toFixed(2)),
      ].map(esc).join(","))
    }
  }
  res.setHeader("Content-Type", "text/csv; charset=utf-8")
  res.setHeader("Content-Disposition", `attachment; filename="ksa-gst-register-${q.month ?? `${q.from}_to_${q.to}`}.csv"`)
  res.send("\uFEFF" + rows.join("\r\n") + "\r\n")
}
