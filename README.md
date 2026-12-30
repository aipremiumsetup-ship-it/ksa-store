# KSA Store

Online store for Kay Ess Ay Enterprises Pvt. Ltd. (Lee Cooper formal shoes), to run on ksa-enterprises.com.

| Folder | What it is |
| --- | --- |
| `apps/backend` | Medusa v2 commerce backend: catalog, cart, orders, stock, Razorpay, Shiprocket, WhatsApp, GST invoices |
| `apps/storefront-html` | The storefront (static HTML/JS). Set the backend url and publishable key in `js/config.js` to run it on live data; leave them empty for the mock preview |
| `tools/` | One-off helpers, e.g. the stock sheet converter |

## Run the backend locally

```bash
npm install
cp apps/backend/.env.template apps/backend/.env   # fill in values; never commit .env
cd apps/backend
npx medusa db:create --db ksa && npx medusa db:migrate   # migrates and seeds the KSA catalog
npx medusa develop                                        # http://localhost:9000
```

With no Razorpay, Shiprocket or WhatsApp keys the backend runs in test mode: Shiprocket calls are logged instead of sent, and WhatsApp sends fail quietly.

## What's built in the backend

- **Payments**: Razorpay provider (`src/modules/razorpay`) plus Cash on Delivery. Webhook: `/hooks/payment/razorpay_razorpay`.
- **Shipping**: Shiprocket provider (`src/modules/shiprocket`): free above ₹999, else ₹79; COD adds ₹49. Pincode check at `GET /store/pincode?pin=`. Tracking webhook `/hooks/shiprocket` (expose it at a path without "shiprocket" in it).
- **WhatsApp**: Cloud API provider (`src/modules/whatsapp`), templates in `src/lib/whatsapp-templates.ts`. COD orders get a Confirm/Cancel message; unconfirmed COD orders auto-cancel after 24 hours. Webhook `/hooks/whatsapp`.
- **Order tracking**: `GET /store/order-status?no=KSA12&phone=98xxxxxxxx` (order number and delivery mobile must match).
- **GST invoices**: `src/modules/gst-invoice`. Flat 5% per pair and no GST on the COD charge (`GST_FLAT_RATE` in `lib/gst.ts`; null = legal slab); CGST+SGST inside Delhi, IGST outside. Numbered `KSA/26-27/000001` (16 characters, the GST limit). A cancelled order that was invoiced gets a credit note, `CN/26-27/000001`. Buyers open the PDF at `GET /documents/invoice` from their WhatsApp link or the browser they ordered in.
- **Launch check** (dashboard, `/app/launch`): shows which live settings really work, connects WhatsApp button taps, and clears trial orders once. The clear-out refuses to run when live Razorpay keys or Shiprocket are set.
- **Stock from the stock sheet**: website stock follows `Stock_Sheet.xlsm` (a pair counts while its Use Date is blank).
  - Automatic: put the sheet in Google Drive (shared as "Anyone with the link: Viewer") and set `STOCK_SHEET_URL` to its share link; it syncs every 10 minutes. Google Sheets links work too.
  - Text codes in Use Date (e.g. `AK`, `Spx`) count as sold unless listed in `STOCK_IN_HAND_CODES`.
  - By hand: `npx medusa exec ./src/scripts/sync-stock.ts path/to/Stock_Sheet.xlsm dry` (drop `dry` to apply), or `POST /admin/stock-sync`.
  - Fill Use Date when a pair is **dispatched**, not when it's ordered. Website orders are held back automatically until dispatch.
  - A sync that would cut stock by more than half is refused unless forced.

## Catalog notes

Article 3092 (Driving Loafer) comes from the Lee Cooper Institutional Sales Catalogue 2026. MRP ₹2,999.

## Still to confirm before launch

Selling prices (MRP used now), HSN codes and the shipping GST treatment with the CA, Lee Cooper's written OK for selling direct, Razorpay KYC, a Shiprocket API user, Meta WhatsApp template approval, and high-resolution product photos.
