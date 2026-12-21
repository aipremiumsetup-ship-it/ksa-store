/**
 * GST for footwear sold by Kay Ess Ay Enterprises (GSTIN 07AALCK5760B1ZK, Delhi).
 *
 * Rule (from 22 Sep 2025): footwear with a sale value up to ₹2,500 per pair is 5%,
 * above that 18%. The rate is picked per line on the actual per-pair selling price
 * after discounts. Prices on the store are tax-inclusive.
 * Intra-state (ship-to Delhi, state code 07) -> CGST + SGST split equally.
 * Inter-state -> IGST.
 *
 * CONFIRM with the CA: HSN codes per article and the threshold rule.
 */
export const SELLER_STATE_CODE = "07"
export const GST_SLAB_LIMIT = 2500

export const HSN_BY_CATEGORY: Record<string, string> = {
  "lace-ups": "6403", // CONFIRM: leather uppers 6403, synthetic uppers 6402/6404
  "slip-ons": "6403",
  boots: "6403",
}

/**
 * AJ's instruction (21 Dec 2026): charge a flat 5% on every pair, and no GST on the COD charge.
 * Set to null to go back to the legal slab (5% up to ₹2,500 per pair, 18% above). The slab is
 * what the notification rate says from 22 Sep 2025: confirm the flat rate with the CA, because
 * charging 5% on pairs above ₹2,500 under-collects tax if the slab applies.
 */
export const GST_FLAT_RATE: number | null = 0.05
export const gstRate = (unitPriceInclTax: number) =>
  GST_FLAT_RATE ?? (unitPriceInclTax <= GST_SLAB_LIMIT ? 0.05 : 0.18)

/** State name -> GST state code, for place of supply. */
export const STATE_CODES: Record<string, string> = {
  "jammu and kashmir": "01", "himachal pradesh": "02", punjab: "03", chandigarh: "04", uttarakhand: "05",
  haryana: "06", delhi: "07", rajasthan: "08", "uttar pradesh": "09", bihar: "10", sikkim: "11",
  "arunachal pradesh": "12", nagaland: "13", manipur: "14", mizoram: "15", tripura: "16", meghalaya: "17",
  assam: "18", "west bengal": "19", jharkhand: "20", odisha: "21", chhattisgarh: "22", "madhya pradesh": "23",
  gujarat: "24", "dadra and nagar haveli and daman and diu": "26", maharashtra: "27", karnataka: "29", goa: "30",
  lakshadweep: "31", kerala: "32", "tamil nadu": "33", puducherry: "34", "andaman and nicobar islands": "35",
  telangana: "36", "andhra pradesh": "37", ladakh: "38",
}

export const stateCode = (state?: string | null) =>
  STATE_CODES[(state || "").trim().toLowerCase()] ?? null

export type GstLineInput = { title: string; hsn: string; quantity: number; unitPriceInclTax: number; rate?: number }
export type GstLine = GstLineInput & {
  rate: number
  taxable: number
  cgst: number
  sgst: number
  igst: number
  total: number
}

const r2 = (n: number) => Math.round(n * 100) / 100

/** Splits tax-inclusive lines into taxable value and CGST/SGST or IGST. */
/**
 * Delivery and COD charges billed with the shoes are a composite supply, so they take
 * the rate of the principal supply (the highest-rated pair on the invoice). Confirm with the CA.
 */
export function withShippingLine(lines: GstLineInput[], shippingInclTax: number): GstLineInput[] {
  if (!shippingInclTax) return lines
  // AJ (21 Dec 2026): no GST on the delivery / COD charge.
  return [...lines, { title: "Shipping and COD charges", hsn: "996812", quantity: 1, unitPriceInclTax: shippingInclTax, rate: 0 }]
}

export function computeGst(lines: GstLineInput[], shipToState?: string | null) {
  const intra = stateCode(shipToState) === SELLER_STATE_CODE
  const out: GstLine[] = lines.map((l) => {
    const rate = l.rate ?? gstRate(l.unitPriceInclTax)
    const total = r2(l.unitPriceInclTax * l.quantity)
    const taxable = r2(total / (1 + rate))
    const tax = r2(total - taxable)
    return {
      ...l, rate, taxable, total,
      cgst: intra ? r2(tax / 2) : 0,
      sgst: intra ? r2(tax - r2(tax / 2)) : 0,
      igst: intra ? 0 : tax,
    }
  })
  const sum = (k: keyof GstLine) => r2(out.reduce((a, l) => a + (l[k] as number), 0))
  return { intra, lines: out, taxable: sum("taxable"), cgst: sum("cgst"), sgst: sum("sgst"), igst: sum("igst"), total: sum("total") }
}

/** Indian financial year label for a date, e.g. 2026-27. */
export const financialYear = (d = new Date()) => {
  const y = d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1
  return `${y}-${String((y + 1) % 100).padStart(2, "0")}`
}
