import PDFDocument from "pdfkit"

const inr = (n: number) => "Rs " + n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })

/** Renders a GST tax invoice snapshot to a PDF buffer (A4). */
export function renderInvoicePdf(inv: { number: string; kind: string; data: any }): Promise<Buffer> {
  const d = inv.data
  const doc = new PDFDocument({ size: "A4", margin: 40 })
  const chunks: Buffer[] = []
  doc.on("data", (c) => chunks.push(c))
  const done = new Promise<Buffer>((r) => doc.on("end", () => r(Buffer.concat(chunks))))

  doc.fontSize(16).text(inv.kind === "credit_note" ? "CREDIT NOTE" : "TAX INVOICE", { align: "right" })
  doc.fontSize(9).text(`No. ${inv.number}`, { align: "right" }).text(`Date ${d.date}`, { align: "right" })
  doc.moveDown()
  doc.fontSize(11).text(d.seller.name).fontSize(9).text(d.seller.address).text(`GSTIN ${d.seller.gstin} · State code ${d.seller.state_code}`)
  doc.moveDown()
  doc.fontSize(10).text("Bill to / Ship to", { underline: true }).fontSize(9).text(d.buyer.name)
  if (d.buyer.company) doc.text(d.buyer.company)
  doc.text(d.buyer.address).text(`Phone ${d.buyer.phone}`)
  if (d.buyer.gstin) doc.text(`GSTIN ${d.buyer.gstin}`)
  doc.text(`Place of supply: ${d.place_of_supply}`)
  if (d.order_no) doc.text(`Order ${d.order_no}`)
  if (d.against) doc.text(`Against tax invoice ${d.against.number} dated ${d.against.date}`)
  doc.moveDown()

  const cols = [40, 210, 255, 285, 345, 385, 445, 505]
  const head = ["Item", "HSN", "Qty", "Taxable", "Rate", d.intra ? "CGST+SGST" : "IGST", "Total"]
  let y = doc.y
  doc.fontSize(8).font("Helvetica-Bold")
  head.forEach((h, i) => doc.text(h, cols[i], y, { width: cols[i + 1] - cols[i] - 4 }))
  doc.font("Helvetica")
  y += 16
  for (const l of d.lines) {
    const tax = d.intra ? l.cgst + l.sgst : l.igst
    const row = [l.title, l.hsn, String(l.quantity), inr(l.taxable), `${Math.round(l.rate * 100)}%`, inr(tax), inr(l.total)]
    row.forEach((t, i) => doc.text(t, cols[i], y, { width: cols[i + 1] - cols[i] - 4 }))
    y += 26
  }
  doc.moveTo(40, y).lineTo(555, y).stroke()
  y += 8
  const tot: [string, number][] = [["Taxable value", d.taxable]]
  if (d.intra) tot.push(["CGST", d.cgst], ["SGST", d.sgst])
  else tot.push(["IGST", d.igst])
  if (d.shipping) tot.push(["Shipping and COD charges (incl. GST)", d.shipping]) // legacy rows only
  tot.push([inv.kind === "credit_note" ? "Credit total" : "Invoice total", d.grand_total])
  tot.forEach(([k, v]) => { doc.text(k, 330, y).text(inr(v), 445, y, { width: 105, align: "right" }); y += 14 })
  doc.moveDown(3).fontSize(8).text("Whether tax is payable under reverse charge: No. This is a computer-generated invoice.", 40)
  doc.end()
  return done
}
