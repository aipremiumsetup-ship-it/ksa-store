import { defineWidgetConfig } from "@medusajs/admin-sdk"
import { Badge, Container, Heading, Text } from "@medusajs/ui"
import { useEffect, useState } from "react"

/** Order page: the GST tax invoice for this order, with a PDF link. */
const GstInvoice = ({ data }: { data: { id: string } }) => {
  const [state, setState] = useState<"loading" | "yes" | "no">("loading")
  useEffect(() => {
    fetch(`/admin/gst/invoice/${data.id}`, { credentials: "include", method: "GET" })
      .then((r) => setState(r.ok ? "yes" : "no")).catch(() => setState("no"))
  }, [data.id])
  return (
    <Container className="px-6 py-4">
      <div className="flex items-center gap-2">
        <Heading level="h2">GST invoice</Heading>
        {state === "yes" && <Badge color="green">Issued</Badge>}
        {state === "no" && <Badge color="grey">Not yet</Badge>}
      </div>
      {state === "yes" && (
        <Text size="small" className="mt-2"><a className="text-ui-fg-interactive" href={`/admin/gst/invoice/${data.id}`} target="_blank" rel="noreferrer">Open invoice PDF</a></Text>
      )}
      {state === "no" && <Text size="small" className="mt-2">Issued when a prepaid order is paid, or when a COD order is confirmed on WhatsApp.</Text>}
    </Container>
  )
}
export const config = defineWidgetConfig({ zone: "order.details.after" })
export default GstInvoice
