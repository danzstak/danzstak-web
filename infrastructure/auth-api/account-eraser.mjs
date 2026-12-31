// ACCT part 2 (owner 2026-11-30, chosen with him): the eraser behind "Delete my account".
//
// Seven days after a member asks (account-deletion.mjs), everything they made or that names them is erased, for
// everyone. The owner's choices: messages are erased for the other person too; a Tribe they founded is handed to
// another Elder, else to its longest-standing member; ticket, sale and payment records are kept without the name; the
// sign-in itself goes last and the place among the 250 is given back.
//
// It runs in steps, in the order below. Each step only deletes what it finds, so running it twice is harmless, and the
// eraser keeps the number of the step it reached on the request record: a run that runs out of time (the Auth API has
// 30 seconds) carries on from that step next time (the hourly schedule, or the owner's "Erase due accounts now").
//
// Nothing here logs an email, a name or a member id: the logs carry a short hash and counts.
import { ACTS, CODES } from "./sigmund-machine.mjs";
import { AI_LOG } from "./ai-log.mjs";
import { BAND_MAIL_OWNER } from "./band-mail.mjs";
import { HOLDERS } from "./posts-held.mjs";
import { LOGINS } from "./facebook-connect.mjs";
import { NOTE_TOKENS } from "./sigmund-note-core.mjs";
import { blank, CHART, CHART_IN } from "./signal-chart.mjs";
import { WATCH_PARTITION } from "./my-watch.mjs";
import { RELEASE_PARTITION } from "./release-watch.mjs";
import { createHash, randomUUID } from "node:crypto";

export const DELETION_PARTITION = "ACCOUNT_DELETION";
export const ERASED_PARTITION = "ACCOUNT_ERASED";
const MEMBER = /^[a-f0-9-]{36}$/;
const sha256 = value => createHash("sha256").update(value).digest("hex");
// A member's media folders, each <folder>/<mediaPrefix>/; sigmund/art holds their own photo edits (sigmund-art.mjs).
export const MEDIA_FOLDERS = Object.freeze(["users", "stories", "messages", "epk", "sigmund/art"]);
export const mediaPrefix = email => sha256(String(email || "").trim().toLowerCase()).slice(0, 24);
export const conversationId = (a, b) => sha256([a, b].sort().join("|"));
const S = value => ({ S: String(value) });
const s = (item, name) => item?.[name]?.S || "";

// Rows of the member's own tours partition that are money: kept, moved under an anonymous id (the owner: "money
// records kept without the name"). Everything else in that partition is erased.
export const MONEY_ROW = /^(TOUR_MANAGER#(LEDGER|CHECKOUT|CONTACT_UNLOCK|BOOKING_EMAIL_CREDITS|PROFESSIONAL_ENTITLEMENT)|AI_(EPK|PROFILE|SHOP|NEWS)#CREDITS$|PHONE#ACTIVATION_ENTITLEMENT$|SYNC#NETWORK_ALIAS_ENTITLEMENT$)/;

// The DynamoDB store the steps use. Tests pass an in-memory one with the same five calls.
export function dynamoStore(db, { QueryCommand, ScanCommand, GetItemCommand, PutItemCommand, DeleteItemCommand, UpdateItemCommand }) {
  async function pages(Command, input) {
    const items = []; let start;
    do {
      const page = await db.send(new Command({ ...input, ...(start ? { ExclusiveStartKey: start } : {}) }));
      items.push(...(page.Items || [])); start = page.LastEvaluatedKey;
    } while (start);
    return items;
  }
  return {
    // query(table, { pk: [name, value], sk: [name, prefix]?, index? })
    query(table, { pk, sk, index }) {
      const names = { "#pk": pk[0], ...(sk ? { "#sk": sk[0] } : {}) }, values = { ":pk": S(pk[1]), ...(sk ? { ":sk": S(sk[1]) } : {}) };
      return pages(QueryCommand, { TableName: table, ...(index ? { IndexName: index } : {}), KeyConditionExpression: "#pk = :pk" + (sk ? " AND begins_with(#sk, :sk)" : ""), ExpressionAttributeNames: names, ExpressionAttributeValues: values });
    },
    // scan(table, { filter, names, values }, match): the filter narrows what DynamoDB sends; match is the final word.
    async scan(table, { filter, names, values }, match = () => true) {
      return (await pages(ScanCommand, { TableName: table, FilterExpression: filter, ...(names ? { ExpressionAttributeNames: names } : {}), ExpressionAttributeValues: values })).filter(match);
    },
    async get(table, key) { return (await db.send(new GetItemCommand({ TableName: table, Key: key, ConsistentRead: true }))).Item || null; },
    async put(table, item) { await db.send(new PutItemCommand({ TableName: table, Item: item })); },
    async del(table, key) { await db.send(new DeleteItemCommand({ TableName: table, Key: key })); },
    // update(table, key, { set: { name: attributeValue }, remove: [name], deleteFromSet: { name: attributeValue } })
    async update(table, key, { set = {}, remove = [], deleteFromSet = {} }) {
      const names = {}, values = {}, parts = [];
      const name = field => { const token = "#n" + Object.keys(names).length; names[token] = field; return token; };
      const value = attribute => { const token = ":v" + Object.keys(values).length; values[token] = attribute; return token; };
      const sets = Object.entries(set).map(([field, attribute]) => `${name(field)} = ${value(attribute)}`);
      const removes = remove.map(name);
      const deletes = Object.entries(deleteFromSet).map(([field, attribute]) => `${name(field)} ${value(attribute)}`);
      if (sets.length) parts.push("SET " + sets.join(", "));
      if (removes.length) parts.push("REMOVE " + removes.join(", "));
      if (deletes.length) parts.push("DELETE " + deletes.join(", "));
      if (!parts.length) return;
      await db.send(new UpdateItemCommand({ TableName: table, Key: key, UpdateExpression: parts.join(" "), ExpressionAttributeNames: names, ...(Object.keys(values).length ? { ExpressionAttributeValues: values } : {}) }));
    }
  };
}

// deps: { store, tables, now, deletePost(authorId, postId), revokeSessions(userId), releaseSeat(userId),
//         removePhone(userId), fanEmailKey(email), subForEmail(email), eraseMedia(prefixes) → { objects },
//         deleteSignIn(userId), log(message, detail) }
export function createAccountEraser(deps) {
  const { store, tables: T, now = () => Date.now(), log = () => {} } = deps;
  const tours = T.tours;
  const requestKey = userId => ({ userId: S(DELETION_PARTITION), tourId: S(userId) });

  const steps = [
    // 1. Posts first, through the same Delete everywhere a member's own bin uses: shares, reactions, comments, views,
    //    notifications, Dailies and photos go with each post. Someone else's post on this member's wall leaves the wall.
    ["posts", async (m, more) => {
      const own = await store.scan(T.posts, { filter: "userId = :u OR profileOwnerId = :u", values: { ":u": S(m.userId) } }, item => s(item, "userId") === m.userId || s(item, "profileOwnerId") === m.userId);
      // Shares before originals, so an original's cascade never trips over a share that is already gone.
      own.sort((a, b) => Number(!s(a, "sharedPostId")) - Number(!s(b, "sharedPostId")));
      for (const post of own) { if (!more()) return false; await deps.deletePost(m.userId, s(post, "postId")); m.count("posts"); }
      // Tags of this member on other people's posts are taken off those posts.
      const tagged = await store.scan(T.posts, { filter: "attribute_exists(taggedUsers)", values: undefined }, item => (item.taggedUsers?.L || []).some(tag => tag.M?.memberId?.S === m.userId || tag.M?.userEmail?.S === m.email));
      for (const post of tagged) {
        if (!more()) return false;
        const rest = (post.taggedUsers.L || []).filter(tag => tag.M?.memberId?.S !== m.userId && tag.M?.userEmail?.S !== m.email);
        await store.update(T.posts, { postId: post.postId }, rest.length ? { set: { taggedUsers: { L: rest } } } : { remove: ["taggedUsers"] });
        m.count("tags");
      }
      return true;
    }],
    // 2. Comments and replies the member wrote (with the replies under them and their reactions).
    ["comments", async (m, more) => {
      const mine = await store.scan(T.comments, { filter: "userId = :u OR userEmail = :e", values: { ":u": S(m.userId), ":e": S(m.email) } }, item => s(item, "userId") === m.userId || s(item, "userEmail") === m.email);
      const doomed = new Map(mine.map(item => [s(item, "commentId"), item]));
      // Replies to an erased comment lose what they answered: they go too.
      for (const post of new Set(mine.map(item => s(item, "postId")))) {
        for (const reply of await store.query(T.comments, { pk: ["postId", post] })) if (doomed.has(s(reply, "parentCommentId"))) doomed.set(s(reply, "commentId"), reply);
      }
      for (const comment of doomed.values()) {
        if (!more()) return false;
        for (const reaction of await store.query(T.reactions, { pk: ["postId", s(comment, "postId")], sk: ["userId", `comment#${s(comment, "commentId")}#`] })) await store.del(T.reactions, { postId: reaction.postId, userId: reaction.userId });
        await store.del(T.comments, { postId: comment.postId, commentId: comment.commentId });
        m.count("comments");
      }
      return true;
    }],
    // 3. Reactions the member left on posts and comments.
    ["reactions", async (m, more) => {
      const mine = await store.scan(T.reactions, { filter: "userId = :u OR actorUserId = :u OR userEmail = :e", values: { ":u": S(m.userId), ":e": S(m.email) } }, item => s(item, "userId") === m.userId || s(item, "actorUserId") === m.userId || s(item, "userEmail") === m.email || s(item, "userId").endsWith("#" + m.userId));
      for (const reaction of mine) { if (!more()) return false; await store.del(T.reactions, { postId: reaction.postId, userId: reaction.userId }); m.count("reactions"); }
      return true;
    }],
    // 4. Notifications: the member's own, and every one that tells someone else about something this member did.
    ["notifications", async (m, more) => {
      const rows = [...await store.query(T.notifications, { pk: ["userEmail", m.email] }), ...await store.scan(T.notifications, { filter: "actorEmail = :e", values: { ":e": S(m.email) } }, item => s(item, "actorEmail") === m.email)];
      for (const row of rows) { if (!more()) return false; await store.del(T.notifications, { userEmail: row.userEmail, eventId: row.eventId }); m.count("notifications"); }
      return true;
    }],
    // 5. Reviews the member wrote, and reviews of the member's shows and releases.
    ["reviews", async (m, more) => {
      for (const partition of [`AUTHOR#${m.userId}`, `ARTIST#${m.userId}`]) {
        for (const row of await store.query(T.reviews, { pk: ["pk", partition] })) {
          if (!more()) return false;
          const reviewId = s(row, "sk").split("#").pop(), meta = await store.get(T.reviews, { pk: S(`REVIEW#${reviewId}`), sk: S("META") });
          const keys = meta ? reviewKeys({ reviewId, createdAt: s(meta, "createdAt"), authorUserId: s(meta, "authorUserId"), artistUserId: s(meta, "artistUserId"), targetType: s(meta, "targetType"), targetId: s(meta, "targetId") }) : [{ pk: row.pk, sk: row.sk }];
          for (const key of keys) await store.del(T.reviews, key);
          m.count("reviews");
        }
      }
      return true;
    }],
    // 6. Reports the member made or that were made about them, and support tickets they wrote.
    ["reports", async (m, more) => {
      for (const row of await store.scan(T.reports, { filter: "reporterId = :u OR reportedUserId = :u OR reporterEmail = :e", values: { ":u": S(m.userId), ":e": S(m.email) } }, item => [s(item, "reporterId"), s(item, "reportedUserId")].includes(m.userId) || s(item, "reporterEmail") === m.email)) {
        if (!more()) return false; await store.del(T.reports, { reportId: row.reportId }); m.count("reports");
      }
      for (const row of await store.query(tours, { pk: ["userId", "ops-reports"] })) if (s(row, "reportedUserId") === m.userId || s(row, "reporterId") === m.userId) { if (!more()) return false; await store.del(tours, { userId: row.userId, tourId: row.tourId }); }
      for (const row of await store.scan(T.support, { filter: "userId = :u OR userEmail = :e", values: { ":u": S(m.userId), ":e": S(m.email) } }, item => s(item, "userId") === m.userId || s(item, "userEmail") === m.email)) {
        if (!more()) return false; await store.del(T.support, { ticketId: row.ticketId }); m.count("support");
      }
      return true;
    }],
    // 7. Everything in the member's own tours partition: EPKs, booking work, AI drafts, Sigmund's memory. Money rows move
    //    under an anonymous id and are kept.
    ["workspace", async (m, more) => {
      if (deps.eraseGigs) { if (!more()) return false; await deps.eraseGigs(m.userId); } // gigs they posted, pitches they sent (posted-gigs.mjs)
      for (const row of await store.query(tours, { pk: ["userId", m.userId] })) {
        if (!more()) return false;
        if (MONEY_ROW.test(s(row, "tourId"))) { await store.put(tours, { ...row, userId: S(`erased#${m.erasedId}`), erasedAt: S(new Date(now()).toISOString()) }); m.count("moneyKept"); }
        else m.count("workspace");
        await store.del(tours, { userId: row.userId, tourId: row.tourId });
      }
      return true;
    }],
    // 8. The member's other partitions in the tours table, and their rows in other members' partitions.
    ["lists", async (m, more) => {
      const wipe = async partition => { for (const row of await store.query(tours, { pk: ["userId", partition] })) { if (!more()) return false; await store.del(tours, { userId: row.userId, tourId: row.tourId }); m.count("rows"); } return true; };
      // Follows go both ways: the member's rows and the mirror row in the other member's partition.
      for (const [own, mirror] of [["FOLLOWING", "FOLLOWERS"], ["FOLLOWERS", "FOLLOWING"]]) {
        for (const row of await store.query(tours, { pk: ["userId", `${own}#${m.userId}`] })) {
          if (!more()) return false;
          await store.del(tours, { userId: S(`${mirror}#${s(row, "tourId")}`), tourId: S(m.userId) });
          await store.del(tours, { userId: row.userId, tourId: row.tourId });
          m.count("follows");
        }
      }
      // Newsletter senders go both ways too.
      for (const [own, mirror] of [["news-senders", "news-sends-for"], ["news-sends-for", "news-senders"]]) {
        for (const row of await store.query(tours, { pk: ["userId", `${own}#${m.userId}`] })) {
          if (!more()) return false;
          await store.del(tours, { userId: S(`${mirror}#${s(row, "tourId")}`), tourId: S(m.userId) });
          await store.del(tours, { userId: row.userId, tourId: row.tourId });
        }
      }
      // The member's own fan list, with each fan's links.
      for (const row of await store.query(tours, { pk: ["userId", `fans#${m.userId}`] })) {
        if (!more()) return false;
        for (const token of [s(row, "unsubToken"), s(row, "confirmToken")].filter(Boolean)) await store.del(tours, { userId: S("fan-token"), tourId: S(token) });
        await store.del(tours, { userId: row.userId, tourId: row.tourId }); m.count("fans");
      }
      // The member's address on other artists' fan lists.
      const fanKey = await deps.fanEmailKey(m.email);
      for (const row of await store.scan(tours, { filter: "begins_with(userId, :f) AND tourId = :k", values: { ":f": S("fans#"), ":k": S(fanKey) } }, item => s(item, "userId").startsWith("fans#") && s(item, "tourId") === fanKey)) {
        if (!more()) return false;
        for (const token of [s(row, "unsubToken"), s(row, "confirmToken")].filter(Boolean)) await store.del(tours, { userId: S("fan-token"), tourId: S(token) });
        await store.del(tours, { userId: row.userId, tourId: row.tourId }); m.count("fanOf");
      }
      for (const partition of [`epkv#${m.userId}`, `ALBUMS#${m.userId}`, `call-translate#${m.userId}`, `news#${m.userId}`, `medash#${m.userId}`, `streams#${m.userId}`, `sigmund-art#${m.userId}`, `event-art#${m.userId}`, `${AI_LOG}${m.userId}`]) if (!(await wipe(partition))) return false;
      if (!(await wipe(`mcp-grants#${m.userId}`))) return false; // AI apps connected with Sigmund sign-in
      await store.del(tours, { userId: S(HOLDERS), tourId: S(`U#${m.userId}`) }); // whose posts a lockdown takes off (posts-held.mjs)
      await store.del(tours, { userId: S(LOGINS), tourId: S(`U#${m.userId}`) }); // which Facebook login it shared (facebook-connect.mjs)
      // Sigmund's laptop (sigmund-machine.mjs): its own rows went with step 7; here the list of acts and a pairing code nobody used.
      await store.del(tours, { userId: S(ACTS), tourId: S(m.userId) });
      for (const partition of [CODES, NOTE_TOKENS]) for (const row of await store.query(tours, { pk: ["userId", partition] })) if (s(row, "data").includes(`"owner":"${m.userId}"`)) await store.del(tours, { userId: row.userId, tourId: row.tourId });
      // The weekly chart: no longer on it, and blanked on the weeks already published (signal-chart.mjs).
      for (const partition of [CHART_IN, WATCH_PARTITION, RELEASE_PARTITION]) await store.del(tours, { userId: S(partition), tourId: S(m.userId) });
      for (const row of await store.query(tours, { pk: ["userId", CHART] })) { let plan = null; try { plan = JSON.parse(s(row, "plan")); } catch { /* nothing to blank */ } const entries = plan && blank(plan.entries || [], m.userId); if (!entries) continue; if (!more()) return false; await store.update(tours, { userId: row.userId, tourId: row.tourId }, { set: { plan: S(JSON.stringify({ ...plan, entries })) } }); m.count("chartWeeks"); }
      for (const partition of ["news-gate", "news-waiting"]) for (const row of await store.query(tours, { pk: ["userId", partition], sk: ["tourId", m.userId] })) { if (!more()) return false; await store.del(tours, { userId: row.userId, tourId: row.tourId }); }
      // Public copies of the member's EPKs and share cards.
      for (const partition of ["epk-public", "epk-private-share", "epk-outreach-share", "epk-share-card", "news-mix", "signal"]) {
        for (const row of await store.query(tours, { pk: ["userId", partition] })) if (s(row, "ownerId") === m.userId) { if (!more()) return false; await store.del(tours, { userId: row.userId, tourId: row.tourId }); m.count("epkCopies"); }
      }
      for (const row of await store.query(tours, { pk: ["userId", "ARTIST_VERIFICATION#REVIEWS"], sk: ["tourId", m.userId + "#"] })) { if (!more()) return false; await store.del(tours, { userId: row.userId, tourId: row.tourId }); }
      for (const partition of ["TOUR_MANAGER#OPT_OUT_TOKEN", "SYNC#NETWORK_ALIAS"]) {
        for (const row of await store.query(tours, { pk: ["userId", partition] })) if (s(row, "artistId") === m.userId || s(row, "ownerUserId") === m.userId) { if (!more()) return false; await store.del(tours, { userId: row.userId, tourId: row.tourId }); }
      }
      // Their booking address (band-mail.mjs) stops taking mail. The name stays used, so nobody else gets their mail; nothing on it says whose it was.
      for (const row of await store.query(tours, { pk: ["userId", BAND_MAIL_OWNER] })) {
        if (!more()) return false;
        if (s(row, "tourId").startsWith(`day#${m.userId}#`)) await store.del(tours, { userId: row.userId, tourId: row.tourId });
        else if (s(row, "artistId") === m.userId) await store.update(tours, { userId: row.userId, tourId: row.tourId }, { set: { artistId: S("erased"), off: { BOOL: true } }, remove: ["artistName", "artistEmail"] });
      }
      const reporter = sha256(m.userId).slice(0, 16);
      for (const row of await store.query(tours, { pk: ["userId", "BOOKING#VENUE_REPORT"] })) if (s(row, "reporterId") === m.userId || s(row, "tourId").endsWith("#" + reporter)) { if (!more()) return false; await store.del(tours, { userId: row.userId, tourId: row.tourId }); }
      await store.del(tours, { userId: S("waitlist"), tourId: S(sha256("waitlist:" + m.email)) });
      // Kept records lose the member: a used gift code stays used; the admin log keeps what was done, not to whom.
      for (const row of await store.query(tours, { pk: ["userId", "gift-codes"] })) if (s(row, "redeemedBy") === m.userId) { if (!more()) return false; await store.update(tours, { userId: row.userId, tourId: row.tourId }, { set: { redeemedBy: S("erased") } }); }
      for (const row of await store.query(tours, { pk: ["userId", "ops-log"] })) if (s(row, "accountId") === m.userId) { if (!more()) return false; await store.update(tours, { userId: row.userId, tourId: row.tourId }, { set: { accountId: S("erased") }, remove: ["accountName", "accountHandle", "accountEmail"] }); }
      return true;
    }],
    // 9. Shop, Bazaar, events and tickets. Products go. Orders and tickets stay for the other side of the sale, without
    //    the member's id or names; a seller's payout record moves under the anonymous id.
    ["shop", async (m, more) => {
      const market = T.marketplace;
      for (const row of await store.query(market, { pk: ["pk", `SHOP#${m.userId}`] })) { if (!more()) return false; await store.del(market, { pk: row.pk, sk: row.sk }); m.count("shop"); }
      for (const row of await store.query(market, { pk: ["pk", "BAZAAR"] })) if (s(row, "ownerId") === m.userId) { if (!more()) return false; await store.del(market, { pk: row.pk, sk: row.sk }); }
      for (const row of await store.query(market, { pk: ["pk", `SELLER#${m.userId}`] })) { if (!more()) return false; await store.put(market, { ...row, pk: S(`erased#${m.erasedId}`) }); await store.del(market, { pk: row.pk, sk: row.sk }); m.count("moneyKept"); }
      // Bazaar orders (shop-orders.mjs): the buyer's list of pointers goes; the order itself stays for the seller.
      for (const row of await store.query(market, { pk: ["pk", `BUYER#${m.userId}`] })) { if (!more()) return false; await store.del(market, { pk: row.pk, sk: row.sk }); }
      const orders = await store.scan(market, { filter: "begins_with(pk, :o) AND (buyerId = :u OR organizerId = :u OR sellerId = :u)", values: { ":o": S("ORDER#"), ":u": S(m.userId) } }, item => s(item, "pk").startsWith("ORDER#") && [s(item, "buyerId"), s(item, "organizerId"), s(item, "sellerId")].includes(m.userId));
      for (const order of orders) {
        if (!more()) return false;
        const buyer = s(order, "buyerId") === m.userId;
        const field = buyer ? "buyerId" : s(order, "sellerId") === m.userId ? "sellerId" : "organizerId";
        // A buyer's shipping address goes once the parcel can no longer be waiting on it.
        const dropAddress = buyer && !["paid", "shipped"].includes(s(order, "status"));
        await store.update(market, { pk: order.pk, sk: order.sk }, { set: { [field]: S("erased"), ...(buyer && order.attendees ? { attendees: { L: (order.attendees.L || []).map(() => S("Erased")) } } : {}) }, remove: buyer ? ["buyerEmail", "buyerName", ...(dropAddress ? ["shipTo"] : [])] : [] });
        if (buyer) {
          const orderId = s(order, "pk").slice(6), eventId = s(order, "eventId");
          if (eventId) for (const ticket of await store.query(market, { pk: ["pk", `EVENT#${eventId}`], sk: ["sk", "TICKET#"] })) if (s(ticket, "orderId") === orderId) await store.update(market, { pk: ticket.pk, sk: ticket.sk }, { set: { attendee: S("Erased") } });
        }
        m.count("ordersKept");
      }
      // The member's events: without orders they go; with orders they stay for the ticket holders, unlisted.
      for (const row of await store.query(market, { pk: ["pk", `USER#${m.userId}`] })) {
        if (!more()) return false;
        const eventId = s(row, "sk").replace(/^EVENT#/, ""), sold = orders.some(order => s(order, "eventId") === eventId);
        await store.del(market, { pk: S("PUBLIC_EVENTS"), sk: S(`EVENT#${eventId}`) });
        if (sold) await store.update(market, { pk: S(`EVENT#${eventId}`), sk: S("META") }, { set: { organizerId: S("erased") } });
        else for (const part of await store.query(market, { pk: ["pk", `EVENT#${eventId}`] })) await store.del(market, { pk: part.pk, sk: part.sk });
        await store.del(market, { pk: row.pk, sk: row.sk }); m.count("events");
      }
      return true;
    }],
    // 10. Tribes: a Tribe the member founded goes to another Elder, else its longest-standing member; with nobody left
    //     it is closed. Then the member's memberships go.
    ["tribes", async (m, more) => {
      const founded = await store.scan(T.groups, { filter: "groupId = :meta AND ownerId = :u", values: { ":meta": S("META"), ":u": S(m.userId) } }, item => s(item, "groupId") === "META" && s(item, "ownerId") === m.userId);
      for (const meta of founded) {
        if (!more()) return false;
        const id = s(meta, "userEmail").slice(6);
        const members = (await store.scan(T.groups, { filter: "groupId = :id", values: { ":id": S(id) } }, item => s(item, "groupId") === id))
          .filter(item => !s(item, "userEmail").startsWith("GROUP#") && s(item, "userEmail") !== m.email)
          .sort((a, b) => Number(s(b, "role") === "elder") - Number(s(a, "role") === "elder") || s(a, "joinedAt").localeCompare(s(b, "joinedAt")));
        let heir = "";
        for (const candidate of members) { heir = await deps.subForEmail(s(candidate, "userEmail")); if (heir) { await store.update(T.groups, { userEmail: candidate.userEmail, groupId: candidate.groupId }, { set: { role: S("elder") } }); break; } }
        if (heir) { await store.update(T.groups, { userEmail: meta.userEmail, groupId: meta.groupId }, { set: { ownerId: S(heir), handedOnAt: S(new Date(now()).toISOString()) } }); m.count("tribesHandedOn"); }
        else {
          for (const post of await store.scan(T.posts, { filter: "groupId = :g", values: { ":g": S(id) } }, item => s(item, "groupId") === id)) await deps.deletePost(s(post, "userId"), s(post, "postId"));
          await store.del(T.groups, { userEmail: meta.userEmail, groupId: meta.groupId }); m.count("tribesClosed");
        }
      }
      for (const row of await store.query(T.groups, { pk: ["userEmail", m.email] })) { if (!more()) return false; await store.del(T.groups, { userEmail: row.userEmail, groupId: row.groupId }); m.count("memberships"); }
      return true;
    }],
    // 11. SYNC: every conversation is erased on both sides (the owner: "messages erased for the other person too"),
    //     then friends, calls, devices, presence, plans and Dailies.
    ["sync", async (m, more) => {
      for (const row of await store.query(T.conversations, { pk: ["userEmail", m.email] })) {
        if (!more()) return false;
        const other = s(row, "contactEmail"), conversation = conversationId(m.email, other);
        for (const message of await store.query(T.messages, { pk: ["conversationId", conversation] })) { await store.del(T.messages, { conversationId: message.conversationId, messageId: message.messageId }); m.count("messages"); }
        for (const reaction of await store.query(T.messageReactions, { pk: ["conversationId", conversation] })) await store.del(T.messageReactions, { conversationId: reaction.conversationId, reactionId: reaction.reactionId });
        await store.del(T.conversations, { userEmail: S(other), contactEmail: S(m.email) });
        await store.del(T.conversations, { userEmail: row.userEmail, contactEmail: row.contactEmail });
        m.count("conversations");
      }
      for (const row of await store.query(T.friends, { pk: ["userEmail", m.email] })) {
        if (!more()) return false;
        await store.del(T.friends, { userEmail: row.friendEmail, friendEmail: S(m.email) });
        await store.del(T.friends, { userEmail: row.userEmail, friendEmail: row.friendEmail }); m.count("friends");
      }
      for (const [table, sortName] of [[T.callSignals, "eventId"], [T.pushSubscriptions, "endpointHash"], [T.callingDevices, "deviceId"]]) {
        const pk = table === T.callSignals ? "recipientEmail" : "userEmail";
        for (const row of await store.query(table, { pk: [pk, m.email] })) { if (!more()) return false; await store.del(table, { [pk]: row[pk], [sortName]: row[sortName] }); }
      }
      await store.del(T.presence, { email: S(m.email) });
      for (const row of await store.query(T.callInvites, { pk: ["callerEmail", m.email], index: "ByCaller" })) { if (!more()) return false; await store.del(T.callInvites, { inviteId: row.inviteId }); }
      // A plan names both people: the whole plan goes, both rows.
      for (const row of await store.query(T.plans, { pk: ["participantEmail", m.email], index: "ParticipantIndex" })) {
        if (!more()) return false;
        for (const part of await store.query(T.plans, { pk: ["planId", s(row, "planId")] })) await store.del(T.plans, { planId: part.planId, participantEmail: part.participantEmail });
      }
      for (const row of await store.scan(T.stories, { filter: "userEmail = :e", values: { ":e": S(m.email) } }, item => s(item, "userEmail") === m.email)) { if (!more()) return false; await store.del(T.stories, { storyId: row.storyId }); m.count("dailies"); }
      return true;
    }],
    // 12. Profile: settings, the @username and name claims, the verified phone (other accounts on the same phone keep it).
    ["profile", async m => {
      for (const row of await store.scan(T.profileNames, { filter: "userEmail = :e", values: { ":e": S(m.email) } }, item => s(item, "userEmail") === m.email)) await store.del(T.profileNames, { claim: row.claim });
      await store.del(T.settings, { userEmail: S(m.email) });
      await deps.removePhone(m.userId);
      return true;
    }],
    // 13. Every photo, video and file under the member's folders, every version, and the CDN's copies.
    ["media", async m => {
      const result = await deps.eraseMedia(MEDIA_FOLDERS.map(folder => `${folder}/${mediaPrefix(m.email)}/`));
      m.count("mediaObjects", result?.objects || 0);
      return result?.done !== false;
    }],
    // 14. Sessions and the place: every device signed out, the pause (if any) lifted, the place given back.
    ["sessions", async m => {
      await deps.revokeSessions(m.userId);
      await store.del(T.sessions, { sessionId: S("restrict#" + m.userId) });
      await store.update(T.sessions, { sessionId: S("restrict#index") }, { deleteFromSet: { paused: { SS: [m.userId] } } }).catch(() => {});
      await deps.releaseSeat(m.userId);
      return true;
    }],
    // 15. The sign-in itself, last: until here a retry can still find the member.
    ["sign-in", async m => { await deps.deleteSignIn(m.userId); return true; }]
  ];
  const STEP_NAMES = steps.map(([name]) => name);

  // Erase one member, as far as the time allows. Returns { done, step, counts }.
  async function eraseOne(userId, { deadline }) {
    if (!MEMBER.test(userId || "")) throw new Error("Valid member required.");
    const record = await store.get(tours, requestKey(userId));
    if (!record) return { done: true, step: STEP_NAMES.length, counts: {} };
    const email = String(record.email?.S || "").trim().toLowerCase();
    if (!email) throw new Error("The deletion request has no email.");
    let step = Number(record.step?.N || 0);
    const erasedId = record.erasedId?.S || randomUUID();
    const counts = JSON.parse(record.counts?.S || "{}");
    const m = { userId, email, erasedId, count: (name, by = 1) => { counts[name] = (counts[name] || 0) + by; } };
    const more = () => now() < deadline;
    const save = () => store.update(tours, requestKey(userId), { set: { step: { N: String(step) }, erasedId: S(erasedId), counts: S(JSON.stringify(counts)), status: S("erasing"), lastRunAt: S(new Date(now()).toISOString()) } });
    await save();
    while (step < steps.length && more()) {
      const [name, run] = steps[step];
      if (!(await run(m, more))) { await save(); log("Account erase paused", { member: sha256(userId).slice(0, 12), step: name }); return { done: false, step, counts }; }
      step += 1;
      await save();
    }
    if (step < steps.length) return { done: false, step, counts };
    // Finished: the request goes and a record of the erase stays, with no name, email or id (only its hash).
    await store.put(tours, { userId: S(ERASED_PARTITION), tourId: S(sha256(userId)), requestedAt: record.requestedAt || S(""), erasedAt: S(new Date(now()).toISOString()), counts: S(JSON.stringify(counts)) });
    await store.del(tours, requestKey(userId));
    log("Account erased", { member: sha256(userId).slice(0, 12), counts });
    return { done: true, step, counts };
  }

  // Every account whose seven days are over, oldest first, until the time is up.
  async function eraseDue({ deadline }) {
    const at = new Date(now()).toISOString();
    const due = (await store.query(tours, { pk: ["userId", DELETION_PARTITION] }))
      .filter(item => (s(item, "eraseAfter") || "9") <= at)
      .sort((a, b) => s(a, "eraseAfter").localeCompare(s(b, "eraseAfter")));
    const results = [];
    for (const item of due) {
      if (now() >= deadline) break;
      try { results.push({ done: (await eraseOne(s(item, "tourId"), { deadline })).done }); }
      catch (error) { log("Account erase failed", { member: sha256(s(item, "tourId")).slice(0, 12), error: error?.name || "Error" }); results.push({ done: false, failed: true }); }
    }
    return { due: due.length, erased: results.filter(result => result.done).length, waiting: due.length - results.filter(result => result.done).length };
  }

  return { eraseOne, eraseDue, steps: STEP_NAMES };
}

// The six rows a review is written as (index.mjs reviewRecordKeys).
export function reviewKeys(review) {
  const suffix = `${review.createdAt}#${review.reviewId}`;
  return [
    { pk: S(`REVIEW#${review.reviewId}`), sk: S("META") },
    { pk: S(`UNIQUE#${review.authorUserId}#${review.targetType}#${review.targetId}`), sk: S("LOCK") },
    { pk: S("REVIEWS"), sk: S(suffix) },
    { pk: S(`TARGET#${review.targetType}#${review.targetId}`), sk: S(suffix) },
    { pk: S(`ARTIST#${review.artistUserId}`), sk: S(suffix) },
    { pk: S(`AUTHOR#${review.authorUserId}`), sk: S(suffix) }
  ];
}

// Deletes every version of every object under the given prefixes (the media bucket keeps versions), then asks the CDN
// to drop its copies. Stops when the time is up and says so; the next run carries on.
export async function eraseMediaPrefixes({ s3, bucket, ListObjectVersionsCommand, DeleteObjectsCommand, prefixes, invalidate = async () => {}, more = () => true }) {
  let objects = 0;
  for (const prefix of prefixes) {
    let keyMarker, versionMarker;
    do {
      if (!more()) return { objects, done: false };
      const page = await s3.send(new ListObjectVersionsCommand({ Bucket: bucket, Prefix: prefix, MaxKeys: 1000, ...(keyMarker ? { KeyMarker: keyMarker, VersionIdMarker: versionMarker } : {}) }));
      const doomed = [...(page.Versions || []), ...(page.DeleteMarkers || [])].map(item => ({ Key: item.Key, VersionId: item.VersionId }));
      for (let offset = 0; offset < doomed.length; offset += 1000) {
        const result = await s3.send(new DeleteObjectsCommand({ Bucket: bucket, Delete: { Objects: doomed.slice(offset, offset + 1000), Quiet: true } }));
        if (result.Errors?.length) throw new Error("Some media could not be erased.");
      }
      objects += doomed.length;
      keyMarker = page.IsTruncated ? page.NextKeyMarker : undefined; versionMarker = page.IsTruncated ? page.NextVersionIdMarker : undefined;
    } while (keyMarker);
  }
  await invalidate(prefixes.map(prefix => `/${prefix}*`)).catch(() => {});
  return { objects, done: true };
}
