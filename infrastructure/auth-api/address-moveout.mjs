// A tight database, addresses that aren't verified (owner 2026-12-13: "make a tight dbase"; spec 49 Part 6d). The
// owner's rule is that an address is kept only when it is verified on the place's own site, and never a free-mail or
// maybe-person address. On 13 Dec, 380 rows held an address that wasn't verified. This moves out the ones the rule
// already settles: free mail, maybe-person, and addresses a check looked for on the place's own site and didn't find,
// or whose place is gone. The rest are counted: never checked (Sigmund re-checks them), blocked (the owner's call).
//
// Which addresses: planAddresses (directory-health.mjs), the same rules the daily count uses. A place held for the
// lawyer and a row sent the release are never touched.
//
// The move removes `email` and writes `emailMovedOut` (why) and `emailMovedOutAt`, only while the row still holds that
// same address and still isn't verified, and only when the owner taps Move out on Admin. Nothing else on the row
// changes. The directory keeps 35 days of point-in-time recovery, so a move can be undone from a backup.

import { HEALTH_FIELDS, planAddresses } from "./directory-health.mjs";

export const MOVE_CONCURRENCY = 16;
export const MOVE_FIELDS = Object.freeze(["emailMovedOut", "emailMovedOutAt"]);

// One read of the directory (the daily count's fields), then one guarded write a row, 16 at a time, until done or out of
// time. A row whose address or verdict changed meanwhile is left as it is. Run again, it goes on where it stopped.
export function createAddressMoveOut({ db, commands, tables, clock = Date.now, concurrency = MOVE_CONCURRENCY }) {
  const { ScanCommand, UpdateItemCommand } = commands;
  const names = Object.fromEntries(HEALTH_FIELDS.map((field, index) => [`#h${index}`, field]));
  async function rows(deadline) {
    const part = async segment => {
      const items = [];
      let start;
      do {
        if (clock() > deadline) { const error = new Error("The move ran out of time."); error.name = "MoveTimeout"; throw error; }
        const page = await db.send(new ScanCommand({ TableName: tables.directory, Segment: segment, TotalSegments: 4, ProjectionExpression: Object.keys(names).join(", "), ExpressionAttributeNames: names, ...(start ? { ExclusiveStartKey: start } : {}) }));
        items.push(...(page.Items || []));
        start = page.LastEvaluatedKey;
      } while (start);
      return items;
    };
    return (await Promise.all([0, 1, 2, 3].map(part))).flat();
  }
  const counts = ({ moves, ...plan }) => ({ moveOut: plan.moveOut.total, byWhy: Object.fromEntries(Object.entries(plan.moveOut).filter(([why, n]) => why !== "total" && n > 0)),
    recheck: plan.recheck.withSite + plan.recheck.noSite, blocked: plan.blocked, held: plan.held, sent: plan.sent });
  return {
    async plan({ deadline = clock() + 20000 } = {}) {
      return counts(planAddresses(await rows(deadline)));
    },
    async moveOut({ deadline = clock() + 20000 } = {}) {
      const plan = planAddresses(await rows(deadline));
      const at = new Date(clock()).toISOString();
      let done = 0, changed = 0, failed = 0, next = 0;
      const worker = async () => {
        while (next < plan.moves.length && clock() < deadline) {
          const { key, was, why } = plan.moves[next++];
          try {
            await db.send(new UpdateItemCommand({ TableName: tables.directory, Key: { venueKey: { S: key } },
              UpdateExpression: "REMOVE #e SET #why = :why, #at = :at",
              ConditionExpression: "attribute_exists(#vk) AND #e = :was AND (attribute_not_exists(#v) OR #v <> :verified)",
              ExpressionAttributeNames: { "#vk": "venueKey", "#e": "email", "#v": "contactVerdict", "#why": "emailMovedOut", "#at": "emailMovedOutAt" },
              ExpressionAttributeValues: { ":was": { S: was }, ":verified": { S: "verified" }, ":why": { S: why }, ":at": { S: at } } }));
            done += 1;
          } catch (error) { if (error?.name === "ConditionalCheckFailedException") changed += 1; else failed += 1; }
        }
      };
      await Promise.all(Array.from({ length: concurrency }, worker));
      return { ...counts(plan), done, changed, failed, left: Math.max(0, plan.moves.length - done - changed - failed) };
    }
  };
}
