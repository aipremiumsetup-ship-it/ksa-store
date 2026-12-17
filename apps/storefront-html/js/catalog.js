/* =====================================================================
   STORE CONFIG + CATALOGUE
   Source: "KSA Enterprises Pvt Ltd - Introduction - v2" deck and the
   "Shoes Articles" catalog PDF and the Lee Cooper Institutional Sales Catalogue 2026 (1473, 1474, 9519, 2157, 3092).
   Fields marked PLACEHOLDER were not in those files and need AJ's input.
   At integration this file is replaced by Medusa Store API calls
   (GET /store/products, /store/product-categories, /store/regions).
   ===================================================================== */
window.STORE = {
  name: "KSA",
  legalName: "Kay Ess Ay Enterprises Pvt. Ltd.",
  partnerBrand: "Lee Cooper",
  gstin: "GSTIN 07AALCK5760B1ZK",                    // from GST REG-06 (amended 22 Dec 2025)
  address: "Shop No. 4, House No. 4, Block B, Saraswati Vihar, New Delhi 110034", // principal place of business per GST certificate
  warehouse: "Fulfilment centre, Pitampura, Delhi",
  email: "sales@ksa-enterprises.com",                // from deck; consider a separate care@ mailbox
  phone: "+91 76782 32899",                          // from deck
  whatsapp: "917678232899",                          // confirmed by AJ, 17 Dec 2026
  manufacturer: "Manufacturer / marketer name and address as printed on the box", // PLACEHOLDER (Legal Metrology)
  freeShipAbove: 999,
  shippingFee: 79,
  codFee: 49,
  codMaxOrder: 5000,
  originPinPrefix: "11",                             // Delhi fulfilment centre
  // Real Amazon rating for these articles, copied from your Amazon listing (never estimated).
  // Leave rating null to hide the Amazon line on the live site.
  amazon: { rating: null, count: null, url: "" }      // PLACEHOLDER: AJ to fill from the Amazon listing
};

window.COLOURS = { Black: "#1c1c1c", Tan: "#a5652f", Brown: "#4a3328", Jacobin: "#5a2a33" };

/* Products = catalog articles; colours = variants with their photos.
   price = MRP from the catalog until AJ sets selling prices.
   STOCK = pairs available (Use Date blank) in AJ's Stock_Sheet.xlsm, 17 Dec 2026,
   keyed article -> colour -> EU size. NOTE: the same pool also sells on Amazon,
   so live stock must come from one shared inventory (Medusa) at integration. */
window.SIZES = ["39", "40", "41", "42", "43", "44", "45"];
window.EU_TO_UK = { 39: 5, 40: 6, 41: 7, 42: 8, 43: 9, 44: 10, 45: 11 };
const STOCK_SHEET = {"1473": {"Black": {"39": 5, "40": 6, "41": 14, "42": 8, "43": 6, "44": 5, "45": 5}, "Brown": {"39": 2, "40": 3, "41": 4, "43": 5, "44": 5, "45": 2}, "Jacobin": {"39": 2, "41": 1, "45": 1}, "Tan": {"40": 3, "41": 4, "42": 5, "43": 8, "44": 5, "45": 1}}, "1474": {"Black": {"40": 1, "41": 1, "42": 4, "43": 2, "44": 3, "45": 4}, "Brown": {"39": 3, "40": 3, "41": 4, "42": 2, "43": 4, "44": 6, "45": 3}, "Tan": {"39": 1, "44": 1}}, "2157": {"Black": {"39": 1, "40": 2, "41": 2, "42": 3, "43": 1, "44": 3, "45": 1}, "Brown": {"39": 1, "40": 2, "41": 3, "42": 2, "43": 2, "44": 2, "45": 1}}, "3092": {"Brown": {"40": 1}}, "9519": {"Black": {"40": 2, "41": 6, "42": 3, "43": 3, "44": 5, "45": 3}, "Brown": {"40": 3, "41": 8, "42": 8, "43": 9, "44": 10, "45": 6}}};
const IMG = (art, col, n) => Array.from({ length: n }, (_, i) => `img/p/${art}-${col.toLowerCase()}-${i + 1}.webp`);
window.PRODUCTS = [
  { id: "1473", title: "Lee Cooper 1473 Lace-up Derby", cat: "lace-ups", gender: "men", mrp: 2999, price: 2999, isNew: true, best: true,
    colours: ["Black", "Tan", "Brown", "Jacobin"],
    images: { Black: IMG(1473, "Black", 4), Tan: IMG(1473, "Tan", 4), Brown: IMG(1473, "Brown", 3), Jacobin: IMG(1473, "Jacobin", 4) },
    blurb: "A plain-toe derby with open lacing, a softly rounded toe and a stacked heel. Textured finish on the quarters, cushioned footbed inside. Four colours, from boardroom black to a deep wine Jacobin." },
  { id: "1474", title: "Lee Cooper 1474 Slip-on", cat: "slip-ons", gender: "men", mrp: 2999, price: 2999, isNew: true, best: true,
    colours: ["Black", "Tan", "Brown", "Jacobin"],
    images: { Black: IMG(1474, "Black", 3), Tan: IMG(1474, "Tan", 3), Brown: IMG(1474, "Brown", 3), Jacobin: IMG(1474, "Jacobin", 3) },
    blurb: "A laceless formal shoe with twin elastic gussets, so it slips on in a second and still looks sharp under a suit. Polished finish, almond toe." },
  { id: "9519", title: "Lee Cooper 9519 Lace-up Ankle Boot", cat: "boots", gender: "men", mrp: 3299, price: 3299, best: true,
    colours: ["Black", "Brown"],
    images: { Black: IMG(9519, "Black", 4), Brown: IMG(9519, "Brown", 4) },
    blurb: "A mid-height lace-up boot with a padded collar and a deep-lugged rubber sole. Smart enough for the office, sturdy enough for monsoon streets." },
  { id: "2157", title: "Lee Cooper 2157 Derby", cat: "lace-ups", gender: "men", mrp: 2599, price: 2599, isNew: true,
    colours: ["Black", "Brown"],
    images: { Black: IMG(2157, "Black", 4), Brown: IMG(2157, "Brown", 4) },
    blurb: "A clean five-eyelet derby with a sleek, slightly elongated toe. The everyday formal shoe at the friendliest price in the range." },
  // MRP 2,999 confirmed by AJ (17 Dec 2026).
  { id: "3092", title: "Lee Cooper 3092 Driving Loafer", cat: "loafers", gender: "men", mrp: 2999, price: 2999, isNew: true,
    colours: ["Black", "Brown"],
    images: { Black: IMG(3092, "Black", 4), Brown: IMG(3092, "Brown", 4) },
    blurb: "A soft moccasin-style driving loafer with a hand-stitched moc toe, leather lining and a grippy rubber driving sole. Made for long drives and easy weekends." }
];
// Specs from the Lee Cooper Institutional Sales Catalogue 2026.
const SPECS = {
  "1473": { material: "Genuine leather", sole: "TPR / rubber", lining: "Synthetic, cushioned", heel: "Flat / low", toe: "Rounded, slightly pointed", closure: "Lace-up", occasion: "Formal / party wear" },
  "1474": { material: "Premium leather, refined finish", sole: "TPR / rubber", lining: "Synthetic, cushioned", heel: "Flat / low", toe: "Rounded, slightly pointed", closure: "Slip-on", occasion: "Formal / uniform / dress" },
  "9519": { material: "Premium leather, refined finish", sole: "TPR / rubber", lining: "Synthetic, cushioned", heel: "Flat / low", toe: "Round", closure: "Lace-up", occasion: "Casual / outdoor" },
  "2157": { material: "Genuine leather", sole: "Polyurethane (PU)", lining: "Synthetic, cushioned", heel: "Flat / low", toe: "Rounded, slightly pointed", closure: "Lace-up", occasion: "Formal / party wear" },
  "3092": { material: "Genuine leather", sole: "Rubber driving sole", lining: "Leather", heel: "Flat", toe: "Round, moc-toe stitch", closure: "Slip-on", occasion: "Casual / loafers" },
};
window.PRODUCTS.forEach(p => { p.stock = STOCK_SHEET[p.id] || {}; Object.assign(p, SPECS[p.id] || {}); });

window.CATEGORIES = [
  { id: "lace-ups", name: "Lace-ups", img: "img/cat/cat-lace-ups.webp" },
  { id: "slip-ons", name: "Slip-ons", img: "img/cat/cat-slip-ons.webp" },
  { id: "boots", name: "Boots", img: "img/cat/cat-boots.webp" },
  { id: "loafers", name: "Loafers", img: "img/cat/cat-loafers.webp" },
  { id: "formal", name: "All formal shoes", img: "img/cat/cat-formal.webp" }
];

/* Image helper. Accepts a product (or id) and a colour; i = photo index.
   Studio shots sit on the grey ground via multiply; the last photo of most
   variants is a lifestyle shot and is shown as-is. */
window.shoeArt = function (p, colour, opts = {}) {
  if (typeof p === "string") p = window.PRODUCTS.find(x => x.id === p);
  const list = p.images[colour] || p.images[p.colours[0]];
  const i = Math.min(opts.i || 0, list.length - 1);
  const fit = (p.fit && p.fit[colour]) || "cover";
  return `<img src="${list[i]}" alt="${opts.label || p.title + " in " + colour}" loading="lazy" decoding="async" class="ph-img" style="object-fit:${fit}">`;
};
