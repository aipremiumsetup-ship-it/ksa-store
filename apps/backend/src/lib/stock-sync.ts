import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { orderSkuKey, parseStockSheet, type SheetCounts, type SheetOrderPairs } from "./stock-sheet"
import { orderNo } from "./order-helpers"

/** Website orders older than this are assumed to be recorded in the sheet already. */
const reconcileFrom = () => {
  const env = process.env.STOCK_RECONCILE_FROM
  const d = env ? new Date(env) : null
  return d && !isNaN(+d) ? d : new Date(Date.now() - 45 * 864e5)
}

export type Unrecorded = { order: string; sku: string; pairs: number; shipped: boolean }

/**
 * Website orders (not cancelled) whose pairs the sheet hasn't marked used against their
 * KSA order number yet. Those pairs are still counted as "available" in the sheet but
 * already belong to a customer, so the website must not sell them again.
 */
export async function websitePairsNotInSheet(container: MedusaContainer, sheetOrders: SheetOrderPairs) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: orders } = await query.graph({
    entity: "order",
    fields: ["id", "display_id", "created_at", "status", "canceled_at", "items.variant_sku", "items.quantity", "fulfillments.id", "fulfillments.canceled_at"],
    filters: { created_at: { $gte: reconcileFrom() } } as any,
  })
  const bySku = new Map<string, number>()
  const list: Unrecorded[] = []
  for (const o of orders as any[]) {
    if (o.status === "canceled" || o.canceled_at) continue
    const no = orderNo(o)
    const shipped = (o.fulfillments ?? []).some((f: any) => !f.canceled_at)
    const qty = new Map<string, number>()
    for (const it of o.items ?? []) if (it.variant_sku?.startsWith("LC-")) qty.set(it.variant_sku, (qty.get(it.variant_sku) ?? 0) + Number(it.quantity))
    for (const [sku, q] of qty) {
      const missing = q - (sheetOrders.get(orderSkuKey(o.display_id, sku)) ?? 0)
      if (missing <= 0) continue
      bySku.set(sku, (bySku.get(sku) ?? 0) + missing)
      list.push({ order: no, sku, pairs: missing, shipped })
    }
  }
  return { bySku, list }
}

/**
 * Makes website stock match the sheet. What shoppers can buy for a SKU is
 *   pairs with blank Use Date  -  website pairs not yet marked in the sheet with their order no.
 * Medusa shows stocked - reserved (reserved = open website orders), so we set
 *   stocked = max(0, sheet - unrecorded) + reserved.
 * This stays right before dispatch, after the order is marked shipped in the dashboard, and
 * after the sheet is updated, in any order. SKUs missing from the sheet go to 0.
 */
export async function applyStockCounts(
  container: MedusaContainer,
  counts: SheetCounts,
  opts: { dryRun?: boolean; unrecorded?: Map<string, number> } = {}
) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const inventory: any = container.resolve(Modules.INVENTORY)
  const { data: items } = await query.graph({
    entity: "inventory_item",
    fields: ["id", "sku", "location_levels.id", "location_levels.location_id", "location_levels.stocked_quantity", "location_levels.reserved_quantity"],
  })
  const updates: any[] = []
  const changes: { sku: string; from: number; to: number; reserved: number }[] = []
  for (const it of items as any[]) {
    const lvl = it.location_levels?.[0]
    if (!lvl || !it.sku?.startsWith("LC-")) continue
    const reserved = Number(lvl.reserved_quantity) || 0
    const to = Math.max(0, (counts.get(it.sku) ?? 0) - (opts.unrecorded?.get(it.sku) ?? 0)) + reserved
    if (Number(lvl.stocked_quantity) === to) continue
    changes.push({ sku: it.sku, from: Number(lvl.stocked_quantity), to, reserved })
    updates.push({ inventory_item_id: it.id, location_id: lvl.location_id, stocked_quantity: to })
  }
  const known = new Set((items as any[]).map((i) => i.sku))
  const notOnSite = [...counts.keys()].filter((s) => !known.has(s))
  if (!opts.dryRun && updates.length) await inventory.updateInventoryLevels(updates)
  return { changed: changes.length, changes, notOnSite }
}

/** Refuses obviously broken sheets so a bad download can't zero the store. */
export function sanityCheck(total: number, previousTotal: number) {
  if (total === 0) return "The sheet has no available pairs. Sync skipped to avoid emptying the store."
  if (previousTotal > 20 && total < previousTotal * 0.5)
    return `The sheet shows ${total} pairs, less than half of the ${previousTotal} on the site. Sync skipped; run it by hand with force if this is right.`
  return null
}

/** Parse + sanity check + apply. Used by the scheduled job, the admin route and the CLI script. */
export async function syncStockFromFile(
  container: MedusaContainer,
  buf: Buffer,
  kind: "xlsx" | "csv",
  opts: { dryRun?: boolean; force?: boolean } = {}
) {
  const { counts, orders, total, unknown } = await parseStockSheet(buf, kind)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: lv } = await query.graph({ entity: "inventory_level", fields: ["stocked_quantity"] })
  const previous = (lv as any[]).reduce((a, l) => a + Number(l.stocked_quantity), 0)
  const problem = sanityCheck(total, previous)
  if (problem && !opts.force) return { ok: false, reason: problem, total, previous, unknown }
  const pending = await websitePairsNotInSheet(container, orders)
  const res = await applyStockCounts(container, counts, { ...opts, unrecorded: pending.bySku })
  // Shipped website orders the sheet doesn't show yet: someone packed them without the order no.
  const shippedNotInSheet = pending.list.filter((p) => p.shipped)
  return { ok: true, total, previous, unknown, ...res, waitingForDispatch: pending.list.filter((p) => !p.shipped), shippedNotInSheet }
}

/** Result of the last real (non dry-run) sync, for the dashboard. Kept in memory only. */
export let lastSync: { at: string; result: any } | null = null
export const rememberSync = (result: any) => { lastSync = { at: new Date().toISOString(), result } }

export const kindOf = (nameOrType: string) => (/csv/i.test(nameOrType) ? "csv" : "xlsx") as "xlsx" | "csv"
