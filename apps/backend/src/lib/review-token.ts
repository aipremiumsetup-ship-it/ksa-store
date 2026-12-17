import crypto from "crypto"

/**
 * The review link in the WhatsApp message carries this token, so only the buyer of an
 * order can review it. HMAC of the order id with a server secret; nothing stored.
 */
const secret = () => process.env.REVIEW_LINK_SECRET || process.env.COOKIE_SECRET || "dev-only-review-secret"
export const reviewToken = (orderId: string) =>
  crypto.createHmac("sha256", secret()).update(`review:${orderId}`).digest("hex").slice(0, 20)
export const validReviewToken = (orderId: string, t: unknown) => {
  const want = Buffer.from(reviewToken(orderId))
  const got = Buffer.from(String(t ?? ""))
  return got.length === want.length && crypto.timingSafeEqual(got, want)
}
