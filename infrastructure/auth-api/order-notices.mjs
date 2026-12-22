// Owner 2026-12-22: "when a purchase happens it should arrive in all those places": email, SYNC and notifications.
// This file writes the bell notice and the email for each step; SYNC's Orders chat (assets/orders-sync.js) reads the
// same notices and the member's own orders. The seller's sale notice stays in shop-orders.mjs (saleNotice).
// Neither the notice nor the email carries an address, a tracking number, an amount or a Stripe id.
import { EMAIL_LANGUAGES } from "./member-emails.mjs";

const S = value => ({ S: String(value) }), N = value => ({ N: String(value) });
const UUID = /^[a-f0-9-]{36}$/i;
export const ORDER_NOTICE_TYPES = ["shop_bought", "shop_shipped", "shop_arrived", "ticket_bought", "ticket_sold", "purchase"];
// What DanzStak itself sells, and the page each one opens.
export const PURCHASE_PAGES = { bookingEmails: "booking.html", bookingContact: "booking.html", dsNumber: "messages.html", aiEpk: "epk.html", aiRedesign: "epk.html", aiProfile: "profile.html", aiShop: "store.html?manage=1", aiNews: "newsletters.html", phone: "messages.html" };

export function orderNotice({ tableName, email, type, id, title = "", quantity = 1, product = "", ticketEventId = "", at }) {
  const address = String(email || "").trim().toLowerCase(), count = Number(quantity);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address) || !ORDER_NOTICE_TYPES.includes(type) || !/^[A-Za-z0-9_-]{8,200}$/.test(String(id || "")) || !Number.isInteger(count) || count < 1) return null;
  if (type === "purchase" && !Object.hasOwn(PURCHASE_PAGES, product)) return null;
  const createdAt = at || new Date().toISOString();
  return {
    TableName: tableName,
    Item: {
      userEmail: S(address), eventId: S(`${type}#${id}`), type: S(type), title: S(String(title || "").slice(0, 120)), quantity: N(count),
      ...(type === "purchase" ? { product: S(product) } : { orderId: S(id) }), ...(UUID.test(ticketEventId) ? { ticketEventId: S(ticketEventId) } : {}),
      createdAt: S(createdAt), read: { BOOL: false }, expiresAt: N(Math.floor(Date.parse(createdAt) / 1000) + 90 * 86400)
    },
    ConditionExpression: "attribute_not_exists(eventId)"
  };
}
export function orderNoticeFields(item) {
  if (!ORDER_NOTICE_TYPES.includes(item?.type?.S)) return {};
  return { title: item.title?.S || "", quantity: Math.max(1, Number(item.quantity?.N || 1)), ...(item.product?.S ? { product: item.product.S } : {}), ...(item.orderId?.S ? { orderId: item.orderId.S } : {}), ...(item.ticketEventId?.S ? { ticketEventId: item.ticketEventId.S } : {}), name: "DanzStak", memberId: "", picture: "" };
}

const PRODUCT_NAMES = {
  en: { bookingEmails: "Booking emails × {count}", bookingContact: "Booking contact", dsNumber: "DS number", aiEpk: "AI EPK", aiRedesign: "AI EPK redesign", aiProfile: "AI profile", aiShop: "AI shop", aiNews: "AI newsletter", phone: "Phone activation" },
  it: { bookingEmails: "Email di booking × {count}", bookingContact: "Contatto booking", dsNumber: "Numero DS", aiEpk: "AI EPK", aiRedesign: "Nuovo design dell'AI EPK", aiProfile: "Profilo AI", aiShop: "Negozio AI", aiNews: "Newsletter AI", phone: "Attivazione telefono" },
  fr: { bookingEmails: "E-mails de booking × {count}", bookingContact: "Contact booking", dsNumber: "Numéro DS", aiEpk: "EPK IA", aiRedesign: "Nouveau design de l'EPK IA", aiProfile: "Profil IA", aiShop: "Boutique IA", aiNews: "Newsletter IA", phone: "Activation du téléphone" },
  es: { bookingEmails: "Correos de booking × {count}", bookingContact: "Contacto de booking", dsNumber: "Número DS", aiEpk: "EPK con IA", aiRedesign: "Rediseño del EPK con IA", aiProfile: "Perfil con IA", aiShop: "Tienda con IA", aiNews: "Newsletter con IA", phone: "Activación del teléfono" },
  de: { bookingEmails: "Booking-E-Mails × {count}", bookingContact: "Booking-Kontakt", dsNumber: "DS-Nummer", aiEpk: "KI-EPK", aiRedesign: "Neues Design des KI-EPK", aiProfile: "KI-Profil", aiShop: "KI-Shop", aiNews: "KI-Newsletter", phone: "Telefon-Aktivierung" },
  pt: { bookingEmails: "E-mails de booking × {count}", bookingContact: "Contato de booking", dsNumber: "Número DS", aiEpk: "EPK com IA", aiRedesign: "Novo design do EPK com IA", aiProfile: "Perfil com IA", aiShop: "Loja com IA", aiNews: "Newsletter com IA", phone: "Ativação do telefone" }
};
// [subject, line] per step, then the line a test payment adds.
const EMAILS = {
  en: { shop_bought: ["You bought {item}", "Your payment went through. We'll tell you when the seller ships it."], shop_sale: ["You sold {item}", "The buyer has paid. Ship it from My shop, where you'll find the address."], shop_shipped: ["{item} is on its way", "The seller shipped it. When it's in your hands, tap \"It arrived\": that tells us to pay the seller."], shop_arrived: ["{item} arrived", "The buyer has it. We're sending your money to your payout account."], purchase: ["Payment received: {item}", "Your payment went through. You'll find it in your DanzStak account."], test: "This was a test. No real money was charged." },
  it: { shop_bought: ["Hai comprato {item}", "Il pagamento è riuscito. Ti avvisiamo quando il venditore lo spedisce."], shop_sale: ["Hai venduto {item}", "L'acquirente ha pagato. Spediscilo da Il mio negozio, dove trovi l'indirizzo."], shop_shipped: ["{item} è in viaggio", "Il venditore lo ha spedito. Quando lo hai in mano, tocca \"È arrivato\": così paghiamo il venditore."], shop_arrived: ["{item} è arrivato", "L'acquirente lo ha ricevuto. Stiamo inviando i tuoi soldi al tuo conto."], purchase: ["Pagamento ricevuto: {item}", "Il pagamento è riuscito. Lo trovi nel tuo account DanzStak."], test: "Era una prova. Non è stato addebitato denaro reale." },
  fr: { shop_bought: ["Tu as acheté {item}", "Ton paiement est passé. On te prévient quand le vendeur l'expédie."], shop_sale: ["Tu as vendu {item}", "L'acheteur a payé. Expédie-le depuis Ma boutique, où tu trouveras l'adresse."], shop_shipped: ["{item} est en route", "Le vendeur l'a expédié. Quand tu l'as en main, touche « C'est arrivé » : on paie alors le vendeur."], shop_arrived: ["{item} est arrivé", "L'acheteur l'a reçu. On envoie ton argent sur ton compte."], purchase: ["Paiement reçu : {item}", "Ton paiement est passé. Tu le trouveras dans ton compte DanzStak."], test: "C'était un test. Aucun argent réel n'a été débité." },
  es: { shop_bought: ["Compraste {item}", "Tu pago se completó. Te avisaremos cuando el vendedor lo envíe."], shop_sale: ["Vendiste {item}", "El comprador ha pagado. Envíalo desde Mi tienda, donde está la dirección."], shop_shipped: ["{item} está en camino", "El vendedor lo envió. Cuando lo tengas en tus manos, toca \"Llegó\": así pagamos al vendedor."], shop_arrived: ["{item} llegó", "El comprador lo tiene. Estamos enviando tu dinero a tu cuenta."], purchase: ["Pago recibido: {item}", "Tu pago se completó. Lo encontrarás en tu cuenta de DanzStak."], test: "Era una prueba. No se cobró dinero real." },
  de: { shop_bought: ["Du hast {item} gekauft", "Deine Zahlung hat geklappt. Wir sagen dir Bescheid, wenn es verschickt wird."], shop_sale: ["Du hast {item} verkauft", "Die Zahlung ist da. Verschicke es über Mein Shop, dort findest du die Adresse."], shop_shipped: ["{item} ist unterwegs", "Es wurde verschickt. Wenn du es hast, bestätige in deinen Bestellungen, dass es angekommen ist: Dann bezahlen wir den Shop."], shop_arrived: ["{item} ist angekommen", "Es ist angekommen. Wir schicken dein Geld auf dein Auszahlungskonto."], purchase: ["Zahlung erhalten: {item}", "Deine Zahlung hat geklappt. Du findest es in deinem DanzStak-Konto."], test: "Das war ein Test. Es wurde kein echtes Geld abgebucht." },
  pt: { shop_bought: ["Você comprou {item}", "Seu pagamento deu certo. Avisaremos quando o vendedor enviar."], shop_sale: ["Você vendeu {item}", "O comprador pagou. Envie pela Minha loja, onde está o endereço."], shop_shipped: ["{item} está a caminho", "O vendedor enviou. Quando estiver com você, confirme em seus pedidos que chegou: assim pagamos o vendedor."], shop_arrived: ["{item} chegou", "O comprador recebeu. Estamos enviando seu dinheiro para sua conta."], purchase: ["Pagamento recebido: {item}", "Seu pagamento deu certo. Está na sua conta DanzStak."], test: "Foi um teste. Nenhum dinheiro real foi cobrado." }
};
const EMAIL_PAGES = { shop_bought: "orders.html", shop_shipped: "orders.html", shop_sale: "store.html?manage=1#sales", shop_arrived: "store.html?manage=1#sales" };

// Tickets have their own email with the QR codes (sendTicketEmail), so ticket_bought has none here. The promoter's
// ticket_sold is a bell notice that opens the gig in SYNC (owner 2026-12-22: "yes for sync"), without an email per sale.
export function orderEmail({ type, language, title = "", quantity = 1, product = "", test = false }) {
  const lang = EMAIL_LANGUAGES.includes(language) && EMAILS[language] ? language : "en", words = EMAILS[lang], step = words[type];
  if (!Array.isArray(step)) return null;
  const count = Math.max(1, Number(quantity) || 1);
  const name = type === "purchase" ? String(PRODUCT_NAMES[lang][product] || "").replace("{count}", String(count)) : `${String(title || "").replace(/\s+/g, " ").trim().slice(0, 120)}${count > 1 ? ` × ${count}` : ""}`;
  const page = type === "purchase" ? PURCHASE_PAGES[product] : EMAIL_PAGES[type];
  if (!name || !page) return null;
  const subject = step[0].replace("{item}", () => name);
  return { subject, text: [subject, step[1], `https://danzstak.com/${page}`, ...(test ? [words.test] : [])].join("\n\n") };
}
