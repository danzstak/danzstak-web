"use strict";
// An in-memory stand-in for the DynamoDB commands the marketplace modules send. It checks every condition they write
// (attribute_exists, attribute_not_exists, =, >=, joined by AND) and applies a transaction all or nothing, so a double
// payment, a stale price or an oversold item fails in a test the way it would on the server.
class Command { constructor(input) { this.input = input; } }
class GetItemCommand extends Command {}
class PutItemCommand extends Command {}
class QueryCommand extends Command {}
class UpdateItemCommand extends Command {}
class TransactWriteItemsCommand extends Command {}
class DeleteItemCommand extends Command {}

function table() {
  const rows = new Map();
  const id = key => Object.entries(key).map(([k, v]) => `${k}=${v.S}`).sort().join("|");
  const keyOf = item => item.userEmail ? { userEmail: item.userEmail, eventId: item.eventId } : { pk: item.pk, sk: item.sk };
  const value = v => v === undefined ? undefined : "N" in v ? Number(v.N) : v.S ?? v;
  function attr(item, name, names) { return item?.[names?.[name] || name]; }
  function check(item, expression, names = {}, values = {}) {
    if (!expression) return true;
    return expression.split(" AND ").every(raw => {
      let clause = raw.trim();
      if (/^\(.*\)$/.test(clause) && !/^\(\w+\)$/.test(clause)) clause = clause.slice(1, -1).trim();
      let m;
      if ((m = clause.match(/^attribute_not_exists\((\w+)\)$/))) return !item || attr(item, m[1], names) === undefined;
      if ((m = clause.match(/^attribute_exists\((\w+)\)$/))) return Boolean(item) && attr(item, m[1], names) !== undefined;
      if ((m = clause.match(/^([#\w]+) (>=|=) (:\w+)$/))) {
        const left = value(attr(item, m[1], names)), right = value(values[m[3]]);
        if (left === undefined) return false;
        return m[2] === ">=" ? left >= right : left === right;
      }
      throw new Error("Condition not understood: " + clause);
    });
  }
  function update(item, expression, names = {}, values = {}) {
    const next = { ...item };
    const [setPart] = expression.split(/\s+REMOVE\s+/);
    for (const raw of setPart.replace(/^SET\s+/, "").split(/,\s*(?![^()]*\))/)) {
      const [left, right] = raw.split(" = ").map(part => part.trim());
      const name = names[left] || left;
      let m;
      if ((m = right.match(/^if_not_exists\((\w+), (:\w+)\) \+ (:\w+)$/))) next[name] = { N: String((next[m[1]] ? Number(next[m[1]].N) : Number(values[m[2]].N)) + Number(values[m[3]].N)) };
      else if ((m = right.match(/^(\w+) ([+-]) (:\w+)$/))) next[name] = { N: String(Number(next[m[1]].N) + (m[2] === "+" ? 1 : -1) * Number(values[m[3]].N)) };
      else if (right.startsWith(":")) next[name] = values[right];
      else throw new Error("Update not understood: " + raw);
    }
    return next;
  }
  const db = {
    rows,
    put(item) { rows.set(id(keyOf(item)), item); },
    get(key) { return rows.get(id(key)); },
    async send(command) {
      const input = command.input;
      if (command instanceof GetItemCommand) return { Item: rows.get(id(input.Key)) };
      if (command instanceof PutItemCommand) {
        if (!check(rows.get(id(keyOf(input.Item))), input.ConditionExpression)) throw Object.assign(new Error("cond"), { name: "ConditionalCheckFailedException" });
        rows.set(id(keyOf(input.Item)), input.Item); return {};
      }
      if (command instanceof UpdateItemCommand) {
        const current = rows.get(id(input.Key));
        if (!check(current, input.ConditionExpression, input.ExpressionAttributeNames, input.ExpressionAttributeValues)) throw Object.assign(new Error("cond"), { name: "ConditionalCheckFailedException" });
        rows.set(id(input.Key), update(current || { ...input.Key }, input.UpdateExpression, input.ExpressionAttributeNames, input.ExpressionAttributeValues)); return {};
      }
      if (command instanceof DeleteItemCommand) { rows.delete(id(input.Key)); return {}; }
      if (command instanceof QueryCommand) {
        const values = input.ExpressionAttributeValues, pk = values[":pk"].S;
        const match = /sk <= (:\w+)/.exec(input.KeyConditionExpression);
        const keep = match ? sk => sk <= values[match[1]].S : sk => sk.startsWith(values[":p"].S);
        const items = [...rows.values()].filter(row => row.pk?.S === pk && keep(row.sk?.S || "")).sort((a, b) => a.sk.S.localeCompare(b.sk.S));
        if (input.ScanIndexForward === false) items.reverse();
        return { Items: items.slice(0, input.Limit || items.length) };
      }
      if (command instanceof TransactWriteItemsCommand) {
        const steps = input.TransactItems.map(step => {
          if (step.Delete) return { ok: true, apply: () => rows.delete(id(step.Delete.Key)) };
          if (step.Put) return { key: keyOf(step.Put.Item), ok: check(rows.get(id(keyOf(step.Put.Item))), step.Put.ConditionExpression), apply: () => rows.set(id(keyOf(step.Put.Item)), step.Put.Item) };
          const u = step.Update, current = rows.get(id(u.Key));
          return { ok: check(current, u.ConditionExpression, u.ExpressionAttributeNames, u.ExpressionAttributeValues), apply: () => rows.set(id(u.Key), update(current || { ...u.Key }, u.UpdateExpression, u.ExpressionAttributeNames, u.ExpressionAttributeValues)) };
        });
        if (steps.some(step => !step.ok)) throw Object.assign(new Error("cancelled"), { name: "TransactionCanceledException" });
        steps.forEach(step => step.apply()); return {};
      }
      throw new Error("Unexpected command");
    }
  };
  return db;
}


module.exports = { table, commands: { GetItemCommand, PutItemCommand, QueryCommand, UpdateItemCommand, TransactWriteItemsCommand, DeleteItemCommand } };
