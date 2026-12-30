import { defineRouteConfig } from "@medusajs/admin-sdk"
import { Badge, Button, Container, Heading, Input, Text } from "@medusajs/ui"
import { useCallback, useEffect, useState } from "react"

type Check = { id: string; label: string; state: "ok" | "todo" | "problem"; note: string }
type Preview = {
  blocked: string | null
  orders: { no: string; placed_at: string; status: string; name: string; city: string; phone_end: string }[]
  invoices: number
  reviews: number
  customers: number
}
const BADGE = { ok: ["green", "Ready"], todo: ["orange", "To do"], problem: ["red", "Problem"] } as const

const api = async (path: string, body?: object) => {
  const r = await fetch(path, {
    credentials: "include", method: body ? "POST" : "GET",
    ...(body ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}),
  })
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(j.message || `Error ${r.status}`)
  return j
}

const LaunchPage = () => {
  const [checks, setChecks] = useState<Check[] | null>(null)
  const [preview, setPreview] = useState<Preview | null>(null)
  const [typed, setTyped] = useState("")
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState("")

  const load = useCallback(async () => {
    setChecks(null)
    try {
      const [c, p] = await Promise.all([api("/admin/launch"), api("/admin/launch/reset")])
      setChecks(c.checks)
      setPreview(p)
    } catch (e: any) { setNote(e.message) }
  }, [])
  useEffect(() => { load() }, [load])

  const run = async (fn: () => Promise<string>) => {
    setBusy(true)
    setNote("")
    try { setNote(await fn()); await load() } catch (e: any) { setNote(e.message) } finally { setBusy(false) }
  }

  const connect = () => run(async () => { await api("/admin/launch/whatsapp-subscribe", {}); return "WhatsApp button taps are connected." })

  const reset = () => run(async () => {
    const copy = await fetch("/admin/launch/backup", { credentials: "include" })
    if (!copy.ok) throw new Error("Couldn't save a copy first, so nothing was deleted.")
    const a = document.createElement("a")
    a.href = URL.createObjectURL(await copy.blob())
    a.download = "ksa-trial-orders.json"
    a.click()
    await api("/admin/launch/reset", { confirm: "RESET", orders: preview?.orders.length })
    setTyped("")
    return "Trial orders deleted. The next order will be KSA-100001. A copy is in your Downloads folder."
  })

  const taps = checks?.find((c) => c.id === "whatsapp-taps")
  return (
    <div className="flex flex-col gap-3">
      <Container className="divide-y p-0">
        <div className="flex items-center justify-between px-6 py-4">
          <div>
            <Heading>Launch check</Heading>
            <Text size="small" className="text-ui-fg-subtle">Each line asks the real service whether your settings work. Keys are never shown here.</Text>
          </div>
          <Button size="small" variant="secondary" disabled={!checks || busy} onClick={load}>Check again</Button>
        </div>
        {!checks && !note && <Text size="small" className="px-6 py-4">Checking…</Text>}
        {checks?.map((c) => (
          <div key={c.id} className="flex items-start justify-between gap-4 px-6 py-3">
            <div>
              <Text size="small" weight="plus">{c.label}</Text>
              <Text size="small" className="text-ui-fg-subtle break-words">{c.note}</Text>
            </div>
            <Badge size="2xsmall" color={BADGE[c.state][0]}>{BADGE[c.state][1]}</Badge>
          </div>
        ))}
        {taps && taps.state !== "ok" && (
          <div className="px-6 py-4"><Button size="small" variant="secondary" disabled={busy} onClick={connect}>Connect WhatsApp button taps</Button></div>
        )}
      </Container>
      {note && <Container className="px-6 py-4"><Text size="small" role="status">{note}</Text></Container>}
      {preview && (
        <Container className="divide-y p-0">
          <div className="px-6 py-4">
            <Heading level="h2">Clear trial orders</Heading>
            <Text size="small" className="text-ui-fg-subtle mt-1">
              Do this once, before the live Razorpay keys go in. It deletes every order below for good, with {preview.invoices} GST
              invoice(s), {preview.reviews} review(s) and {preview.customers} buyer record(s), and restarts order and invoice numbers at 1.
              Products, prices, stock and staff logins stay.
            </Text>
          </div>
          {preview.blocked && <Text size="small" className="px-6 py-4">{preview.blocked}</Text>}
          {!preview.blocked && !preview.orders.length && <Text size="small" className="px-6 py-4">No orders. The store is clean.</Text>}
          {!preview.blocked && preview.orders.map((o) => (
            <div key={o.no} className="flex justify-between px-6 py-2">
              <Text size="small">{o.no} · {o.name}, {o.city} · mobile ending {o.phone_end}</Text>
              <Text size="small" className="text-ui-fg-subtle">{o.status}</Text>
            </div>
          ))}
          {!preview.blocked && preview.orders.length > 0 && (
            <div className="flex flex-wrap items-center gap-3 px-6 py-4">
              <Text size="small">If every order above is a test, type RESET:</Text>
              <div className="w-32"><Input size="small" value={typed} onChange={(e) => setTyped(e.target.value)} aria-label="Type RESET to confirm" /></div>
              <Button size="small" variant="danger" disabled={typed !== "RESET" || busy} onClick={reset}>Delete {preview.orders.length} trial order(s)</Button>
            </div>
          )}
        </Container>
      )}
    </div>
  )
}

export const config = defineRouteConfig({ label: "Launch check" })
export default LaunchPage
