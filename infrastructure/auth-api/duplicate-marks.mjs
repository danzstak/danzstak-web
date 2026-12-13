// A tight database, rows listed twice (owner 2026-12-13: "make a tight dbase"; spec 49 Part 6c). On 13 Dec the directory
// held 101 groups of rows that are plainly one place listed twice: mostly a club saved from a member's map search and
// again from a finder, with the same name in the same town or the same own site. This marks each extra row with the
// row that stays, so the owner can merge them; nothing is merged, moved or deleted here.
//
// Which groups and which row stays: planDuplicates (directory-health.mjs), the same rules the daily count uses. Groups
// that anything contradicts (two own sites, two verified addresses, two street numbers), chains in two towns, and a
// station that is both an outlet and a radio station are never marked.
//
// The mark writes only `duplicateOf` (the key of the row that stays), `duplicateWhy` ("name-town" or "site-name") and
// `duplicateMarkedAt`, only on a row that has no mark yet, and only when the owner taps Mark on Admin.

import { HEALTH_FIELDS, planDuplicates } from "./directory-health.mjs";

export const MARK_CONCURRENCY = 16;
export const MARK_FIELDS = Object.freeze(["duplicateOf", "duplicateWhy", "duplicateMarkedAt"]);
const WHY = new Set(["name-town", "site-name"]);

// One read of the directory (the daily count's fields), then one guarded write a row, 16 at a time, until done or out of
// time. A row that was marked meanwhile is left as it is. Run again, it goes on where it stopped.
export function createDuplicateMarks({ db, commands, tables, clock = Date.now, concurrency = MARK_CONCURRENCY }) {
  const { ScanCommand, UpdateItemCommand } = commands;
  const names = Object.fromEntries(HEALTH_FIELDS.map((field, index) => [`#h${index}`, field]));
  async function rows(deadline) {
    const part = async segment => {
      const items = [];
      let start;
      do {
        if (clock() > deadline) { const error = new Error("The marks ran out of time."); error.name = "MarkTimeout"; throw error; }
        const page = await db.send(new ScanCommand({ TableName: tables.directory, Segment: segment, TotalSegments: 4, ProjectionExpression: Object.keys(names).join(", "), ExpressionAttributeNames: names, ...(start ? { ExclusiveStartKey: start } : {}) }));
        items.push(...(page.Items || []));
        start = page.LastEvaluatedKey;
      } while (start);
      return items;
    };
    return (await Promise.all([0, 1, 2, 3].map(part))).flat();
  }
  const counts = ({ marks, ...plan }) => ({ sure: plan.sure.extra, groups: plan.sure.groups, look: plan.look.extra, otherTowns: plan.otherTowns, marked: plan.marked });
  return {
    async plan({ deadline = clock() + 20000 } = {}) {
      return counts(planDuplicates(await rows(deadline)));
    },
    async mark({ deadline = clock() + 20000 } = {}) {
      const plan = planDuplicates(await rows(deadline));
      const at = new Date(clock()).toISOString();
      let done = 0, changed = 0, failed = 0, next = 0;
      const worker = async () => {
        while (next < plan.marks.length && clock() < deadline) {
          const { key, keeper, why } = plan.marks[next++];
          if (!key || !keeper || key === keeper || !WHY.has(why)) { failed += 1; continue; }
          try {
            await db.send(new UpdateItemCommand({ TableName: tables.directory, Key: { venueKey: { S: key } },
              UpdateExpression: "SET #d = :d, #w = :w, #at = :at",
              ConditionExpression: "attribute_exists(#vk) AND attribute_not_exists(#d)",
              ExpressionAttributeNames: { "#vk": "venueKey", "#d": "duplicateOf", "#w": "duplicateWhy", "#at": "duplicateMarkedAt" },
              ExpressionAttributeValues: { ":d": { S: keeper }, ":w": { S: why }, ":at": { S: at } } }));
            done += 1;
          } catch (error) { if (error?.name === "ConditionalCheckFailedException") changed += 1; else failed += 1; }
        }
      };
      await Promise.all(Array.from({ length: concurrency }, worker));
      return { ...counts(plan), done, changed, failed, left: Math.max(0, plan.marks.length - done - changed - failed) };
    }
  };
}
