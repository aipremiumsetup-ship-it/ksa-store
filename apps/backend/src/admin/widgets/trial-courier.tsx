import { defineWidgetConfig } from "@medusajs/admin-sdk"
import { Button, Container, Heading, Text } from "@medusajs/ui"
import { useEffect, useState } from "react"

type Trial = { trial: boolean; whatsapp: boolean; razorpay_mode: string }

const post = async (path: string, body: object) => {
  const r = await fetch(path, { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(j.message || `Error ${r.status}`)
  return j
}

/**
 * Trial run only (Shiprocket not connected): buttons that play the courier's updates for this
 * order, so the tracking page, WhatsApp messages and review link can be seen without shipping.
 */
const TrialCourierWidget = ({ data: order }: { data: { id: string } }) => {
  const [trial, setTrial] = useState<Trial | null>(null)
  const [note, setNote] = useState("")
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    fetch("/admin/trial", { credentials: "include" }).then((r) => r.json()).then(setTrial).catch(() => setTrial(null))
  }, [])
  if (!trial?.trial) return null

  const run = async (label: string, fn: () => Promise<any>) => {
    setBusy(true)
    try {
      const j = await fn()
      const wa = trial.whatsapp ? "WhatsApp message sent (if this step has one)." : "WhatsApp not connected, so no message."
      setNote(`${label}: done. ${wa}${j.review_link ? ` Review link: ${j.review_link}` : ""}`)
    } catch (e: any) {
      setNote(`${label}: ${e.message}`)
    } finally {
      setBusy(false)
    }
  }
  const courier = (status: string) => run(status, () => post("/admin/trial/courier", { order_id: order.id, status }))

  return (
    <Container className="divide-y p-0">
      <div className="px-6 py-4">
        <Heading level="h2">Trial run: pretend courier</Heading>
        <Text size="small" className="text-ui-fg-subtle mt-1">
          Shiprocket isn't connected, so nothing really ships. These buttons act like courier updates so you can see
          tracking and WhatsApp messages. They switch off once Shiprocket is connected. Payments: {trial.razorpay_mode}.
        </Text>
      </div>
      <div className="flex flex-wrap gap-2 px-6 py-4">
        <Button size="small" variant="secondary" disabled={busy} onClick={() => courier("SHIPPED")}>1. Shipped</Button>
        <Button size="small" variant="secondary" disabled={busy} onClick={() => courier("OUT FOR DELIVERY")}>2. Out for delivery</Button>
        <Button size="small" variant="secondary" disabled={busy} onClick={() => courier("DELIVERED")}>3. Delivered</Button>
        <Button size="small" variant="secondary" disabled={busy}
          onClick={() => run("Review request", () => post("/admin/trial/review-request", { order_id: order.id }))}>
          4. Send review request now
        </Button>
      </div>
      {note && <div className="px-6 py-4"><Text size="small" className="break-all">{note}</Text></div>}
    </Container>
  )
}

export const config = defineWidgetConfig({ zone: "order.details.side.before" })
export default TrialCourierWidget
