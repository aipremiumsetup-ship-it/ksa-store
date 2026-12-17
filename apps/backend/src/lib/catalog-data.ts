/** KSA catalog (from "Shoes Articles.pdf"). Prices = MRP until AJ sets selling prices. */
export const EU_TO_UK: Record<string, number> = { "39": 5, "40": 6, "41": 7, "42": 8, "43": 9, "44": 10, "45": 11 }
export const SIZES = Object.keys(EU_TO_UK)
export const COLOUR_CODE: Record<string, string> = { Black: "BLK", Tan: "TAN", Brown: "BRN", Jacobin: "JAC" }

export type Article = {
  id: string; title: string; handle: string; category: "lace-ups" | "slip-ons" | "boots" | "loafers"
  mrp: number; price: number; colours: string[]; images: Record<string, number>; description: string
  /** Kept as a draft (not on sale) until its price and photos are confirmed. */
  draft?: boolean
}

export const ARTICLES: Article[] = [
  { id: "1473", title: "Lee Cooper 1473 Lace-up Derby", handle: "lee-cooper-1473-lace-up-derby", category: "lace-ups",
    mrp: 2999, price: 2999, colours: ["Black", "Tan", "Brown", "Jacobin"], images: { Black: 4, Tan: 4, Brown: 4, Jacobin: 4 },
    description: "A plain-toe derby with open lacing, a softly rounded toe and a stacked heel. Textured finish on the quarters, cushioned footbed inside." },
  { id: "1474", title: "Lee Cooper 1474 Slip-on", handle: "lee-cooper-1474-slip-on", category: "slip-ons",
    mrp: 2999, price: 2999, colours: ["Black", "Tan", "Brown"], images: { Black: 3, Tan: 3, Brown: 1 },
    description: "A laceless formal shoe with twin elastic gussets, so it slips on in a second and still looks sharp under a suit." },
  { id: "9519", title: "Lee Cooper 9519 Lace-up Ankle Boot", handle: "lee-cooper-9519-lace-up-ankle-boot", category: "boots",
    mrp: 3299, price: 3299, colours: ["Black", "Brown"], images: { Black: 4, Brown: 4 },
    description: "A mid-height lace-up boot with a padded collar and a deep-lugged rubber sole." },
  { id: "2157", title: "Lee Cooper 2157 Derby", handle: "lee-cooper-2157-derby", category: "lace-ups",
    mrp: 2599, price: 2599, colours: ["Black", "Brown"], images: { Black: 4, Brown: 4 },
    description: "A clean five-eyelet derby with a sleek, slightly elongated toe." },
  // From the Lee Cooper Institutional Sales Catalogue 2026. MRP TO CONFIRM with AJ (2,999 is a stand-in).
  { id: "3092", title: "Lee Cooper 3092 Driving Loafer", handle: "lee-cooper-3092-driving-loafer", category: "loafers",
    mrp: 2999, price: 2999, colours: ["Black", "Brown"], images: { Black: 4, Brown: 4 }, draft: true,
    description: "A soft moccasin-style driving loafer with a hand-stitched moc toe, leather lining and a grippy rubber driving sole." },
]

export const skuOf = (articleId: string, colour: string, eu: string) => `LC-${articleId}-${COLOUR_CODE[colour]}-${eu}`
