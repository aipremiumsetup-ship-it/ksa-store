import { AbstractNotificationProviderService, MedusaError } from "@medusajs/framework/utils"
import type { Logger, ProviderSendNotificationDTO, ProviderSendNotificationResultsDTO } from "@medusajs/framework/types"
import { TEMPLATES } from "../../lib/whatsapp-templates"

type Options = {
  phoneNumberId: string // from WhatsApp Manager -> API setup
  accessToken: string // System User permanent token
  graphVersion?: string
}

/** Normalises an Indian mobile to E.164 without '+': 9876543210 -> 919876543210 */
export const toWaNumber = (phone: string) => {
  const d = String(phone).replace(/\D/g, "")
  return d.length === 10 ? `91${d}` : d.replace(/^0+/, "")
}

/**
 * WhatsApp Cloud API (Meta, direct) notification provider, channel "whatsapp".
 * notification.template = a key of TEMPLATES; notification.data = its variables.
 */
class WhatsAppNotificationService extends AbstractNotificationProviderService {
  static identifier = "whatsapp"
  protected options_: Options
  protected logger_: Logger

  static validateOptions(o: Record<string, unknown>) {
    if (!o.phoneNumberId || !o.accessToken)
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "WhatsApp phoneNumberId and accessToken are required")
  }

  constructor({ logger }: { logger: Logger }, options: Options) {
    super()
    this.options_ = { graphVersion: "v26.0", ...options }
    this.logger_ = logger
  }

  buildPayload(to: string, key: string, data: Record<string, unknown> = {}) {
    const t = TEMPLATES[key]
    if (!t) throw new MedusaError(MedusaError.Types.INVALID_DATA, `Unknown WhatsApp template "${key}"`)
    const components: any[] = [
      { type: "body", parameters: t.body.map((k) => ({ type: "text", text: String(data[k] ?? "-") })) },
    ]
    t.quickReplies?.forEach((prefix, index) =>
      components.push({
        type: "button", sub_type: "quick_reply", index: String(index),
        parameters: [{ type: "payload", payload: `${prefix}:${data.order_id ?? ""}` }],
      })
    )
    if (t.urlSuffix) {
      components.push({
        type: "button", sub_type: "url", index: String(t.quickReplies?.length ?? 0),
        parameters: [{ type: "text", text: String(data[t.urlSuffix] ?? "") }],
      })
    }
    return {
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to: toWaNumber(to),
      type: "template",
      template: { name: t.name, language: { code: t.language }, components },
    }
  }

  async send(n: ProviderSendNotificationDTO): Promise<ProviderSendNotificationResultsDTO> {
    const payload = this.buildPayload(n.to, n.template, (n.data ?? {}) as Record<string, unknown>)
    const url = `https://graph.facebook.com/${this.options_.graphVersion}/${this.options_.phoneNumberId}/messages`
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${this.options_.accessToken}` },
      body: JSON.stringify(payload),
    })
    const json: any = await res.json().catch(() => ({}))
    if (!res.ok) {
      this.logger_.error(`WhatsApp send failed (${res.status}): ${JSON.stringify(json?.error ?? json).slice(0, 300)}`)
      throw new MedusaError(MedusaError.Types.UNEXPECTED_STATE, `WhatsApp send failed: ${json?.error?.message ?? res.status}`)
    }
    return { id: json?.messages?.[0]?.id }
  }
}

export default WhatsAppNotificationService
