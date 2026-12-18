/**
 * Customer-facing order numbers: KSA-<6-7 digit number>-<YYMMDD order date, IST>
 * e.g. KSA-100012-261218. The number is Medusa's display_id + 100000. display_id comes
 * from a database sequence, so two shoppers paying at the same moment always get different
 * numbers; the date makes the number easy to place and harder to guess.
 *
 * Parsing is lenient so customers and the warehouse can type it loosely:
 *   "KSA-100012-261218", "ksa100012", "100012", and old trial numbers like "KSA12".
 */
export const ORDER_BASE = 100000

/** YYMMDD in India time */
export function istYmd(d: string | Date | number) {
  const t = new Date(new Date(d).getTime() + 330 * 60000)
  if (isNaN(+t)) return ""
  return t.toISOString().slice(2, 10).replace(/-/g, "")
}

export function orderNo(o: { display_id?: number | string | null; created_at?: string | Date | null; id?: string }) {
  const id = Number(o?.display_id)
  if (!id) return String(o?.id ?? "")
  const n = `KSA-${ORDER_BASE + id}`
  const ymd = o.created_at ? istYmd(o.created_at) : ""
  return ymd ? `${n}-${ymd}` : n
}

/** -> { displayId, ymd? } or null. ymd is set only if the date part was typed. */
export function parseOrderNo(input: unknown): { displayId: number; ymd?: string } | null {
  const s = String(input ?? "").toUpperCase().replace(/\s+/g, "")
  const m = s.match(/^(?:KSA)?-?(\d{6,7})(?:-(\d{6}))?$/)
  if (m) {
    const displayId = Number(m[1]) - ORDER_BASE
    return displayId > 0 ? { displayId, ymd: m[2] } : null
  }
  const old = s.match(/^KSA-?(\d{1,5})$/) // trial-era numbers (KSA12)
  return old && Number(old[1]) > 0 ? { displayId: Number(old[1]) } : null
}

/** True if the typed number points at this order (date part, when typed, must match). */
export function orderNoMatches(o: { display_id?: any; created_at?: any }, input: unknown) {
  const p = parseOrderNo(input)
  if (!p || p.displayId !== Number(o?.display_id)) return false
  return !p.ymd || !o.created_at || p.ymd === istYmd(o.created_at)
}
