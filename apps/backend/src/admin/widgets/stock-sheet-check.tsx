import { defineWidgetConfig } from "@medusajs/admin-sdk"
import { Badge, Container, Heading, Text } from "@medusajs/ui"
import { useEffect, useState } from "react"

type Row = { order: string; sku: string; pairs: number }
type Last = { configured: boolean; last: { at: string; result: { ok: boolean; reason?: string; shippedNotInSheet?: Row[]; waitingForDispatch?: Row[] } } | null }

/**
 * Orders page: which website orders the stock sheet doesn't show yet.
 * "Shipped, not in sheet" means someone packed the order without the KSA order no in the
 * stock macro. The website keeps those pairs off sale until the sheet row is fixed.
 */
const StockSheetCheck = () => {
  const [d, setD] = useState<Last | null>(null)
  useEffect(() => {
    fetch("/admin/stock-sync", { credentials: "include" }).then((r) => r.json()).then(setD).catch(() => setD(null))
  }, [])
  if (!d?.configured) return null
  const r = d.last?.result
  const shipped = r?.shippedNotInSheet ?? []
  const waiting = r?.waitingForDispatch ?? []
  const list = (rows: Row[]) => rows.map((x) => `${x.order} (${x.sku} × ${x.pairs})`).join(", ")
  return (
    <Container className="px-6 py-4">
      <div className="flex items-center gap-2">
        <Heading level="h2">Stock sheet check</Heading>
        {shipped.length ? <Badge color="orange">{shipped.length} to fix</Badge> : <Badge color="green">OK</Badge>}
      </div>
      {!d.last && <Text size="small" className="mt-2">Waiting for the first sync (runs every 10 minutes).</Text>}
      {r && !r.ok && <Text size="small" className="mt-2">Last sync skipped: {r.reason}</Text>}
      {shipped.length > 0 && (
        <Text size="small" className="mt-2">
          Shipped but not marked in the stock sheet with their order number: {list(shipped)}. In the sheet, search the
          website SKU, enter the order number and press Mark Used. These pairs stay off sale until then.
        </Text>
      )}
      {waiting.length > 0 && (
        <Text size="small" className="mt-2 text-ui-fg-subtle">Waiting for dispatch: {list(waiting)}.</Text>
      )}
      {d.last && <Text size="xsmall" className="mt-2 text-ui-fg-muted">Last sync {new Date(d.last.at).toLocaleString("en-IN")}</Text>}
    </Container>
  )
}

export const config = defineWidgetConfig({ zone: "order.list.before" })
export default StockSheetCheck
