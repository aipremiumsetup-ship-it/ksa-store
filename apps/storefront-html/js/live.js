/* =====================================================================
   LIVE MODE: talks to the Medusa backend when js/config.js has a url.
   Each method returns the same shape as the preview mock in app.js,
   so the views don't care which one they're using.
   ===================================================================== */
window.KSA_LIVE = (() => {
  const cfg = window.KSA_BACKEND || {};
  if (!cfg.url) return null;
  const base = cfg.url.replace(/\/$/, "");
  const CODE = { Black: "BLK", Tan: "TAN", Brown: "BRN", Jacobin: "JAC" };
  const skuOf = (id, colour, size) => `LC-${id}-${CODE[colour]}-${size}`;
  const variantBySku = {};
  const productIdByArticle = {};
  let region = null;

  async function call(path, body, method) {
    const r = await fetch(base + path, {
      method: method || (body ? "POST" : "GET"),
      headers: { "content-type": "application/json", "x-publishable-api-key": cfg.publishableKey },
      body: body ? JSON.stringify(body) : undefined,
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { const e = new Error(j.message || `HTTP ${r.status}`); e.status = r.status; throw e; }
    return j;
  }
  async function getRegion() {
    if (!region) region = (await call("/store/regions")).regions.find(r => r.currency_code === "inr");
    return region;
  }

  /* Live stock and prices from Medusa onto the static catalogue (photos and copy stay in catalog.js). */
  async function refreshCatalog() {
    const reg = await getRegion();
    const { products } = await call(`/store/products?limit=100&region_id=${reg.id}&fields=handle,metadata,*variants,+variants.inventory_quantity,*variants.calculated_price`);
    const live = new Set();
    for (const prod of products) {
      const id = prod.metadata?.article; const p = window.PRODUCTS.find(x => x.id === id);
      if (!p) continue;
      live.add(id); p.stock = {}; productIdByArticle[id] = prod.id;
      for (const v of prod.variants) {
        variantBySku[v.sku] = v.id;
        const [, , code, size] = v.sku.split("-");
        const colour = Object.keys(CODE).find(c => CODE[c] === code);
        (p.stock[colour] ||= {})[size] = Math.max(0, v.inventory_quantity ?? 0);
        const amt = v.calculated_price?.calculated_amount;
        if (amt) p.price = amt;
      }
    }
    // Articles not published in the backend are hidden from the store.
    for (let i = window.PRODUCTS.length - 1; i >= 0; i--) if (!live.has(window.PRODUCTS[i].id)) window.PRODUCTS.splice(i, 1);
  }

  async function checkPincode(pin) {
    if (!/^[1-8]\d{5}$/.test(pin)) return { ok: false, msg: "Enter a valid 6-digit pincode." };
    try {
      const r = await call(`/store/pincode?pin=${pin}`);
      if (!r.serviceable) return { ok: false, msg: "We don't deliver to this pincode yet." };
      return { ok: true, state: r.state, cod: !!r.cod, eta: r.eta };
    } catch { return { ok: false, msg: "Couldn't check this pincode right now. Try again in a minute." }; }
  }

  const lineItems = items => items.map(i => {
    const variant_id = variantBySku[skuOf(i.id, i.colour, i.size)];
    if (!variant_id) throw new Error(`Size ${i.size} in ${i.colour} is no longer available.`);
    return { variant_id, quantity: i.qty };
  });

  /* Medusa has no "preview a code" endpoint, so we try it on a scratch cart. */
  async function applyCoupon(code, subtotal, items) {
    try {
      const reg = await getRegion();
      const { cart } = await call("/store/carts", { region_id: reg.id, items: lineItems(items) });
      const r = await call(`/store/carts/${cart.id}/promotions`, { promo_codes: [code.trim().toUpperCase()] });
      const amount = Math.round(r.cart.discount_total || 0);
      if (!amount) return { ok: false, msg: "This code isn't valid for your bag." };
      return { ok: true, code: code.trim().toUpperCase(), amount, label: "Applied" };
    } catch { return { ok: false, msg: "This code isn't valid." }; }
  }

  let rzpLoaded;
  const loadRazorpay = () => rzpLoaded ||= new Promise((ok, fail) => {
    const s = document.createElement("script"); s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = ok; s.onerror = () => fail(new Error("Couldn't load the payment window.")); document.head.append(s);
  });
  function payWithRazorpay(session, p) {
    return new Promise((resolve, reject) => {
      const rzp = new window.Razorpay({
        key: session.data.key_id, order_id: session.data.razorpay_order_id, amount: session.data.amount, currency: "INR",
        name: "KSA · Kay Ess Ay Enterprises", description: "Lee Cooper footwear",
        prefill: { name: p.name, email: p.email, contact: "+91" + p.phone }, theme: { color: "#2b1d14" },
        handler: resolve, modal: { ondismiss: () => reject(Object.assign(new Error("Payment cancelled"), { cancelled: true })) },
      });
      rzp.on("payment.failed", r => reject(new Error(r.error?.description || "Payment failed")));
      rzp.open();
    });
  }

  /* Cart -> address -> shipping (prepaid or COD option) -> payment session -> pay -> complete. */
  async function placeOrder(p) {
    const reg = await getRegion();
    const [first_name, ...rest] = p.name.trim().split(/\s+/);
    const address = { first_name, last_name: rest.join(" ") || "-", address_1: p.address.addr1, address_2: p.address.addr2 || "",
      city: p.address.city, province: p.address.state, postal_code: p.address.pin, country_code: "in", phone: p.phone, company: p.company || "" };
    const { cart } = await call("/store/carts", {
      region_id: reg.id, email: p.email, items: lineItems(p.items), shipping_address: address, billing_address: address,
      metadata: { payment_mode: p.payment, wa_updates: p.waUpdates, gstin: p.gstin || null, company: p.company || null, phone: p.phone },
    });
    if (p.coupon) await call(`/store/carts/${cart.id}/promotions`, { promo_codes: [p.coupon] }).catch(() => {});
    const { shipping_options } = await call(`/store/shipping-options?cart_id=${cart.id}`);
    const want = p.payment === "cod" ? "shiprocket-cod" : "shiprocket-prepaid";
    const opt = shipping_options.find(o => o.data?.id === want);
    if (!opt) throw new Error("Delivery isn't available for this address right now.");
    await call(`/store/carts/${cart.id}/shipping-methods`, { option_id: opt.id, data: {} });
    const { payment_collection: pc } = await call("/store/payment-collections", { cart_id: cart.id });
    const provider_id = p.payment === "cod" ? "pp_system_default" : "pp_razorpay_razorpay";
    const { payment_collection } = await call(`/store/payment-collections/${pc.id}/payment-sessions`, { provider_id });
    if (p.payment !== "cod") {
      await loadRazorpay();
      const session = payment_collection.payment_sessions.find(s => s.provider_id === provider_id);
      await payWithRazorpay(session, p); // the backend re-checks the payment with Razorpay before accepting it
    }
    const done = await call(`/store/carts/${cart.id}/complete`, {});
    if (done.type !== "order") throw new Error(done.error?.message || "We couldn't place the order. You haven't been charged twice; please contact us.");
    const o = done.order;
    return { ...p, no: window.orderNoOf(o.display_id, o.created_at || Date.now()), orderId: o.id, placedAt: Date.parse(o.created_at) || Date.now(),
      totals: { ...p.totals, total: Number(o.total) }, status: p.payment === "cod" ? "awaiting_cod_confirmation" : "paid" };
  }

  async function track(no, phone) {
    try {
      const r = await call(`/store/order-status?no=${encodeURIComponent(no.trim())}&phone=${encodeURIComponent(phone.trim())}`);
      return { ok: true, stage: r.stage, awb: r.awb, courier: r.courier, canceled: r.canceled, codPending: r.cod_status === "awaiting_confirmation",
        order: { no: r.no, placedAt: Date.parse(r.placed_at), items: r.items, eta: "" } };
    } catch { return { ok: false }; }
  }

  /* Verified-buyer reviews (approved in admin). article = catalog id, or empty for the latest across the store. */
  async function reviews(article) {
    const pid = article ? productIdByArticle[article] : "";
    if (article && !pid) return { count: 0, reviews: [] };
    const r = await call(`/store/reviews?limit=${article ? 20 : 6}${pid ? `&product_id=${pid}` : ""}`);
    const titleOf = id => window.PRODUCTS.find(p => productIdByArticle[p.id] === id)?.title;
    r.reviews.forEach(x => { if (!article) x.product = titleOf(x.product_id); });
    return r;
  }
  const reviewOrder = (no, t) => call(`/store/review-order?no=${encodeURIComponent(no)}&t=${encodeURIComponent(t)}`);
  const submitReviews = (no, t, list) => call("/store/reviews", { no, t, reviews: list });

  /* GST invoice PDF: { id } for the browser that placed the order, { no, t } from the buyer's WhatsApp link. */
  const invoiceUrl = q => `${base}/documents/invoice?${new URLSearchParams(q)}`;

  return { invoiceUrl, refreshCatalog, checkPincode, applyCoupon, placeOrder, track, reviews, reviewOrder, submitReviews };
})();
