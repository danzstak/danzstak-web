// The owner's own two accounts, Eroticon and DanzStak (owner 26 Dec 2026: "not chrges ever on the eroticon and danzstak account for any product";
// "yes keep attachments for me to demo"). Told by the signed-in member's id, never by a name or anything the page sends: a name can be changed or
// copied. The ids are not here: only a one-way SHA-256 of each, which can't be turned back into an id.
import { createHash } from "node:crypto";
const HOUSE = Object.freeze(["0212278cb1380fb9793c2b7e0b8c20b9b15271750a41b7ed4b03717d420a1349", "da5ee953dd0b74940989aa0e5b773d33e674fc948a0dad77f9198eeb3ee1471e"]);
export const housePrint = userId => createHash("sha256").update(`danzstak-house:${userId}`).digest("hex");
export const isHouseAccount = (userId, house = HOUSE) => typeof userId === "string" && userId.length > 0 && house.includes(housePrint(userId));
