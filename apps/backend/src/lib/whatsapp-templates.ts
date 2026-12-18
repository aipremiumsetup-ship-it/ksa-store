/**
 * WhatsApp templates the store sends. Each must be created and approved in
 * Meta WhatsApp Manager with EXACTLY this name, language and body variable order.
 * Templates go out from the order-updates number (Cloud API); chat support stays on
 * +91 76782 32899 (WhatsApp Business app), so each sample names that number.
 * Category matters for price and opt-in rules: utility = order updates (no
 * marketing consent needed); authentication = login codes; marketing = opt-in only.
 */
export type TemplateDef = {
  name: string
  language: string
  category: "UTILITY" | "AUTHENTICATION" | "MARKETING"
  /** Keys read from notification.data, in body {{1}}, {{2}} ... order. */
  body: string[]
  /** Quick-reply buttons: payload is built as `${prefix}:${data.order_id}`. */
  quickReplies?: string[]
  /** URL button suffix key. Button URLs: tracking = <site>/t/{{1}} (order no), review = <site>/r/{{1}}. */
  urlSuffix?: string
  /** Suggested body text to submit to Meta (for reference). */
  sample: string
}

export const TEMPLATES: Record<string, TemplateDef> = {
  "order-confirmed": {
    name: "ksa_order_confirmed", language: "en", category: "UTILITY",
    body: ["name", "order_no", "amount", "eta"], urlSuffix: "order_no",
    sample: "Hi {{1}}, your order {{2}} for ₹{{3}} is confirmed. Expected delivery: {{4}}. Your GST invoice is attached to your email. Track it any time below. For help, WhatsApp us on +91 76782 32899.",
  },
  "cod-confirm": {
    name: "ksa_cod_confirm", language: "en", category: "UTILITY",
    body: ["name", "order_no", "amount"], quickReplies: ["COD_CONFIRM", "COD_CANCEL"],
    sample: "Hi {{1}}, please confirm your cash on delivery order {{2}} for ₹{{3}}. We ship only after you confirm. Unconfirmed orders are cancelled after 24 hours. For help, WhatsApp us on +91 76782 32899.",
  },
  "order-cancelled": {
    name: "ksa_order_cancelled", language: "en", category: "UTILITY",
    body: ["name", "order_no", "reason"],
    sample: "Hi {{1}}, your order {{2}} has been cancelled: {{3}}. If this is a mistake, WhatsApp us on +91 76782 32899 and we'll help.",
  },
  "order-shipped": {
    name: "ksa_order_shipped", language: "en", category: "UTILITY",
    body: ["name", "order_no", "courier", "awb"], urlSuffix: "order_no",
    sample: "Good news {{1}}! Order {{2}} has shipped with {{3}}, AWB {{4}}. Track it below. For help, WhatsApp us on +91 76782 32899.",
  },
  "out-for-delivery": {
    name: "ksa_out_for_delivery", language: "en", category: "UTILITY",
    body: ["name", "order_no", "amount_due"],
    sample: "Hi {{1}}, order {{2}} is out for delivery today. Amount to pay on delivery: ₹{{3}} (0 if prepaid). For help, WhatsApp us on +91 76782 32899.",
  },
  "order-delivered": {
    name: "ksa_order_delivered", language: "en", category: "UTILITY",
    body: ["name", "order_no"], quickReplies: ["FIT_OK", "FIT_EXCHANGE"],
    sample: "Delivered! Hi {{1}}, how's the fit on order {{2}}? If the size isn't right, tap below for a free exchange within 7 days. For help, WhatsApp us on +91 76782 32899.",
  },
  "review-request": {
    name: "ksa_review_request", language: "en", category: "UTILITY",
    body: ["name", "order_no"], urlSuffix: "review_ref",
    sample: "Hi {{1}}, how are you finding your Lee Cooper shoes from order {{2}}? A quick rating helps other buyers. It takes 30 seconds. For help, WhatsApp us on +91 76782 32899.",
  },
  "login-code": {
    name: "ksa_login_code", language: "en", category: "AUTHENTICATION",
    body: ["code"], urlSuffix: "code",
    sample: "Meta's fixed authentication template: '{{1}} is your verification code.' with a copy-code button.",
  },
}
