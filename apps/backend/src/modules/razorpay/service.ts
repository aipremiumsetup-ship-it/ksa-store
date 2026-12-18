import Razorpay from "razorpay"
import {
  validatePaymentVerification,
  validateWebhookSignature,
} from "razorpay/dist/utils/razorpay-utils"
import {
  AbstractPaymentProvider,
  MedusaError,
  PaymentActions,
  PaymentSessionStatus,
} from "@medusajs/framework/utils"
import type {
  AuthorizePaymentInput, AuthorizePaymentOutput, CancelPaymentInput, CancelPaymentOutput,
  CapturePaymentInput, CapturePaymentOutput, DeletePaymentInput, DeletePaymentOutput,
  GetPaymentStatusInput, GetPaymentStatusOutput, InitiatePaymentInput, InitiatePaymentOutput,
  ProviderWebhookPayload, RefundPaymentInput, RefundPaymentOutput, RetrievePaymentInput,
  RetrievePaymentOutput, UpdatePaymentInput, UpdatePaymentOutput, WebhookActionResult, Logger,
} from "@medusajs/framework/types"

type Options = {
  keyId: string
  keySecret: string
  webhookSecret: string
  /** Razorpay auto-capture is the norm in India; keep true unless you capture on dispatch. */
  autoCapture?: boolean
}

const toPaise = (amount: unknown) => Math.round(Number(amount) * 100)
const fromPaise = (paise: number) => paise / 100

/**
 * Razorpay payment provider for Medusa v2.
 *
 * Flow: initiatePayment creates a Razorpay Order (session id in notes) ->
 * storefront opens Razorpay Checkout with that order_id -> on success the
 * storefront stores {razorpay_payment_id, razorpay_signature} in the session
 * (data.client, untrusted) -> authorizePayment verifies the signature with the
 * key secret AND re-reads the payment from Razorpay's API before trusting it.
 * The signed webhook (payment.captured / order.paid / payment.failed) is the
 * backstop when the buyer closes the tab before the storefront reports back.
 * No card data ever touches this server.
 */
class RazorpayProviderService extends AbstractPaymentProvider<Options> {
  static identifier = "razorpay"

  protected options_: Options
  protected logger_: Logger

  // Keys may be missing on a fresh server (COD still works); online payment is refused until they are set.
  static validateOptions(_options: Record<string, unknown>) {}

  private rzp_?: Razorpay
  protected get client_(): Razorpay {
    for (const k of ["keyId", "keySecret", "webhookSecret"] as const) {
      if (!this.options_[k]) {
        throw new MedusaError(MedusaError.Types.NOT_ALLOWED, `Online payment is not set up yet (Razorpay ${k} missing)`)
      }
    }
    return (this.rzp_ ??= new Razorpay({ key_id: this.options_.keyId, key_secret: this.options_.keySecret }))
  }

  constructor(container: { logger: Logger }, options: Options) {
    super(container, options)
    this.options_ = { autoCapture: true, ...options }
    this.logger_ = container.logger
  }

  private mapPaymentStatus(status?: string): PaymentSessionStatus {
    switch (status) {
      case "captured": return PaymentSessionStatus.CAPTURED
      case "authorized": return PaymentSessionStatus.AUTHORIZED
      case "failed": return PaymentSessionStatus.ERROR
      case "refunded": return PaymentSessionStatus.CAPTURED
      default: return PaymentSessionStatus.PENDING
    }
  }

  /** Newest successful payment for a Razorpay order, if any. */
  private async latestPayment(orderId: string) {
    const res: any = await this.client_.orders.fetchPayments(orderId)
    const items: any[] = res?.items ?? []
    return (
      items.find((p) => p.status === "captured") ??
      items.find((p) => p.status === "authorized") ??
      items[0]
    )
  }

  async initiatePayment({ amount, currency_code, data, context }: InitiatePaymentInput): Promise<InitiatePaymentOutput> {
    if (currency_code.toLowerCase() !== "inr") {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "Razorpay is configured for INR only")
    }
    const sessionId = (data?.session_id as string) ?? context?.idempotency_key
    const order: any = await this.client_.orders.create({
      amount: toPaise(amount),
      currency: "INR",
      receipt: String(sessionId).slice(0, 40),
      notes: { session_id: String(sessionId) },
    })
    return {
      id: order.id,
      status: PaymentSessionStatus.PENDING,
      data: {
        razorpay_order_id: order.id,
        amount: order.amount,
        currency: order.currency,
        session_id: sessionId,
        key_id: this.options_.keyId, // public key, needed by Checkout.js
      },
    }
  }

  async updatePayment({ amount, data }: UpdatePaymentInput): Promise<UpdatePaymentOutput> {
    // Razorpay orders are immutable: a new amount needs a new order.
    if (amount !== undefined && toPaise(amount) !== Number(data?.amount)) {
      const order: any = await this.client_.orders.create({
        amount: toPaise(amount),
        currency: "INR",
        receipt: String(data?.session_id ?? "").slice(0, 40),
        notes: { session_id: String(data?.session_id ?? "") },
      })
      return { status: PaymentSessionStatus.PENDING, data: { ...data, razorpay_order_id: order.id, amount: order.amount } }
    }
    return { status: PaymentSessionStatus.PENDING, data }
  }

  async authorizePayment({ data }: AuthorizePaymentInput): Promise<AuthorizePaymentOutput> {
    const orderId = data?.razorpay_order_id as string
    const client = (data?.client ?? {}) as Record<string, string>
    if (!orderId) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Missing Razorpay order id")

    // 1. If the storefront reported a payment, its signature must verify.
    if (client.razorpay_payment_id) {
      const ok = validatePaymentVerification(
        { order_id: orderId, payment_id: client.razorpay_payment_id },
        client.razorpay_signature ?? "",
        this.options_.keySecret
      )
      if (!ok) {
        this.logger_.warn(`Razorpay signature mismatch for order ${orderId}`)
        return { status: PaymentSessionStatus.ERROR, data }
      }
    }
    // 2. Never trust the browser alone: read the payment from Razorpay.
    const payment = await this.latestPayment(orderId)
    if (!payment) return { status: PaymentSessionStatus.PENDING, data }
    if (payment.amount !== Number(data?.amount)) {
      this.logger_.error(`Razorpay amount mismatch on ${orderId}: ${payment.amount} vs ${data?.amount}`)
      return { status: PaymentSessionStatus.ERROR, data }
    }
    return {
      status: this.mapPaymentStatus(payment.status),
      data: { ...data, razorpay_payment_id: payment.id, method: payment.method, payment_status: payment.status },
    }
  }

  async capturePayment({ data }: CapturePaymentInput): Promise<CapturePaymentOutput> {
    const id = data?.razorpay_payment_id as string
    const p: any = await this.client_.payments.fetch(id)
    if (p.status === "captured") return { data: { ...data, payment_status: "captured" } }
    const captured: any = await this.client_.payments.capture(id, p.amount, "INR")
    return { data: { ...data, payment_status: captured.status } }
  }

  async refundPayment({ amount, data }: RefundPaymentInput): Promise<RefundPaymentOutput> {
    const id = data?.razorpay_payment_id as string
    if (!id) throw new MedusaError(MedusaError.Types.INVALID_DATA, "No Razorpay payment to refund")
    const refund: any = await this.client_.payments.refund(id, { amount: toPaise(amount), speed: "normal" })
    return { data: { ...data, last_refund_id: refund.id } }
  }

  async cancelPayment({ data }: CancelPaymentInput): Promise<CancelPaymentOutput> {
    // Unpaid Razorpay orders simply expire; nothing to call.
    return { data }
  }

  async deletePayment({ data }: DeletePaymentInput): Promise<DeletePaymentOutput> {
    return { data }
  }

  async getPaymentStatus({ data }: GetPaymentStatusInput): Promise<GetPaymentStatusOutput> {
    const orderId = data?.razorpay_order_id as string
    if (!orderId) return { status: PaymentSessionStatus.PENDING, data }
    const p = await this.latestPayment(orderId)
    return { status: this.mapPaymentStatus(p?.status), data }
  }

  async retrievePayment({ data }: RetrievePaymentInput): Promise<RetrievePaymentOutput> {
    const id = data?.razorpay_payment_id as string
    if (!id) return { data }
    const p: any = await this.client_.payments.fetch(id)
    return { data: { ...data, amount: fromPaise(p.amount), payment_status: p.status } }
  }

  async getWebhookActionAndData(payload: ProviderWebhookPayload["payload"]): Promise<WebhookActionResult> {
    const signature = payload.headers["x-razorpay-signature"] as string
    const raw = payload.rawData?.toString() ?? ""
    if (!signature || !validateWebhookSignature(raw, signature, this.options_.webhookSecret)) {
      throw new MedusaError(MedusaError.Types.UNAUTHORIZED, "Invalid Razorpay webhook signature")
    }
    const event = payload.data as any
    const payment = event?.payload?.payment?.entity
    const sessionId = payment?.notes?.session_id ?? event?.payload?.order?.entity?.notes?.session_id
    // Orders not created by this store carry no session id: ignore them.
    if (!sessionId) return { action: PaymentActions.NOT_SUPPORTED }
    const amount = fromPaise(payment?.amount ?? event?.payload?.order?.entity?.amount_paid ?? 0)
    switch (event.event) {
      case "payment.authorized":
        return { action: PaymentActions.AUTHORIZED, data: { session_id: sessionId, amount } }
      case "payment.captured":
      case "order.paid":
        return { action: PaymentActions.SUCCESSFUL, data: { session_id: sessionId, amount } }
      case "payment.failed":
        return { action: PaymentActions.FAILED, data: { session_id: sessionId, amount } }
      default:
        return { action: PaymentActions.NOT_SUPPORTED }
    }
  }
}

export default RazorpayProviderService
