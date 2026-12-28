// An answer to Sigmund's setup note ("this isn't the band", "stop"). It only marks the member's own note row; the Auth API reads the mark before anything
// else and stops (sigmund-machine.mjs). Whoever holds the token got the note or was handed it, so any sender counts: stopping is the safe side.
import { NOTE_ROW, noteAnswer, noteTokenKey } from "./sigmund-note-core.mjs";

export async function noteRoute({ db, commands, tableName, token, nowMs = Date.now() }) {
  const item = (await db.send(new commands.GetItemCommand({ TableName: tableName, Key: noteTokenKey(token), ConsistentRead: true }))).Item;
  try { const { owner, until } = JSON.parse(item?.data?.S || "null") || {}; return owner && until > nowMs ? owner : ""; } catch { return ""; }
}
export async function acceptNoteAnswer({ db, commands, tableName, owner, automatic, content, nowMs = Date.now() }) {
  if (automatic) return { accepted: false, automatic: true }; // out of office
  const means = noteAnswer(content); if (!means) return { accepted: true, means: "" };
  try {
    await db.send(new commands.UpdateItemCommand({ TableName: tableName, Key: { userId: { S: owner }, tourId: { S: NOTE_ROW } }, UpdateExpression: "SET #said = :at", ConditionExpression: "attribute_exists(tourId)", ExpressionAttributeNames: { "#said": means === "stop" ? "saidStop" : "saidBand" }, ExpressionAttributeValues: { ":at": { S: new Date(nowMs).toISOString() } } }));
  } catch (error) { if (error?.name === "ConditionalCheckFailedException") return { accepted: false }; throw error; }
  return { accepted: true, means };
}
