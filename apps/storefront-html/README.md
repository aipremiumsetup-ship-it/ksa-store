# KSA storefront — HTML prototype

Static, dependency-free prototype of the ksa-enterprises.com store in the
`luxury-footwear-web-style` mixed look. Open `index.html` through any static
server (`npx http-server .`). Views are hash routes; each maps to a Next.js route
when this is ported onto Medusa.

| File | What it holds |
|---|---|
| `css/site.css` | Design tokens and every component (port to `globals.css`) |
| `js/catalog.js` | Store config, catalog (5 Lee Cooper articles, 14 colourways), image helper |
| `js/app.js` | Shell, cart, router, all views, and the `api` seam |
| `img/p/` | Product photos, 1600x2000 WebP on white, enhanced from the Lee Cooper Institutional Catalogue 2026 (see /mnt/project-files/photos/README) |
| `img/banners/` | Home hero slides (2400x1000) and the bulk-order banner (1920x640), warm leather, no text baked in |
| `img/brand/` | KSA logo: black and white mono lockups, stacked logo, mark |

## Preview vs live

`js/config.js` decides. With `url` empty the store runs on the mock data below (this is the claude.ai preview).
With the Medusa backend url and publishable key filled in, `js/live.js` takes over:

- stock and prices load from Medusa on every page load (articles not published in Medusa are hidden)
- pincode check calls `GET /store/pincode`
- coupons are tried on a scratch Medusa cart
- checkout builds a Medusa cart, picks the prepaid or COD shipping option, opens Razorpay Checkout for online payment, then completes the cart (the backend re-checks the payment with Razorpay itself)
- tracking calls `GET /store/order-status?no=&phone=`

Still mock in live mode: WhatsApp OTP login, bulk enquiry form, newsletter.

## Integration seams (`api` in js/app.js)

| Method | Today | Live |
|---|---|---|
| `checkPincode` | Pincode → state table, ETA by zone | Shiprocket serviceability API via Medusa |
| `applyCoupon` | `WELCOME10` hard-coded | Medusa promotions |
| `placeOrder` | localStorage | Medusa cart → Razorpay order → Checkout.js; paid only on signed webhook. COD → WhatsApp confirm template, 24 h auto-cancel |
| `track` | Simulated, one stage per 2 min | Shiprocket tracking + webhooks |
| `sendOtp` / `verifyOtp` | Code 123456 | WhatsApp Cloud API authentication template, rate-limited |
| `bulkEnquiry` | localStorage | Medusa custom route + admin inbox + WhatsApp/email alert |
| `subscribe` | Validates only | Email list + DPDP consent log |

GST on footwear: 5% if per-pair selling price ≤ ₹2,500 after discount, else 18%.
`gstRate()` applies it per line. Confirm HSN and the rule with the CA.

## Still placeholder (search for `PLACEHOLDER` / class `ph`)
GSTIN, registered address, grievance officer, manufacturer/marketer and country of
origin per article, upper/sole material, selling prices (MRP used), sizes and stock,
high-resolution photos, final policy wording.
