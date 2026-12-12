// Follow (owner 2026-11-29: "and have a way to follow"; CLAUDE.md F18: a friend is two-way, a follow is one-way).
// Any signed-in member can follow another member with one tap, with no request to answer, and stop the same way.
// A profile shows how many follow it and how many it follows; the Friends screen's Following tab lists both.
// Following never ranks anything: Mix stays chronological.
//
// Records live in the tours table in their own partitions, so a member's tour list never sees them. Every follow is
// written twice in one transaction, so both directions are a plain Query:
//   FOLLOWING#<memberId> / <followedId>     who this member follows
//   FOLLOWERS#<memberId> / <followerId>     who follows this member
// Each record keeps the other member's account email (as every other DanzStak table does) only to look up their name
// and picture; it is never returned.
export const MAX_FOLLOWING = 2000;
export const LIST_LIMIT = 200;
const FOLLOWING = "FOLLOWING#", FOLLOWERS = "FOLLOWERS#";
const MEMBER = /^[a-f0-9-]{36}$/;

export function createFollows({ db, commands, tableName, authenticate, accountEmail, blocked, profilesFor, corsHeaders, originAllowed, onFollowed = async () => {}, now = () => new Date().toISOString() }) {
  const { GetItemCommand, QueryCommand, TransactWriteItemsCommand } = commands;
  const key = (partition, sort) => ({ userId: { S: partition }, tourId: { S: sort } });

  async function count(partition) {
    let total = 0, start;
    do {
      const page = await db.send(new QueryCommand({ TableName: tableName, KeyConditionExpression: "userId = :p", ExpressionAttributeValues: { ":p": { S: partition } }, Select: "COUNT", ...(start ? { ExclusiveStartKey: start } : {}) }));
      total += page.Count || 0; start = page.LastEvaluatedKey;
    } while (start);
    return total;
  }
  const follows = async (followerId, followedId) => Boolean((await db.send(new GetItemCommand({ TableName: tableName, Key: key(FOLLOWING + followerId, followedId), ProjectionExpression: "userId" }))).Item);

  // The newest LIST_LIMIT people in one direction, with names and pictures; people the viewer blocked (or who blocked
  // the viewer) are left out.
  async function people(partition, viewerId, viewerEmail) {
    const rows = [];
    let start;
    do {
      const page = await db.send(new QueryCommand({ TableName: tableName, KeyConditionExpression: "userId = :p", ExpressionAttributeValues: { ":p": { S: partition } }, ...(start ? { ExclusiveStartKey: start } : {}) }));
      rows.push(...(page.Items || [])); start = page.LastEvaluatedKey;
    } while (start && rows.length < MAX_FOLLOWING);
    rows.sort((a, b) => String(b.createdAt?.S || "").localeCompare(String(a.createdAt?.S || "")));
    const shown = rows.slice(0, LIST_LIMIT).map(row => ({ memberId: row.tourId.S, email: row.memberEmail?.S || "", since: row.createdAt?.S || "" })).filter(row => MEMBER.test(row.memberId));
    await Promise.all(shown.map(async row => { if (!row.email) row.email = await accountEmail(row.memberId).catch(() => ""); }));
    const visible = (await Promise.all(shown.map(async row => row.email && !(row.memberId !== viewerId && await blocked(viewerEmail, row.email).catch(() => false)) ? row : null))).filter(Boolean);
    const profiles = await profilesFor(visible.map(row => row.email));
    return visible.map(row => ({ memberId: row.memberId, name: profiles.get(row.email)?.name || "DanzStak member", picture: profiles.get(row.email)?.picture || "", since: row.since, isMe: row.memberId === viewerId }));
  }

  const routes = {
    // GET /follows[?member=<id>][&lists=1]: the counts for a member (yourself without ?member), whether you follow them
    // and they follow you, and with lists=1 the people themselves.
    async summary({ userId, event }) {
      const asked = String(event.queryStringParameters?.member || ""), memberId = asked || userId;
      if (!MEMBER.test(memberId)) return [400, "Valid member required."];
      const isOwner = memberId === userId, viewerEmail = await accountEmail(userId);
      if (!viewerEmail) return [409, "Account email could not be verified."];
      if (!isOwner) {
        const memberEmail = await accountEmail(memberId);
        if (!memberEmail || await blocked(viewerEmail, memberEmail)) return [404, "Member not found."];
      }
      const lists = event.queryStringParameters?.lists === "1";
      const [followers, following, isFollowing, followsYou, followingList, followersList] = await Promise.all([
        count(FOLLOWERS + memberId), count(FOLLOWING + memberId),
        isOwner ? false : follows(userId, memberId), isOwner ? false : follows(memberId, userId),
        lists ? people(FOLLOWING + memberId, userId, viewerEmail) : null, lists ? people(FOLLOWERS + memberId, userId, viewerEmail) : null
      ]);
      return [200, { memberId, isOwner, followers, following, isFollowing, followsYou, ...(lists ? { followingList, followersList, listLimit: LIST_LIMIT } : {}) }];
    },
    // POST /follows { memberId }: follow. Following someone you already follow answers the same way.
    async follow({ userId, body }) {
      const memberId = String(body?.memberId || "");
      if (!MEMBER.test(memberId)) return [400, "Valid member required."];
      if (memberId === userId) return [400, "You can't follow yourself."];
      const [viewerEmail, memberEmail] = await Promise.all([accountEmail(userId), accountEmail(memberId)]);
      if (!viewerEmail) return [409, "Account email could not be verified."];
      if (!memberEmail || await blocked(viewerEmail, memberEmail)) return [404, "Member not found."];
      if (!(await follows(userId, memberId))) {
        if (await count(FOLLOWING + userId) >= MAX_FOLLOWING) return [409, `You follow ${MAX_FOLLOWING} members, the most DanzStak keeps. Unfollow someone first.`];
        const createdAt = now();
        await db.send(new TransactWriteItemsCommand({ TransactItems: [
          { Put: { TableName: tableName, Item: { ...key(FOLLOWING + userId, memberId), memberEmail: { S: memberEmail }, createdAt: { S: createdAt } } } },
          { Put: { TableName: tableName, Item: { ...key(FOLLOWERS + memberId, userId), memberEmail: { S: viewerEmail }, createdAt: { S: createdAt } } } }
        ] }));
        await onFollowed(memberId).catch(() => {}); // the followed member's dashboard counts a new follower (spec 60)
      }
      return [200, { memberId, isFollowing: true, followers: await count(FOLLOWERS + memberId) }];
    },
    // DELETE /follows/<memberId>: stop following. Always allowed, also for a member who has since blocked you or left.
    async unfollow({ userId, memberId }) {
      if (!MEMBER.test(memberId) || memberId === userId) return [400, "Valid member required."];
      await db.send(new TransactWriteItemsCommand({ TransactItems: [
        { Delete: { TableName: tableName, Key: key(FOLLOWING + userId, memberId) } },
        { Delete: { TableName: tableName, Key: key(FOLLOWERS + memberId, userId) } }
      ] }));
      return [200, { memberId, isFollowing: false, followers: await count(FOLLOWERS + memberId) }];
    }
  };

  // Returns a Lambda response for /follows routes, or null for any other path.
  async function handle(event, method, path) {
    const parts = path.split("/").filter(Boolean);
    if (parts[0] !== "follows" || parts.length > 2) return null;
    const route = parts.length === 1 ? { GET: "summary", POST: "follow" }[method] : method === "DELETE" ? "unfollow" : "";
    if (!route) return null;
    const origin = event.headers?.origin || event.headers?.Origin, headers = { ...corsHeaders(origin), "cache-control": "no-store, private" };
    const reply = (statusCode, data) => ({ statusCode, headers, body: JSON.stringify(data) });
    if (!originAllowed(origin)) return reply(403, { error: "Forbidden origin" });
    const userId = await authenticate(event);
    if (!userId) return reply(401, { error: "Authentication required." });
    let body = {};
    if (method === "POST") { try { body = JSON.parse(event.body || "{}") || {}; } catch { return reply(400, { error: "Invalid JSON" }); } }
    const [statusCode, data] = await routes[route]({ userId, event, body, memberId: parts[1] || "" });
    return reply(statusCode, typeof data === "string" ? { error: data } : data);
  }

  // The member's own totals for their dashboard (spec 60).
  const counts = async memberId => MEMBER.test(String(memberId || "")) ? { followers: await count(FOLLOWERS + memberId), following: await count(FOLLOWING + memberId) } : null;
  return { handle, routes, counts };
}
