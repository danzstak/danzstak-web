// Every band that books gets its own address, <name>@book.danzstak.com (owner, 31 Dec 2026: "every account that books a show should get the email address", "that is connected to sync.
// if the user replays back the club it comes from sync"; "they dont get an email until they have bought credits to book", "that triggers the email set up for the user"). Paying for booking
// credits sets it up, with their @username; free or included credits don't, and without one their mail goes out as it always did.
// The band is never told the address ("user does not know the email addy", "so they cant use it like a gmail"): clubs see it as the sender, the band works in SYNC. No page, notice or answer of Sigmund's may show it. Pitches and answers from SYNC go out from it; mail to it
// opens in their SYNC (booking-inbound/fresh.mjs). It stays theirs: another @username later doesn't move it, and a name is never handed to somebody else, also not after they leave.
export const BAND_MAIL_OWNER = "BAND_MAIL", BAND_MAIL_ROW = "BAND_MAIL#ADDRESS", BAND_MAIL_DOMAIN = "book.danzstak.com";
// Names a stranger would take for DanzStak itself or for the post office.
const RESERVED = new Set("abuse account accounts admin administrator billing book booking bookings bounce bounces contact danzstak dmarc help hello hostmaster info invoice legal mail mailer-daemon marketing noreply no-reply office official owner payment payments payouts postmaster press privacy refund root sales security sigmund stripe support sync team webmaster".split(" "));
export function mailName(handle) {
  const name = String(handle || "").normalize("NFD").replace(/\p{M}+/gu, "").toLowerCase().replace(/^@+/, "").replace(/[^a-z0-9._-]+/g, "-").replace(/[._-]{2,}/g, "-").replace(/^[._-]+|[._-]+$/g, "").slice(0, 32).replace(/[._-]+$/, "");
  return name.length < 2 ? "" : RESERVED.has(name) || /danzstak|sigmund/.test(name) ? `${name.slice(0, 27)}-band` : name;
}

// who(userId): { handle, email }. house(userId): the owner's own two accounts, which never pay. address(): the band's address, made when they paid and have none yet; "" otherwise.
export function createBandMail({ db, commands, tableName, who, house = () => false, now = () => new Date().toISOString(), log = () => {} }) {
  const read = async (userId, tourId) => (await db.send(new commands.GetItemCommand({ TableName: tableName, Key: { userId: { S: userId }, tourId: { S: tourId } }, ConsistentRead: true }))).Item;
  const full = name => `${name}@${BAND_MAIL_DOMAIN}`;
  async function address({ userId, artistName = "" }) {
    try {
      const had = (await read(userId, BAND_MAIL_ROW))?.name?.S; if (had) return full(had);
      if (!house(userId) && !(Number((await read(userId, "TOUR_MANAGER#BOOKING_EMAIL_CREDITS"))?.purchasedCredits?.N) > 0)) return "";
      const { handle, email, name: shown = "" } = await who(userId), base = mailName(handle); if (!base) return "";
      const act = String(artistName || shown).replace(/\s+/g, " ").trim().slice(0, 160) || "Artist", at = now();
      for (let turn = 1; turn <= 20; turn += 1) {
        const name = turn === 1 ? base : `${base}-${turn}`;
        try {
          await db.send(new commands.TransactWriteItemsCommand({ TransactItems: [
            { Put: { TableName: tableName, Item: { userId: { S: BAND_MAIL_OWNER }, tourId: { S: name }, artistId: { S: userId }, artistName: { S: act }, ...(email ? { artistEmail: { S: email } } : {}), createdAt: { S: at } }, ConditionExpression: "attribute_not_exists(userId) OR artistId = :me", ExpressionAttributeValues: { ":me": { S: userId } } } },
            { Put: { TableName: tableName, Item: { userId: { S: userId }, tourId: { S: BAND_MAIL_ROW }, name: { S: name }, createdAt: { S: at } }, ConditionExpression: "attribute_not_exists(userId)" } }
          ] }));
          return full(name);
        } catch (error) {
          if (error.name !== "TransactionCanceledException") throw error;
          const made = (await read(userId, BAND_MAIL_ROW))?.name?.S; if (made) return full(made); // two emails at once: the first one made it
        }
      }
    } catch (error) { log("Band mail address unavailable", { reason: error?.name || "Error" }); }
    return "";
  }
  return { address };
}

// SES said no before it took the mail, because of the sender: the domain isn't checked yet, or the server may not use it. Only then the same mail goes out the old way.
export const senderRefused = error => error?.name === "MailFromDomainNotVerifiedException" || error?.name === "AccessDeniedException" || error?.name === "MessageRejected" && /not verified/i.test(error?.message || "");
export async function sendAs(address, send, fallback) {
  if (!address) return send(fallback);
  try { return await send(address); } catch (error) { if (!senderRefused(error)) throw error; return send(fallback); }
}
