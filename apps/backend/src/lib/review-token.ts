import crypto from "crypto"

/**
 * The review and invoice links in WhatsApp messages carry these tokens, so only the buyer of an
 * order can use them. HMAC of the order id with a server secret; nothing stored.
 */
const secret = () => process.env.REVIEW_LINK_SECRET || process.env.COOKIE_SECRET || "dev-only-review-secret"
const token = (purpose: string, orderId: string) =>
  crypto.createHmac("sha256", secret()).update(`${purpose}:${orderId}`).digest("hex").slice(0, 20)
const valid = (want: string, t: unknown) => {
  const a = Buffer.from(want)
  const b = Buffer.from(String(t ?? ""))
  return a.length === b.length && crypto.timingSafeEqual(a, b)
}

export const reviewToken = (orderId: string) => token("review", orderId)
export const validReviewToken = (orderId: string, t: unknown) => valid(reviewToken(orderId), t)
export const invoiceToken = (orderId: string) => token("invoice", orderId)
export const validInvoiceToken = (orderId: string, t: unknown) => valid(invoiceToken(orderId), t)
