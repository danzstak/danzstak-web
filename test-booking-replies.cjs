"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");

(async () => {
  const { createTourManagerBilling, optOutTokenHash, optOutFooter } = await import("./infrastructure/auth-api/tour-manager-billing.mjs");
  class Command { constructor(input) { this.input = input; } }
  class GetItemCommand extends Command {}
  class PutItemCommand extends Command {}
  class QueryCommand extends Command {}
  class TransactWriteItemsCommand extends Command {}
  class UpdateItemCommand extends Command {}
  const commands = { GetItemCommand, PutItemCommand, QueryCommand, TransactWriteItemsCommand, UpdateItemCommand };
  const records = new Map(), keyOf = key => `${key.userId.S}|${key.tourId.S}`;
  const artistId = "artist_12345678", outsiderId = "artist_87654321", outreachId = "outreach_reply_test_123", token = "a".repeat(64), clientMessageId = "client_reply_test_123";
  const tokenItem = { userId: { S: "TOUR_MANAGER#OPT_OUT_TOKEN" }, tourId: { S: optOutTokenHash(token) }, artistId: { S: artistId }, outreachId: { S: outreachId }, venueKey: { S: "b".repeat(20) }, expiresAt: { N: String(Math.floor(Date.parse("2026-11-08T00:00:00Z") / 1000)) } };
  const sendItem = { userId: { S: artistId }, tourId: { S: `TOUR_MANAGER#EMAIL_SEND#${outreachId}` }, venueKey: { S: "b".repeat(20) }, venueName: { S: "Test Venue" }, recipient: { S: "venue@example.com" }, subject: { S: "Booking pitch" }, status: { S: "sent" }, replyToken: { S: token }, createdAt: { S: "2026-11-07T10:00:00Z" } };
  const workspaceItem = { userId: { S: artistId }, tourId: { S: "booking-workspace-v1" }, revision: { S: "workspace-revision-1" }, plan: { S: JSON.stringify({ venues: [{ venueKey: "b".repeat(20), name: "Test Venue", booking: { status: "Reply received" } }], artist: {}, tour: {} }) } };
  records.set(keyOf(tokenItem), structuredClone(tokenItem)); records.set(keyOf(sendItem), structuredClone(sendItem)); records.set(keyOf(workspaceItem), structuredClone(workspaceItem));
  const db = { async send(command) {
    if (command instanceof GetItemCommand) return { Item: records.get(keyOf(command.input.Key)) };
    if (command instanceof QueryCommand) {
      const userId = command.input.ExpressionAttributeValues[":userId"].S, prefix = command.input.ExpressionAttributeValues[":prefix"].S;
      return { Items: [...records.values()].filter(item => item.userId.S === userId && item.tourId.S.startsWith(prefix)) };
    }
    if (command instanceof PutItemCommand) {
      const key = keyOf(command.input.Item), existing = records.get(key);
      if (command.input.ConditionExpression === "revision = :revision") {
        if (existing?.revision?.S !== command.input.ExpressionAttributeValues[":revision"].S) throw new Error("conditional write rejected");
        records.set(key, structuredClone(command.input.Item)); return {};
      }
      if (records.has(key)) throw new Error("conditional write rejected"); records.set(key, structuredClone(command.input.Item)); return {};
    }
    if (command instanceof UpdateItemCommand) {
      const item = records.get(keyOf(command.input.Key)); if (!item) throw new Error("missing update target");
      item.status = command.input.ExpressionAttributeValues[":sent"] || command.input.ExpressionAttributeValues[":review"];
      if (command.input.ExpressionAttributeValues[":sentAt"]) item.sentAt = command.input.ExpressionAttributeValues[":sentAt"];
      if (command.input.ExpressionAttributeValues[":messageId"]) item.providerMessageId = command.input.ExpressionAttributeValues[":messageId"];
      return {};
    }
    if (command instanceof TransactWriteItemsCommand) {
      const put = command.input.TransactItems[0].Put, update = command.input.TransactItems[1].Update, putKey = keyOf(put.Item), existingSend = records.get(keyOf(update.Key));
      if (put.Item.tourId?.S === "booking-workspace-v1") {
        const existingWorkspace = records.get(putKey);
        if (!existingWorkspace || existingWorkspace.revision?.S !== put.ExpressionAttributeValues[":revision"].S || !existingSend || existingSend.appliedStatus) throw new Error("transaction rejected");
        records.set(putKey, structuredClone(put.Item));
        existingSend.appliedStatus = update.ExpressionAttributeValues[":status"];
        existingSend.appliedAt = update.ExpressionAttributeValues[":at"];
        return {};
      }
      if (records.has(putKey) || !existingSend) throw new Error("transaction rejected");
      records.set(putKey, structuredClone(put.Item)); existingSend.status = update.ExpressionAttributeValues[":replied"]; existingSend.repliedAt = update.ExpressionAttributeValues[":at"];
      return {};
    }
    throw new Error(`Unexpected command ${command.constructor.name}`);
  } };
  let authenticated = artistId, sentReply;
  const service = createTourManagerBilling({ db, commands, authenticate: async () => authenticated, corsHeaders: origin => origin === "https://danzstak.com" ? { "access-control-allow-origin": origin } : {}, tableName: "Tours", env: {}, clock: () => Date.parse("2026-11-07T12:00:00Z"), sendBookingReply: async input => { sentReply = input; return { messageId: "provider-reply-123" }; } });
  const event = (path, body, method = "POST") => ({ rawPath: path, requestContext: { http: { method } }, headers: { origin: "https://danzstak.com" }, body: body === undefined ? "" : JSON.stringify(body) });
  const payload = { token, action: "offer_date", proposedDate: "2027-03-05", content: "We can offer March 5. What is your guarantee?", clientMessageId };
  const accepted = await service(event("/tour-manager/reply", payload));
  assert.equal(accepted.statusCode, 201); assert.equal(JSON.parse(accepted.body).received, true); assert.equal(records.get(keyOf(sendItem)).status.S, "replied");
  const duplicate = await service(event("/tour-manager/reply", payload));
  assert.equal(duplicate.statusCode, 200); assert.equal(JSON.parse(duplicate.body).duplicate, true);
  const invalid = await service(event("/tour-manager/reply", { ...payload, token: "x".repeat(64), clientMessageId: "client_reply_test_456" }));
  assert.equal(invalid.statusCode, 400);
  // a token no booking email carried (the draft reference the sender saw in the preview) can't post a venue reply.
  const draft = "d".repeat(64);
  records.set(keyOf({ userId: { S: "TOUR_MANAGER#OPT_OUT_TOKEN" }, tourId: { S: optOutTokenHash(draft) } }), { ...structuredClone(tokenItem), tourId: { S: optOutTokenHash(draft) } });
  assert.equal((await service(event("/tour-manager/reply", { ...payload, token: draft, clientMessageId: "client_reply_test_draft" }))).statusCode, 400, "a token no email carried posts no reply");
  const oversized = await service(event("/tour-manager/reply", { ...payload, content: "x".repeat(4001), clientMessageId: "client_reply_test_789" }));
  assert.equal(oversized.statusCode, 400);
  const artistPayload = { outreachId, content: "Thanks. March 5 works for us.", clientMessageId: "artist_reply_test_123" };
  const artistReply = await service(event("/tour-manager/outreach/reply", artistPayload));
  assert.equal(artistReply.statusCode, 200); assert.equal(JSON.parse(artistReply.body).status, "sent"); assert.equal(sentReply.to, "venue@example.com"); assert.equal(sentReply.message, artistPayload.content);
  const artistDuplicate = await service(event("/tour-manager/outreach/reply", artistPayload));
  assert.equal(artistDuplicate.statusCode, 200); assert.equal(JSON.parse(artistDuplicate.body).duplicate, true, "The same artist reply must not send twice");
  const useDate = await service(event("/tour-manager/outreach/use-date", { outreachId, replyId: `TOUR_MANAGER#BOOKING_REPLY#${outreachId}#${clientMessageId}` }));
  assert.equal(useDate.statusCode, 200); assert.equal(JSON.parse(useDate.body).proposedDate, "2027-03-05");
  const savedWorkspace = JSON.parse(records.get(`${artistId}|booking-workspace-v1`).plan.S), savedBooking = savedWorkspace.venues[0].booking;
  assert.equal(savedBooking.status, "Date proposed"); assert.equal(savedBooking.showDate, "2027-03-05"); assert.equal(savedBooking.replySummary, payload.content); assert.notEqual(records.get(`${artistId}|booking-workspace-v1`).revision.S, "workspace-revision-1");
  const proposedCannotConfirm = await service(event("/tour-manager/outreach/use-date", { outreachId, replyId: `TOUR_MANAGER#BOOKING_REPLY#${outreachId}#${clientMessageId}`, confirm: true }));
  assert.equal(proposedCannotConfirm.statusCode, 409, "A venue offer must not be upgraded to Confirmed by changing the request body");
  const offerCannotSetStatus = await service(event("/tour-manager/outreach/use-status", { outreachId, replyId: `TOUR_MANAGER#BOOKING_REPLY#${outreachId}#${clientMessageId}` }));
  assert.equal(offerCannotSetStatus.statusCode, 409, "A date offer must not be forged into an interest or pass decision");
  const interestedMessageId = "client_interested_test_123";
  const interestedReply = await service(event("/tour-manager/reply", { token, action: "interested", content: "We are interested. Please send the full rider.", clientMessageId: interestedMessageId }));
  assert.equal(interestedReply.statusCode, 201);
  const useInterested = await service(event("/tour-manager/outreach/use-status", { outreachId, replyId: `TOUR_MANAGER#BOOKING_REPLY#${outreachId}#${interestedMessageId}` }));
  assert.equal(useInterested.statusCode, 200); assert.equal(JSON.parse(useInterested.body).status, "Interested");
  assert.equal(JSON.parse(records.get(`${artistId}|booking-workspace-v1`).plan.S).venues[0].booking.status, "Interested");
  const duplicateInterested = await service(event("/tour-manager/outreach/use-status", { outreachId, replyId: `TOUR_MANAGER#BOOKING_REPLY#${outreachId}#${interestedMessageId}` }));
  assert.equal(duplicateInterested.statusCode, 200); assert.equal(JSON.parse(duplicateInterested.body).duplicate, true, "Refreshing must not apply a venue decision twice");
  const passMessageId = "client_pass_test_123";
  const passReply = await service(event("/tour-manager/reply", { token, action: "pass", content: "We cannot make this date work.", clientMessageId: passMessageId }));
  assert.equal(passReply.statusCode, 201);
  const usePass = await service(event("/tour-manager/outreach/use-status", { outreachId, replyId: `TOUR_MANAGER#BOOKING_REPLY#${outreachId}#${passMessageId}` }));
  assert.equal(usePass.statusCode, 200); assert.equal(JSON.parse(usePass.body).status, "Declined");
  const declinedBooking = JSON.parse(records.get(`${artistId}|booking-workspace-v1`).plan.S).venues[0].booking;
  assert.equal(declinedBooking.status, "Declined"); assert.equal(declinedBooking.showDate, undefined); assert.equal(declinedBooking.confirmationEvidence, undefined);
  const missingConfirmedDate = await service(event("/tour-manager/reply", { token, action: "confirm_date", content: "The show is confirmed.", clientMessageId: "client_confirm_missing_date" }));
  assert.equal(missingConfirmedDate.statusCode, 400, "A structured confirmation requires an actual date");
  const confirmedMessageId = "client_confirm_test_123", confirmedContent = "Confirmed for March 5. Load-in is 5 PM.";
  const confirmedReply = await service(event("/tour-manager/reply", { token, action: "confirm_date", proposedDate: "2027-03-05", content: confirmedContent, clientMessageId: confirmedMessageId }));
  assert.equal(confirmedReply.statusCode, 201);
  const confirmDate = await service(event("/tour-manager/outreach/use-date", { outreachId, replyId: `TOUR_MANAGER#BOOKING_REPLY#${outreachId}#${confirmedMessageId}`, confirm: true }));
  assert.equal(confirmDate.statusCode, 200); assert.equal(JSON.parse(confirmDate.body).status, "Confirmed");
  const duplicateConfirmDate = await service(event("/tour-manager/outreach/use-date", { outreachId, replyId: `TOUR_MANAGER#BOOKING_REPLY#${outreachId}#${confirmedMessageId}`, confirm: true }));
  assert.equal(duplicateConfirmDate.statusCode, 200); assert.equal(JSON.parse(duplicateConfirmDate.body).duplicate, true, "Refreshing must not apply a confirmed date twice");
  const confirmedBooking = JSON.parse(records.get(`${artistId}|booking-workspace-v1`).plan.S).venues[0].booking;
  assert.equal(confirmedBooking.status, "Confirmed"); assert.equal(confirmedBooking.showDate, "2027-03-05"); assert.match(confirmedBooking.confirmationEvidence, /Venue confirmed 2027-03-05/); assert.match(confirmedBooking.confirmationEvidence, /Load-in is 5 PM/);
  // A club that answered by email: the band reads the mail and gives the day itself; the gig is confirmed once, on the calendar the flyers read too.
  const mailReply = `TOUR_MANAGER#BOOKING_REPLY#${outreachId}#mail_reply_test_12345`, mailItem = { userId: { S: artistId }, tourId: { S: mailReply }, outreachId: { S: outreachId }, venueKey: records.get(keyOf(sendItem)).venueKey, direction: { S: "inbound" }, action: { S: "reply" }, content: { S: "Va bene il 27 marzo!" }, createdAt: { S: "2026-11-07T11:00:00Z" } };
  records.set(keyOf(mailItem), structuredClone(mailItem));
  for (const date of ["", "2027-02-30", "2026-01-01", "27 marzo"]) assert.equal((await service(event("/tour-manager/outreach/use-date", { outreachId, replyId: mailReply, confirm: true, date }))).statusCode, 400, date);
  assert.equal((await service(event("/tour-manager/outreach/use-date", { outreachId, replyId: mailReply, confirm: true }))).statusCode, 409, "without a day nothing is confirmed");
  const gig = await service(event("/tour-manager/outreach/use-date", { outreachId, replyId: mailReply, confirm: true, date: "2027-03-27" })); assert.equal(gig.statusCode, 200);
  const mailedPlan = JSON.parse(records.get(`${artistId}|booking-workspace-v1`).plan.S); assert.equal(mailedPlan.venues[0].booking.status, "Confirmed"); assert.equal(mailedPlan.venues[0].booking.showDate, "2027-03-27");
  const { gigsAhead } = await import("./infrastructure/auth-api/sigmund-flyers.mjs"); assert.equal(gigsAhead(mailedPlan, "2027-03-10")[0].date, "2027-03-27", "the band's laptop sees the gig and can draw its flyer");
  assert.equal((await service(event("/tour-manager/outreach/use-date", { outreachId, replyId: mailReply, confirm: true, date: "2027-04-01" }))).statusCode, 409, "one mail, one day");
  // A club that wrote first isn't in The Stage: its gig goes on the calendar as the band's own show.
  const firstId = "mail-" + "b".repeat(40), firstReply = `TOUR_MANAGER#BOOKING_REPLY#${firstId}#first_mail_test_123`; for (const item of [{ userId: { S: artistId }, tourId: { S: `TOUR_MANAGER#EMAIL_SEND#${firstId}` }, venueName: { S: "Bar Nove" }, status: { S: "received" } }, { ...mailItem, tourId: { S: firstReply }, outreachId: { S: firstId }, venueKey: { S: "" } }]) records.set(keyOf(item), item);
  assert.equal((await service(event("/tour-manager/outreach/use-date", { outreachId: firstId, replyId: firstReply, confirm: true, date: "2027-04-02" }))).statusCode, 200);
  const own = JSON.parse(records.get(`${artistId}|booking-workspace-v1`).plan.S).ownShows; assert.deepEqual([own.length, own[0].venue, own[0].date, own[0].state, own[0].source], [1, "Bar Nove", "2027-04-02", "Confirmed", "danzstak"], "a club's mail is not a show booked outside DanzStak");
  for (const id of [mailReply, firstReply, `TOUR_MANAGER#EMAIL_SEND#${firstId}`]) records.delete(`${artistId}|${id}`);
  const outreach = await service(event("/tour-manager/outreach", undefined, "GET")), ownerBody = JSON.parse(outreach.body);
  assert.equal(outreach.statusCode, 200); assert.equal(ownerBody.messages.length, 1); assert.equal(ownerBody.replies.length, 5); assert.equal(ownerBody.replies.find(item => item.action === "offer_date").content, payload.content); assert.equal(ownerBody.replies.find(item => item.action === "confirm_date").content, confirmedContent); assert.equal(ownerBody.replies.find(item => item.action === "confirm_date").appliedStatus, "Confirmed"); assert.equal(ownerBody.replies.find(item => item.action === "interested").content, "We are interested. Please send the full rider."); assert.equal(ownerBody.replies.find(item => item.action === "interested").appliedStatus, "Interested"); assert.equal(ownerBody.replies.find(item => item.action === "pass").content, "We cannot make this date work."); assert.equal(ownerBody.replies.find(item => item.action === "pass").appliedStatus, "Declined"); assert.equal(ownerBody.replies.find(item => item.direction === "outbound").content, artistPayload.content);
  authenticated = outsiderId;
  const outsider = await service(event("/tour-manager/outreach", undefined, "GET")), outsiderBody = JSON.parse(outsider.body);
  assert.equal(outsiderBody.messages.length, 0); assert.equal(outsiderBody.replies.length, 0, "Another artist must not receive this reply");

  const html = fs.readFileSync("booking-reply.html", "utf8"), client = fs.readFileSync("assets/booking-reply.js", "utf8"), sync = fs.readFileSync("assets/booking-sync.js", "utf8"), messages = fs.readFileSync("messages.html", "utf8"), deploy = fs.readFileSync("aws-deploy-auth-api.ps1", "utf8"), worker = fs.readFileSync("service-worker.js", "utf8");
  assert.match(html, /You do not need a DanzStak account/); assert.match(html, /noindex,nofollow,noarchive/);
  assert.match(client, /new URLSearchParams\(location\.hash\.slice\(1\)\)/); assert.match(client, /credentials:"omit"/); assert.match(client, /history\.replaceState/);
  assert.match(sync, /tour-manager\/outreach\/reply/); assert.match(sync, /tour-manager\/outreach\/use-date/); assert.match(sync, /tour-manager\/outreach\/use-status/); assert.match(sync, /Add proposed date to Tour/); assert.match(sync, /Review confirmed date/); assert.match(sync, /Review interest/); assert.match(sync, /Review pass/); assert.match(sync, /confirmation evidence/); assert.match(sync, /Confirm it only after you have written agreement/); assert.match(sync, /requestedOutreachId[\s\S]*renderThread\(requestedThread\)/, "a Booking deep link must open the exact private reply thread"); assert.match(messages, /data-chat-filter="bookings"/); assert.match(messages, /booking-sync\.js\?v=12/);
assert.match(deploy, /POST \/tour-manager\/reply/); assert.match(deploy, /POST \/tour-manager\/outreach\/reply/); assert.match(deploy, /POST \/tour-manager\/outreach\/use-date/); assert.match(deploy, /POST \/tour-manager\/outreach\/use-status/); assert.match(worker, /danzstak-shell-v1583/); assert.match(worker, /booking-reply\.html/);
  assert.match(optOutFooter(token), /booking-reply\.html#token=a{64}/);
  console.log("Booking reply checks passed: secure inbound actions, artist-reviewed interest/pass states, evidence-backed confirmed dates, proposals kept unconfirmed, duplicate prevention, isolation, routes, and PWA assets.");
})().catch(error => { console.error(error); process.exit(1); });
