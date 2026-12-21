/**
 * Free-form WhatsApp text, allowed only inside the 24-hour window after the customer
 * messages us. Used to point people who chat on the order-updates number to the
 * support number (STORE_PHONE), which runs on the WhatsApp Business app.
 */
const lastPointer = new Map<string, number>()
const DAY = 24 * 60 * 60 * 1000

export function supportNumber(): string {
  return (process.env.STORE_PHONE ?? "+917678232899").replace(/\D/g, "")
}

export function supportPointerText(): string {
  const n = supportNumber()
  const pretty = n.length === 12 ? `+${n.slice(0, 2)} ${n.slice(2, 7)} ${n.slice(7)}` : `+${n}`
  return `Thanks for your message. This number only sends order updates and isn't monitored. For help, chat with us on WhatsApp at ${pretty}: https://wa.me/${n}`
}

/** Sends the support pointer at most once a day per sender. Returns true if sent. */
export async function sendSupportPointer(to: string): Promise<boolean> {
  const id = process.env.WHATSAPP_PHONE_NUMBER_ID
  const token = process.env.WHATSAPP_ACCESS_TOKEN
  if (!id || !token) return false
  const now = Date.now()
  if (now - (lastPointer.get(to) ?? 0) < DAY) return false
  lastPointer.set(to, now)
  const res = await fetch(`https://graph.facebook.com/v26.0/${id}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ messaging_product: "whatsapp", to, type: "text", text: { body: supportPointerText(), preview_url: false } }),
  })
  if (!res.ok) throw new Error(`support pointer ${res.status}: ${await res.text()}`)
  return true
}

/** One free-form reply inside the 24-hour window the customer just opened by tapping a button. */
export async function sendReply(to: string, body: string): Promise<void> {
  const id = process.env.WHATSAPP_PHONE_NUMBER_ID
  const token = process.env.WHATSAPP_ACCESS_TOKEN
  if (!id || !token) return
  const res = await fetch(`https://graph.facebook.com/v26.0/${id}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ messaging_product: "whatsapp", to, type: "text", text: { body, preview_url: false } }),
  })
  if (!res.ok) throw new Error(`reply ${res.status}: ${await res.text()}`)
}
