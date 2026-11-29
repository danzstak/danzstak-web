// DanzStak mailer: the pages behind every card or news email DanzStak sends to people outside the app (owner 2026-11-29:
// a Christmas card to his music contacts; "go on the mailer").
//
//   /mail/u/<token>    Unsubscribe. A POST (the mail app's one-click button, RFC 8058, or the page's own button) records
//                      it at once; a GET only shows the button, because link scanners open every link in an email.
//   /mail/yes/<token>  "Yes, keep me posted": the person's own yes, recorded with its date. Same GET / POST rule.
//
// A contact is one record under the "mail-contact" partition, keyed by a token the sending script derives from the
// address with a key only it holds. No email address is stored here or logged: the owner's own list stays with him, and
// the script matches tokens back to it. An unknown token gets the same pages and changes nothing.
export const MAIL_CONTACT_PARTITION = "mail-contact";
export const MAIL_SITE = "https://api.danzstak.com";
export const validMailToken = token => /^[a-f0-9]{32}$/.test(String(token || ""));
export const unsubscribeLink = token => `${MAIL_SITE}/mail/u/${token}`;
export const yesLink = token => `${MAIL_SITE}/mail/yes/${token}`;

const WORDS = {
  en: { title: "DanzStak email", askOff: "Stop emails from DanzStak to this address?", off: "Unsubscribe", doneOff: "Done. DanzStak won't email this address again.", backOn: "Changed your mind? Keep me posted", askYes: "Get news from DanzStak at this address?", yes: "Yes, keep me posted", doneYes: "Thank you. We'll keep you posted, and never more than a few times a year.", stop: "Unsubscribe instead", home: "Visit DanzStak" },
  it: { title: "Email DanzStak", askOff: "Vuoi fermare le email di DanzStak a questo indirizzo?", off: "Annulla l'iscrizione", doneOff: "Fatto. DanzStak non scriverà più a questo indirizzo.", backOn: "Hai cambiato idea? Tienimi aggiornato", askYes: "Vuoi ricevere notizie da DanzStak a questo indirizzo?", yes: "Sì, tienimi aggiornato", doneYes: "Grazie. Ti terremo aggiornato, mai più di poche volte l'anno.", stop: "Annulla invece l'iscrizione", home: "Visita DanzStak" },
  fr: { title: "E-mails DanzStak", askOff: "Arrêter les e-mails de DanzStak à cette adresse ?", off: "Se désabonner", doneOff: "C'est fait. DanzStak n'écrira plus à cette adresse.", backOn: "Changé d'avis ? Tenez-moi au courant", askYes: "Recevoir des nouvelles de DanzStak à cette adresse ?", yes: "Oui, tenez-moi au courant", doneYes: "Merci. Nous vous tiendrons au courant, jamais plus de quelques fois par an.", stop: "Plutôt se désabonner", home: "Visiter DanzStak" },
  es: { title: "Correo de DanzStak", askOff: "¿Dejar de recibir correos de DanzStak en esta dirección?", off: "Darse de baja", doneOff: "Hecho. DanzStak no volverá a escribir a esta dirección.", backOn: "¿Has cambiado de idea? Mantenme al tanto", askYes: "¿Recibir noticias de DanzStak en esta dirección?", yes: "Sí, mantenme al tanto", doneYes: "Gracias. Te mantendremos al tanto, nunca más de unas pocas veces al año.", stop: "Mejor darse de baja", home: "Visitar DanzStak" },
  de: { title: "DanzStak-E-Mails", askOff: "E-Mails von DanzStak an diese Adresse beenden?", off: "Abmelden", doneOff: "Erledigt. DanzStak schreibt nicht mehr an diese Adresse.", backOn: "Anders überlegt? Haltet mich auf dem Laufenden", askYes: "Neuigkeiten von DanzStak an diese Adresse erhalten?", yes: "Ja, haltet mich auf dem Laufenden", doneYes: "Danke. Wir melden uns, nie öfter als ein paar Mal im Jahr.", stop: "Lieber abmelden", home: "DanzStak besuchen" }
};
export const mailLanguage = header => { for (const part of String(header || "").toLowerCase().split(",")) { const code = part.trim().slice(0, 2); if (WORDS[code]) return code; } return "en"; };

const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, character => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" })[character]);

// view: "ask-off" | "done-off" | "ask-yes" | "done-yes"
export function mailPage({ token, view, language = "en" }) {
  const w = WORDS[language] || WORDS.en;
  const form = (action, label, primary) => `<form method="post" action="${action}"><button class="${primary ? "go" : "quiet"}" type="submit">${escapeHtml(label)}</button></form>`;
  const off = `/mail/u/${token}`, yes = `/mail/yes/${token}`;
  const parts = {
    "ask-off": `<p>${escapeHtml(w.askOff)}</p>${form(off, w.off, true)}`,
    "done-off": `<p>${escapeHtml(w.doneOff)}</p>${form(yes, w.backOn, false)}`,
    "ask-yes": `<p>${escapeHtml(w.askYes)}</p>${form(yes, w.yes, true)}${form(off, w.stop, false)}`,
    "done-yes": `<p>${escapeHtml(w.doneYes)}</p><p><a class="go" href="https://danzstak.com/">${escapeHtml(w.home)}</a></p>${form(off, w.stop, false)}`
  };
  const style = "body{margin:0;background:#0b0b0c;color:#ededea;font:16px/1.5 Arial,Helvetica,sans-serif}main{max-width:420px;margin:0 auto;padding:48px 20px;text-align:center}h1{font-size:22px;margin:0 0 20px;color:#ff5a1f}p{margin:0 0 20px}form{margin:0 0 14px}button,a.go{display:inline-block;min-height:44px;padding:12px 26px;border-radius:999px;border:0;font:700 16px Arial,Helvetica,sans-serif;cursor:pointer;text-decoration:none;box-sizing:border-box}.go{background:#15803d;color:#fff}.quiet{background:none;color:#c9ccd1;text-decoration:underline;font-weight:400}";
  return {
    statusCode: 200,
    headers: {
      "strict-transport-security": "max-age=63072000; includeSubDomains; preload", "x-content-type-options": "nosniff", "x-frame-options": "DENY", "referrer-policy": "no-referrer",
      "content-type": "text/html; charset=utf-8", "cache-control": "no-store",
      "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'"
    },
    body: `<!doctype html><html lang="${language}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${escapeHtml(w.title)}</title><style>${style}</style></head><body><main><h1>DanzStak</h1>${parts[view] || parts["ask-off"]}</main></body></html>`
  };
}

// What a request does. kind: "u" | "yes". Returns the page to show and the change to store (null for a GET).
export function mailAction(kind, method, nowIso) {
  if (method !== "POST") return { view: kind === "yes" ? "ask-yes" : "ask-off", change: null };
  return kind === "yes"
    ? { view: "done-yes", change: { status: "yes", at: nowIso } }
    : { view: "done-off", change: { status: "unsubscribed", at: nowIso } };
}
