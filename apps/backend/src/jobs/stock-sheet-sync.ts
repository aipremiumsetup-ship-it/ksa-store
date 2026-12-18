import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { kindOf, rememberSync, syncStockFromFile } from "../lib/stock-sync"

/**
 * Pulls the stock sheet every 10 minutes when STOCK_SHEET_URL is set: a direct-download
 * link to the workbook (OneDrive/SharePoint "download=1" link, or a Google Sheets
 * export?format=xlsx|csv link). Website stock then follows the sheet.
 */
/** Turns a Google Drive / Sheets share link into a direct download link. */
export function directUrl(url: string) {
  const sheet = url.match(/docs\.google\.com\/spreadsheets\/d\/([\w-]+)/)
  if (sheet) return `https://docs.google.com/spreadsheets/d/${sheet[1]}/export?format=xlsx`
  const file = url.match(/drive\.google\.com\/(?:file\/d\/|open\?id=)([\w-]+)/)
  if (file) return `https://drive.google.com/uc?export=download&id=${file[1]}`
  return url
}

export default async function stockSheetSync(container: MedusaContainer) {
  const url = process.env.STOCK_SHEET_URL
  if (!url) return
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  try {
    const r = await fetch(directUrl(url), { redirect: "follow" })
    if (!r.ok) throw new Error(`download failed: HTTP ${r.status}`)
    const buf = Buffer.from(await r.arrayBuffer())
    const res = await syncStockFromFile(container, buf, kindOf(r.headers.get("content-type") ?? ""))
    rememberSync(res)
    const missing = (res as any).shippedNotInSheet ?? []
    if (missing.length) logger.warn(`Stock sync: shipped website orders not yet marked in the sheet: ${missing.map((m: any) => `${m.order} ${m.sku} x${m.pairs}`).join("; ")}`)
    if (!res.ok) logger.warn(`Stock sync skipped: ${(res as any).reason}`)
    else logger.info(`Stock sync: ${res.total} pairs in sheet, ${(res as any).changed} SKUs updated`)
    if (res.unknown.length) logger.warn(`Stock sync: rows with unknown colour: ${res.unknown.slice(0, 10).join("; ")}`)
  } catch (e: any) {
    logger.error(`Stock sync failed: ${e.message}`)
  }
}

export const config = { name: "stock-sheet-sync", schedule: "*/10 * * * *" }
