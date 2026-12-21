import { defineWidgetConfig } from "@medusajs/admin-sdk"
import { Badge, Container, Heading, Text } from "@medusajs/ui"

/** Order page: shows when the buyer tapped "exchange" or "fits well" on the delivery WhatsApp. */
const ExchangeFlag = ({ data }: { data: { metadata?: Record<string, any> | null } }) => {
  const m = data.metadata ?? {}
  if (!m.exchange_requested_at && !m.fit_feedback) return null
  return (
    <Container className="px-6 py-4">
      <div className="flex items-center gap-2">
        <Heading level="h2">Fit feedback</Heading>
        {m.exchange_requested_at ? <Badge color="orange">Exchange requested</Badge> : <Badge color="green">Fits well</Badge>}
      </div>
      {m.exchange_requested_at && (
        <Text size="small" className="mt-2">
          Asked on {new Date(m.exchange_requested_at).toLocaleString("en-IN")}. They were told to WhatsApp the support number with the size they need. Arrange the pickup and the new size.
        </Text>
      )}
    </Container>
  )
}
export const config = defineWidgetConfig({ zone: "order.details.after" })
export default ExchangeFlag
