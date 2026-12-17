import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { parseStockSheet, type SheetCounts } from "./stock-sheet"

/**
 * Makes website stock match the sheet: stocked_quantity = pairs in the warehouse.
 * Medusa keeps open website orders as reservations, so what shoppers can buy is
 * sheet count minus orders not yet dispatched. SKUs missing from the sheet go to 0.
 */
export async function applyStockCounts(container: MedusaContainer, counts: SheetCounts, opts: { dryRun?: boolean } = {}) {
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
    const to = counts.get(it.sku) ?? 0
    if (Number(lvl.stocked_quantity) === to) continue
    changes.push({ sku: it.sku, from: Number(lvl.stocked_quantity), to, reserved: Number(lvl.reserved_quantity) })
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
  const { counts, total, unknown } = await parseStockSheet(buf, kind)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: lv } = await query.graph({ entity: "inventory_level", fields: ["stocked_quantity"] })
  const previous = (lv as any[]).reduce((a, l) => a + Number(l.stocked_quantity), 0)
  const problem = sanityCheck(total, previous)
  if (problem && !opts.force) return { ok: false, reason: problem, total, previous, unknown }
  const res = await applyStockCounts(container, counts, opts)
  return { ok: true, total, previous, unknown, ...res }
}

export const kindOf = (nameOrType: string) => (/csv/i.test(nameOrType) ? "csv" : "xlsx") as "xlsx" | "csv"
