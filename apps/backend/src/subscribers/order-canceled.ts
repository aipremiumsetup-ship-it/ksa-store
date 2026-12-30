import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { issueCreditNote } from "../lib/order-helpers"

/** A cancelled order that already has a GST invoice gets a credit note, so the CA's register nets to zero. */
export default async function orderCanceled({ event, container }: SubscriberArgs<{ id: string }>) {
  await issueCreditNote(container, event.data.id)
}

export const config: SubscriberConfig = { event: "order.canceled" }
