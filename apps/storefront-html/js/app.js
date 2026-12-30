/* =====================================================================
   KSA storefront — HTML prototype
   One page, hash-routed views. Each view maps to a Next.js route later:
     #home            -> app/page.tsx
     #shop[-cat]      -> app/collections/[handle]/page.tsx
     #p-<handle>      -> app/products/[handle]/page.tsx
     #checkout        -> app/checkout/page.tsx
     #order-<no>      -> app/order/confirmed/[id]/page.tsx
     #track           -> app/track/page.tsx
     #account         -> app/account/page.tsx
     #size-guide, #about, #bulk-orders, #policy-*, #contact -> static pages
   All calls that leave the browser go through `api` below. Each method
   is a local mock today and says which external system replaces it.
   ===================================================================== */
{
const S = window.STORE, P = window.PRODUCTS, C = window.CATEGORIES;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const inr = n => "₹ " + Math.round(n).toLocaleString("en-IN");
const byId = id => P.find(p => p.id === id);
const off = p => Math.round((1 - p.price / p.mrp) * 100);
const qtyOf = (p, colour, size) => (p.stock[colour] || {})[size] || 0;
const sizesOf = (p, colour) => Object.fromEntries(SIZES.map(s => [s, qtyOf(p, colour, s)]));
const inStock = (p, colour) => (colour ? [colour] : p.colours).some(c => SIZES.some(s => qtyOf(p, c, s) > 0));
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  sget(k, d) { try { return JSON.parse(sessionStorage.getItem(k)) ?? d; } catch { return d; } },
  sset(k, v) { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch {} }
};
const ph = t => `<span class="ph">${esc(t)}</span>`;
const icon = {
  search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>',
  user: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>',
  bag: '<svg viewBox="0 0 24 24"><path d="M5 8h14l-1 13H6z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>',
  menu: '<svg viewBox="0 0 24 24"><path d="M3 7h18M3 12h18M3 17h18"/></svg>',
  close: '<svg viewBox="0 0 24 24"><path d="M5 5l14 14M19 5L5 19"/></svg>',
  left: '<svg viewBox="0 0 24 24"><path d="M15 4l-8 8 8 8"/></svg>',
  right: '<svg viewBox="0 0 24 24"><path d="M9 4l8 8-8 8"/></svg>',
  truck: '<svg viewBox="0 0 24 24"><path d="M2 6h12v10H2zM14 10h4l3 3v3h-7"/><circle cx="6" cy="18" r="2"/><circle cx="17" cy="18" r="2"/></svg>',
  swap: '<svg viewBox="0 0 24 24"><path d="M4 8h14l-3-3M20 16H6l3 3"/></svg>',
  cash: '<svg viewBox="0 0 24 24"><rect x="2" y="6" width="20" height="12"/><circle cx="12" cy="12" r="3"/></svg>',
  shield: '<svg viewBox="0 0 24 24"><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/></svg>',
  tick: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7"/></svg>',
  wa: '<svg viewBox="0 0 32 32"><path d="M16 3C9 3 3.3 8.6 3.3 15.6c0 2.4.7 4.7 1.9 6.7L3 29l6.9-2.1c1.9 1 4 1.6 6.1 1.6 7 0 12.7-5.7 12.7-12.7S23 3 16 3zm0 23.2c-1.9 0-3.8-.5-5.4-1.5l-.4-.2-4.1 1.2 1.2-4-.3-.4c-1.1-1.7-1.7-3.7-1.7-5.7 0-5.8 4.8-10.6 10.7-10.6s10.6 4.8 10.6 10.6-4.8 10.6-10.6 10.6zm5.8-7.9c-.3-.2-1.9-.9-2.2-1s-.5-.2-.7.2-.8 1-1 1.2-.4.2-.7.1c-.3-.2-1.4-.5-2.6-1.6-1-.9-1.6-1.9-1.8-2.2s0-.5.1-.6l.5-.6.3-.5c.1-.2 0-.4 0-.5l-1-2.4c-.3-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4s-1 1-1 2.5 1.1 2.9 1.2 3.1c.2.2 2.1 3.2 5.1 4.5 2.5 1 3 .8 3.6.8.6-.1 1.9-.8 2.2-1.5.3-.7.3-1.4.2-1.5-.1-.2-.3-.3-.6-.4z"/></svg>'
};

/* ---------------------------------------------------------------------
   API SEAM — swap each mock for the real call during stitching.
   --------------------------------------------------------------------- */
const STATE_BY_PIN = [[11, 11, "Delhi"], [12, 13, "Haryana"], [14, 16, "Punjab"], [17, 17, "Himachal Pradesh"], [18, 19, "Jammu and Kashmir"],
  [20, 28, "Uttar Pradesh"], [30, 34, "Rajasthan"], [36, 39, "Gujarat"], [40, 44, "Maharashtra"], [45, 48, "Madhya Pradesh"], [49, 49, "Chhattisgarh"],
  [50, 50, "Telangana"], [51, 53, "Andhra Pradesh"], [56, 59, "Karnataka"], [60, 64, "Tamil Nadu"], [67, 69, "Kerala"], [70, 74, "West Bengal"],
  [75, 77, "Odisha"], [78, 78, "Assam"], [79, 79, "North East"], [80, 81, "Bihar"], [82, 83, "Jharkhand"], [84, 85, "Bihar"]];
const LIVE = window.KSA_LIVE;
const api = {
  /* INTEGRATION: Shiprocket courier serviceability API (pickup pin -> delivery pin, cod flag, etd),
     proxied through our Medusa backend so the Shiprocket token never reaches the browser. */
  async checkPincode(pin) {
    if (LIVE) return LIVE.checkPincode(pin);
    if (!/^[1-8]\d{5}$/.test(pin)) return { ok: false, msg: "Enter a valid 6-digit pincode." };
    const two = +pin.slice(0, 2);
    const st = STATE_BY_PIN.find(([a, b]) => two >= a && two <= b);
    if (!st) return { ok: false, msg: "We don't deliver to this pincode yet." };
    const remote = [18, 19, 78, 79].includes(two);
    const local = pin.startsWith(S.originPinPrefix) || [12, 13, 20].includes(two);
    const [lo, hi] = remote ? [6, 8] : local ? [2, 3] : [3, 5];
    const d = n => { const x = new Date(); x.setDate(x.getDate() + n); return x.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" }); };
    return { ok: true, state: st[2], cod: !remote, eta: `${d(lo)} – ${d(hi)}`, days: [lo, hi] };
  },
  /* INTEGRATION: Medusa promotions (POST /store/carts/:id/promotions). */
  async applyCoupon(code, subtotal) {
    if (LIVE) return LIVE.applyCoupon(code, subtotal, cart.items);
    const c = code.trim().toUpperCase();
    if (c === "WELCOME10") return { ok: true, code: c, amount: Math.min(500, Math.round(subtotal * .1)), label: "10% off, up to ₹500" };
    return { ok: false, msg: "This code isn't valid." };
  },
  /* INTEGRATION: Medusa cart -> payment session -> Razorpay order (POST /store/payment-collections),
     then Razorpay Checkout.js; order is marked PAID only by the signed Razorpay webhook.
     COD: order created as pending; WhatsApp "Confirm order" utility template sent; auto-cancel at 24 h. */
  async placeOrder(payload) {
    if (LIVE) { const o = await LIVE.placeOrder(payload); const all = store.get("ksa_orders_v1", []); all.unshift(o); store.set("ksa_orders_v1", all); return o; }
    const n = store.get("ksa_order_seq", 0) + 1; store.set("ksa_order_seq", n);
    const order = { ...payload, no: orderNoOf(n, Date.now()), placedAt: Date.now(), status: payload.payment === "cod" ? "awaiting_cod_confirmation" : "paid" };
    const all = store.get("ksa_orders_v1", []); all.unshift(order); store.set("ksa_orders_v1", all);
    return order;
  },
  /* INTEGRATION: Shiprocket tracking (by AWB) via our backend; status pushed by Shiprocket webhooks. */
  async track(no, phone) {
    if (LIVE) return LIVE.track(no, phone);
    const o = store.get("ksa_orders_v1", []).find(o => o.no.toLowerCase() === no.trim().toLowerCase() && o.phone === phone.trim());
    if (!o) return { ok: false };
    const mins = (Date.now() - o.placedAt) / 60000;
    const stage = Math.min(5, Math.floor(mins / 2) + 1); // DEMO: advances one stage every 2 minutes
    return { ok: true, order: o, stage };
  },
  /* INTEGRATION: Meta WhatsApp Cloud API authentication template (login code), rate-limited per phone. */
  async sendOtp(phone) { return /^[6-9]\d{9}$/.test(phone) ? { ok: true, previewCode: "123456" } : { ok: false }; },
  async verifyOtp(phone, code) { return { ok: code === "123456" }; },
  /* INTEGRATION: Medusa custom route -> admin "Bulk enquiry inbox" + WhatsApp/email alert to the owner. */
  async bulkEnquiry(data) { const all = store.get("ksa_bulk_v1", []); all.push({ ...data, at: Date.now() }); store.set("ksa_bulk_v1", all); return { ok: true, ref: "BQ" + (1000 + all.length) }; },
  /* INTEGRATION: email platform list + consent log (DPDP). */
  async subscribe(email) { return { ok: /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) }; }
};

/* GST on footwear: 5% when the per-pair selling price is <= ₹2,500, else 18% (from 22 Sep 2025).
   Prices are tax-inclusive. CONFIRM HSN codes and the rule with the CA before launch. */
const gstRate = unit => .05; // flat 5% on every pair (AJ, 21 Dec 2026); the COD fee carries no GST

/* ---------------------------------------------------------------------
   CART
   --------------------------------------------------------------------- */
const cart = {
  items: store.get("ksa_cart_v1", []),
  coupon: store.get("ksa_coupon_v1", null),
  save() { store.set("ksa_cart_v1", this.items); store.set("ksa_coupon_v1", this.coupon); renderCount(); },
  add(id, colour, size, qty = 1) {
    const p = byId(id), max = qtyOf(p, colour, size);
    const ex = this.items.find(i => i.id === id && i.colour === colour && i.size == size);
    if (ex) ex.qty = Math.min(max, ex.qty + qty); else this.items.push({ id, colour, size, qty: Math.min(max, qty) });
    this.save();
  },
  setQty(i, q) { const it = this.items[i], max = qtyOf(byId(it.id), it.colour, it.size); it.qty = Math.max(1, Math.min(max, q)); this.save(); },
  remove(i) { this.items.splice(i, 1); this.save(); },
  clear() { this.items = []; this.coupon = null; this.save(); },
  count() { return this.items.reduce((a, i) => a + i.qty, 0); },
  totals(cod = false) {
    const sub = this.items.reduce((a, i) => a + byId(i.id).price * i.qty, 0);
    const mrp = this.items.reduce((a, i) => a + byId(i.id).mrp * i.qty, 0);
    const disc = this.coupon ? Math.min(this.coupon.amount, sub) : 0;
    const ship = sub === 0 || sub - disc >= S.freeShipAbove ? 0 : S.shippingFee; // freeShipAbove 0 = free on every order
    const codFee = cod ? S.codFee : 0;
    // GST: spread the coupon pro rata, then pick the rate on each line's actual per-unit price.
    let gst = 0;
    this.items.forEach(i => {
      const p = byId(i.id), share = sub ? disc * (p.price * i.qty) / sub : 0;
      const unit = (p.price * i.qty - share) / i.qty, r = gstRate(unit);
      gst += (unit - unit / (1 + r)) * i.qty;
    });
    return { sub, mrp, disc, ship, codFee, gst, total: sub - disc + ship + codFee };
  }
};

/* ---------------------------------------------------------------------
   SHELL: announcement, header, drawers, footer
   --------------------------------------------------------------------- */
const NAV = [["#shop", "Shop all"], ["#shop-new", "New in"], ["#shop-lace-ups", "Lace-ups"], ["#shop-slip-ons", "Slip-ons"], ["#shop-boots", "Boots"], ["#shop-loafers", "Loafers"],
  ["#size-guide", "Size guide"], ["#bulk-orders", "Bulk and institutional"]];
const ANN = ["Free shipping on every order, all over India", "Easy size exchange within 7 days", "Cash on delivery available", "Genuine Lee Cooper · GST invoice with every order"];
const TONES = [["leather", "Warm leather"], ["teal", "KSA teal"], ["navy", "Navy and tan"]];
function setTone(t) {
  if (!TONES.some(([k]) => k === t)) t = "leather";
  document.body.dataset.tone = t; store.set("ksa_tone", t);
  $$("[data-logo]").forEach(i => i.src = `img/brand/${i.dataset.logo}-${t}.png`);
  $$(".tone-pick button").forEach(b => b.classList.toggle("on", b.dataset.tone === t));
}
function shell() {
  $("#shell-top").innerHTML = `
  ${!LIVE ? `<div class="preview-bar">Preview build: nothing here charges money or ships.</div>`
    : /\.workers\.dev$/.test(location.hostname) ? `<div class="preview-bar">Trial run: payments are in test mode and nothing ships.</div>` : ""}
  <div class="announce" role="region" aria-label="Offers"><button id="ann-prev" aria-label="Previous offer">‹</button><span id="ann-text">${ANN[0]}</span><button id="ann-next" aria-label="Next offer">›</button></div>
  <header class="site"><div class="wrap">
    <div class="hrow">
      <div class="left"><button class="icon-btn menu-btn" id="open-menu" aria-label="Menu">${icon.menu}</button>
        <button class="icon-btn" id="open-search" aria-label="Search">${icon.search}</button></div>
      <a href="#home" class="wordmark" aria-label="KSA home"><img src="img/brand/lockup-leather.png" alt="KSA" class="logo" data-logo="lockup"></a>
      <div class="right"><a class="icon-btn hide-m" href="#track" aria-label="Track order">${icon.truck}</a>
        <a class="icon-btn" href="#account" aria-label="Account">${icon.user}</a>
        <button class="icon-btn" id="open-cart" aria-label="Bag">${icon.bag}<span class="count" id="cart-count" hidden></span></button></div>
    </div>
    <nav class="main" aria-label="Main">${NAV.map(([h, t]) => `<a href="${h}">${t}</a>`).join("")}</nav>
  </div></header>`;
  $("#shell-overlays").innerHTML = `
  <div class="scrim" id="scrim"></div>
  <aside class="drawer left" id="menu" aria-label="Menu"><div class="drawer-head"><span class="label">Menu</span><button class="icon-btn" data-close aria-label="Close">${icon.close}</button></div>
    <div class="drawer-body mnav">${NAV.map(([h, t]) => `<a href="${h}">${t}</a>`).join("")}<a href="#track">Track order</a><a href="#account">${LIVE ? "My orders" : "My account"}</a><a href="#contact">Contact</a></div></aside>
  <aside class="drawer right" id="cart" aria-label="Bag"><div class="drawer-head"><span class="label">Your bag</span><button class="icon-btn" data-close aria-label="Close">${icon.close}</button></div>
    <div class="drawer-body" id="cart-body"></div><div class="drawer-foot" id="cart-foot"></div></aside>
  <div class="search-panel" id="search" role="dialog" aria-label="Search"><div class="wrap">
    <div class="search-field">${icon.search.replace("<svg", '<svg width="22" height="22" style="fill:none;stroke:#1c253a;stroke-width:1.5"')}<input id="q" type="text" placeholder="Search by article, style or colour" autocomplete="off" aria-label="Search"><button class="icon-btn" data-close aria-label="Close">${icon.close}</button></div>
    <div id="q-results" style="margin-top:1.5rem"></div></div></div>
  <div class="modal" id="modal" role="dialog" aria-modal="true"><div class="box"><button class="icon-btn close" data-close aria-label="Close">${icon.close}</button><div id="modal-body"></div></div></div>
  <a class="wa-float" href="${S.whatsapp ? "https://wa.me/" + S.whatsapp : "#contact"}" aria-label="Chat on WhatsApp">${icon.wa}</a>
  <div class="toast" id="toast" role="status"></div>`;
  // The newsletter isn't connected to a mailing list yet, so the live site doesn't ask for emails.
  $("#shell-bottom").innerHTML = `
  ${LIVE ? "" : `<section class="news"><div class="narrow">
    <div class="eyebrow" style="color:#e9d3b0">The letter</div><h2>New drops, first</h2>
    <p style="color:#bbb">One email when a new collection lands. No daily discounts.</p>
    <form id="news-form" novalidate><input id="news-email" type="email" placeholder="Your email" aria-label="Email"><button class="btn btn-primary" type="submit">Subscribe</button></form>
    <label class="consent"><input type="checkbox" id="news-consent"> I agree to receive marketing emails. I can unsubscribe any time.</label>
    <p class="consent" id="news-msg" aria-live="polite"></p></div></section>`}
  <footer class="site"><div class="wrap">
    <div class="fcols">
      <div><img src="img/brand/logo-leather.png" alt="KSA, Kay Ess Ay Enterprises Pvt Ltd" style="width:120px" data-logo="logo">
        <p style="margin-top:1.25rem;max-width:320px">Genuine ${esc(S.partnerBrand)} footwear, shipped across India from our Delhi fulfilment centre.</p>
        <p class="small">${esc(S.legalName)}<br>${esc(S.address)}<br>${esc(S.gstin)}<br>${esc(S.phone)} · ${esc(S.email)}</p></div>
      <div><h4>Shop</h4>${NAV.slice(0, 7).map(([h, t]) => `<a href="${h}">${t}</a>`).join("")}</div>
      <div><h4>Help</h4><a href="#track">Track your order</a><a href="#size-guide">Size guide</a><a href="#policy-shipping">Shipping</a><a href="#policy-returns">Returns and exchanges</a><a href="#policy-refund">Refunds</a><a href="#contact">Contact us</a></div>
      <div><h4>Company</h4><a href="#about">About us</a><a href="#bulk-orders">Bulk and institutional</a><a href="#policy-terms">Terms of use</a><a href="#policy-privacy">Privacy policy</a><a href="#policy-grievance">Grievance officer</a></div>
    </div>
    <div class="fbase"><span>© ${new Date().getFullYear()} ${esc(S.legalName)}. All rights reserved.</span>
      <div class="pay"><span>UPI</span><span>VISA</span><span>MASTERCARD</span><span>RUPAY</span><span>NET BANKING</span><span>COD</span></div></div>
  </div></footer>`;

  // Announcement rotation
  let ai = 0; const setAnn = d => { ai = (ai + d + ANN.length) % ANN.length; $("#ann-text").textContent = ANN[ai]; };
  $("#ann-prev").onclick = () => setAnn(-1); $("#ann-next").onclick = () => setAnn(1);
  setInterval(() => setAnn(1), 5000);
  // Overlays
  $("#open-menu").onclick = () => open("#menu");
  $("#open-cart").onclick = () => { renderCart(); open("#cart"); };
  $("#open-search").onclick = () => { open("#search"); setTimeout(() => $("#q").focus(), 250); };
  $("#scrim").onclick = closeAll;
  $$("[data-close]").forEach(b => b.onclick = closeAll);
  document.addEventListener("keydown", e => { if (e.key === "Escape") closeAll(); });
  $("#q").addEventListener("input", e => renderSearch(e.target.value));
  $("#modal").addEventListener("click", e => { if (e.target.id === "modal") closeAll(); });
  if ($("#news-form")) $("#news-form").onsubmit = async e => {
    e.preventDefault();
    const msg = $("#news-msg");
    if (!$("#news-consent").checked) { msg.textContent = "Please tick the consent box to subscribe."; return; }
    const r = await api.subscribe($("#news-email").value);
    msg.textContent = r.ok ? "You're on the list. (Preview: not sent anywhere yet.)" : "Please enter a valid email.";
    if (r.ok) e.target.reset();
  };
  $$(".tone-pick button").forEach(b => b.onclick = () => setTone(b.dataset.tone));
  setTone("leather"); // AJ chose Warm leather, 17 Dec 2026
  renderCount();
}
function open(sel) { closeAll(); $(sel).classList.add("open"); if (sel !== "#search" && sel !== "#modal") $("#scrim").classList.add("open"); document.body.style.overflow = "hidden"; }
function closeAll() { $$(".drawer.open,.search-panel.open,.modal.open,.scrim.open").forEach(x => x.classList.remove("open")); document.body.style.overflow = ""; }
function modal(html) { $("#modal-body").innerHTML = html; open("#modal"); }
function toast(t) { const el = $("#toast"); el.textContent = t; el.classList.add("show"); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove("show"), 2600); }
function renderCount() { const n = cart.count(), el = $("#cart-count"); if (!el) return; el.hidden = !n; el.textContent = n; }

function renderSearch(q) {
  const box = $("#q-results"); q = q.trim().toLowerCase();
  if (!q) { box.innerHTML = `<p class="label" style="margin-bottom:1rem">Popular</p><div class="active-filters">${["Derby", "Slip-on", "Boot", "Tan", "1473"].map(t => `<button data-q="${t}">${t}</button>`).join("")}</div>`;
    $$("[data-q]", box).forEach(b => b.onclick = () => { $("#q").value = b.dataset.q; renderSearch(b.dataset.q); }); return; }
  // INTEGRATION: Meilisearch/Medusa search plugin for typo tolerance. Here: token match on title, category, colour, id.
  const toks = q.split(/\s+/);
  const hits = P.filter(p => toks.every(t => [p.title, p.cat, p.gender, p.colours.join(" "), p.id, p.cat === "slip-ons" ? "slip-on formal" : p.cat === "boots" ? "boot ankle" : p.cat === "loafers" ? "loafer driving moccasin slip-on casual" : "derby lace-up formal"].join(" ").toLowerCase().includes(t)));
  box.innerHTML = hits.length ? `<p class="small muted" style="margin-bottom:1rem">${hits.length} result${hits.length > 1 ? "s" : ""}</p><div class="grid">${hits.slice(0, 8).map(card).join("")}</div>`
    : `<p>No matches for “${esc(q)}”. Try “derby” or “boot”.</p>`;
  $$("a", box).forEach(a => a.addEventListener("click", closeAll));
}

function renderCart() {
  const body = $("#cart-body"), foot = $("#cart-foot"), t = cart.totals();
  if (!cart.items.length) { body.innerHTML = `<div class="center" style="padding:3rem 0"><p>Your bag is empty.</p><a href="#shop" class="btn btn-ghost" data-go>Shop the collection</a></div>`; foot.innerHTML = "";
    $$("[data-go]", body).forEach(a => a.addEventListener("click", closeAll)); return; }
  const left = Math.max(0, S.freeShipAbove - (t.sub - t.disc));
  body.innerHTML = (S.freeShipAbove ? `<div class="ship-bar">${left ? `Add ${inr(left)} more for free shipping` : "You've unlocked free shipping"}<div class="track"><div class="fill" style="width:${Math.min(100, (t.sub - t.disc) / S.freeShipAbove * 100)}%"></div></div></div>` : "") +
    cart.items.map((i, k) => { const p = byId(i.id); return `<div class="line"><a class="img" href="#p-${p.id}" data-go>${shoeArt(p, i.colour)}</a>
      <div><a class="name" href="#p-${p.id}" data-go>${esc(p.title)}</a><div class="meta">${esc(i.colour)} · Size ${esc(i.size)}</div>
      <div class="qty"><button data-q="${k}" data-d="-1" aria-label="Decrease">−</button><span>${i.qty}</span><button data-q="${k}" data-d="1" aria-label="Increase">+</button></div>
      <button class="rm" data-rm="${k}">Remove</button></div><div class="price">${inr(p.price * i.qty)}</div></div>`; }).join("");
  foot.innerHTML = `<form class="coupon" id="coupon-form"><input id="coupon" type="text" placeholder="${LIVE ? "Coupon code" : "Coupon code (try WELCOME10)"}" value="${esc(cart.coupon?.code || "")}" aria-label="Coupon code"><button>${cart.coupon ? "Change" : "Apply"}</button></form>
    <p class="small" id="coupon-msg">${cart.coupon ? `<span class="ok">${esc(cart.coupon.code)} applied: ${esc(cart.coupon.label)}</span>` : ""}</p>
    <div class="totals"><div><span>Subtotal</span><span>${inr(t.sub)}</span></div>${t.disc ? `<div><span>Discount</span><span>− ${inr(t.disc)}</span></div>` : ""}
    <div><span>Shipping</span><span>${t.ship ? inr(t.ship) : "Free"}</span></div><div class="grand"><span>Total</span><span>${inr(t.total)}</span></div></div>
    <p class="small muted" style="margin:.5rem 0 1rem">Inclusive of all taxes. COD fee, if any, at checkout.</p>
    <a href="#checkout" class="btn btn-primary btn-block" data-go>Checkout</a>`;
  $$("[data-q]", body).forEach(b => b.onclick = () => { cart.setQty(+b.dataset.q, cart.items[+b.dataset.q].qty + +b.dataset.d); renderCart(); });
  $$("[data-rm]", body).forEach(b => b.onclick = () => { cart.remove(+b.dataset.rm); renderCart(); });
  $$("[data-go]").forEach(a => a.addEventListener("click", closeAll));
  $("#coupon-form").onsubmit = async e => { e.preventDefault(); const r = await api.applyCoupon($("#coupon").value, t.sub);
    if (r.ok) { cart.coupon = r; cart.save(); renderCart(); } else { $("#coupon-msg").innerHTML = `<span class="err">${esc(r.msg)}</span>`; } };
}

/* ---------------------------------------------------------------------
   SHARED PIECES
   --------------------------------------------------------------------- */
// Colour shown first: the product's preferred "show" colour if it is in stock, else any in-stock colour.
function defColour(p) { return (p.show && p.colours.includes(p.show) && inStock(p, p.show) ? p.show : p.colours.find(c => inStock(p, c))) || p.colours[0]; }
function card(p) {
  const sale = p.price < p.mrp;
  return `<a class="card" href="#p-${p.id}"><div class="img">${shoeArt(p, defColour(p), { label: p.title })}
    ${!inStock(p) ? '<span class="tag">Sold out</span>' : sale && off(p) >= 30 ? `<span class="tag sale">${off(p)}% off</span>` : p.isNew ? '<span class="tag">New</span>' : ""}</div>
    <div class="name">${esc(p.title)}</div>
    <div class="price">${inr(p.price)}${sale ? `<span class="mrp">${inr(p.mrp)}</span>` : ""}</div>
    <div class="swatches">${p.colours.map(c => `<span class="sw" style="background:${COLOURS[c]}" title="${c}"></span>`).join("")}</div></a>`;
}
const secHead = (eyebrow, title, sub) => `<div class="sec-head">${eyebrow ? `<div class="eyebrow">${eyebrow}</div>` : ""}<h2>${title}</h2>${sub ? `<p>${sub}</p>` : ""}</div>`;
const crumbs = list => `<div class="crumbs">${list.map(([h, t], i) => i < list.length - 1 ? `<a href="${h}">${t}</a> / ` : `<span>${esc(t)}</span>`).join("")}</div>`;
const trustStrip = () => `<div class="trust">
  <div>${icon.truck}<div class="label">Free shipping</div><div class="small">On every order</div></div>
  <div>${icon.swap}<div class="label">Size exchange</div><div class="small">Free, within 7 days</div></div>
  <div>${icon.cash}<div class="label">Cash on delivery</div><div class="small">On most pincodes</div></div>
  <div>${icon.shield}<div class="label">${esc(S.partnerBrand)} partner</div><div class="small">Genuine stock, GST invoice</div></div></div>
  <p class="trust-note small muted">${esc(S.legalName)} · GST-registered (${esc(S.gstin.replace(/^GSTIN\s*/, ""))}) · MSME · supplying institutions and dealers since 2025</p>`;
/* Reviews: only verified buyers (via the WhatsApp link after delivery), approved in admin. Never invented. */
const starRow = (n, size = "") => `<span class="stars ${size}" aria-label="${n} out of 5">${"★".repeat(Math.round(n))}<span class="off">${"★".repeat(5 - Math.round(n))}</span></span>`;
const reviewCard = r => `<article class="review"><div>${starRow(r.rating)}</div>${r.body ? `<p>${esc(r.body)}</p>` : ""}
  <div class="small muted">${esc(r.name)}${r.city ? `, ${esc(r.city)}` : ""} · <span class="ok">Verified buyer</span>${r.variant ? ` · ${esc(r.variant)}` : ""}${r.product ? ` · ${esc(r.product)}` : ""}</div></article>`;
const SIZE_ROWS = [["39", "5", "6", "23.7"], ["40", "6", "7", "24.5"], ["41", "7", "8", "25.4"], ["42", "8", "9", "26.2"], ["43", "9", "10", "27.1"], ["44", "10", "11", "27.9"], ["45", "11", "12", "28.8"]];
const W_ROWS = [["3", "36", "5", "22.5"], ["4", "37", "6", "23.3"], ["5", "38", "7", "24.1"], ["6", "39", "8", "25.0"], ["7", "40", "9", "25.8"], ["8", "41", "10", "26.6"]];
const sizeTable = (rows, title) => `<h3 class="label" style="margin:1.5rem 0 .75rem">${title}</h3><div class="scroll"><table><thead><tr><th>EU</th><th>UK / India</th><th>US</th><th>Foot length (cm)</th></tr></thead>
  <tbody>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
const sizeGuideHTML = () => `<h2 class="label" style="font-size:14px">Size guide</h2>
  <p class="small" style="margin-top:.75rem">Stand on a sheet of paper, mark your heel and longest toe, and measure the gap in cm. Pick the size whose foot length is equal to or just above yours. Between sizes? Go up half a size, or message us on WhatsApp.</p>
  ${sizeTable(SIZE_ROWS, "Men")}
  <p class="ph-note" style="margin-top:1rem">Chart is indicative. It will be replaced with the brand's official chart and per-last fit notes from the catalog file.</p>`;

/* ---------------------------------------------------------------------
   VIEWS
   --------------------------------------------------------------------- */
const views = {};

views.home = () => {
  const HOME_ORDER = ["1473", "3092", "9519", "1474", "2157"];
  const newIn = HOME_ORDER.map(id => P.find(p => p.id === id)).filter(Boolean);
  const slides = [
    { img: "img/banners/hero-studio-1473-tan.webp", eb: "The formal edit", h: "Made for the long day", p: "Lee Cooper lace-ups, slip-ons, boots and loafers, shipped from our Delhi fulfilment centre.", cta: ["#shop", "Shop the collection"] },
    { img: "img/banners/hero-lifestyle-1474-jacobin.webp", eb: "Laceless and sharp", h: "The 1474 slip-on", p: "Twin elastic gussets, a polished finish and four colours, from black to a deep wine Jacobin.", cta: ["#p-1474", "Discover the 1474"] },
    { img: "img/banners/hero-studio-3092-black.webp", eb: "New in", h: "The 3092 driving loafer", p: "Soft leather, a hand-stitched moc toe and a grippy driving sole. Weekends, sorted.", cta: ["#p-3092", "Shop the 3092"] },
    { img: "img/banners/hero-studio-9519-black.webp", eb: "Monsoon ready", h: "Lace-up ankle boots", p: "A deep-lugged sole and a padded collar for wet streets and long commutes.", cta: ["#p-9519", "Shop the 9519"] }
  ];
  return `
  <section class="hero bnr" aria-roledescription="carousel"><div class="slides" id="slides">${slides.map((s, i) => `
    <div class="slide" aria-label="Slide ${i + 1} of ${slides.length}"><div class="art"><img src="${s.img}" alt="" ${i ? 'loading="lazy"' : ""}></div>
      <div class="copy"><div class="eyebrow">${s.eb}</div><h1>${s.h}</h1><p>${s.p}</p><a class="btn btn-primary" href="${s.cta[0]}">${s.cta[1]}</a></div></div>`).join("")}</div>
    <button class="hero-nav prev" id="h-prev" aria-label="Previous slide">${icon.left}</button><button class="hero-nav next" id="h-next" aria-label="Next slide">${icon.right}</button>
    <div class="hero-dots">${slides.map((_, i) => `<button data-s="${i}" aria-label="Go to slide ${i + 1}"${i ? "" : ' class="on"'}></button>`).join("")}</div></section>

  <section class="section"><div class="wrap">${secHead("The collection", "Lee Cooper leather shoes")}
    <div class="grid">${newIn.map(card).join("")}</div>
    <div class="center" style="margin-top:2.5rem"><a class="btn btn-ghost" href="#shop">Shop all</a></div></div></section>

  <section class="section band"><div class="wrap">${secHead("Collections", "Shop by category")}
    <div class="tiles">${C.filter(c => c.id !== "formal").map(c => `<a class="tile" href="#shop-${c.id}"><div class="img"><img src="${c.img}" alt="${c.name}" loading="lazy"></div><div class="label"><span>${c.name}</span><span>→</span></div></a>`).join("")}</div></div></section>

  <section class="split"><div class="media"><img src="img/p/1473-jacobin-4.webp" alt="Lee Cooper 1473 in Jacobin" loading="lazy"></div>
    <div class="text"><div class="eyebrow">Signature</div><h2>The 1473 in Jacobin</h2>
      <p>A deep wine colour that reads black indoors and glows in daylight. Same plain-toe derby, same cushioned footbed, a little more personality.</p>
      <p>EU sizes 39 to 45.</p><div><a class="btn btn-primary" href="#p-1473" data-colour-pick="Jacobin">Shop the Jacobin</a></div></div></section>

  <section class="quote"><div class="art"><img src="img/p/2157-brown-4.webp" alt="" loading="lazy"></div><blockquote>Wrong size? We'll swap it free, once, within 7 days.</blockquote><cite>The KSA fit promise</cite></section>

  <section class="section"><div class="narrow center"><div class="eyebrow">Our story</div>
    <h2 class="headline" style="margin-bottom:1.25rem">From dealer counters to your doorstep</h2>
    <p>${esc(S.legalName)} is a New Delhi company that distributes ${esc(S.partnerBrand)} and other footwear brands to dealers, institutions and government buyers across India. This store brings the same genuine stock straight to you, packed and shipped from our own fulfilment centre.</p>
    <a class="link" href="#about">Read our story</a></div></section>


  <section class="campaign bnr"><div class="art"><img src="img/banners/banner-lifestyle-1474-jacobin.webp" alt="" loading="lazy"></div><div class="inner"><div class="eyebrow">For teams and institutions</div>
    <h2>Outfit the whole team. Pay less per pair.</h2><p>Special pricing from 12 pairs, size-wise packing, your branding on the box and a GST invoice.</p><a class="btn btn-primary" href="#bulk-orders">Get a bulk quote</a></div></section>

  <section class="section"><div class="wrap">${secHead("Why buy here", "The KSA promise")}
    <div class="features">${[["img/p/1473-black-2.webp", "Genuine stock", "Sourced through our distribution partnership, invoiced with GST, never grey-market."],
      ["img/p/1473-tan-2.webp", "Checked before dispatch", "Every pair is opened, matched for size and colour, and re-boxed at our Delhi fulfilment centre."],
      ["img/p/1474-black-2.webp", "Size exchange, free", "Fit not right? One free exchange within 7 days, with pickup from your door."]]
      .map(([src, h, t]) => `<div><div class="img"><img src="${src}" alt="" loading="lazy"></div><h3>${h}</h3><p class="small">${t}</p></div>`).join("")}</div></div></section>

  <section class="wrap">${trustStrip()}</section>

  <section class="section"><div class="wrap">${secHead("Reviews", "From real buyers")}
    <div class="reviews-home"><div id="home-reviews"><div class="reviews-empty"><p>Reviews from verified buyers on this site will appear here. Every buyer gets a WhatsApp link to rate their pair a few days after delivery.</p></div></div></div></div></section>`;
};
views.home.after = () => {
  if (LIVE) LIVE.reviews().then(r => { if (r.count && $("#home-reviews")) $("#home-reviews").innerHTML = `<div class="reviews">${r.reviews.map(reviewCard).join("")}</div>`; }).catch(() => {});
  const sl = $("#slides"), dots = $$(".hero-dots button"), n = dots.length;
  const go = i => sl.scrollTo({ left: ((i + n) % n) * sl.clientWidth, behavior: "smooth" });
  const cur = () => Math.round(sl.scrollLeft / sl.clientWidth);
  dots.forEach(d => d.onclick = () => go(+d.dataset.s));
  $("#h-prev").onclick = () => go(cur() - 1); $("#h-next").onclick = () => go(cur() + 1);
  sl.addEventListener("scroll", () => dots.forEach((d, i) => d.classList.toggle("on", i === cur())), { passive: true });
  sl.addEventListener("keydown", e => { if (e.key === "ArrowLeft") go(cur() - 1); if (e.key === "ArrowRight") go(cur() + 1); });
  const jac = $("[data-colour-pick]"); if (jac) jac.onclick = () => { pdpSel["1473"] = { colour: "Jacobin", size: null, qty: 1, img: 0 }; };
  clearInterval(views.home.t); views.home.t = setInterval(() => { if (!document.body.contains(sl)) return clearInterval(views.home.t); go(cur() + 1); }, 6500);
};

/* Listing with filters */
const SHOP_META = {
  shop: ["Shop all", "Lee Cooper formal shoes for men, EU sizes 39 to 45."], new: ["New in", "The latest articles in the range."],
  men: ["Men", "Lace-ups, slip-ons and boots."], formal: ["All formal shoes", "Lace-ups, slip-ons and boots for work and occasions."],
  "lace-ups": ["Lace-ups", "Derbies with open lacing."], "slip-ons": ["Slip-ons", "Laceless formal shoes with elastic gussets."], boots: ["Boots", "Lace-up ankle boots."], loafers: ["Loafers", "Soft driving loafers with a moc-toe stitch."]
};
let filt = { size: [], colour: [], price: [], cat: [], instock: true, sort: "featured" };
const PRICE_BANDS = [[0, 999, "Under ₹ 999"], [1000, 2499, "₹ 1,000 – 2,499"], [2500, 3999, "₹ 2,500 – 3,999"], [4000, 99999, "₹ 4,000 and above"]];
function listFor(key) {
  return P.filter(p => key === "shop" || key === "formal" ? true : key === "new" ? p.isNew : key === "men" ? ["men", "unisex"].includes(p.gender) : key === "women" ? ["women", "unisex"].includes(p.gender) : p.cat === key);
}
function shopView(key) {
  const [title, sub] = SHOP_META[key] || SHOP_META.shop, base = listFor(key);
  const sizes = SIZES;
  const colours = [...new Set(base.flatMap(p => p.colours))];
  const cats = [...new Set(base.map(p => p.cat))];
  const grp = (k, name, items, fmt = x => x) => `<details open><summary class="label">${name}</summary><div class="opts">${items.map(v =>
    k === "size" ? `<button class="size-chip${filt.size.includes(String(v)) ? " on" : ""}" data-f="size" data-v="${v}" aria-pressed="${filt.size.includes(String(v))}">${v}</button>`
      : `<label class="chk"><input type="checkbox" data-f="${k}" value="${v}"${filt[k].includes(String(v)) ? " checked" : ""}>${k === "colour" ? `<span class="sw" style="background:${COLOURS[v]}"></span>` : ""}${fmt(v)}</label>`).join("")}</div></details>`;
  return `<div class="wrap">${crumbs([["#home", "Home"], ["", title]])}
    <div class="page-title"><h1>${title}</h1><p>${sub}</p></div>
    <div class="listing"><aside class="filters" id="filters"><div class="fhead"><span class="label">Filter</span><button class="icon-btn" id="f-close" aria-label="Close filters">${icon.close}</button></div>
      ${cats.length > 1 ? grp("cat", "Category", cats, v => C.find(c => c.id === v).name) : ""}
      ${grp("size", "Size (EU)", sizes)}${grp("colour", "Colour", colours)}
      ${grp("price", "Price", PRICE_BANDS.map((_, i) => i), i => PRICE_BANDS[i][2])}
      <details open><summary class="label">Availability</summary><div class="opts"><label class="chk"><input type="checkbox" id="f-stock"${filt.instock ? " checked" : ""}>In stock only</label></div></details>
      <div class="fhead" style="display:block;margin-top:1.5rem"><button class="btn btn-primary btn-block" id="f-apply">Show results</button></div></aside>
    <div><div class="toolbar"><button class="btn btn-ghost filter-btn" id="f-open">Filter</button><span id="f-count" class="small"></span>
      <label class="small">Sort <select id="sort" aria-label="Sort">${[["featured", "Featured"], ["new", "Newest"], ["low", "Price: low to high"], ["high", "Price: high to low"], ["off", "Biggest discount"]].map(([v, t]) => `<option value="${v}"${filt.sort === v ? " selected" : ""}>${t}</option>`).join("")}</select></label></div>
      <div class="active-filters" id="chips"></div><div class="grid" id="results"></div></div></div></div>`;
}
function applyShop(key) {
  let list = listFor(key).filter(p =>
    (!filt.cat.length || filt.cat.includes(p.cat)) &&
    (!filt.colour.length || p.colours.some(c => filt.colour.includes(c))) &&
    (!filt.price.length || filt.price.some(i => p.price >= PRICE_BANDS[i][0] && p.price <= PRICE_BANDS[i][1])) &&
    // size filter only counts sizes actually in stock
    (!filt.size.length || filt.size.some(s => (filt.colour.length ? filt.colour : p.colours).some(c => qtyOf(p, c, s) > 0))) &&
    (!filt.instock || inStock(p)));
  const sorts = { new: (a, b) => (b.isNew ? 1 : 0) - (a.isNew ? 1 : 0), low: (a, b) => a.price - b.price, high: (a, b) => b.price - a.price, off: (a, b) => off(b) - off(a) };
  if (sorts[filt.sort]) list = [...list].sort(sorts[filt.sort]);
  $("#results").innerHTML = list.length ? list.map(card).join("") : `<p style="grid-column:1/-1">Nothing matches these filters. <button class="link" id="f-clear2">Clear filters</button></p>`;
  $("#f-count").textContent = `${list.length} product${list.length === 1 ? "" : "s"}`;
  const chips = [...filt.cat.map(v => ["cat", v, C.find(c => c.id === v)?.name]), ...filt.size.map(v => ["size", v, "Size " + v]), ...filt.colour.map(v => ["colour", v, v]), ...filt.price.map(v => ["price", v, PRICE_BANDS[v][2]])];
  $("#chips").innerHTML = chips.map(([k, v, t]) => `<button data-x="${k}" data-v="${v}">${esc(t)} ✕</button>`).join("") + (chips.length ? `<button id="f-clear">Clear all</button>` : "");
  $$("#chips [data-x]").forEach(b => b.onclick = () => { filt[b.dataset.x] = filt[b.dataset.x].filter(x => x !== b.dataset.v); route(); });
  [$("#f-clear"), $("#f-clear2")].forEach(b => b && (b.onclick = () => { filt = { ...filt, size: [], colour: [], price: [], cat: [] }; route(); }));
}
function shopAfter(key) {
  applyShop(key);
  $$("[data-f]").forEach(el => el.addEventListener(el.tagName === "BUTTON" ? "click" : "change", () => {
    const k = el.dataset.f, v = String(el.dataset.v ?? el.value);
    filt[k] = filt[k].includes(v) ? filt[k].filter(x => x !== v) : [...filt[k], v];
    if (el.tagName === "BUTTON") { el.classList.toggle("on"); el.setAttribute("aria-pressed", el.classList.contains("on")); }
    applyShop(key);
  }));
  $("#f-stock").onchange = e => { filt.instock = e.target.checked; applyShop(key); };
  $("#sort").onchange = e => { filt.sort = e.target.value; applyShop(key); };
  $("#f-open").onclick = () => $("#filters").classList.add("open");
  $("#f-close").onclick = $("#f-apply").onclick = () => $("#filters").classList.remove("open");
}

/* Product page */
let pdpSel = {};
views.product = id => {
  const p = byId(id); if (!p) return views.notfound();
  const sel = pdpSel[id] ||= { colour: defColour(p), size: null, qty: 1, img: 0 };
  const cat = C.find(c => c.id === p.cat), sale = p.price < p.mrp, isSock = false, imgs = p.images[sel.colour], sz = sizesOf(p, sel.colour), cIn = inStock(p, sel.colour);
  const related = P.filter(x => x.cat === p.cat && x.id !== p.id).concat(P.filter(x => x.cat !== p.cat && x.gender === p.gender)).slice(0, 4);
  return `<div class="wrap">${crumbs([["#home", "Home"], ["#shop-" + p.cat, cat.name], ["", p.title]])}
  <div class="pdp"><div class="gallery"><div class="thumbs">${imgs.map((_, i) => `<button data-img="${i}" class="${sel.img === i ? "on" : ""}" aria-label="View ${i + 1}">${shoeArt(p, sel.colour, { i })}</button>`).join("")}</div>
    <div class="main-img" id="main-img" title="Click to zoom">${shoeArt(p, sel.colour, { i: sel.img })}</div></div>
  <div class="pinfo">${p.isNew ? '<div class="eyebrow">New in</div>' : ""}<h1>${esc(p.title)}</h1><div class="small muted">Article ${esc(p.id)} · SKU LC-${esc(p.id)}-${esc(sel.colour.slice(0, 3).toUpperCase())}</div>
    <div class="price">${inr(p.price)}${sale ? `<span class="mrp">MRP ${inr(p.mrp)}</span><span class="off">${off(p)}% off</span>` : ""}</div>
    <div class="tax">Inclusive of all taxes</div>
    <div class="opt-row"><div class="label"><span>Colour: <span style="font-weight:400">${esc(sel.colour)}</span></span></div>
      <div class="colours">${p.colours.map(c => `<a href="#p-${p.id}" data-colour="${c}" class="${c === sel.colour ? "on" : ""}" style="background:${COLOURS[c]}" aria-label="${c}"></a>`).join("")}</div></div>
    <div class="opt-row"><div class="label"><span>Size (EU)${sel.size ? ` · UK ${EU_TO_UK[sel.size]}` : ""}</span>${isSock ? "" : '<button class="link" id="sg">Size guide</button>'}</div>
      <div class="sizes">${Object.entries(sz).map(([s, q]) => `<button class="size-chip${q <= 0 ? " oos" : ""}${sel.size === s ? " on" : ""}" data-size="${s}" ${q <= 0 ? 'aria-disabled="true" title="Out of stock"' : ""}>${s}</button>`).join("")}</div>
      <p class="small" id="size-note" style="margin-top:.6rem">${sel.size && sz[sel.size] <= 3 ? `<span class="err">Only ${sz[sel.size]} left in size ${sel.size}</span>` : !cIn ? "This colour is sold out. Try another colour." : Object.values(sz).some(q => q <= 0) ? "Crossed-out sizes are sold out." : ""}</p></div>
    <div class="buy-row"><div class="qty"><button id="q-dn" aria-label="Decrease">−</button><span id="q-v">${sel.qty}</span><button id="q-up" aria-label="Increase">+</button></div>
      <button class="btn btn-primary" id="add" ${cIn ? "" : "disabled"}>${cIn ? "Add to bag" : "Sold out"}</button></div>
    <button class="btn btn-ghost btn-block" id="buy-now" style="margin-top:.75rem" ${cIn ? "" : "disabled"}>Buy it now</button>
    <div class="pincode"><div class="label">Check delivery</div><form id="pin-form"><input id="pin" type="text" inputmode="numeric" maxlength="6" placeholder="Enter pincode" aria-label="Pincode" value="${esc(store.get("ksa_pin", ""))}"><button class="btn btn-ghost">Check</button></form><div class="pin-result" id="pin-result" aria-live="polite"></div></div>
    <div class="mini-trust"><span>Free shipping on every order</span><span>Free size exchange, 7 days</span><span>Cash on delivery</span><span>Genuine product, GST invoice</span></div>
    <div class="acc"><details open><summary class="label">Details</summary><div class="body"><p>${esc(p.blurb)}</p>
      <dl class="spec"><dt>Upper</dt><dd>${esc(p.material)}</dd><dt>Sole</dt><dd>${esc(p.sole)}</dd><dt>Lining</dt><dd>${esc(p.lining)}</dd><dt>Heel</dt><dd>${esc(p.heel)}</dd><dt>Toe</dt><dd>${esc(p.toe)}</dd><dt>Closure</dt><dd>${esc(p.closure)}</dd><dt>Wear</dt><dd>${esc(p.occasion)}</dd><dt>Colour</dt><dd>${esc(sel.colour)}</dd></dl></div></details>
    <details><summary class="label">Legal information</summary><div class="body"><dl class="spec">
      <dt>MRP</dt><dd>${inr(p.mrp)} (incl. of all taxes)</dd><dt>Net quantity</dt><dd>${isSock ? esc(p.title.split(",")[1]?.trim() || "1 pack") : "1 pair"}</dd>
      <dt>Country of origin</dt><dd>${ph("As printed on the box")}</dd><dt>Manufactured / imported by</dt><dd>${ph(S.manufacturer)}</dd>
      <dt>Sold by</dt><dd>${esc(S.legalName)}, ${esc(S.gstin)}</dd><dt>Customer care</dt><dd>${esc(S.email)}, ${esc(S.phone)}</dd></dl></div></details>
    <details><summary class="label">Shipping, exchange and returns</summary><div class="body"><p>Dispatched in 1 to 2 working days. Free size exchange within 7 days of delivery if unworn and in the original box. <a class="link" href="#policy-returns">Read the policy</a></p></div></details>
    <details><summary class="label">Care</summary><div class="body"><p>${isSock ? "Machine wash cold, inside out. Do not tumble dry." : "Wipe with a dry cloth, use a shoe tree, and let them rest a day between wears. Condition leather every few weeks."}</p></div></details>
    <details id="pdp-reviews"><summary class="label">Reviews</summary><div class="body"><p class="muted">No reviews yet. Bought this? You'll get a WhatsApp link to review after delivery.</p></div></details></div>
  </div></div>
  <section class="section" style="padding-top:0">${secHead("", "You may also like")}<div class="grid">${related.map(card).join("")}</div></section></div>
  <div class="sticky-buy"><div><div class="small" style="color:var(--navy)">${esc(p.title)}</div><div class="price" style="margin:0">${inr(p.price)}</div></div><button class="btn btn-primary" id="add2" ${cIn ? "" : "disabled"}>Add to bag</button></div>`;
};
views.product.after = id => {
  if (LIVE) LIVE.reviews(id).then(r => {
    const el = $("#pdp-reviews"); if (!el || !r.count) return;
    el.querySelector("summary").innerHTML = `Reviews <span class="muted">(${r.count})</span>`;
    el.querySelector(".body").innerHTML = `<div class="review-avg">${starRow(r.average)} <strong>${r.average} out of 5</strong> <span class="small muted">from ${r.count} verified buyer${r.count > 1 ? "s" : ""}</span></div>${r.reviews.map(reviewCard).join("")}`;
  }).catch(() => {});
  const p = byId(id), sel = pdpSel[id];
  $$("[data-colour]").forEach(a => a.onclick = e => { e.preventDefault(); sel.colour = a.dataset.colour; sel.img = 0; if (sel.size && !qtyOf(p, sel.colour, sel.size)) sel.size = null; route(); });
  $$("[data-img]").forEach(b => b.onclick = () => { sel.img = +b.dataset.img; route(); });
  $$("[data-size]").forEach(b => b.onclick = () => { if (qtyOf(p, sel.colour, b.dataset.size) > 0) { sel.size = b.dataset.size; sel.qty = Math.min(sel.qty, qtyOf(p, sel.colour, sel.size)); route(); } });
  const mi = $("#main-img");
  mi.onclick = () => mi.classList.toggle("zoom");
  mi.onmousemove = e => { const r = mi.getBoundingClientRect(); mi.style.setProperty("--zx", (e.clientX - r.left) / r.width * 100 + "%"); mi.style.setProperty("--zy", (e.clientY - r.top) / r.height * 100 + "%"); };
  $("#q-dn").onclick = () => { sel.qty = Math.max(1, sel.qty - 1); $("#q-v").textContent = sel.qty; };
  $("#q-up").onclick = () => { sel.qty = Math.min(sel.size ? qtyOf(p, sel.colour, sel.size) : 5, sel.qty + 1); $("#q-v").textContent = sel.qty; };
  const add = (then) => {
    if (!sel.size) { const n = $("#size-note"); n.innerHTML = '<span class="err">Please choose a size.</span>'; n.scrollIntoView({ block: "center", behavior: "smooth" }); return; }
    cart.add(p.id, sel.colour, sel.size, sel.qty); then();
  };
  $("#add").onclick = $("#add2").onclick = () => add(() => { renderCart(); open("#cart"); });
  $("#buy-now").onclick = () => add(() => { location.hash = "checkout"; });
  $("#sg") && ($("#sg").onclick = () => modal(sizeGuideHTML()));
  const check = async pin => {
    const r = await api.checkPincode(pin), el = $("#pin-result");
    el.innerHTML = r.ok ? `<span class="ok">Delivers to ${esc(r.state)} by <strong>${r.eta}</strong>.</span><br>${r.cod ? "Cash on delivery available." : "Prepaid only for this pincode."}` : `<span class="err">${esc(r.msg)}</span>`;
    if (r.ok) store.set("ksa_pin", pin);
  };
  $("#pin-form").onsubmit = e => { e.preventDefault(); check($("#pin").value.trim()); };
  if ($("#pin").value) check($("#pin").value);
};

/* Checkout */
const CK = "ksa_checkout_draft";
views.checkout = () => {
  if (!cart.items.length) return `<div class="narrow center section"><h1 class="headline">Your bag is empty</h1><p style="margin:1rem 0 2rem">Add something you like and come back here.</p><a class="btn btn-primary" href="#shop">Shop now</a></div>`;
  const d = store.sget(CK, {}), v = k => esc(d[k] || "");
  const f = (id, label, attrs = "", full = false, hint = "") => `<div class="field${full ? " full" : ""}"><label for="${id}">${label}</label><input id="${id}" ${attrs} value="${v(id)}">${hint ? `<div class="hint">${hint}</div>` : ""}<div class="error" data-err="${id}"></div></div>`;
  return `<div class="wrap">${crumbs([["#home", "Home"], ["", "Checkout"]])}<div class="page-title" style="padding-bottom:1rem"><h1>Checkout</h1></div>
  <div class="checkout"><form id="ck" novalidate>
    <div class="step"><h2><span>1</span>Contact</h2><div class="form-grid">
      ${f("phone", "Mobile number", 'type="tel" inputmode="numeric" maxlength="10" autocomplete="tel-national" placeholder="10-digit mobile"', false, "Order updates come on WhatsApp and SMS to this number.")}
      ${f("email", "Email", 'type="email" autocomplete="email" placeholder="you@example.com"')}
      <label class="chk full"><input type="checkbox" id="wa_updates" ${d.wa_updates === false ? "" : "checked"}> Send order and delivery updates on WhatsApp</label></div></div>
    <div class="step"><h2><span>2</span>Delivery address</h2><div class="form-grid">
      ${f("name", "Full name", 'autocomplete="name"', true)}
      ${f("pin", "Pincode", 'inputmode="numeric" maxlength="6" autocomplete="postal-code"', false, '<span id="pin-hint">City and state fill in from the pincode.</span>')}
      ${f("city", "City / district", 'autocomplete="address-level2"')}
      ${f("addr1", "House no., building, street", 'autocomplete="address-line1"', true)}
      ${f("addr2", "Area, landmark (optional)", 'autocomplete="address-line2"', true)}
      ${f("state", "State", 'autocomplete="address-level1" readonly')}
      <div></div>
      <label class="chk full"><input type="checkbox" id="b2b" ${d.b2b ? "checked" : ""}> I need a GST invoice for my business</label>
      <div class="full ${d.b2b ? "" : "hidden"}" id="b2b-box"><div class="form-grid">${f("gstin", "GSTIN", 'maxlength="15" style="text-transform:uppercase"')}${f("company", "Business name")}</div></div></div></div>
    <div class="step"><h2><span>3</span>Payment</h2>
      <label class="pay-opt"><input type="radio" name="pay" value="online" ${d.pay !== "cod" ? "checked" : ""}><div><strong>Pay online</strong><span class="small">UPI, cards, net banking and wallets, through a secure payment gateway.</span></div></label>
      <label class="pay-opt" id="cod-opt"><input type="radio" name="pay" value="cod" ${d.pay === "cod" ? "checked" : ""}><div><strong>Cash on delivery <span class="small muted">+ ${inr(S.codFee)}</span></strong><span class="small">We'll ask you to confirm on WhatsApp before we ship. Unconfirmed orders cancel after 24 hours.</span></div></label>
      <p class="small err" id="cod-msg"></p>
      <label class="chk" style="margin-top:1rem"><input type="checkbox" id="terms"> I agree to the <a class="link" href="#policy-terms" style="font-size:10px">Terms</a> and <a class="link" href="#policy-returns" style="font-size:10px">Returns policy</a>.</label>
      <div class="error" data-err="terms"></div>
      <button class="btn btn-primary btn-block" style="margin-top:1.5rem" id="place">Place order</button>
      <p class="small muted center" style="margin-top:.75rem">Your card details are handled by the payment gateway and never stored by us.</p></div>
  </form>
  <aside class="summary" id="summary"></aside></div></div>`;
};
function renderSummary() {
  const cod = $("input[name=pay]:checked")?.value === "cod", t = cart.totals(cod);
  $("#summary").innerHTML = `<div class="label" style="margin-bottom:1rem">Order summary (${cart.count()})</div>
    ${cart.items.map(i => { const p = byId(i.id); return `<div class="line" style="grid-template-columns:64px minmax(0,1fr) auto"><div class="img">${shoeArt(p, i.colour)}</div><div><div class="name">${esc(p.title)}</div><div class="meta">${esc(i.colour)} · Size ${esc(i.size)} · Qty ${i.qty}</div></div><div class="price">${inr(p.price * i.qty)}</div></div>`; }).join("")}
    <div class="totals" style="margin-top:1rem"><div><span>Subtotal</span><span>${inr(t.sub)}</span></div>
    ${t.mrp > t.sub ? `<div class="small"><span>You save on MRP</span><span class="ok">${inr(t.mrp - t.sub)}</span></div>` : ""}
    ${t.disc ? `<div><span>Coupon ${esc(cart.coupon.code)}</span><span>− ${inr(t.disc)}</span></div>` : ""}
    <div><span>Shipping</span><span>${t.ship ? inr(t.ship) : "Free"}</span></div>${cod ? `<div><span>COD fee</span><span>${inr(t.codFee)}</span></div>` : ""}
    <div class="grand"><span>Total</span><span>${inr(t.total)}</span></div>
    <div class="small muted"><span>Includes GST</span><span>${inr(t.gst)}</span></div></div>
    <p class="small muted" style="margin-top:1rem" id="eta"></p>`;
}
views.checkout.after = () => {
  if (!$("#ck")) return;
  renderSummary();
  const form = $("#ck"), val = id => $("#" + id)?.value.trim() || "";
  const save = () => { const d = {}; $$("input", form).forEach(i => { if (i.type === "checkbox") d[i.id] = i.checked; else if (i.type === "radio") { if (i.checked) d.pay = i.value; } else d[i.id] = i.value; }); delete d.terms; store.sset(CK, d); };
  form.addEventListener("input", save);
  let pinInfo = null;
  const pinLookup = async () => {
    const pin = val("pin"); if (pin.length !== 6) return;
    pinInfo = await api.checkPincode(pin);
    if (pinInfo.ok) { $("#state").value = pinInfo.state; $("#pin-hint").textContent = `Delivery by ${pinInfo.eta}`; $("#eta").textContent = `Estimated delivery: ${pinInfo.eta}`;
      const codOk = pinInfo.cod && cart.totals().total <= S.codMaxOrder;
      $("#cod-opt").style.opacity = codOk ? 1 : .4; $("#cod-opt input").disabled = !codOk;
      $("#cod-msg").textContent = codOk ? "" : pinInfo.cod ? `Cash on delivery is available up to ${inr(S.codMaxOrder)}.` : "Cash on delivery isn't available for this pincode.";
      if (!codOk && $("#cod-opt input").checked) { form.querySelector("input[value=online]").checked = true; renderSummary(); }
    } else { $("#state").value = ""; $("#pin-hint").innerHTML = `<span class="err">${esc(pinInfo.msg)}</span>`; }
    save();
  };
  $("#pin").addEventListener("input", pinLookup); pinLookup();
  $$("input[name=pay]").forEach(r => r.onchange = renderSummary);
  $("#b2b").onchange = e => $("#b2b-box").classList.toggle("hidden", !e.target.checked);
  $("#phone").addEventListener("input", e => e.target.value = e.target.value.replace(/\D/g, ""));
  form.onsubmit = async e => {
    e.preventDefault();
    const errs = {};
    if (!/^[6-9]\d{9}$/.test(val("phone"))) errs.phone = "Enter a 10-digit Indian mobile number.";
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(val("email"))) errs.email = "Enter a valid email.";
    if (val("name").length < 2) errs.name = "Enter your full name.";
    if (!pinInfo?.ok) errs.pin = "Enter a serviceable pincode.";
    if (!val("city")) errs.city = "Enter your city.";
    if (val("addr1").length < 5) errs.addr1 = "Enter your house and street.";
    if ($("#b2b").checked && !/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(val("gstin").toUpperCase())) errs.gstin = "Enter a valid 15-character GSTIN.";
    if (!$("#terms").checked) errs.terms = "Please accept the terms to continue.";
    $$("[data-err]").forEach(el => el.textContent = errs[el.dataset.err] || "");
    if (Object.keys(errs).length) { $(`[data-err="${Object.keys(errs)[0]}"]`).scrollIntoView({ block: "center", behavior: "smooth" }); return; }
    const pay = $("input[name=pay]:checked").value, t = cart.totals(pay === "cod");
    const payload = { phone: val("phone"), email: val("email"), name: val("name"), address: { addr1: val("addr1"), addr2: val("addr2"), city: val("city"), state: val("state"), pin: val("pin") },
      gstin: $("#b2b").checked ? val("gstin").toUpperCase() : "", company: val("company"), waUpdates: $("#wa_updates").checked, payment: pay, items: cart.items.map(i => ({ ...i, price: byId(i.id).price, title: byId(i.id).title })), totals: t, eta: pinInfo.eta, coupon: cart.coupon?.code || "" };
    if (pay === "online" && !LIVE) {
      // Preview only: live mode opens Razorpay Checkout inside api.placeOrder.
      modal(`<div class="center" style="padding:1rem 0"><div class="label" style="margin-bottom:1rem">Payment gateway · preview</div>
        <p class="headline" style="font-size:1.6rem">${inr(t.total)}</p><p class="small">In the live store this window is the payment gateway's secure checkout (UPI, cards, net banking). Nothing is charged in this preview.</p>
        <div style="display:flex;gap:.75rem;justify-content:center;margin-top:1.5rem;flex-wrap:wrap"><button class="btn btn-primary" id="sim-ok">Simulate success</button><button class="btn btn-ghost" id="sim-fail">Simulate failure</button></div></div>`);
      $("#sim-ok").onclick = async () => { closeAll(); finish(await api.placeOrder(payload)); };
      $("#sim-fail").onclick = () => { closeAll(); toast("Payment didn't go through. Your bag is saved, try again or choose COD."); };
    } else {
      const btn = form.querySelector("button[type=submit], button:not([type])"); if (btn) { btn.disabled = true; btn.dataset.t = btn.textContent; btn.textContent = "Placing your order…"; }
      try { finish(await api.placeOrder(payload)); }
      catch (err) { toast(err.cancelled ? "Payment cancelled. Your bag is saved, try again or choose COD." : err.message || "Something went wrong. Please try again."); }
      finally { if (btn) { btn.disabled = false; btn.textContent = btn.dataset.t; } }
    }
  };
  const finish = o => { cart.clear(); store.sset(CK, {}); location.hash = "order-" + o.no.toLowerCase(); };
};

/* Order confirmation */
views.order = no => {
  const o = store.get("ksa_orders_v1", []).find(x => x.no.toLowerCase() === no);
  if (!o) return views.notfound();
  const cod = o.payment === "cod";
  return `<div class="narrow"><div class="confirm-box"><div class="tick">${icon.tick}</div>
    <div class="eyebrow">${cod ? "One more step" : "Thank you"}</div><h1 class="headline">${cod ? "Confirm your order on WhatsApp" : "Your order is confirmed"}</h1>
    <p style="margin-top:1rem">Order <strong>${esc(o.no)}</strong> · ${cod ? `We've sent a WhatsApp message to +91 ${esc(o.phone)}. Tap <em>Confirm order</em> and we'll ship it. Unconfirmed COD orders cancel after 24 hours.` : `Paid ${inr(o.totals.total)}.${o.waUpdates ? " A confirmation is on its way to your WhatsApp." : ""}`}</p></div>
    <div class="panel"><div class="form-grid"><div><div class="label">Estimated delivery</div><p style="margin-top:.5rem">${esc(o.eta)}</p></div>
      <div><div class="label">Ship to</div><p style="margin-top:.5rem">${esc(o.name)}<br>${esc(o.address.addr1)}${o.address.addr2 ? ", " + esc(o.address.addr2) : ""}<br>${esc(o.address.city)}, ${esc(o.address.state)} ${esc(o.address.pin)}</p></div></div>
      ${o.items.map(i => `<div class="line" style="grid-template-columns:64px minmax(0,1fr) auto"><div class="img">${shoeArt(byId(i.id), i.colour)}</div><div><div class="name">${esc(i.title)}</div><div class="meta">${esc(i.colour)} · Size ${esc(i.size)} · Qty ${i.qty}</div></div><div class="price">${inr(i.price * i.qty)}</div></div>`).join("")}
      <div class="totals" style="margin-top:1rem"><div class="grand"><span>${cod ? "To pay on delivery" : "Paid"}</span><span>${inr(o.totals.total)}</span></div><div class="small muted"><span>Includes GST</span><span>${inr(o.totals.gst)}</span></div></div></div>
    ${cod && !LIVE ? `<p class="ph-note center" style="margin-top:1rem">Preview: <button class="link" id="cod-confirm">simulate WhatsApp “Confirm order” tap</button></p>` : ""}
    <div class="center section" style="display:flex;gap:1rem;justify-content:center;flex-wrap:wrap"><a class="btn btn-primary" href="#track">Track this order</a>${LIVE && o.orderId ? `<a class="btn btn-ghost" href="${esc(LIVE.invoiceUrl({ id: o.orderId }))}" target="_blank" rel="noopener">GST invoice (PDF)</a>` : ""}<a class="btn btn-ghost" href="#shop">Continue shopping</a></div>
    ${LIVE && cod ? `<p class="small muted center">Your GST invoice is ready once you confirm the order on WhatsApp.</p>` : ""}</div>`;
};
views.order.after = no => {
  const b = $("#cod-confirm"); if (!b) return;
  b.onclick = () => { const all = store.get("ksa_orders_v1", []), o = all.find(x => x.no.toLowerCase() === no); o.status = "cod_confirmed"; store.set("ksa_orders_v1", all); toast("COD order confirmed. It will ship within 1 to 2 working days."); };
};

/* Order numbers: KSA-<display id + 100000>-<YYMMDD, India time>, same as the backend (lib/order-no.ts). */
function orderNoOf(displayId, createdAt) {
  const d = new Date(new Date(createdAt).getTime() + 330 * 60000).toISOString().slice(2, 10).replace(/-/g, "");
  return `KSA-${100000 + Number(displayId)}-${d}`;
}
window.orderNoOf = orderNoOf;

/* Review page: opened from the WhatsApp link (#review-KSA-100012-261218-<token>). Only that order's buyer can post. */
views.review = ref => `<div class="narrow">${crumbs([["#home", "Home"], ["", "Review your order"]])}<div class="page-title"><h1>How are your shoes?</h1><p>Your rating shows on the product page with a "Verified buyer" tag. We publish every honest review, good or bad.</p></div><div id="rv" class="panel" style="max-width:640px;margin:0 auto var(--section-y)"><p class="muted">Loading your order…</p></div></div>`;
views.review.after = async ref => {
  const m = ref.match(/^(ksa-\d{6,7}-\d{6}|ksa\d+)-([a-f0-9]+)$/i), box = $("#rv");
  let order;
  try {
    if (!m) throw 0;
    order = LIVE ? await LIVE.reviewOrder(m[1].toUpperCase(), m[2])
      : { no: m[1].toUpperCase(), name: "", city: "", items: [{ product_id: "demo", title: byId("1473").title, variant: "Black / EU 41", reviewed: false }] };
  } catch { box.innerHTML = `<p>This review link isn't valid, or the order hasn't been delivered yet. Questions? <a class="link" href="#contact">Contact us</a>.</p>`; return; }
  const open = order.items.filter(i => !i.reviewed);
  if (!open.length) { box.innerHTML = `<p>Thanks, you've already reviewed everything in order ${esc(order.no)}.</p>`; return; }
  box.innerHTML = `<form id="rv-f" novalidate><div class="label" style="margin-bottom:1rem">Order ${esc(order.no)}</div>
    ${open.map((i, k) => `<fieldset class="rv-item" data-pid="${esc(i.product_id)}"><legend><strong>${esc(i.title)}</strong> <span class="small muted">${esc(i.variant || "")}</span></legend>
      <div class="star-pick" role="radiogroup" aria-label="Rating">${[5, 4, 3, 2, 1].map(n => `<label><input type="radio" name="r${k}" value="${n}"><span aria-hidden="true">★</span><span class="sr">${n} star${n > 1 ? "s" : ""}</span></label>`).join("")}</div>
      <div class="field"><label for="b${k}">What did you think? (optional)</label><textarea id="b${k}" rows="3" maxlength="1000" placeholder="Fit, comfort, how it looks after a few days of wear"></textarea></div></fieldset>`).join("")}
    <div class="form-grid"><div class="field"><label for="rv-n">Name shown</label><input type="text" id="rv-n" maxlength="40" value="${esc(order.name)}"></div><div class="field"><label for="rv-c">City</label><input type="text" id="rv-c" maxlength="40" value="${esc(order.city)}"></div></div>
    <button class="btn btn-primary btn-block" style="margin-top:1.25rem">Post review</button><p class="small err" id="rv-err" style="margin-top:.75rem"></p></form>`;
  $("#rv-f").onsubmit = async e => {
    e.preventDefault();
    const list = $$(".rv-item").map((f, k) => ({ product_id: f.dataset.pid, rating: +(f.querySelector("input:checked")?.value || 0), body: $("#b" + k).value, name: $("#rv-n").value, city: $("#rv-c").value })).filter(r => r.rating);
    if (!list.length) { $("#rv-err").textContent = "Tap the stars to rate at least one item."; return; }
    try {
      if (LIVE) await LIVE.submitReviews(order.no, m[2], list);
      box.innerHTML = `<p><strong>Thank you.</strong> Your review will appear on the product page shortly, marked "Verified buyer".${LIVE ? "" : ' <span class="ph-note">Preview: not saved.</span>'}</p><a class="btn btn-ghost" href="#shop" style="margin-top:1rem">Back to the store</a>`;
    } catch (err) { $("#rv-err").textContent = err.message || "Couldn't save your review. Please try again."; }
  };
};

/* Tracking */
const STAGES = [["Order placed", "We've received your order."], ["Packed", "Your pair is boxed and labelled."], ["Shipped", "Handed to the courier. AWB shared on WhatsApp."], ["Out for delivery", "Arriving today."], ["Delivered", "Enjoy. Fit not right? Exchange within 7 days."]];
views.track = (no, invoiceToken) => `<div class="narrow">${crumbs([["#home", "Home"], ["", "Track order"]])}<div class="page-title"><h1>Track your order</h1><p>No login needed. Use the order number from your WhatsApp message.</p></div>
  ${LIVE && invoiceToken ? `<p class="center" style="margin-bottom:1.5rem"><a class="btn btn-ghost" href="${esc(LIVE.invoiceUrl({ no, t: invoiceToken }))}" target="_blank" rel="noopener">GST invoice (PDF)</a></p>` : ""}
  <form id="tr" class="panel" novalidate style="max-width:560px;margin:0 auto"><div class="form-grid">
    <div class="field"><label for="t-no">Order number</label><input id="t-no" type="text" placeholder="KSA-100012-261218" value="${esc(no || store.get("ksa_orders_v1", [])[0]?.no || "")}"></div>
    <div class="field"><label for="t-ph">Mobile number</label><input id="t-ph" type="tel" maxlength="10" inputmode="numeric" value="${esc(store.get("ksa_orders_v1", [])[0]?.phone || "")}"></div></div>
    <button class="btn btn-primary btn-block" style="margin-top:1.25rem">Track</button><p class="small err" id="t-err" style="margin-top:.75rem"></p></form>
  <div id="t-out" style="max-width:560px;margin:2rem auto var(--section-y)"></div></div>`;
views.track.after = () => {
  $("#tr").onsubmit = async e => {
    e.preventDefault(); const r = await api.track($("#t-no").value, $("#t-ph").value);
    $("#t-err").textContent = r.ok ? "" : "We couldn't find an order with that number and mobile. Check both and try again.";
    if (!r.ok) { $("#t-out").innerHTML = ""; return; }
    const o = r.order;
    $("#t-out").innerHTML = `<div class="panel"><div style="display:flex;justify-content:space-between;gap:1rem;flex-wrap:wrap"><div><div class="label">${esc(o.no)}</div><div class="small muted">${new Date(o.placedAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })} · ${o.items.length} item(s)</div></div><span class="status">${esc(STAGES[r.stage - 1][0])}</span></div>
      <ul class="timeline">${STAGES.map(([t, d], i) => `<li class="${i + 1 < r.stage ? "done" : i + 1 === r.stage ? "now" : ""}">${t}<small>${i + 1 <= r.stage ? d : ""}</small></li>`).join("")}</ul>
      ${r.canceled ? `<p class="small err">This order was cancelled.</p>` : r.codPending ? `<p class="small">Waiting for you to confirm this cash on delivery order on WhatsApp.</p>` : ""}
      <p class="small muted">Courier: ${LIVE ? esc(r.courier || "assigned at dispatch") : ph("assigned by Shiprocket")} · AWB ${LIVE ? esc(r.awb || "shared on WhatsApp at dispatch") : ph("pending")}${o.eta ? ` · Expected ${esc(o.eta)}` : ""}</p>
      ${LIVE ? "" : `<p class="ph-note">Preview: status moves one step every 2 minutes. Live, it follows the courier's scans.</p>`}</div>`;
  };
  if ($("#t-no").value && $("#t-ph").value) $("#tr").requestSubmit();
};

/* Account (WhatsApp OTP login) */
let accTab = "orders";
/* Live site: login codes aren't connected yet, so there is no login to pretend with. It lists the
   orders placed on this device and sends every request to a person on WhatsApp. */
const waLink = text => `https://wa.me/${S.whatsapp}?text=${encodeURIComponent(text)}`;
const ordersPage = () => {
  const orders = store.get("ksa_orders_v1", []);
  return `<div class="narrow">${crumbs([["#home", "Home"], ["", "My orders"]])}<div class="page-title"><h1>My orders</h1><p>Orders placed on this phone or computer. For any other order, use <a class="link" href="#track">Track order</a>.</p></div>
    <div style="padding-bottom:var(--section-y)">${orders.map(o => `<div class="order-card"><div><div class="label">${esc(o.no)}</div><div class="small muted">${new Date(o.placedAt).toLocaleDateString("en-IN", { dateStyle: "medium" })} · ${o.items.map(i => esc(i.title)).join(", ")} · ${inr(o.totals.total)}</div>
      <div style="margin-top:.75rem;display:flex;gap:1rem;flex-wrap:wrap"><a class="link" href="#order-${esc(o.no.toLowerCase())}">View</a><a class="link" href="#track-${esc(o.no.toLowerCase())}">Track</a>${o.orderId ? `<a class="link" href="${esc(LIVE.invoiceUrl({ id: o.orderId }))}" target="_blank" rel="noopener">GST invoice (PDF)</a>` : ""}
      <a class="link" href="${esc(waLink(`Hi, I'd like to exchange or return order ${o.no}. Reason: `))}" target="_blank" rel="noopener">Exchange or return</a></div></div></div>`).join("") || `<p>No orders from this device yet. <a class="link" href="#shop">Start shopping</a></p>`}
      <p class="small muted" style="margin-top:2rem">To get a copy of your data, correct it or have it deleted, <a class="link" href="${esc(waLink("Hi, I have a request about my personal data: "))}" target="_blank" rel="noopener">message us on WhatsApp</a> or write to ${esc(S.email)}.</p></div></div>`;
};
views.account = () => {
  if (LIVE) return ordersPage();
  const me = store.sget("ksa_me", null);
  if (!me) return `<div class="narrow">${crumbs([["#home", "Home"], ["", "Account"]])}<div class="page-title"><h1>Log in</h1><p>We'll send a one-time code to your WhatsApp. No password to remember.</p></div>
    <form id="login" class="panel" style="max-width:440px;margin:0 auto var(--section-y)" novalidate>
      <div class="field"><label for="l-ph">Mobile number</label><input id="l-ph" type="tel" inputmode="numeric" maxlength="10" placeholder="10-digit mobile"></div>
      <div class="field hidden" id="otp-box" style="margin-top:1rem"><label for="l-otp">6-digit code</label><input id="l-otp" type="text" inputmode="numeric" maxlength="6" autocomplete="one-time-code"><div class="hint" id="otp-hint"></div></div>
      <button class="btn btn-primary btn-block" style="margin-top:1.25rem" id="l-btn">Send code on WhatsApp</button><p class="small err" id="l-err" style="margin-top:.75rem"></p>
      <p class="small muted" style="margin-top:1rem">By continuing you agree to our <a class="link" href="#policy-privacy" style="font-size:10px">Privacy policy</a>.</p></form></div>`;
  const orders = store.get("ksa_orders_v1", []).filter(o => o.phone === me.phone);
  const tabs = [["orders", "Orders"], ["addresses", "Addresses"], ["returns", "Returns and exchanges"], ["privacy", "Privacy and consents"]];
  const body = {
    orders: () => orders.length ? orders.map(o => `<div class="order-card"><div><div class="label">${esc(o.no)}</div><div class="small muted">${new Date(o.placedAt).toLocaleDateString("en-IN", { dateStyle: "medium" })} · ${o.items.map(i => esc(i.title)).join(", ")} · ${inr(o.totals.total)}</div>
      <div style="margin-top:.75rem;display:flex;gap:1rem;flex-wrap:wrap"><a class="link" href="#order-${o.no.toLowerCase()}">View</a><a class="link" href="#track">Track</a><button class="link" data-inv>GST invoice (PDF)</button></div></div><span class="status">${o.payment === "cod" ? (o.status === "cod_confirmed" ? "COD confirmed" : "Awaiting COD confirm") : "Paid"}</span></div>`).join("") : `<p>No orders yet on +91 ${esc(me.phone)}. <a class="link" href="#shop">Start shopping</a></p>`,
    addresses: () => { const a = orders[0]?.address; return a ? `<div class="panel"><div class="label">Default</div><p style="margin-top:.5rem">${esc(orders[0].name)}<br>${esc(a.addr1)}<br>${esc(a.city)}, ${esc(a.state)} ${esc(a.pin)}</p></div>` : "<p>Addresses you use at checkout are saved here.</p>"; },
    returns: () => `<p class="small">Request a size exchange or return within 7 days of delivery. We schedule a free reverse pickup.</p>
      <form id="ret" class="form-grid" novalidate style="margin-top:1rem"><div class="field"><label for="r-order">Order</label><select id="r-order" style="width:100%">${orders.map(o => `<option>${esc(o.no)}</option>`).join("") || "<option value=''>No orders yet</option>"}</select></div>
      <div class="field"><label for="r-type">Request</label><select id="r-type" style="width:100%"><option>Exchange for another size</option><option>Return for refund</option></select></div>
      <div class="field"><label for="r-size">New size (for exchange)</label><input id="r-size" type="text" placeholder="e.g. 9"></div>
      <div class="field"><label for="r-reason">Reason</label><select id="r-reason" style="width:100%"><option>Too small</option><option>Too big</option><option>Didn't like it</option><option>Received damaged</option></select></div>
      <div class="field full"><label for="r-photo">Photos (needed for damage)</label><input id="r-photo" type="file" accept="image/*" multiple></div>
      <div class="full"><button class="btn btn-primary" ${orders.length ? "" : "disabled"}>Submit request</button><p class="small" id="r-msg" style="margin-top:.75rem"></p></div></form>`,
    privacy: () => `<label class="chk"><input type="checkbox" id="c-wa"${me.mkt ? " checked" : ""}> Send me offers and new arrivals on WhatsApp</label>
      <p class="small muted">Order and delivery updates are always sent; they are not marketing.</p>
      <div style="margin-top:2rem;display:flex;gap:1rem;flex-wrap:wrap"><button class="btn btn-ghost" id="c-export">Request a copy of my data</button><button class="btn btn-ghost" id="c-del">Delete my account</button></div><p class="small" id="c-msg" style="margin-top:1rem"></p>`
  };
  return `<div class="wrap">${crumbs([["#home", "Home"], ["", "Account"]])}<div class="page-title"><h1>My account</h1><p>+91 ${esc(me.phone)} · <button class="link" id="logout">Log out</button></p></div>
    <div class="narrow" style="padding:0 0 var(--section-y)"><div class="tabs" role="tablist">${tabs.map(([k, t]) => `<button role="tab" data-tab="${k}" class="${accTab === k ? "on" : ""}">${t}</button>`).join("")}</div>${body[accTab]()}</div></div>`;
};
views.account.after = () => {
  if (LIVE) return;
  const lf = $("#login");
  if (lf) {
    let sent = false;
    lf.onsubmit = async e => {
      e.preventDefault(); const ph = $("#l-ph").value.trim();
      if (!sent) { const r = await api.sendOtp(ph); if (!r.ok) { $("#l-err").textContent = "Enter a valid 10-digit mobile number."; return; }
        sent = true; $("#l-err").textContent = ""; $("#otp-box").classList.remove("hidden"); $("#l-btn").textContent = "Verify and log in";
        $("#otp-hint").innerHTML = `<span class="ph-note">Preview code: ${r.previewCode}. Live, it arrives on WhatsApp.</span>`; $("#l-otp").focus(); return; }
      const v = await api.verifyOtp(ph, $("#l-otp").value.trim());
      if (!v.ok) { $("#l-err").textContent = "That code didn't match. Try again."; return; }
      store.sset("ksa_me", { phone: ph, mkt: false }); route();
    };
    return;
  }
  $("#logout").onclick = () => { store.sset("ksa_me", null); route(); };
  $$("[data-tab]").forEach(b => b.onclick = () => { accTab = b.dataset.tab; route(); });
  $$("[data-inv]").forEach(b => b.onclick = () => toast("GST invoice PDFs switch on with the invoicing integration."));
  const rf = $("#ret"); if (rf) rf.onsubmit = e => { e.preventDefault(); $("#r-msg").innerHTML = '<span class="ok">Request received. Pickup details will come on WhatsApp. (Preview: not sent.)</span>'; };
  const cw = $("#c-wa"); if (cw) cw.onchange = () => { const me = store.sget("ksa_me"); me.mkt = cw.checked; store.sset("ksa_me", me); $("#c-msg").textContent = "Saved. Your consent choice is logged with the date and time."; };
  ["#c-export", "#c-del"].forEach(s => $(s) && ($(s).onclick = () => { $("#c-msg").textContent = "Request noted. We'll confirm on WhatsApp within 7 days. (Preview: not sent.)"; }));
};

/* Content pages */
views["size-guide"] = () => `<div class="narrow">${crumbs([["#home", "Home"], ["", "Size guide"]])}<div class="prose" style="padding-top:1rem">${sizeGuideHTML()}
  <h2>Fit notes</h2><ul><li>Lace-ups (1473, 2157) run true to size; the laces give room for a wider foot.</li><li>Slip-ons (1474) should feel snug at first and ease within a week. If you are between sizes, go up.</li><li>Boots (9519) fit true to size with regular socks.</li></ul>
  <p>Still unsure? Message us on WhatsApp with your foot length and the style, and we'll suggest a size.</p></div></div>`;

views.about = () => `<div>${crumbs([["#home", "Home"], ["", "About"]]).replace('class="crumbs"', 'class="crumbs wrap"')}
  <section class="split" style="min-height:460px"><div class="media"><img src="img/p/1473-brown-3.webp" alt="" loading="lazy"></div>
  <div class="text"><div class="eyebrow">About us</div><h2>${esc(S.legalName)}</h2>
    <p>Incorporated in February 2025, Kay Ess Ay Enterprises is an MSME-registered trading and distribution company based in New Delhi. We supply footwear, apparel and lifestyle products to institutional buyers, government tenders and a dealer network across India, sourcing directly from partner factories and brands including ${esc(S.partnerBrand)} and Liberty.</p>
    <p>This store is the same genuine stock, sold direct, packed at our fulfilment centre in Pitampura, Delhi, invoiced with GST and backed by a free size exchange.</p></div></section>
  <section class="section"><div class="wrap"><div class="features">${[["Direct sourcing", "We buy straight from partner factories and brands, with no middlemen, so prices stay honest."],
      ["Fulfilment centre", "Our own warehouse in Pitampura, Delhi, so orders are packed and dispatched quickly."],
      ["Customisation and branding", "For institutions and companies: product branding, packaging branding and size-wise packing."]]
    .map(([h, t]) => `<div><h3>${h}</h3><p class="small">${t}</p></div>`).join("")}</div></div></section>
  <section class="wrap" style="padding-bottom:var(--section-y)">${trustStrip()}</section></div>`;

views["bulk-orders"] = () => `<div class="wrap">${crumbs([["#home", "Home"], ["", "Bulk and institutional orders"]])}
  <div class="page-title"><div class="eyebrow">For business</div><h1>Bulk and institutional orders</h1><p class="bulk-hook">The more pairs you order, the less each one costs.</p><p>Formal, safety and school shoes, socks and more for staff, students and gifting, invoiced with GST. Tell us what you need and we'll quote within one working day.</p></div>
  <div class="checkout"><form id="bulk" novalidate><div class="form-grid">
    ${[["b-org", "Organisation name", "text", true], ["b-name", "Your name", "text"], ["b-phone", "Mobile number", "tel"], ["b-email", "Work email", "email"], ["b-city", "Delivery city", "text"], ["b-gst", "GSTIN (optional)", "text"]]
      .map(([id, l, t, full]) => `<div class="field${full ? " full" : ""}"><label for="${id}">${l}</label><input id="${id}" type="${t}"><div class="error" data-err="${id}"></div></div>`).join("")}
    <div class="field"><label for="b-type">Products</label><select id="b-type" style="width:100%"><option>Formal shoes</option><option>Sports shoes</option><option>Safety shoes</option><option>School shoes</option><option>Sandals and slippers</option><option>Socks</option><option>Apparel, blankets, linen</option><option>Mixed</option></select></div>
    <div class="field"><label for="b-qty">Quantity (pairs)</label><input id="b-qty" type="number" min="10" placeholder="Minimum 10"><div class="error" data-err="b-qty"></div></div>
    <div class="field"><label for="b-budget">Budget per pair</label><select id="b-budget" style="width:100%"><option>Under ₹ 1,000</option><option>₹ 1,000 – 2,500</option><option>₹ 2,500 – 4,000</option><option>Above ₹ 4,000</option></select></div>
    <div class="field"><label for="b-date">Needed by</label><input id="b-date" type="text" placeholder="e.g. 15 Feb"></div>
    <div class="field full"><label for="b-msg">Size split and anything else</label><textarea id="b-msg" placeholder="e.g. 40 pairs: 10 × size 7, 15 × size 8, 15 × size 9"></textarea></div>
    <label class="chk full"><input type="checkbox" id="b-consent"> You may contact me on WhatsApp, phone and email about this enquiry.</label>
    <div class="full"><button class="btn btn-primary">Send enquiry</button><p class="small" id="b-out" style="margin-top:.75rem"></p></div></div></form>
  <aside class="summary"><div class="label" style="margin-bottom:1rem">Why order with us</div><div class="totals">${["Genuine stock, direct from source", "GST invoice with your GSTIN", "Your branding on product and packaging", "Size-wise packing per employee", "PAN India delivery", "Government tender experience"].map(t => `<div><span>✓ ${t}</span></div>`).join("")}</div></aside></div></div>`;
views["bulk-orders"].after = () => {
  const f = $("#bulk"), KEY = "ksa_bulk_draft", d = store.sget(KEY, {});
  $$("input,select,textarea", f).forEach(el => { if (el.id in d) el.type === "checkbox" ? (el.checked = d[el.id]) : (el.value = d[el.id]); });
  f.addEventListener("input", () => { const o = {}; $$("input,select,textarea", f).forEach(el => o[el.id] = el.type === "checkbox" ? el.checked : el.value); store.sset(KEY, o); });
  f.onsubmit = async e => {
    e.preventDefault(); const v = id => $("#" + id).value.trim(), errs = {};
    if (!v("b-org")) errs["b-org"] = "Required."; if (!/^[6-9]\d{9}$/.test(v("b-phone"))) errs["b-phone"] = "10-digit mobile."; if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v("b-email"))) errs["b-email"] = "Valid email.";
    if (!(+v("b-qty") >= 10)) errs["b-qty"] = "Minimum 10 pairs.";
    $$("[data-err]", f).forEach(el => el.textContent = errs[el.dataset.err] || "");
    if (Object.keys(errs).length) return;
    if (!$("#b-consent").checked) { $("#b-out").innerHTML = '<span class="err">Please allow us to contact you about this enquiry.</span>'; return; }
    if (LIVE) { // opens WhatsApp with the enquiry typed in, so it reaches the sales number
      const L = [["Organisation", "b-org"], ["Name", "b-name"], ["Mobile", "b-phone"], ["Email", "b-email"], ["Delivery city", "b-city"], ["GSTIN", "b-gst"], ["Products", "b-type"], ["Pairs", "b-qty"], ["Budget per pair", "b-budget"], ["Needed by", "b-date"], ["Details", "b-msg"]];
      const text = "Bulk order enquiry\n" + L.filter(([, id]) => v(id)).map(([l, id]) => `${l}: ${v(id)}`).join("\n");
      const wa = waLink(text), mail = `mailto:${S.email}?subject=${encodeURIComponent("Bulk order enquiry: " + v("b-org"))}&body=${encodeURIComponent(text)}`;
      // This page has its own open() for drawers, so window.open would call that one: use a link instead.
      Object.assign(document.createElement("a"), { href: wa, target: "_blank", rel: "noopener" }).click();
      $("#b-out").innerHTML = `<span class="ok">Your enquiry is typed out in WhatsApp. Press send there and we'll reply within one working day.</span> Didn't open? <a class="link" href="${esc(wa)}" target="_blank" rel="noopener">Open WhatsApp</a> or <a class="link" href="${esc(mail)}">send it by email</a>.`;
      return;
    }
    const r = await api.bulkEnquiry(Object.fromEntries($$("input,select,textarea", f).map(el => [el.id, el.value])));
    $("#b-out").innerHTML = `<span class="ok">Thanks. Reference ${r.ref}. We'll reply on WhatsApp within one working day. (Preview: not sent.)</span>`; f.reset(); store.sset(KEY, {});
  };
};

/* Policies — DRAFT wording, to be reviewed by AJ's CA / lawyer before launch. */
const POL = {
  shipping: ["Shipping policy", `<p>We ship across India through courier partners booked via Shiprocket.</p><h2>Dispatch</h2><p>Orders are dispatched within 1 to 2 working days. Cash on delivery orders ship after you confirm on WhatsApp.</p>
    <h2>Delivery time</h2><ul><li>Same region: 2 to 3 days</li><li>Rest of India: 3 to 5 days</li><li>North East, J&amp;K and remote areas: 6 to 8 days</li></ul>
    <h2>Charges</h2><p>Free on every order, all over India. Cash on delivery carries a ₹ ${S.codFee} fee and is available on orders up to ₹ ${S.codMaxOrder.toLocaleString("en-IN")}.</p>
    <h2>Tracking</h2><p>You'll get the tracking link on WhatsApp when your order ships, and can always check it on our <a class="link" href="#track">Track order</a> page.</p>`],
  returns: ["Returns and exchanges", `<h2>Size exchange</h2><p>Free, once per order, within 7 days of delivery. The pair must be unworn, with tags and the original box. We reserve your new size as soon as the request is approved.</p>
    <h2>Returns</h2><p>Return for a refund within 7 days of delivery under the same conditions.</p>
    <h2>How to request</h2><ol><li>Open <a class="link" href="#account">My orders</a>, tap Exchange size on the delivery message, or message us on WhatsApp.</li><li>Choose the order, the reason and, for exchanges, the new size.</li><li>We schedule a free reverse pickup.</li><li>After a quality check, we ship the new size or start your refund.</li></ol>
    <h2>Damaged or wrong item</h2><p>Tell us within 48 hours of delivery with photos, and we'll replace it at no cost.</p>`],
  refund: ["Refund policy", `<p>Refunds start once the returned pair passes our quality check.</p><ul><li>Prepaid orders: to the original payment method in 5 to 7 working days.</li><li>Cash on delivery orders: by UPI to a verified UPI ID you share with us.</li><li>COD and shipping fees are not refunded unless the item was damaged or wrong.</li></ul><p>A credit note is issued against your original GST invoice for every refund.</p>`],
  privacy: ["Privacy policy", `<p>This notice explains what personal data ${esc(S.legalName)} collects and why, in line with the Digital Personal Data Protection Act, 2023 and its Rules.</p>
    <h2>What we collect</h2><ul><li>Name, mobile number, email and delivery address, to fulfil orders.</li><li>GSTIN and business name, if you ask for a business invoice.</li><li>Order history and messages with us, for support and exchanges.</li></ul>
    <h2>What we don't collect</h2><p>Card, UPI PIN and bank details are handled by the payment gateway. We never see or store them.</p>
    <h2>Who we share with</h2><p>Only the services needed to complete your order: payment gateway, courier partners via Shiprocket, WhatsApp (Meta) for messages, and our hosting providers.</p>
    <h2>Marketing</h2><p>We send offers on WhatsApp or email only if you tick the consent box. Reply STOP at any time.</p>
    <h2>Your rights</h2><p>Ask for a copy, correction or deletion of your data on WhatsApp or by writing to our grievance officer. We respond within the time the law sets.</p>
    <p class="ph-note">Draft. Final text to be reviewed before launch.</p>`],
  terms: ["Terms of use", `<p>By using this site and placing an order you agree to these terms.</p><h2>Seller</h2><p>${esc(S.legalName)}, ${esc(S.address)}, ${esc(S.gstin)}.</p>
    <h2>Prices</h2><p>All prices are in Indian rupees and include GST. MRP is shown on every product. We may correct obvious pricing errors and will refund in full if we cancel an order.</p>
    <h2>Orders</h2><p>An order is accepted when payment succeeds or, for cash on delivery, when you confirm it on WhatsApp.</p>
    <h2>Governing law</h2><p>These terms are governed by the laws of India. Courts at New Delhi have jurisdiction.</p><p class="ph-note">Draft. Final text to be reviewed before launch.</p>`],
  grievance: ["Grievance officer", `<p>As required by the Consumer Protection (E-Commerce) Rules, 2020:</p><dl class="spec"><dt>Email</dt><dd>${esc(S.email)}</dd><dt>Phone</dt><dd>${esc(S.phone)}</dd><dt>Address</dt><dd>${esc(S.address)}</dd></dl>
    <p style="margin-top:1.5rem">We acknowledge complaints within 48 hours and resolve them within one month.</p>`]
};
const POL_NAV = () => `<div class="policy-nav">${Object.entries(POL).map(([k, [t]]) => `<a href="#policy-${k}" data-p="${k}">${t}</a>`).join("")}<a href="#contact" data-p="contact">Contact</a></div>`;
views.policy = k => { const p = POL[k]; if (!p) return views.notfound();
  return `<div class="wrap">${crumbs([["#home", "Home"], ["", p[0]]])}<div class="page-title"><h1>${p[0]}</h1></div>${POL_NAV().replace(`data-p="${k}"`, 'class="on"')}<div class="prose">${p[1]}</div></div>`; };
views.contact = () => `<div class="wrap">${crumbs([["#home", "Home"], ["", "Contact"]])}<div class="page-title"><h1>Contact us</h1><p>We reply on WhatsApp fastest, Monday to Saturday, 10 am to 7 pm.</p></div>${POL_NAV().replace('data-p="contact"', 'class="on"')}
  <div class="prose"><dl class="spec"><dt>WhatsApp</dt><dd>${S.whatsapp ? `<a class="link" href="https://wa.me/${esc(S.whatsapp)}">Chat with us</a>` : ph("WhatsApp number to be added")}</dd><dt>Email</dt><dd>${esc(S.email)}</dd><dt>Phone</dt><dd>${esc(S.phone)}</dd><dt>Address</dt><dd>${esc(S.address)}</dd><dt>GSTIN</dt><dd>${esc(S.gstin)}</dd></dl>
  <h2>Bulk orders</h2><p>For uniform, gifting or dealer enquiries, use the <a class="link" href="#bulk-orders">bulk order form</a>.</p></div></div>`;
views.notfound = () => `<div class="narrow center section"><h1 class="headline">Page not found</h1><p style="margin:1rem 0 2rem">The link may be old. Try the collection instead.</p><a class="btn btn-primary" href="#shop">Shop all</a></div>`;

/* ---------------------------------------------------------------------
   ROUTER (hash). Next.js replaces this with file-based routes.
   --------------------------------------------------------------------- */
let lastKey = "";
function route() {
  const h = (location.hash || "#home").slice(1) || "home";
  let html, after, key = h;
  const m = h.match(/^(shop)(?:-([\w-]+))?$|^p-([\w-]+)$|^order-([\w-]+)$|^policy-(\w+)$|^review-([\w-]+)$|^track-(ksa-?\d+(?:-\d{6})?)(?:-([a-f0-9]{20}))?$/i);
  if (m?.[1]) { const k = m[2] || "shop"; if (key !== lastKey) filt = { size: [], colour: [], price: [], cat: [], instock: true, sort: "featured" }; html = shopView(k); after = () => shopAfter(k); }
  else if (m?.[3]) { html = views.product(m[3]); after = () => byId(m[3]) && views.product.after(m[3]); }
  else if (m?.[4]) { html = views.order(m[4]); after = () => views.order.after(m[4]); }
  else if (m?.[5]) html = views.policy(m[5]);
  else if (m?.[6]) { html = views.review(m[6]); after = () => views.review.after(m[6]); }
  else if (m?.[7]) { html = views.track(m[7].toUpperCase(), m[8]?.toLowerCase()); after = views.track.after; }
  else if (views[h]) { html = views[h](); after = views[h].after; }
  else html = views.notfound();
  $("#view").innerHTML = html;
  if (key !== lastKey) window.scrollTo(0, 0);
  lastKey = key;
  $$("nav.main a").forEach(a => a.classList.toggle("on", a.getAttribute("href") === "#" + h));
  closeAll();
  after && after();
  const t = $("#view h1")?.textContent?.trim();
  document.title = (h === "home" || !t ? "" : t + " · ") + S.name;
}
shell();
window.addEventListener("hashchange", route);
route();
if (LIVE) LIVE.refreshCatalog().then(route, e => { console.error("Live catalogue failed", e); toast("Couldn't load live stock. Showing the last saved catalogue."); });
}
