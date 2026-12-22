"use strict";
// Bazaar checkout, part 1 (queue row PAYOUT; server: infrastructure/auth-api/shop-orders.mjs). The test-card note shows
// only while the server says the marketplace is in Stripe test mode (STRIPE-LIVE).
// Three places, one module: the Buy button on an item (product.html), Sales in My shop (store.html), and the buyer's
// Your orders (orders.html). The money is held by DanzStak: the seller marks the parcel shipped, the buyer taps
// "It arrived", and the release (part 2) pays the seller. Nothing here moves money to a seller.
(() => {
  const API = "https://api.danzstak.com";
  const WORDS = {"it": {"Refunded": "Rimborsato", "This order was refunded. Don't ship it.": "Questo ordine è stato rimborsato. Non spedirlo.", "This order was refunded.": "Questo ordine è stato rimborsato.", "Refunded {date}": "Rimborsato il {date}", "Buy now": "Compra ora", "Sold out": "Esaurito", "Opening checkout…": "Apertura del pagamento…", "Test mode: no real money is taken yet. Pay with card 4242 4242 4242 4242, any future date and any CVC.": "Modalità test: per ora non si paga davvero. Paga con la carta 4242 4242 4242 4242, una data futura e un CVC qualsiasi.", "The seller gets your money only after you say it arrived, or 21 days after it ships.": "Il venditore riceve i soldi solo quando dici che è arrivato, o 21 giorni dopo la spedizione.", "Paid! {shop} will ship it.": "Pagato! {shop} lo spedirà.", "We're confirming your payment. It shows in Your orders in a minute.": "Stiamo confermando il pagamento. Tra un minuto lo trovi in I tuoi ordini.", "Checkout cancelled. Nothing was charged.": "Pagamento annullato. Non è stato addebitato nulla.", "Your orders": "I tuoi ordini", "Sales": "Vendite", "No sales yet. When someone buys, it shows here with the address to ship to.": "Ancora nessuna vendita. Quando qualcuno compra, appare qui con l'indirizzo di spedizione.", "No orders yet.": "Ancora nessun ordine.", "Find something in the Bazaar": "Trova qualcosa nel Bazaar", "To ship": "Da spedire", "Waiting to ship": "In attesa di spedizione", "On its way": "In arrivo", "Arrived": "Arrivato", "Shipped": "Spedito", "Paid out": "Pagato al venditore", "You get {amount}": "Ricevi {amount}", "You paid {amount}": "Hai pagato {amount}", "from {shop}": "da {shop}", "Ship to": "Spedisci a", "Carrier": "Corriere", "Tracking number": "Numero di tracciamento", "Mark shipped": "Segna come spedito", "This order is over $19: add the carrier and a tracking number.": "Questo ordine supera i 19 $: aggiungi il corriere e un numero di tracciamento.", "Shipped {date}": "Spedito il {date}", "Your money is released when the buyer says it arrived, or on {date}.": "I soldi ti arrivano quando l'acquirente dice che è arrivato, o il {date}.", "The buyer said it arrived on {date}.": "L'acquirente ha detto che è arrivato il {date}.", "It arrived": "È arrivato", "Tap when it's in your hands: that tells us to pay the seller.": "Tocca quando ce l'hai in mano: così sappiamo che possiamo pagare il venditore.", "You said it arrived on {date}.": "Hai detto che è arrivato il {date}.", "Couldn't load this right now. Try again.": "Impossibile caricare ora. Riprova.", "Something went wrong. Try again.": "Qualcosa è andato storto. Riprova.", "Sign in to see your orders.": "Accedi per vedere i tuoi ordini.", "Log In": "Accedi", "Back": "Indietro", "Sign in to buy in the Bazaar.": "Accedi per comprare nel Bazaar.", "This item isn't for sale.": "Questo articolo non è in vendita.", "This is your own item.": "Questo è un tuo articolo.", "Not that many left.": "Non ne sono rimasti così tanti.", "This seller hasn't finished payout verification with Stripe yet, so this item can't be bought here yet.": "Questo venditore non ha ancora finito la verifica dei pagamenti con Stripe, quindi per ora non si può comprare qui.", "Your account needs an email address for your receipt.": "Il tuo account ha bisogno di un indirizzo email per la ricevuta.", "That item just changed or sold. Reload and try again.": "L'articolo è appena cambiato o è stato venduto. Ricarica e riprova.", "Bazaar checkout is in testing.": "Il pagamento del Bazaar è in prova.", "Checkout is unavailable right now.": "Il pagamento non è disponibile ora.", "Orders over $19 need the carrier and a tracking number.": "Gli ordini oltre i 19 $ richiedono corriere e numero di tracciamento.", "Check the carrier and tracking number.": "Controlla corriere e numero di tracciamento.", "This order is already marked shipped.": "Questo ordine è già segnato come spedito.", "You already said it arrived.": "Hai già detto che è arrivato.", "The seller hasn't shipped this yet.": "Il venditore non l'ha ancora spedito.", "Order not found.": "Ordine non trovato.", "On hold": "In sospeso", "Closed": "Chiuso", "Paid out {date}": "Pagato il {date}", "On hold: the buyer's bank is looking into this payment. Nothing is paid out until it's settled.": "In sospeso: la banca dell'acquirente sta verificando questo pagamento. Nessun pagamento finché non si chiude.", "Your bank is looking into this payment. We'll update this order when it's settled.": "La tua banca sta verificando questo pagamento. Aggiorneremo l'ordine quando sarà chiuso."}, "fr": {"Refunded": "Remboursé", "This order was refunded. Don't ship it.": "Cette commande a été remboursée. Ne l'expédiez pas.", "This order was refunded.": "Cette commande a été remboursée.", "Refunded {date}": "Remboursé le {date}", "Buy now": "Acheter", "Sold out": "Épuisé", "Opening checkout…": "Ouverture du paiement…", "Test mode: no real money is taken yet. Pay with card 4242 4242 4242 4242, any future date and any CVC.": "Mode test : aucun vrai paiement pour l'instant. Payez avec la carte 4242 4242 4242 4242, une date future et n'importe quel CVC.", "The seller gets your money only after you say it arrived, or 21 days after it ships.": "Le vendeur reçoit l'argent seulement quand vous dites que c'est arrivé, ou 21 jours après l'envoi.", "Paid! {shop} will ship it.": "Payé ! {shop} va l'expédier.", "We're confirming your payment. It shows in Your orders in a minute.": "Nous confirmons votre paiement. Il apparaît dans Vos commandes dans une minute.", "Checkout cancelled. Nothing was charged.": "Paiement annulé. Rien n'a été débité.", "Your orders": "Vos commandes", "Sales": "Ventes", "No sales yet. When someone buys, it shows here with the address to ship to.": "Pas encore de ventes. Quand quelqu'un achète, ça s'affiche ici avec l'adresse d'envoi.", "No orders yet.": "Pas encore de commandes.", "Find something in the Bazaar": "Trouvez quelque chose dans le Bazaar", "To ship": "À expédier", "Waiting to ship": "En attente d'envoi", "On its way": "En route", "Arrived": "Arrivé", "Shipped": "Expédié", "Paid out": "Versé", "You get {amount}": "Vous recevez {amount}", "You paid {amount}": "Vous avez payé {amount}", "from {shop}": "chez {shop}", "Ship to": "Expédier à", "Carrier": "Transporteur", "Tracking number": "Numéro de suivi", "Mark shipped": "Marquer comme expédié", "This order is over $19: add the carrier and a tracking number.": "Cette commande dépasse 19 $ : ajoutez le transporteur et un numéro de suivi.", "Shipped {date}": "Expédié le {date}", "Your money is released when the buyer says it arrived, or on {date}.": "Votre argent est versé quand l'acheteur dit que c'est arrivé, ou le {date}.", "The buyer said it arrived on {date}.": "L'acheteur a dit que c'est arrivé le {date}.", "It arrived": "C'est arrivé", "Tap when it's in your hands: that tells us to pay the seller.": "Touchez quand vous l'avez en main : cela nous dit de payer le vendeur.", "You said it arrived on {date}.": "Vous avez dit que c'est arrivé le {date}.", "Couldn't load this right now. Try again.": "Impossible de charger pour l'instant. Réessayez.", "Something went wrong. Try again.": "Un problème est survenu. Réessayez.", "Sign in to see your orders.": "Connectez-vous pour voir vos commandes.", "Log In": "Se connecter", "Back": "Retour", "Sign in to buy in the Bazaar.": "Connectez-vous pour acheter dans le Bazaar.", "This item isn't for sale.": "Cet article n'est pas à vendre.", "This is your own item.": "C'est votre propre article.", "Not that many left.": "Il n'en reste pas autant.", "This seller hasn't finished payout verification with Stripe yet, so this item can't be bought here yet.": "Ce vendeur n'a pas encore terminé la vérification des paiements avec Stripe, cet article ne peut donc pas encore être acheté ici.", "Your account needs an email address for your receipt.": "Votre compte a besoin d'une adresse e-mail pour le reçu.", "That item just changed or sold. Reload and try again.": "Cet article vient de changer ou d'être vendu. Rechargez et réessayez.", "Bazaar checkout is in testing.": "Le paiement du Bazaar est en test.", "Checkout is unavailable right now.": "Le paiement est indisponible pour l'instant.", "Orders over $19 need the carrier and a tracking number.": "Les commandes de plus de 19 $ ont besoin du transporteur et d'un numéro de suivi.", "Check the carrier and tracking number.": "Vérifiez le transporteur et le numéro de suivi.", "This order is already marked shipped.": "Cette commande est déjà marquée comme expédiée.", "You already said it arrived.": "Vous avez déjà dit que c'est arrivé.", "The seller hasn't shipped this yet.": "Le vendeur ne l'a pas encore expédié.", "Order not found.": "Commande introuvable.", "On hold": "En attente", "Closed": "Clôturé", "Paid out {date}": "Versé le {date}", "On hold: the buyer's bank is looking into this payment. Nothing is paid out until it's settled.": "En attente : la banque de l'acheteur examine ce paiement. Rien n'est versé avant la fin.", "Your bank is looking into this payment. We'll update this order when it's settled.": "Votre banque examine ce paiement. Nous mettrons à jour cette commande à la fin."}, "es": {"Refunded": "Reembolsado", "This order was refunded. Don't ship it.": "Este pedido se reembolsó. No lo envíes.", "This order was refunded.": "Este pedido se reembolsó.", "Refunded {date}": "Reembolsado el {date}", "Buy now": "Comprar ahora", "Sold out": "Agotado", "Opening checkout…": "Abriendo el pago…", "Test mode: no real money is taken yet. Pay with card 4242 4242 4242 4242, any future date and any CVC.": "Modo de prueba: todavía no se cobra dinero real. Paga con la tarjeta 4242 4242 4242 4242, una fecha futura y cualquier CVC.", "The seller gets your money only after you say it arrived, or 21 days after it ships.": "El vendedor recibe el dinero solo cuando dices que llegó, o 21 días después del envío.", "Paid! {shop} will ship it.": "¡Pagado! {shop} lo enviará.", "We're confirming your payment. It shows in Your orders in a minute.": "Estamos confirmando tu pago. Aparece en Tus pedidos en un minuto.", "Checkout cancelled. Nothing was charged.": "Pago cancelado. No se cobró nada.", "Your orders": "Tus pedidos", "Sales": "Ventas", "No sales yet. When someone buys, it shows here with the address to ship to.": "Aún no hay ventas. Cuando alguien compre, aparecerá aquí con la dirección de envío.", "No orders yet.": "Aún no hay pedidos.", "Find something in the Bazaar": "Encuentra algo en el Bazaar", "To ship": "Por enviar", "Waiting to ship": "Esperando envío", "On its way": "En camino", "Arrived": "Llegó", "Shipped": "Enviado", "Paid out": "Pagado", "You get {amount}": "Recibes {amount}", "You paid {amount}": "Pagaste {amount}", "from {shop}": "de {shop}", "Ship to": "Enviar a", "Carrier": "Transportista", "Tracking number": "Número de seguimiento", "Mark shipped": "Marcar como enviado", "This order is over $19: add the carrier and a tracking number.": "Este pedido supera los 19 $: añade el transportista y un número de seguimiento.", "Shipped {date}": "Enviado el {date}", "Your money is released when the buyer says it arrived, or on {date}.": "Tu dinero se libera cuando el comprador diga que llegó, o el {date}.", "The buyer said it arrived on {date}.": "El comprador dijo que llegó el {date}.", "It arrived": "Llegó", "Tap when it's in your hands: that tells us to pay the seller.": "Toca cuando lo tengas en tus manos: así sabemos que podemos pagar al vendedor.", "You said it arrived on {date}.": "Dijiste que llegó el {date}.", "Couldn't load this right now. Try again.": "No se pudo cargar ahora. Inténtalo de nuevo.", "Something went wrong. Try again.": "Algo salió mal. Inténtalo de nuevo.", "Sign in to see your orders.": "Inicia sesión para ver tus pedidos.", "Log In": "Iniciar sesión", "Back": "Atrás", "Sign in to buy in the Bazaar.": "Inicia sesión para comprar en el Bazaar.", "This item isn't for sale.": "Este artículo no está a la venta.", "This is your own item.": "Este es tu propio artículo.", "Not that many left.": "No quedan tantos.", "This seller hasn't finished payout verification with Stripe yet, so this item can't be bought here yet.": "Este vendedor aún no ha terminado la verificación de pagos con Stripe, así que todavía no se puede comprar aquí.", "Your account needs an email address for your receipt.": "Tu cuenta necesita un correo electrónico para el recibo.", "That item just changed or sold. Reload and try again.": "Ese artículo acaba de cambiar o venderse. Recarga e inténtalo de nuevo.", "Bazaar checkout is in testing.": "El pago del Bazaar está en pruebas.", "Checkout is unavailable right now.": "El pago no está disponible ahora.", "Orders over $19 need the carrier and a tracking number.": "Los pedidos de más de 19 $ necesitan el transportista y un número de seguimiento.", "Check the carrier and tracking number.": "Revisa el transportista y el número de seguimiento.", "This order is already marked shipped.": "Este pedido ya está marcado como enviado.", "You already said it arrived.": "Ya dijiste que llegó.", "The seller hasn't shipped this yet.": "El vendedor aún no lo ha enviado.", "Order not found.": "Pedido no encontrado.", "On hold": "En espera", "Closed": "Cerrado", "Paid out {date}": "Pagado el {date}", "On hold: the buyer's bank is looking into this payment. Nothing is paid out until it's settled.": "En espera: el banco del comprador está revisando este pago. No se paga nada hasta que se resuelva.", "Your bank is looking into this payment. We'll update this order when it's settled.": "Tu banco está revisando este pago. Actualizaremos este pedido cuando se resuelva."}};
  function language() {
    let saved = "";
    try { saved = localStorage.getItem("danzstak_language") || ""; } catch {}
    const wanted = [saved, document.documentElement.lang, ...(navigator.languages || [navigator.language || ""])].map(tag => String(tag || "").toLowerCase().slice(0, 2));
    return wanted.find(code => code === "en" || WORDS[code]) || "en";
  }
  const t = (text, values = {}) => String(WORDS[language()]?.[text] || text).replace(/\{(\w+)\}/g, (all, key) => key in values ? String(values[key]) : all);
  const el = (tag, className = "", text = "") => { const node = document.createElement(tag); if (className) node.className = className; if (text) node.textContent = text; return node; };
  const money = cents => new Intl.NumberFormat(language() === "en" ? undefined : language(), { style: "currency", currency: "USD" }).format(Number(cents || 0) / 100);
  const day = iso => { const date = new Date(iso); return Number.isNaN(date.getTime()) ? "" : new Intl.DateTimeFormat(language() === "en" ? undefined : language(), { day: "numeric", month: "short" }).format(date); };
  const signIn = () => location.assign(`${API}/auth/login?next=${encodeURIComponent(location.pathname + location.search)}`);
  async function call(path, options = {}) {
    const response = await fetch(API + path, { credentials: "include", cache: "no-store", ...options, headers: { ...(options.body ? { "content-type": "application/json" } : {}), ...(options.headers || {}) } });
    const data = await response.json().catch(() => ({}));
    return { status: response.status, ok: response.ok, data };
  }
  const errorText = data => data?.error ? t(data.error) : t("Something went wrong. Try again.");
  const icon = name => { const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"); svg.setAttribute("class", "ds-icon ds-icon--sm"); svg.setAttribute("aria-hidden", "true"); const use = document.createElementNS("http://www.w3.org/2000/svg", "use"); use.setAttribute("href", `assets/icons.svg#${name}`); svg.append(use); return svg; };
  const STATUS = { paid: ["Waiting to ship", "To ship"], shipped: ["On its way", "Shipped"], received: ["Arrived", "Arrived"], released: ["Arrived", "Paid out"], disputed: ["On hold", "On hold"], dispute_lost: ["Closed", "Closed"], refunded: ["Refunded", "Refunded"] };

  // ---- product.html: Buy now -------------------------------------------------------------------------------------
  function productPage() {
    const button = document.getElementById("buyProduct");
    if (!button) return;
    const note = document.querySelector(".checkout-note");
    const status = el("p", "shop-buy__status"); status.setAttribute("role", "status"); status.setAttribute("aria-live", "polite");
    button.after(status);
    let product = null;
    const paintNote = () => {
      if (!note) return;
      note.textContent = "";
      if (product?.testMode === true) note.append(el("span", "", t("Test mode: no real money is taken yet. Pay with card 4242 4242 4242 4242, any future date and any CVC.")), document.createElement("br"));
      note.append(el("span", "", t("The seller gets your money only after you say it arrived, or 21 days after it ships.")));
    };
    paintNote();
    const paint = () => {
      paintNote();
      button.classList.add("shop-buy");
      button.disabled = !product?.available;
      button.textContent = product?.available ? t("Buy now") : t("Sold out");
    };
    document.addEventListener("danzstak:product", event => { product = event.detail || null; paint(); });
    if (window.danzstakProduct) { product = window.danzstakProduct; paint(); }
    button.addEventListener("click", async () => {
      if (!product?.available || button.dataset.busy) return;
      button.dataset.busy = "1"; button.disabled = true; status.className = "shop-buy__status"; status.textContent = t("Opening checkout…");
      try {
        const result = await call(`/marketplace/bazaar/${encodeURIComponent(product.id)}/checkout`, { method: "POST", body: JSON.stringify({ quantity: 1 }) });
        if (result.status === 401) { signIn(); return; }
        if (result.ok && /^https:\/\/checkout\.stripe\.com\//.test(result.data?.url || "")) { location.assign(result.data.url); return; }
        status.classList.add("is-error"); status.textContent = errorText(result.data);
      } catch { status.classList.add("is-error"); status.textContent = t("Checkout is unavailable right now."); }
      delete button.dataset.busy; paint();
    });
    // Back from Stripe.
    const query = new URLSearchParams(location.search), orderId = query.get("order") || "";
    if (!/^[a-f0-9-]{36}$/i.test(orderId)) return;
    if (query.get("cancelled") === "1") { status.textContent = t("Checkout cancelled. Nothing was charged."); return; }
    status.textContent = t("We're confirming your payment. It shows in Your orders in a minute.");
    let tries = 0;
    const check = async () => {
      tries += 1;
      try {
        const result = await call(`/marketplace/purchases/${orderId}`);
        if (result.ok && result.data?.order?.status && result.data.order.status !== "pending") {
          try { const key = `danzstak_paid_${orderId}`; if (!sessionStorage.getItem(key)) { sessionStorage.setItem(key, "1"); window.danzstakConversion?.("purchase"); } } catch {}
          status.textContent = "";
          status.append(el("strong", "", t("Paid! {shop} will ship it.", { shop: result.data.order.shopName })), " ");
          const link = el("a", "shop-buy__link", t("Your orders")); link.href = "orders.html"; status.append(link);
          return;
        }
      } catch {}
      if (tries < 8) setTimeout(check, 2000);
      else { const link = el("a", "shop-buy__link", t("Your orders")); link.href = "orders.html"; status.append(" ", link); }
    };
    check();
  }

  // ---- shared order card -----------------------------------------------------------------------------------------
  function card(order, role) {
    const item = el("article", "shop-order"); item.dataset.order = order.id;
    const top = el("div", "shop-order__top");
    const picture = el("div", "shop-order__pic");
    if (order.imageUrl) { const img = el("img"); img.src = order.imageUrl; img.alt = ""; img.referrerPolicy = "no-referrer"; picture.append(img); } else picture.append(icon("store"));
    const words = el("div", "shop-order__words");
    const title = el("a", "shop-order__title", order.quantity > 1 ? `${order.title} × ${order.quantity}` : order.title); title.href = `product.html?id=${encodeURIComponent(order.productId)}`;
    const meta = el("p", "shop-order__meta", role === "seller" ? t("You get {amount}", { amount: money(order.payoutCents) }) : `${t("You paid {amount}", { amount: money(order.totalCents) })} · ${t("from {shop}", { shop: order.shopName })}`);
    const pill = el("span", `shop-order__pill is-${order.status}`, t((STATUS[order.status] || STATUS.paid)[role === "seller" ? 1 : 0]));
    words.append(title, meta, el("p", "shop-order__date", day(order.paidAt || order.createdAt)));
    top.append(picture, words, pill);
    item.append(top);
    return item;
  }
  const line = (text, className = "shop-order__line") => el("p", className, text);

  // ---- store.html: Sales -----------------------------------------------------------------------------------------
  function salesCard(order, list) {
    const item = card(order, "seller");
    if (order.shipTo && order.status === "paid") {
      const to = order.shipTo, box = el("div", "shop-order__address");
      box.append(el("p", "shop-order__label", t("Ship to")), el("p", "", to.name), el("p", "", [to.line1, to.line2].filter(Boolean).join(", ")), el("p", "", [to.postalCode, to.city, to.state].filter(Boolean).join(" ")), el("p", "", to.country));
      item.append(box);
    }
    if (order.status === "paid") {
      const form = el("form", "shop-order__ship"); form.noValidate = true;
      const field = (id, label, auto) => { const wrap = el("div", "ds-field"); const input = el("input", "ds-field__input"); input.id = id; input.placeholder = " "; input.autocomplete = "off"; input.maxLength = auto; const lab = el("label", "ds-field__label", label); lab.htmlFor = id; wrap.append(input, lab); return [wrap, input]; };
      const [carrierWrap, carrier] = field(`carrier-${order.id}`, t("Carrier"), 40), [trackingWrap, tracking] = field(`tracking-${order.id}`, t("Tracking number"), 40);
      tracking.autocapitalize = "characters";
      const status = el("p", "shop-order__status"); status.setAttribute("aria-live", "polite");
      if (order.trackingRequired) status.textContent = t("This order is over $19: add the carrier and a tracking number.");
      const send = el("button", "ds-btn ds-btn--go shop-order__btn"); send.type = "submit"; send.append(icon("check"), el("span", "", t("Mark shipped")));
      form.append(carrierWrap, trackingWrap, status, send);
      form.addEventListener("submit", async event => {
        event.preventDefault(); if (send.disabled) return; send.disabled = true; status.classList.remove("is-error");
        try {
          const result = await call(`/marketplace/sales/${order.id}/ship`, { method: "POST", body: JSON.stringify({ carrier: carrier.value, tracking: tracking.value }) });
          if (result.ok) { item.replaceWith(salesCard(result.data.order, list)); return; }
          status.classList.add("is-error"); status.textContent = errorText(result.data);
        } catch { status.classList.add("is-error"); status.textContent = t("Something went wrong. Try again."); }
        send.disabled = false;
      });
      item.append(form);
    }
    if (order.status === "shipped") {
      item.append(line(`${t("Shipped {date}", { date: day(order.shippedAt) })}${order.carrier ? ` · ${order.carrier}` : ""}${order.tracking ? ` ${order.tracking}` : ""}`));
      item.append(line(t("Your money is released when the buyer says it arrived, or on {date}.", { date: day(order.releaseAfter) }), "shop-order__line shop-order__line--quiet"));
    }
    if (order.status === "received") item.append(line(t("The buyer said it arrived on {date}.", { date: day(order.receivedAt) })));
    if (order.status === "released") item.append(line(t("Paid out {date}", { date: day(order.releasedAt) })));
    if (order.status === "refunded") item.append(line(t("Refunded {date}", { date: day(order.refundedAt) })));
    if (order.status === "disputed") item.append(line(t("On hold: the buyer's bank is looking into this payment. Nothing is paid out until it's settled."), "shop-order__line shop-order__line--quiet"));
    return item;
  }
  async function salesSection() {
    const manager = document.getElementById("shopManager"), products = document.getElementById("productManager");
    if (!manager || !products || document.getElementById("shopSales")) return;
    const section = el("section", "shop-dash__sales shop-orders"); section.id = "shopSales"; section.setAttribute("aria-labelledby", "shopSalesTitle");
    const head = el("div", "ds-section-head"), title = el("h2", "ds-section__title", t("Sales")); title.id = "shopSalesTitle"; head.append(title);
    const list = el("div", "shop-orders__list"); list.setAttribute("aria-labelledby", "shopSalesTitle");
    section.append(head, list); products.after(section);
    try {
      const result = await call("/marketplace/sales");
      if (result.status === 401) { section.hidden = true; return; }
      if (!result.ok) { list.append(line(t("Couldn't load this right now. Try again."), "shop-order__line shop-order__line--quiet")); return; }
      const orders = result.data?.orders || [];
      if (!orders.length) list.append(line(t("No sales yet. When someone buys, it shows here with the address to ship to."), "shop-order__line shop-order__line--quiet"));
      for (const order of orders) list.append(salesCard(order, list));
      if (location.hash === "#sales") section.scrollIntoView({ block: "start" });
    } catch { list.append(line(t("Couldn't load this right now. Try again."), "shop-order__line shop-order__line--quiet")); }
  }

  // ---- orders.html: Your orders ----------------------------------------------------------------------------------
  function purchaseCard(order) {
    const item = card(order, "buyer");
    if (order.status === "shipped") {
      if (order.carrier || order.tracking) item.append(line(`${t("Shipped {date}", { date: day(order.shippedAt) })} · ${[order.carrier, order.tracking].filter(Boolean).join(" ")}`));
      else item.append(line(t("Shipped {date}", { date: day(order.shippedAt) })));
      item.append(line(t("Tap when it's in your hands: that tells us to pay the seller."), "shop-order__line shop-order__line--quiet"));
      const status = el("p", "shop-order__status"); status.setAttribute("aria-live", "polite");
      const got = el("button", "ds-btn ds-btn--go shop-order__btn"); got.type = "button"; got.append(icon("check"), el("span", "", t("It arrived")));
      got.addEventListener("click", async () => {
        if (got.disabled) return; got.disabled = true; status.classList.remove("is-error");
        try {
          const result = await call(`/marketplace/purchases/${order.id}/received`, { method: "POST", body: "{}" });
          if (result.ok) { item.replaceWith(purchaseCard(result.data.order)); return; }
          status.classList.add("is-error"); status.textContent = errorText(result.data);
        } catch { status.classList.add("is-error"); status.textContent = t("Something went wrong. Try again."); }
        got.disabled = false;
      });
      item.append(status, got);
    }
    if ((order.status === "received" || order.status === "released") && order.receivedAt) item.append(line(t("You said it arrived on {date}.", { date: day(order.receivedAt) })));
    if (order.status === "refunded") item.append(line(t("Refunded {date}", { date: day(order.refundedAt) })));
    if (order.status === "disputed") item.append(line(t("Your bank is looking into this payment. We'll update this order when it's settled."), "shop-order__line shop-order__line--quiet"));
    return item;
  }
  async function ordersPage() {
    const list = document.getElementById("ordersList");
    if (!list) return;
    document.title = `${t("Your orders")} | DanzStak`;
    const title = document.getElementById("ordersTitle"); if (title) title.textContent = t("Your orders");
    const back = document.getElementById("ordersBack"); if (back) back.setAttribute("aria-label", t("Back"));
    try {
      const result = await call("/marketplace/purchases");
      if (result.status === 401) {
        list.append(line(t("Sign in to see your orders.")));
        const go = el("a", "ds-btn ds-btn--go shop-order__btn", t("Log In")); go.href = `${API}/auth/login?next=${encodeURIComponent("/orders.html")}`; list.append(go);
        return;
      }
      if (!result.ok) { list.append(line(t("Couldn't load this right now. Try again."))); return; }
      const orders = result.data?.orders || [];
      if (!orders.length) {
        list.append(line(t("No orders yet.")));
        const go = el("a", "ds-btn ds-btn--go shop-order__btn"); go.href = "bazaar.html"; go.append(icon("store"), el("span", "", t("Find something in the Bazaar"))); list.append(go);
        return;
      }
      for (const order of orders) list.append(purchaseCard(order));
    } catch { list.append(line(t("Couldn't load this right now. Try again."))); }
  }

  window.danzstakShopOrders = { WORDS, t };
  const start = () => { productPage(); salesSection(); ordersPage(); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true }); else start();
})();
