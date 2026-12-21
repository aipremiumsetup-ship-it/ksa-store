import { defineWidgetConfig } from "@medusajs/admin-sdk"
import { Button, Container, Heading, Text } from "@medusajs/ui"
import { useState } from "react"

/** Orders page: month-wise GST sales register (CSV) to hand to the CA. */
const GstExport = () => {
  const now = new Date()
  const [month, setMonth] = useState(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`)
  return (
    <Container className="px-6 py-4">
      <Heading level="h2">GST sales register for your CA</Heading>
      <Text size="small" className="mt-2 text-ui-fg-subtle">One row per invoice line: invoice number, date, B2B or B2C, place of supply, HSN, rate, taxable value, CGST, SGST, IGST. Opens in Excel.</Text>
      <div className="mt-3 flex items-center gap-3">
        <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="rounded border border-ui-border-base px-2 py-1" />
        <Button asChild variant="secondary" size="small"><a href={`/admin/gst/export?month=${month}`}>Download CSV</a></Button>
      </div>
    </Container>
  )
}
export const config = defineWidgetConfig({ zone: "order.list.before" })
export default GstExport
