"use strict";
// A small stand-in for the table that keeps its conditions, for the tests of Sigmund's laptop link. `before` runs once, just ahead of the next guarded write.
module.exports = () => {
  const rows = new Map(), id = (a, b) => `${a}|${b}`, table = { rows, before: null };
  class Put { constructor(input) { Object.assign(this, { kind: "put", input }); } } class Del { constructor(input) { Object.assign(this, { kind: "del", input }); } } class Query { constructor(input) { Object.assign(this, { kind: "query", input }); } }
  table.commands = { PutItemCommand: Put, DeleteItemCommand: Del, QueryCommand: Query };
  table.db = { send: async ({ kind, input }) => {
    if (kind === "query") { const { ":user": user, ":prefix": prefix } = input.ExpressionAttributeValues; const found = [...rows.values()].filter(row => row.userId.S === user.S && row.tourId.S.startsWith(prefix?.S || "")).sort((a, b) => a.tourId.S < b.tourId.S ? -1 : 1); if (!input.ScanIndexForward) found.reverse(); return { Items: structuredClone(found.slice(0, input.Limit)) }; }
    if (kind === "del") { const key = id(input.Key.userId.S, input.Key.tourId.S), old = rows.get(key); rows.delete(key); return { Attributes: old }; }
    const key = id(input.Item.userId.S, input.Item.tourId.S), rule = input.ConditionExpression; if (rule && table.before) { const run = table.before; table.before = null; await run(); }
    if (rule === "attribute_not_exists(tourId)" && rows.has(key) || rule === "rev = :rev" && rows.get(key)?.rev?.N !== input.ExpressionAttributeValues[":rev"].N) throw Object.assign(new Error("x"), { name: "ConditionalCheckFailedException" });
    rows.set(key, structuredClone(input.Item)); return {};
  } };
  return table;
};
