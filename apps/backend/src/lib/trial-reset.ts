import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { isTrialRun } from "./trial"
import { orderNo } from "./order-no"

/**
 * One-time clean-up before launch: every order placed during the trial, with its payments,
 * invoices, reviews and buyer details, is removed and the counters restart, so the first real
 * order is KSA-100001 and the first invoice is KSA/26-27/000001.
 *
 * This is raw SQL on purpose. Restarting order numbers is not possible through Medusa's
 * services, and one transaction means it either all happens or nothing changes.
 *
 * TRUNCATE is used WITHOUT cascade: if any table outside this list still points at these rows,
 * Postgres refuses and nothing is deleted. Products, prices, stock, settings and staff logins
 * are not in the list and are never touched.
 */
const TABLES = [
  "order", "order_address", "order_cart", "order_change", "order_change_action", "order_claim", "order_claim_item",
  "order_claim_item_image", "order_credit_line", "order_exchange", "order_exchange_item", "order_fulfillment", "order_item",
  "order_line_item", "order_line_item_adjustment", "order_line_item_tax_line", "order_payment_collection", "order_promotion",
  "order_shipping", "order_shipping_method", "order_shipping_method_adjustment", "order_shipping_method_tax_line",
  "order_summary", "order_transaction", "return", "return_item", "return_fulfillment",
  "cart", "cart_address", "cart_line_item", "cart_line_item_adjustment", "cart_line_item_tax_line", "cart_payment_collection",
  "cart_promotion", "cart_shipping_method", "cart_shipping_method_adjustment", "cart_shipping_method_tax_line", "credit_line",
  "payment_collection", "payment_collection_payment_providers", "payment_session", "payment", "capture", "refund",
  "reservation_item", "fulfillment", "fulfillment_address", "fulfillment_item", "fulfillment_label",
  "customer", "customer_address", "customer_group_customer", "customer_account_holder",
  "notification", "gst_invoice", "product_review",
]
const SEQUENCES = ["order_display_id_seq", "return_display_id_seq", "order_exchange_display_id_seq", "order_claim_display_id_seq"]
const SITE = "https://ksa-enterprises.com"

/** Why the reset may not run now, or null. Once live payments or a real courier are on, orders can be real. */
export function resetBlocked(): string | null {
  if (String(process.env.RAZORPAY_KEY_ID ?? "").startsWith("rzp_live_"))
    return "Live Razorpay keys are set, so orders may be real. The trial reset is switched off."
  if (!isTrialRun()) return "Shiprocket is connected, so orders may be real. The trial reset is switched off."
  return null
}

const db = (container: MedusaContainer): any => container.resolve(ContainerRegistrationKeys.PG_CONNECTION)

const existing = async (knex: any): Promise<string[]> => {
  const { rows } = await knex.raw("select table_name from information_schema.tables where table_schema = current_schema() and table_name = any(?)", [TABLES])
  return rows.map((r: any) => r.table_name)
}

/** What would be deleted, for the person to check first. */
export async function previewReset(container: MedusaContainer) {
  const knex = db(container)
  const { rows } = await knex.raw(`
    select o.display_id, o.created_at, o.status, a.first_name, a.last_name, a.city, right(regexp_replace(coalesce(a.phone, ''), '\\D', '', 'g'), 4) as phone_end
    from "order" o left join order_address a on a.id = o.shipping_address_id order by o.display_id`)
  const count = async (t: string) => Number((await knex.raw(`select count(*) c from "${t}"`)).rows[0].c)
  return {
    orders: rows.map((r: any) => ({
      no: orderNo(r), placed_at: r.created_at, status: r.status,
      name: [r.first_name, r.last_name].filter(Boolean).join(" "), city: r.city, phone_end: r.phone_end,
    })),
    invoices: await count("gst_invoice"),
    reviews: await count("product_review"),
    customers: await count("customer"),
  }
}

/** Every row the reset would delete, as JSON, so there is a copy to keep. */
export async function backupTrialData(container: MedusaContainer) {
  const knex = db(container)
  const tables: Record<string, unknown[]> = {}
  for (const t of await existing(knex)) tables[t] = (await knex.raw(`select * from "${t}"`)).rows
  return { taken_at: new Date().toISOString(), tables }
}

export async function runReset(container: MedusaContainer, expectedOrders: number) {
  const knex = db(container)
  await knex.transaction(async (trx: any) => {
    // Fail quickly instead of hanging if a checkout is being written at this moment.
    await trx.raw("set local lock_timeout = '10s'")
    await trx.raw(`lock table "order" in access exclusive mode`)
    const n = Number((await trx.raw(`select count(*) c from "order"`)).rows[0].c)
    if (n !== expectedOrders) throw new Error(`The order list changed (${n} now, ${expectedOrders} when you looked). Nothing was deleted. Check the list again.`)
    const names = await existing(trx)
    await trx.raw(`truncate table ${names.map((t) => `"${t}"`).join(", ")}`)
    for (const s of SEQUENCES) await trx.raw(`alter sequence if exists "${s}" restart with 1`)
    // No orders left, so nothing is reserved. The stock sync that follows sets what is on hand.
    await trx.raw(`update inventory_level set reserved_quantity = 0, raw_reserved_quantity = '{"value": "0", "precision": 20}'::jsonb, updated_at = now()`)
    // Photos in the dashboard still point at the trial address; move them to the real one.
    for (const [t, c] of [["product", "thumbnail"], ["product_variant", "thumbnail"], ["inventory_item", "thumbnail"], ["image", "url"]])
      await trx.raw(`update "${t}" set "${c}" = regexp_replace("${c}", '^https://[^/]+[.]workers[.]dev/', '${SITE}/') where "${c}" ~ '^https://[^/]+[.]workers[.]dev/'`)
  })
}
