

import { readFileSync, readdirSync } from "node:fs";
import { linkPreview } from "./link-preview.mjs";
import {
  randomBytes,
  randomUUID,
  createHash,
  createHmac,
  createPublicKey,
  verify,
  timingSafeEqual
} from "node:crypto";

import {
  DynamoDBClient,
  PutItemCommand,
  GetItemCommand,
  DeleteItemCommand,
  UpdateItemCommand,
  ScanCommand,
  QueryCommand,
  BatchGetItemCommand,
  TransactWriteItemsCommand
} from "@aws-sdk/client-dynamodb";
import {
  CognitoIdentityProviderClient,
  ListUsersCommand,
  ListUsersInGroupCommand,
  AdminDeleteUserCommand,
  AdminGetUserCommand
} from "@aws-sdk/client-cognito-identity-provider";
import { S3Client, DeleteObjectCommand, GetObjectCommand, PutObjectCommand, CopyObjectCommand, HeadObjectCommand, ListObjectVersionsCommand, ListObjectsV2Command, DeleteObjectsCommand } from "@aws-sdk/client-s3";
import { EPK_CARD_PARTITION, CARD_MAX_BYTES, validEpkId, validCardKey, epkShareLink, epkSharePage } from "./epk-share-preview.mjs";
import { cleanMediaCrop } from "./media-crop.mjs";
import { POST_CARD_MAX_BYTES, validPostId, publicPostPreview, postSharePage, publicPostData } from "./post-share-preview.mjs";
import { MAIL_CONTACT_PARTITION, mailLanguage, mailPage, mailAction } from "./mail-preferences.mjs";
import { createCardCredit } from "./card-credit.mjs";
import { createAccountDeletion, CONFIRM_WORD as deleteConfirmWord } from "./account-deletion.mjs";
import { createAccountEraser, dynamoStore, eraseMediaPrefixes } from "./account-eraser.mjs";
import { createSignupTimeout, awsSignupTimeoutDeps } from "./signup-timeout.mjs";
import { createSignupCap, SEAT_COUNTER_ID, WAITLIST_MAX, validWaitlistEmail, waitlistLanguage, seatId as signupSeatId } from "./signup-cap.mjs";
import { MCP_PATH, createSigmundMcp } from "./sigmund-mcp.mjs";
import { createSigmundOauth } from "./sigmund-oauth.mjs";
import { createFoundingGift, isFoundingInvoke, FOUNDING_PARTITION, FOUNDING_NOTICE_PRODUCT, foundingTourId, foundingNoticeId } from "./founding-gift.mjs";
import { createReferral, cleanCode as cleanReferralCode, REF_SOURCE, referralNoticeFields } from "./referral.mjs";
import { createBookedNews, bookedNoticeFields } from "./booked-news.mjs";
import { SESv2Client, SendEmailCommand } from "@aws-sdk/client-sesv2";
import { pitchFooter, replyFooter } from "./made-with.mjs";
import { mailLanguage as clubMailLanguage } from "./mail-words.mjs";
import { bookingEmailHtml, bookingEpkPreview } from "./pitch-email.mjs";
import { PinpointSMSVoiceV2Client, SendNotifyTextMessageCommand } from "@aws-sdk/client-pinpoint-sms-voice-v2";
import { SecretsManagerClient, GetSecretValueCommand } from "@aws-sdk/client-secrets-manager";
import { createMediaCdn, createMediaInvalidator } from "./media-cdn.mjs";
import { createRequire } from "node:module";
import {
  GeoPlacesClient,
  GeocodeCommand,
  ReverseGeocodeCommand,
  SearchTextCommand
} from "@aws-sdk/client-geo-places";
import {
  GeoRoutesClient,
  CalculateRoutesCommand
} from "@aws-sdk/client-geo-routes";
import { createTourManagerBilling } from "./tour-manager-billing.mjs";
import { createArtistVerification, kitArtistName } from "./artist-verification.mjs";
import { createSigmundBuilds } from "./sigmund-builds.mjs";
import { AI_EPK_KEYS, AI_EPK_TOTAL_CENTS, AI_PROSE, draftTexts, BEDROCK_MODELS, anthropicLlm, bedrockLlm, braveSearch, createAiEpk, decodeHtml, ownsAiEpk, routedLlm, safeFetchPage, safeFetchPicture } from "./ai-epk.mjs";
import { AI_PROFILE_KEYS, createAiProfile, owned as ownsAiProfile } from "./ai-profile.mjs";
import { createNewsAi } from "./news-ai.mjs";
import { createEpkLanguages } from "./epk-languages.mjs";
import { createSigmundMemory } from "./sigmund-memory.mjs";
import { createAiLimit } from "./ai-limits.mjs";
import { cleanTownLook, createHometownLook } from "./hometown-look.mjs";
import { createSigmund } from "./sigmund.mjs";
import { CALLS_KEY, callsForMembers, gigsForAnyone } from "./sigmund-gigs.mjs";
import { createSigmundGuest } from "./sigmund-guest.mjs";
import { epkWords, withDanzstakEpks } from "./epk-words.mjs";
import { createBand } from "./sigmund-band.mjs";
import { createSigmundOpens } from "./sigmund-opens.mjs";
import { createSigmundPress } from "./sigmund-press.mjs";
import { createSigmundFilm } from "./sigmund-film.mjs";
import { ROYALTY_KEY } from "./royalty-sheet.mjs";
import { createSigmundDocs } from "./sigmund-docs.mjs";
import { isHouseAccount } from "./house-accounts.mjs";
import { createGigTest, isGigTestInvoke } from "./gig-test.mjs";
import { ANSWER_MODEL, POST_MODEL, answerBrain } from "./sigmund-answer-model.mjs";
import { createSigmundData } from "./sigmund-data.mjs";
import { giftNotice, giftNoticeFields } from "./gift-notice.mjs";
import { pushEveryNotice } from "./notice-push.mjs";
import { createShopOrders, saleNotice, saleNoticeFields } from "./shop-orders.mjs";
import { orderNotice, orderNoticeFields, orderEmail } from "./order-notices.mjs";
import { createGigBuyers, createGigMessages, gigMessageFields } from "./gig-messages.mjs";
import { createShopRelease } from "./shop-release.mjs";
import { createTicketRelease } from "./ticket-release.mjs";
import { createAds } from "./ads.mjs";
import { SETTINGS_ID as SIGMUND_SETTINGS_ID, createSigmundTasks, securityAnswers, securitySummary } from "./sigmund-tasks.mjs";
import { createSigmundEval, EVAL_PATH } from "./sigmund-eval.mjs";
import { createSecurityDays } from "./security-days.mjs";
import { IMAGINES_KEY } from "./sigmund-imagination.mjs";
import { createTurnTest } from "./sigmund-turn-test.mjs";
import { createSelfTest, isSelfTestInvoke } from "./sigmund-self-test.mjs";
import { createModelTest, isModelTestInvoke } from "./sigmund-model-test.mjs";
import { createSigmundArt, hfSchnell, HF_SECRET } from "./sigmund-art.mjs";
import { createEventArt, EVENT_ART_PATH } from "./event-art.mjs";
import { createSigmundOutreach, OUTREACH_PATH, UNSUBSCRIBE_PREFIX, OUTREACH_TAG } from "./sigmund-outreach.mjs";
import { createLockdown, lockdownWords } from "./lockdown.mjs";
import { OUT_CLOSED, WORK_CLOSED, unlessLocked } from "./sigmund-lockdown.mjs";
import { createOps, OPS_GROUP, BOOKING_CREDITS_SLOT as OPS_BOOKING_SLOT, SIGNAL_SEND_SLOT as OPS_SIGNAL_SEND_SLOT, SIGMUND_EXTRA_SLOT as OPS_SIGMUND_EXTRA_SLOT, giftPlan, sourceTag, visitField, opsDay, opsDayId } from "./ops.mjs";
import { createPressResults } from "./press-results.mjs";
import { createPressReplies } from "./press-replies.mjs";
import { createCampaignResults, isCampaignRecord } from "./campaign-results.mjs";
import { createPressPickup, pickupPartition, BOT_AGENT, watchPickups } from "./press-pickup.mjs";
import { CONNECTS_KEY, connectsNote, createSigmundConnects } from "./sigmund-connects.mjs";
import { createSigmundVinyl, vinylNote } from "./sigmund-vinyl.mjs";
import { createSigmundRelease } from "./sigmund-release.mjs";
import { createMemberDashboard, DASH_PARTITION, SINCE_KEY as DASH_SINCE_KEY, CP_KEY } from "./member-dashboard.mjs";
import { createPublicity, isPublicityInvoke, PUBLICITY_PARTITION } from "./official-publicity.mjs";
import { ASKED_PARTITION, createSigmundProfile, PROFILE_PARTITION, SIGMUND_HANDLE } from "./sigmund-profile.mjs";
import { createSafetyDesk } from "./safety-desk.mjs";
import { createSigmundNow } from "./sigmund-now.mjs";
import { createSigmundBench } from "./sigmund-bench.mjs";
import { createSigmundHome } from "./sigmund-danzstak.mjs";
import { createSigmundTells } from "./sigmund-tell.mjs";
import { createSigmundJobs, isJobsInvoke } from "./sigmund-jobs.mjs";
import { createNotOurs } from "./sigmund-turn.mjs";
import { createSigmundFlyers } from "./sigmund-flyers.mjs";
import { createMachineStore, createSigmundMachine } from "./sigmund-machine.mjs";
import { NOTE_ROW, NOTE_TOKENS, noteTokenHash } from "./sigmund-note-core.mjs";
import { NOTE_THANKS } from "./sigmund-setup.mjs";
import { findActs, findEmail, findFacts, findPages } from "./sigmund-setup-find.mjs";
import { createFanList, FAN_PARTITION, FAN_TOKEN_PARTITION, confirmEmail, cleanActName, fanUnsubscribeLink, JOINS_PER_HOUR_PER_NETWORK, CONFIRM_MAILS_PER_DAY_PER_ADDRESS } from "./fan-list.mjs";
import { createNewsSenders, SENDERS_PARTITION, SENDS_FOR_PARTITION } from "./news-senders.mjs";
import { createNewsletter, isNewsletterRecord, NEWS_MIX_PARTITION, MIX_DAYS, NEWS_PARTITION, NEWS_GATE, NEWS_WAITING, LEASE_SECONDS, TESTS_PER_DAY, FROM_ADDRESS } from "./newsletter.mjs";
import { createGiftRedeem, makeCode, formatCode, codeTail, GIFT_LINK, GIFT_PARTITION, TRIES_PER_HOUR } from "./gift-codes.mjs";
import { blockedWhenPaused, pausedWords, restrictionKey, restrictionOf, RESTRICTION_PREFIX } from "./account-restriction.mjs";
import { createAiShop, safeFetchImage } from "./ai-shop.mjs";
import { createCallTranslate } from "./call-translate.mjs";
import { createPostedGigs, gigPitchFields } from "./posted-gigs.mjs";
import { createFacebook } from "./facebook-connect.mjs";
import { stillHis } from "./ai-label.mjs";
import { createAiLog } from "./ai-log.mjs";
import { isInstagramInvoke } from "./instagram-posts.mjs";
import { weekNotice } from "./post-week.mjs";
import { pickClubs, planRun } from "./sigmund-booking.mjs";
import { stageVenues } from "./sigmund-run.mjs";
import { createReplyReader } from "./sigmund-reply.mjs";
import { EPK_REQUIREMENTS, EPK_WORKSPACE_KEY, canMove, epkGate, pitchStats, stageOf, venueEvents, withPipeline } from "./booking-pipeline.mjs";
import { MAX_ROUTE_STOPS, cleanDateOptions, planRouteDates, withRoadLegs } from "./booking-route-dates.mjs";
import { VENUE_REPORT_OWNER, cleanReport, freshness, signalFromItem, signalUpdate, sortByFreshness, validSignalVenueKey, venueSignalKey } from "./booking-venue-signals.mjs";
import { createMarketplace, bazaarProductView } from "./marketplace.mjs";
import { createTicketing } from "./ticketing.mjs";
import { createPayouts } from "./payouts.mjs";
import { createTicketOrders } from "./ticket-orders.mjs";
import { createPaymentChecks } from "./payment-checks.mjs";
import { memberLanguage, signInAlertEmail, takeDownEmail, letInEmail, ticketEmailWords, ticketWhen, cognitoLanguage } from "./member-emails.mjs";
import { createPersonalPhoneService } from "./personal-phone-service.mjs";
import { createTwilioVerifyClient, twilioCredentialsFromEnv, twilioCredentialsFromSecret, verifyLocale } from "./personal-phone-twilio.mjs";
import { createPersonalPhoneDynamoAdapter } from "./personal-phone-dynamodb.mjs";
import { publicPhoneStatus } from "./personal-phone-verification.mjs";
import QRCode from "qrcode";
import { promoterQueries, promoterLeads } from "./promoter-research.mjs";
import { enrichPromoter, fetchPublicPage } from "./promoter-contact.mjs";
import { bookingReplyNotice, bookingNoticeWrites } from "./booking-reply-notice.mjs";
import { createBandMail, sendAs } from "./band-mail.mjs";
import { unopenedRefunds, unopenedRefundTransaction } from "./unopened-credit.mjs";
import { isDirectoryEditor, parseTrustedContact, trustedContactItems, trustedContactUpdate, trustedPromotersNear, contactId as trustedContactId } from "./trusted-contacts.mjs";
import { publicError, sanitizeErrorResponse } from "./public-errors.mjs";
import { createAlbums } from "./albums.mjs";
import { createFollows } from "./follows.mjs";
import { createEpkSearch, indexEntry as epkIndexEntry } from "./epk-search.mjs";
import { createSignal } from "./signal.mjs";
import { SCENE_PARTITION, createFeedFetcher, createScene, feedOutlets } from "./signal-feeds.mjs";
import { OUTLETS_PARTITION, SHARDS, createOutletFeeds, createOutletRows } from "./signal-outlet-feeds.mjs";
import { NEWS_VIDEO_PARTITION, createNewsVideos, createVideoFeedReader } from "./news-videos.mjs";
import { createEpkCovers } from "./epk-covers.mjs";
import { budgetRooms } from "./budget-rooms.mjs";
import { createEpkPlayer } from "./epk-player.mjs";
import { createEpkPreview } from "./epk-preview.mjs";
import { createEpkMixes, safeFetchMixcloud } from "./epk-mixes.mjs";
import { findReleases, safeFetchJson } from "./epk-streaming.mjs";
import { researchDiscogs, safeFetchDiscogs } from "./epk-discogs.mjs";
import { createEpkImport, createEpkFacebook, IMPORT_MAX_BYTES } from "./epk-import.mjs";
import { createEpkBestPhoto } from "./epk-photo.mjs";
import { createSignalInvite, INVITE_FROM, INVITE_FROM_NAME, INVITE_REPLY_TO } from "./signal-invite.mjs";
import { createOutletReader, outletUpsert, outletUnreadable as outletUnreadableUpdate, outletView } from "./signal-outlets.mjs";
import { ASSETS_ID, ASSET_KINDS, assetKind, totalField, addedField, removedField, kindOfPlace, countDirectory, assetRow } from "./asset-totals.mjs";
import { createTightStore } from "./directory-health.mjs";
import { createCountryFill } from "./country-fill.mjs";
import { createDuplicateMarks } from "./duplicate-marks.mjs";
import { createAddressMoveOut } from "./address-moveout.mjs";
import { BOOKING_WORKSPACE_ID, clubFromPlace, clubUpsert, clubStats, clubStatsUpdate, clubRecordFromItem, clubLabel, sortByClubTier } from "./club-directory.mjs";
import { GOOGLE_PLACES_ON, mergeVenue, savable, withProvenance } from "./google-keep.mjs";
import { createSigmundFiles } from "./sigmund-files.mjs";
import { purgeKeyVersions } from "./media-purge.mjs";
import { applyOwnShowOp, ownShowFees, storedOwnShows } from "./own-shows.mjs";
import { createSetLists, setListNoticeFields } from "./set-lists.mjs";
import { clubAnswers, deskFacts, deskItem, testVenues } from "./sigmund-manager.mjs";
import { createMyNumbers } from "./my-numbers.mjs";
import { createSavedGigs } from "./saved-gigs.mjs";
import { createSignalChart } from "./signal-chart.mjs";
import { createMyWatch, salesJumpFields } from "./my-watch.mjs";
import { createReleaseWatch, releaseNoticeFields } from "./release-watch.mjs";
import { LIST_PLACE, STORE_CHECK, TODO_TYPE, createSurroundings, surroundingFields, surroundingNotice } from "./sigmund-surroundings.mjs";
import { aiMarkedMedia } from "./ai-media-markers.mjs";

const db = new DynamoDBClient({ region: "us-west-1" });
const s3 = new S3Client({ region: "us-west-1" });
// Task 38: every media delete also drops CloudFront's cached copy. The CloudFront SDK ships with the Lambda Node.js
// runtime (loaded through createRequire, so no new package); without MEDIA_CDN_DISTRIBUTION_ID this does nothing.
const mediaCdnInvalidate = (() => {
  try {
    const { CloudFrontClient, CreateInvalidationCommand } = createRequire(import.meta.url)("@aws-sdk/client-cloudfront");
    const client = new CloudFrontClient({ region: "us-east-1", maxAttempts: 3 });
    return createMediaInvalidator({ distributionId: process.env.MEDIA_CDN_DISTRIBUTION_ID, send: command => client.send(command), CreateInvalidationCommand });
  } catch { return async () => false; }
})();
{
  const send = s3.send.bind(s3);
  s3.send = async (command, ...rest) => {
    const result = await send(command, ...rest);
    if (command instanceof DeleteObjectCommand && command.input?.Key) {
      mediaCdnInvalidate([command.input.Key]).catch(() => {});
      // Owner 14 Dec 2026, "delete everywhere means … its gone": a member's delete also removes every stored version
      // of that file (media-purge.mjs). A failure throws, so the caller's cleanup stays pending and is tried again.
      if (!command.input.VersionId && command.input.Bucket && command.input.Bucket === process.env.MEDIA_BUCKET) {
        await purgeKeyVersions({ send, bucket: command.input.Bucket, key: command.input.Key, ListObjectVersionsCommand, DeleteObjectsCommand });
      }
    }
    return result;
  };
}
// SES us-east-1 has production access (us-west-1 is still in the SES sandbox and can only mail verified addresses).
const sesClient = new SESv2Client({ region: "us-east-1" });
// Every send goes through here, so the owner's lockdown switch (lockdown.mjs, level 2 and up) stops all outgoing mail
// in one place. Nothing else about a send changes.
const ses = {
  async send(command, options) {
    if (command instanceof SendEmailCommand && await lockdown.mailClosed()) throw Object.assign(new Error("Outgoing mail is closed for now."), { name: "LockdownMailClosed" });
    return sesClient.send(command, options);
  }
};
const cognito = new CognitoIdentityProviderClient({ region: "us-east-1" });
const geoPlaces = new GeoPlacesClient({ region: "us-west-2", maxAttempts: 3 });
const geoRoutes = new GeoRoutesClient({ region: "us-west-2", maxAttempts: 3 });
const secretsManager = new SecretsManagerClient({ region: "us-west-1", maxAttempts: 3 });
const sms = new PinpointSMSVoiceV2Client({ region: "us-west-1", maxAttempts: 2 });

const tableName = process.env.SESSIONS_TABLE;
const sessionDevicesTable = process.env.SESSION_DEVICES_TABLE || "DANZSTAK-SessionDevices";
const postsTable = "DANZSTAK-Posts";
// A photo post holds up to 20 photos: its first (mediaKey) and up to 19 more, moreMedia (owner 2026-11-22).
// A video post's poster frame (owner 2026-11-30, a shared video showing the general card on Facebook: "thats not the
// post"): a small picture the author's own phone took from the video, kept beside it and removed with it.
// It is always one of the author's own uploads (users/<their prefix>/<id>.jpg|png|webp); anything else is ignored.
const postMoreMedia = item => (item?.moreMedia?.L || []).map(entry => entry?.S).filter(key => typeof key === "string" && key);
const friendsTable = "DANZSTAK-Friends";
const reactionsTable = "DANZSTAK-Reactions";
const commentsTable = "DANZSTAK-Comments";
const engagementNotificationsTable = "DANZSTAK-EngagementNotifications";
const activityPushOutboxTable = process.env.ACTIVITY_PUSH_OUTBOX_TABLE || "";
pushEveryNotice(db, { PutItemCommand, noticesTable: engagementNotificationsTable, outboxTable: activityPushOutboxTable });
const reportsTable = "DANZSTAK-Reports";
const presenceTable = "DANZSTAK-Presence";
const storiesTable = "DANZSTAK-Stories";
const groupsTable = "DANZSTAK-GroupMembers";
const settingsTable = "DanzStak-UserSettings";
const supportTicketsTable = process.env.SUPPORT_TICKETS_TABLE || "DANZSTAK-SupportTickets";
const toursTable = process.env.TOURS_TABLE || "DANZSTAK-Tours";
const venueDirectoryTable = process.env.VENUE_DIRECTORY_TABLE || "DANZSTAK-VenueDirectory";
const reviewsTable = process.env.REVIEWS_TABLE || "DANZSTAK-Reviews";
const marketplaceTable = process.env.MARKETPLACE_TABLE || "DANZSTAK-Marketplace";
const phoneVerificationTable = process.env.PHONE_VERIFICATION_TABLE || "DANZSTAK-PhoneVerifications";
const phoneVerificationSecretName = process.env.PHONE_VERIFICATION_SECRET_NAME || "danzstak/phone-verification-secret";
const phoneNotifyConfigurationId = String(process.env.PHONE_NOTIFY_CONFIGURATION_ID || "");
const phoneNotifyTemplateId = String(process.env.PHONE_NOTIFY_TEMPLATE_ID || "");
// SYNC verification texts (owner 2026-11-17): OTP_PROVIDER=twilio (default) or aws. Twilio credentials come only from
// environment variables; with any missing, texts stay off (fail-closed). AWS Notify stays available behind the switch.
const otpProvider = String(process.env.OTP_PROVIDER || "twilio").toLowerCase() === "aws" ? "aws" : "twilio";
// Twilio credentials come from Secrets Manager (TWILIO_VERIFY_SECRET_NAME, default danzstak/twilio/verify); environment
// variables are only a fallback. Missing or unreadable → texts stay off (fail-closed); only setting names are logged.
const twilioSecretName = process.env.TWILIO_VERIFY_SECRET_NAME || "danzstak/twilio/verify";
let twilioCredentials = twilioCredentialsFromEnv(process.env), twilioCredentialsPromise = null;
async function loadTwilioCredentials() {
  if (otpProvider !== "twilio" || twilioCredentials.ok) return twilioCredentials;
  if (!twilioCredentialsPromise) twilioCredentialsPromise = secretsManager.send(new GetSecretValueCommand({ SecretId: twilioSecretName }))
    .then(result => {
      const loaded = twilioCredentialsFromSecret(typeof result?.SecretString === "string" ? result.SecretString : "");
      if (loaded.ok) twilioCredentials = loaded; else console.warn("SYNC texts are off: Twilio secret is missing", loaded.missing.join(", "));
      return twilioCredentials;
    })
    .catch(error => { console.warn("SYNC texts are off: Twilio secret unavailable", error.name); twilioCredentialsPromise = null; return twilioCredentials; });
  return twilioCredentialsPromise;
}
async function phoneTextsAvailable() { return otpProvider === "twilio" ? (await loadTwilioCredentials()).ok : phoneVerificationEnabled; }
const phoneVerificationEnabled = otpProvider === "twilio"
  ? false
  : process.env.PHONE_VERIFICATION_ENABLED === "true" && /^notify-[a-z0-9]+$/i.test(phoneNotifyConfigurationId);
// Registration policy must never depend on provider health. If AWS cannot send
// an OTP, the device stays unregistered instead of silently falling back to an
// unverified credential.
const phoneDeviceOtpRequired = process.env.PHONE_DEVICE_OTP_REQUIRED === "true";
let phoneVerificationSecretPromise = null;
const clientId = process.env.COGNITO_CLIENT_ID;
const cognitoDomain = process.env.COGNITO_DOMAIN;
const userPoolId = process.env.COGNITO_USER_POOL_ID;
const siteUrl = process.env.SITE_URL;
const mediaBucket = process.env.MEDIA_BUCKET;
// Part of an uploaded file (an HTTP range), for the "AI content" check on Mix photos (ai-media-markers.mjs); null if it can't be read.
const readMediaRange = async (key, range) => {
  try { return Buffer.from(await (await s3.send(new GetObjectCommand({ Bucket: mediaBucket, Key: key, Range: range }))).Body.transformToByteArray()); }
  catch { return null; }
};
// Task 38: media through CloudFront with cacheable signed URLs once MEDIA_CDN_DOMAIN and the signing key exist; S3 until then.
const mediaCdn = createMediaCdn({
  domain: process.env.MEDIA_CDN_DOMAIN,
  loadSecret: async () => (await secretsManager.send(new GetSecretValueCommand({ SecretId: process.env.MEDIA_CDN_SECRET_NAME || "danzstak/cloudfront/media-signing-key" }))).SecretString
});

const callbackUrl = "https://api.danzstak.com/auth/callback";
const allowedOrigin = "https://danzstak.com";
const reviewOrigin = "https://review.danzstak.com";
// Sigmund's own app on the phone (owner, 28 Dec 2026: "The client need to be its own app"): same site, same sign-in, its own address.
const sigmundOrigin = "https://sigmund.danzstak.com";
const allowedOrigins = new Set([allowedOrigin, "https://www.danzstak.com", reviewOrigin, sigmundOrigin]);
const securityHeaders = {
  "strict-transport-security": "max-age=63072000; includeSubDomains; preload",
  "x-content-type-options": "nosniff",
  "x-frame-options": "DENY",
  "referrer-policy": "no-referrer"
};

const issuer =
  "https://cognito-idp.us-east-1.amazonaws.com/" +
  userPoolId;

const sessionCookieName = "__Host-danzstak_session";
const oauthCookieName = "__Host-danzstak_oauth";
const legalCookieName = "__Host-danzstak_legal";
const legalVersion = "2026-10-26";
const loginHandoffSeconds = 15 * 60;
const sessionLifetimeSeconds = 30 * 24 * 60 * 60;
const recentAuthenticationSeconds = 10 * 60;
const sessionTouchIntervalSeconds = 15 * 60;
const stripeEnvironment = { ...process.env };
const stripeSecretName = process.env.STRIPE_SECRET_NAME || "danzstak/stripe/secret-key";
const stripeWebhookSecretName = process.env.STRIPE_WEBHOOK_SECRET_NAME || "danzstak/stripe/webhook-secret";
const stripeSyncNetworkWebhookSecretName = process.env.STRIPE_SYNC_NETWORK_WEBHOOK_SECRET_NAME || "danzstak/stripe/sync-network-webhook-secret";
let stripeSecretsPromise = null;

const personalPhoneAdapter = createPersonalPhoneDynamoAdapter({
  db,
  tableName: phoneVerificationTable,
  commands: { GetItemCommand, TransactWriteItemsCommand, UpdateItemCommand }
});


function secretText(result, fields) {
  const raw = typeof result?.SecretString === "string" ? result.SecretString : result?.SecretBinary ? Buffer.from(result.SecretBinary).toString("utf8") : "";
  if (!raw) throw new Error("Stripe secret is empty");
  if (!raw.trimStart().startsWith("{")) return raw.trim();
  let parsed; try { parsed = JSON.parse(raw); } catch { throw new Error("Stripe secret JSON is invalid"); }
  const value = fields.map(field => parsed?.[field]).find(candidate => typeof candidate === "string" && candidate.trim());
  if (!value) throw new Error("Stripe secret field is missing");
  return value.trim();
}

function optionalSecretText(result, fields) {
  const raw = typeof result?.SecretString === "string" ? result.SecretString : result?.SecretBinary ? Buffer.from(result.SecretBinary).toString("utf8") : "";
  if (!raw.trimStart().startsWith("{")) return "";
  let parsed; try { parsed = JSON.parse(raw); } catch { return ""; }
  const value = fields.map(field => parsed?.[field]).find(candidate => typeof candidate === "string" && candidate.trim());
  return value ? value.trim() : "";
}

async function ensureStripeSecrets() {
  if (stripeEnvironment.STRIPE_SECRET_KEY && stripeEnvironment.STRIPE_TOUR_MANAGER_WEBHOOK_SECRET && stripeEnvironment.STRIPE_SYNC_NETWORK_WEBHOOK_SECRET && /^acct_[a-zA-Z0-9]+$/.test(stripeEnvironment.STRIPE_EXPECTED_ACCOUNT_ID || "")) return true;
  if (!stripeSecretsPromise) {
    stripeSecretsPromise = Promise.all([
      secretsManager.send(new GetSecretValueCommand({ SecretId: stripeSecretName })),
      secretsManager.send(new GetSecretValueCommand({ SecretId: stripeWebhookSecretName })),
      secretsManager.send(new GetSecretValueCommand({ SecretId: stripeSyncNetworkWebhookSecretName }))
    ]).then(([keyResult, webhookResult, syncNetworkWebhookResult]) => {
      const key = secretText(keyResult, ["STRIPE_SECRET_KEY", "secretKey", "key", "value"]);
      const webhook = secretText(webhookResult, ["STRIPE_TOUR_MANAGER_WEBHOOK_SECRET", "webhookSecret", "secret", "value"]);
      const syncNetworkWebhook = secretText(syncNetworkWebhookResult, ["STRIPE_SYNC_NETWORK_WEBHOOK_SECRET", "webhookSecret", "secret", "value"]);
      const accountId = String(stripeEnvironment.STRIPE_EXPECTED_ACCOUNT_ID || optionalSecretText(keyResult, ["STRIPE_EXPECTED_ACCOUNT_ID", "accountId", "account_id"])).trim();
      if (!/^(?:sk|rk)_(?:test|live)_/.test(key) || !webhook.startsWith("whsec_") || !syncNetworkWebhook.startsWith("whsec_") || !/^acct_[a-zA-Z0-9]+$/.test(accountId)) throw new Error("Stripe secret format is invalid");
      stripeEnvironment.STRIPE_SECRET_KEY = key;
      stripeEnvironment.STRIPE_TOUR_MANAGER_WEBHOOK_SECRET = webhook;
      stripeEnvironment.STRIPE_SYNC_NETWORK_WEBHOOK_SECRET = syncNetworkWebhook;
      stripeEnvironment.STRIPE_EXPECTED_ACCOUNT_ID = accountId;
      return true;
    }).catch(() => false);
  }
  const ready = await stripeSecretsPromise;
  if (!ready) stripeSecretsPromise = null;
  return ready;
}

async function phoneVerificationSecret() {
  if (!phoneVerificationSecretPromise) {
    phoneVerificationSecretPromise = secretsManager.send(new GetSecretValueCommand({ SecretId: phoneVerificationSecretName })).then(result => {
      const raw = typeof result?.SecretString === "string" ? result.SecretString : result?.SecretBinary ? Buffer.from(result.SecretBinary).toString("utf8") : "";
      if (!raw) throw new Error("Phone verification secret is empty");
      if (!raw.trimStart().startsWith("{")) return raw.trim();
      const parsed = JSON.parse(raw);
      const pepper = [parsed.pepper, parsed.secret, parsed.value].find(value => typeof value === "string" && value.length >= 32);
      if (!pepper) throw new Error("Phone verification pepper is missing");
      return pepper;
    }).catch(error => { phoneVerificationSecretPromise = null; throw error; });
  }
  return phoneVerificationSecretPromise;
}

const phoneLog = (event, fields) => console.warn(event, JSON.stringify(fields)); // fields are already masked
let twilioVerifyClient = null;
async function personalPhoneService() {
  const secret = await phoneVerificationSecret();
  if (otpProvider === "twilio") {
    await loadTwilioCredentials();
    if (twilioCredentials.ok && !twilioVerifyClient) twilioVerifyClient = createTwilioVerifyClient({ credentials: twilioCredentials, log: phoneLog });
    // Without credentials the service still loads (status, remove) but every send is refused.
    const verifier = twilioVerifyClient || { async start() { throw Object.assign(new Error("off"), { name: "TwilioVerifyError", statusCode: 503, code: "provider_unavailable", message: "SYNC verification texts aren't available yet. No text was sent." }); }, async check() { return { approved: false }; } };
    return createPersonalPhoneService({ adapter: personalPhoneAdapter, secret, enabled: twilioCredentials.ok, verifier, log: phoneLog });
  }
  return createPersonalPhoneService({
    adapter: personalPhoneAdapter,
    secret,
    enabled: phoneVerificationEnabled,
    sender: {
      async send({ number, code }) {
        const input = { NotifyConfigurationId: phoneNotifyConfigurationId, DestinationPhoneNumber: number, TemplateVariables: { code } };
        if (phoneNotifyTemplateId) input.TemplateId = phoneNotifyTemplateId;
        await sms.send(new SendNotifyTextMessageCommand(input));
      }
    }
  });
}

// AI EPK builder (task 08): Claude through the Anthropic API, key in Secrets Manager danzstak/ai/anthropic-key
// (JSON {"apiKey": ...}, read through the managed policy DanzStakAnthropicKeyRead). Brave Search from the existing
// optional secret danzstak/ai/brave-search-key (braveSearchKey below). Fail-closed: without the
// Anthropic key the builder says "AI builder coming soon" and nothing can be charged.
// Google Places key (owner 2026-12-01: "i will pay for google places"): from Secrets Manager danzstak/places/google-key
// (JSON {"apiKey": ...}, read through DanzStakGooglePlacesKeyRead), else the GOOGLE_PLACES_API_KEY setting. Read once per
// 10 minutes; without it Google is simply skipped (and members never see that it is).
const googlePlacesSecretName = process.env.GOOGLE_PLACES_SECRET_NAME || "danzstak/places/google-key";
let googlePlacesKeyCache = { value: "", at: 0 };
async function googlePlacesKey() {
  const fromSetting = String(globalThis.process?.env?.GOOGLE_PLACES_API_KEY || "").trim();
  if (fromSetting) return fromSetting;
  if (Date.now() - googlePlacesKeyCache.at < 10 * 60 * 1000) return googlePlacesKeyCache.value;
  let value = "";
  try { value = secretText(await secretsManager.send(new GetSecretValueCommand({ SecretId: googlePlacesSecretName })), ["apiKey", "GOOGLE_PLACES_API_KEY", "key", "value"]); }
  catch (error) { if (error.name !== "ResourceNotFoundException") console.warn("Google Places key unavailable", { reason: error.name || "error" }); }
  googlePlacesKeyCache = { value: String(value || "").trim(), at: Date.now() };
  return googlePlacesKeyCache.value;
}
const anthropicSecretName = process.env.ANTHROPIC_SECRET_NAME || "danzstak/ai/anthropic-key";
const braveSecretName = process.env.BRAVE_SEARCH_SECRET_NAME || "danzstak/ai/brave-search-key";
// Brave Search (the AI builders' web research, the promoter and venue search): the key is read from Secrets Manager
// danzstak/ai/brave-search-key (JSON {"apiKey": ...}, through DanzStakBraveKeyRead), the way the Places key is. A
// BRAVE_SEARCH_API_KEY setting, if one is set, wins. Read once per 10 minutes; without a key, web search is skipped.
let braveKeyCache = { value: "", at: 0 };
async function braveSearchKey() {
  const fromSetting = String(globalThis.process?.env?.BRAVE_SEARCH_API_KEY || "").trim();
  if (fromSetting) return fromSetting;
  if (Date.now() - braveKeyCache.at < 10 * 60 * 1000) return braveKeyCache.value;
  const value = await optionalAiSecret(braveSecretName, ["apiKey", "BRAVE_SEARCH_API_KEY", "key", "value"]);
  braveKeyCache = { value: String(value || "").trim(), at: Date.now() };
  return braveKeyCache.value;
}
// Discogs (the AI EPK's vinyl history): Discogs answers only with a key (checked 23 Dec 2026: every call without one is 401).
// Secrets Manager danzstak/discogs/token (JSON {"token": ...}, through DanzStakDiscogsKeyRead), kept 10 minutes.
let discogsKeyCache = { value: "", at: 0 };
async function discogsToken() {
  if (Date.now() - discogsKeyCache.at < 10 * 60 * 1000) return discogsKeyCache.value;
  const value = await optionalAiSecret("danzstak/discogs/token", ["token", "apiKey", "key", "value"]);
  discogsKeyCache = { value: String(value || "").trim(), at: Date.now() };
  return discogsKeyCache.value;
}
let aiEpkPromise = null, aiEpkLoadedAt = 0, aiProfile = null, aiShop = null, aiLlmClient = null, hometownLook = null, sigmundSearch = null, sigmund = null;
async function aiShopHandler() { await aiEpkHandler(); return aiShop; }
async function aiProfileHandler() { await aiEpkHandler(); return aiProfile; }
// Hometown looks made from the member's own town (owner 2026-12-01): the extract model, Amazon Location for the place.
const hometownLookHandler = () => hometownLook ||= createHometownLook({
  db, commands: { GetItemCommand, PutItemCommand, UpdateItemCommand }, authenticate: getAuthenticatedUser, corsHeaders, tableName: toursTable,
  llm: async () => { await aiEpkHandler(); return aiLlmClient; }, geocode: place => geocodeTourPlace(place)
});
// Ask Sigmund (spec 51 part 1). His instructions are DanzStak's own and never in this public repository: they are read
// from a private bucket (DanzStakSigmundPromptRead grants only sigmund/*), kept 10 minutes. Missing: his public fallback.
const sigmundPromptBucket = process.env.SIGMUND_PROMPT_BUCKET || "danzstak-sigmund-private";
const sigmundPromptKey = process.env.SIGMUND_PROMPT_KEY || "sigmund/prompt.md";
let sigmundPromptCache = { value: "", at: 0 };
async function sigmundPrompt() {
  if (Date.now() - sigmundPromptCache.at < 10 * 60 * 1000) return sigmundPromptCache.value;
  let value = "";
  try { value = await (await s3.send(new GetObjectCommand({ Bucket: sigmundPromptBucket, Key: sigmundPromptKey }))).Body.transformToString(); }
  catch (error) { console.warn("Sigmund prompt unavailable", { reason: error.name || "error" }); }
  sigmundPromptCache = { value: String(value || "").trim(), at: Date.now() };
  return sigmundPromptCache.value;
}
// The Stage's Open calls: the list Sigmund's night runs keep. No list yet is an empty one; a failed read is said, not hidden.
let openCallsCache = { value: null, at: 0 };
async function stageOpenCalls() {
  if (!openCallsCache.value || Date.now() - openCallsCache.at > 5 * 60 * 1000) {
    let text = "";
    try { text = await (await s3.send(new GetObjectCommand({ Bucket: sigmundPromptBucket, Key: CALLS_KEY }))).Body.transformToString(); }
    catch (error) { if (!["NoSuchKey", "AccessDenied"].includes(error.name)) { console.warn("Open calls unavailable", { reason: error.name || "error" }); throw error; } }
    openCallsCache = { value: text || "{}", at: Date.now() };
  }
  const found = callsForMembers(openCallsCache.value);
  // The gigs members posted themselves (posted-gigs.mjs) stand in the same list, by their last day.
  const posted = await postedGigs.calls().catch(error => { console.warn("Posted gigs unavailable", { reason: error?.name || "error" }); return []; });
  return { ...found, calls: [...posted, ...found.calls].sort((a, b) => (a.applyBy || "9").localeCompare(b.applyBy || "9")) };
}
const postedGigs = createPostedGigs({
  db, commands: { GetItemCommand, PutItemCommand, DeleteItemCommand, QueryCommand, UpdateItemCommand }, tableName: toursTable, noticesTable: engagementNotificationsTable,
  emailForUser: userId => accountForSub(userId), nameOf: userId => newsActName(userId), paused: async userId => Boolean(await accountRestriction(userId)), isOwner: userId => ops.isOwner(userId),
  blocked: async (from, to) => { const [a, b] = (await Promise.all([accountForSub(from), accountForSub(to)])).map(email => String(email || "").trim().toLowerCase()); return !a || !b || await isBlockedPair(a, b) || await isBlockedPair(b, a); },
  model: async request => { await aiEpkHandler(); if (!aiLlmClient) throw new Error("no model"); return aiLlmClient.complete({ purpose: "extract", ...request }); }, spend: result => sigmundHandler().spend(result), report: gig => reportGig(gig), newId: size => randomUUID().replace(/-/g, "").slice(0, size), log: (...line) => console.warn(...line)
});
// A reported gig joins the owner's reports queue, with its words, so it can be judged and taken down there.
async function reportGig({ reporterId, reportedUserId, gigId, reason, text }) {
  const reportId = randomUUID(), createdAt = new Date().toISOString();
  await db.send(new PutItemCommand({ TableName: toursTable, Item: { userId: { S: "ops-reports" }, tourId: { S: `${createdAt}#${reportId}` }, reportId: { S: reportId }, status: { S: "open" }, reason: { S: reason }, details: { S: "" }, createdAt: { S: createdAt }, targetType: { S: "gig" }, gigId: { S: gigId }, gigText: { S: text }, reportedUserId: { S: reportedUserId }, reporterId: { S: reporterId } } }));
  await ops.bump({ reports: 1 });
}
// Sigmund part 2: what he can find on DanzStak itself. Clubs, promoters, record shops, radio and news outlets from the
// directory (public business facts and status fields only; never the booking email or phone), Bazaar items, published
// EPKs. Each read is cached 10 minutes; Ask Sigmund and the connector share one read of the directory (finder.md Part 24).
let sigmundDataInstance = null, sigmundShopCache = { at: 0, value: [] };
const sigmundCached = async (cache, load) => {
  if (Date.now() - cache.at < 10 * 60 * 1000) return cache.value;
  cache.value = await load(); cache.at = Date.now();
  return cache.value;
};
const sigmundData = () => sigmundDataInstance ||= createSigmundData({
  loadClubs: () => directoryRows(),
  loadProducts: () => sigmundCached(sigmundShopCache, async () => (await queryAll({
    TableName: marketplaceTable, KeyConditionExpression: "pk = :pk AND begins_with(sk, :product)",
    ExpressionAttributeValues: { ":pk": { S: "BAZAAR" }, ":product": { S: "PRODUCT#" } }
  }, 20000)).map(bazaarProductView)),
  searchEpks: async query => (await epkSearchService()(query)).body?.results || [],
  log: (message, details) => console.warn(message, details)
});
// SIGMUND-DOCS part 1 (sigmund-docs.mjs): files a member attaches in Ask Sigmund, behind his `docs` connector (off until the
// owner's tap), kept in the member's own users/<prefix>/sigmund/ folder (SigmundDocsWrite in aws-deploy-auth-api.ps1).
let sigmundDocsInstance = null;
const sigmundDocs = () => sigmundDocsInstance ||= createSigmundDocs({
  db, commands: { GetItemCommand, UpdateItemCommand }, memoryTable: "DANZSTAK-Sigmund", tableName: toursTable,
  mediaPrefixOf: userId => mediaOwnerPrefixForUser(userId), allowed: async userId => isHouseAccount(userId),
  signPut: (key, contentType, seconds) => signedMediaPut(key, seconds),
  async headObject(key) {
    try { const head = await s3.send(new HeadObjectCommand({ Bucket: mediaBucket, Key: key })); return { bytes: Number(head.ContentLength || 0), contentType: head.ContentType || "" }; }
    catch (error) { if (error?.name === "NotFound" || error?.$metadata?.httpStatusCode === 404) return null; throw error; }
  },
  getObject: async key => (await s3.send(new GetObjectCommand({ Bucket: mediaBucket, Key: key }))).Body.transformToByteArray(),
  deletePrefix: prefix => eraseMediaPrefixes({ s3, bucket: mediaBucket, ListObjectVersionsCommand, DeleteObjectsCommand, prefixes: [prefix] }),
  randomId: () => randomUUID(),
  log: (message, details) => console.warn(message, details)
});
let sigmundPages = null;
// SIGMUND-NOW: "what's happening on DanzStak?" from its own records, and the owner's day for an owner only.
const sigmundNow = () => createSigmundNow({
  shows: async () => JSON.parse((await ticketing({ requestContext: { http: { method: "GET" } }, rawPath: "/marketplace/events/upcoming", headers: {} })).body || "{}").events || [],
  stories: () => signalService().latest(6),
  epks: async () => (await queryAll({ TableName: toursTable, KeyConditionExpression: "userId = :p", ExpressionAttributeValues: { ":p": { S: epkPublicPartition } }, ProjectionExpression: "tourId, #name, updatedAt", ExpressionAttributeNames: { "#name": "name" } }))
    .map(item => ({ id: item.tourId?.S || "", name: item.name?.S || "", updatedAt: item.updatedAt?.S || "" })).filter(item => validEpkId(item.id) && item.name && !/\(test\)/i.test(item.name)), // one marked (TEST) isn't news
  calls: stageOpenCalls,
  // Public posts only (publicPostPreview's rule), never one from a paused account.
  posts: async () => {
    const [items, paused] = await Promise.all([scanAll({ TableName: postsTable, FilterExpression: "audience = :public AND createdAt >= :since", ExpressionAttributeValues: { ":public": { S: "public" }, ":since": { S: new Date(Date.now() - 7 * 86400000).toISOString() } } }), opsMemberActions.pausedIds()]);
    const open = items.filter(item => publicPostPreview(item) && !item.sharedPostId?.S && !paused.has(item.userId?.S)), names = await loadFeedAuthorNames(open);
    return open.map(item => ({ id: item.postId.S, authorId: item.userId?.S || "", authorEmail: String(item.userEmail?.S || "").trim().toLowerCase(), author: names.get(String(item.userEmail?.S || "").trim().toLowerCase()) || "", text: publicPostPreview(item).text, at: item.createdAt?.S || "" }));
  },
  // A block either way hides the post, as in the feed; no known sender or viewer leaves it out.
  hidden: async (viewer, post) => { const email = await accountForSub(viewer.userId); return !email || !post.authorEmail || await isBlockedPair(email.trim().toLowerCase(), post.authorEmail); },
  isOwner: userId => ops.isOwner(userId),
  summary: () => ops.summary(),
  // Every paid checkout, the products' and the shop's. Test payments are left out.
  sales: async since => {
    const from = new Date(since).toISOString(), live = item => item.environment?.S !== "sandbox" && item.environment?.S !== "test";
    const [products, orders] = await Promise.all([
      scanAll({ TableName: toursTable, FilterExpression: "#status = :paid AND paidAt >= :from", ExpressionAttributeNames: { "#status": "status" }, ExpressionAttributeValues: { ":paid": { S: "paid" }, ":from": { S: from } }, ProjectionExpression: "paidAt, amountPaidCents, amountCents, environment" }),
      scanAll({ TableName: marketplaceTable, FilterExpression: "begins_with(pk, :order) AND paidAt >= :from", ExpressionAttributeValues: { ":order": { S: "ORDER#" }, ":from": { S: from } } })
    ]);
    return [...products, ...orders].filter(live).map(item => ({ at: item.paidAt.S, cents: Number(item.amountPaidCents?.N ?? item.amountTotal?.N ?? item.amountCents?.N ?? 0) || 0 }));
  },
  surroundings: () => surroundings().read(),
  tickets: () => scanAll({ TableName: supportTicketsTable, FilterExpression: "#status = :new", ExpressionAttributeNames: { "#status": "status" }, ExpressionAttributeValues: { ":new": { S: "new" } }, ProjectionExpression: "ticketId" }),
  reports: () => opsReports.listReports(),
  safety: () => safetyDesk.list([]),
  connector: async () => (await queryAll({ TableName: toursTable, KeyConditionExpression: "userId = :p AND begins_with(tourId, :count)", ExpressionAttributeValues: { ":p": { S: "sigmund-mcp" }, ":count": { S: "COUNT#" } } }))
    .map(item => ({ day: item.tourId.S.slice(6), uses: Object.fromEntries(Object.entries(item).filter(([name, value]) => /^(?!outcome)[a-z_]+__[a-z]+$/.test(name) && value.N).map(([name, value]) => [name, Number(value.N)])) })),
  log: (message, details) => console.warn(message, details)
});
// A request this server makes itself for the band whose laptop just showed its key (sigmund-bench.mjs). A mark no request from outside can carry: it isn't text.
const LAPTOP = Symbol("laptop"), asLaptop = userId => ({ [LAPTOP]: userId, headers: { origin: "https://danzstak.com" }, rawPath: "/sigmund/chat", requestContext: { http: { method: "POST" } } });
const bandOrMember = async event => event[LAPTOP] || getAuthenticatedUser(event);
// What DanzStak knows about the band, for its own chat with Sigmund (sigmund-band.mjs). Read only, by the member's own keys.
const showsOf = async userId => { const { Item } = await db.send(new GetItemCommand({ TableName: toursTable, Key: { userId: { S: userId }, tourId: { S: bookingWorkspaceId } } })); const saved = JSON.parse(Item?.plan?.S || "{}"); return [...storedOwnShows(saved.ownShows), ...(Array.isArray(saved.venues) ? saved.venues : []).filter(venue => venue?.booking?.status === "Confirmed" && venue.booking.showDate).map(venue => ({ state: "Confirmed", date: String(venue.booking.showDate), venue: venue.name, town: venue.city || "" }))]; };
async function royaltySheetOf(userId) { const { Item } = await db.send(new GetItemCommand({ TableName: toursTable, Key: { userId: { S: userId }, tourId: { S: ROYALTY_KEY } } })); return Item?.plan?.S ? JSON.parse(Item.plan.S) : null; }
const sigmundBand = createBand({ load: {
  kit: async (userId, id) => { const epkId = epkIdOf(id); if (!epkId) return null; const kit = epkKitOf((await db.send(new GetItemCommand({ TableName: toursTable, Key: { userId: { S: userId }, tourId: { S: epkRecordId(epkId) } } }))).Item); return kit ? { kit, seen: epkForViewer(kit, true) } : null; },
  shop: async userId => {
    const rows = await queryAll({ TableName: marketplaceTable, KeyConditionExpression: "pk = :pk", ExpressionAttributeValues: { ":pk": { S: `SHOP#${userId}` } } }, 500), meta = rows.find(row => row.sk?.S === "META");
    return { shop: meta ? { name: meta.name?.S || "", status: meta.status?.S || "" } : null, goods: rows.filter(row => row.sk?.S?.startsWith("PRODUCT#")).map(bazaarProductView) };
  },
  shows: userId => showsOf(userId),
  calls: userId => savedGigs.list(userId), desk: (userId, today) => sigmundDesk(userId, today), numbers: userId => myNumbers.forSigmund(userId),
  royalties: userId => royaltySheetOf(userId)
} });
const sigmundHandler = () => sigmund ||= createSigmund({
  aiLog, db, commands: { GetItemCommand, UpdateItemCommand }, authenticate: bandOrMember, corsHeaders, tableName: toursTable,
  enabled: String(process.env.SIGMUND_ENABLED || "true").trim().toLowerCase() !== "false",
  llm: async () => { await aiEpkHandler(); return aiLlmClient; },
  answerLlm: async () => { await aiEpkHandler(); return aiLlmClient && answerBrain({ before: aiLlmClient, next: aiLlmFor?.(ANSWER_MODEL), log: (message, details) => console.warn(message, details) }); },
  postLlm: async () => { const next = await testBrain(POST_MODEL).catch(() => null); return aiLlmClient && answerBrain({ before: aiLlmClient, next, log: (message, details) => console.warn(message, details) }); }, // posts and stories, while his course on imagination is on
  search: async () => { await aiEpkHandler(); return sigmundSearch; }, catalogue: safeFetchJson({ hosts: ["api.deezer.com", "itunes.apple.com"], timeoutMs: 4000 }),
  // Like llm and search: a function that gives the reader. Given the reader itself, Sigmund called it with no address and never opened a page (8 to 23 Dec 2026).
  readPage: () => sigmundPages ||= withDanzstakEpks(safeFetchPage({ timeoutMs: 4000, maxBytes: 300000 }), publishedKit),
  memory: createSigmundMemory({ db, commands: { GetItemCommand, PutItemCommand, DeleteItemCommand }, tableName: toursTable }),
  uses: async member => (await Promise.all([sigmundConnects.mine(member).then(connectsNote), sigmundVinyl.names(member).then(vinylNote)].map(one => one.catch(() => "")))).filter(Boolean).join("\n"),
  findOnDanzStak: (...args) => sigmundData()(...args),
  countOnDanzStak: ask => sigmundData().count(ask),
  siteNow: sigmundNow(),
  // The band's own songs, looked at before any search (sigmund-tracks.mjs): their five newest press kits, their release sheets and what they keep to vinyl.
  ownMusic: async member => {
    const kits = (await Promise.all((await epkSummaries(member)).slice(0, 5).map(({ epkId }) => db.send(new GetItemCommand({ TableName: toursTable, Key: { userId: { S: member }, tourId: { S: epkRecordId(epkId) } } })).then(({ Item }) => epkKitOf(Item)).catch(() => null)))).filter(Boolean), [vinyl, sheets] = await Promise.all([sigmundVinyl.names(member).catch(() => []), sigmundRelease.sheets(member).catch(() => [])]);
    return { act: kits.find(kit => kit.artistName)?.artistName || "", links: kits.flatMap(kit => [...(kit.musicLinks || []), ...(kit.videoLinks || [])]).filter(one => one?.url && one.label), text: kits.flatMap(kit => [...(kit.releases || []).map(one => typeof one === "string" ? one : [one?.title, one?.label, one?.year].filter(Boolean).join(", ")), kit.bio]).filter(Boolean).join("\n"), sheets, vinyl };
  },
  releaseForm: async (member, site) => site === "tunecore" && isHouseAccount(member) ? sigmundRelease.form(member, site) : undefined, // the owner's own acts first (30 Dec 2026)
  boxesFor: async member => isHouseAccount(member), // the owner's own two accounts only (1 Jan 2027: "Fill it in, only for me"); never another member's
  notOurs: userId => notOurs.list(userId).catch(() => []),
  ownNumbers: userId => myNumbers.forSigmund(userId),
  ownLaptop: userId => sigmundMachine.forSigmund(userId),
  ownPosts: async userId => { const [there, here] = await Promise.all([facebook.story(userId), sigmundHome.story(userId).catch(() => [])]); return { ...there, posts: [...here, ...there.posts].slice(0, 20) }; }, ownAct: userId => sigmundMachine.act(userId), ownBand: sigmundBand, pictureOf: async (userId, key, language) => (await sigmundDocs().load(userId, [key], language)).files?.[0] || null,
  ownDesk: sigmundDesk,
  loadPrompt: sigmundPrompt,
  openCalls: stageOpenCalls, gigs: postedGigs,
  // A message to one person from Ask Sigmund: the same doors as the Sigmund Server page, with this call's own sign-in. Stopped there is stopped here.
  sends: {
    open: async (userId, event) => { if (!isHouseAccount(userId) || !(typeof event.door === "function" || event.cookies?.length || event.headers?.cookie || event.headers?.authorization || event.headers?.Authorization)) return ""; const [stopped, level] = await Promise.all([sigmundMachine.stopped(userId), lockdown.lockdownLevel()]); return level >= 2 ? "" : stopped ? "stopped" : "open"; },
    tell: (userId, event, turn, given) => sigmundBench.tell(userId, doorOf(event), turn, given), send: (userId, event, one) => sigmundTells.send(userId, doorOf(event), one)
  },
  onPlan: async userId => isHouseAccount(userId), serverOpen: userId => isHouseAccount(userId), roomy: userId => isHouseAccount(userId),
  imagines: async () => (await machineStore.list("sigmund-global", IMAGINES_KEY)).some(row => row.key === IMAGINES_KEY && row.on === true), // his course on imagination: a row, on after the owner has seen it
  lockdownLevel: () => lockdown.lockdownLevel(),
  signupOpen: async () => (await signupCap.status()).open === true,
  accountCreatedAt: async userId => { const made = (await opsUserBy(`sub = "${userId}"`))?.UserCreateDate; return made ? new Date(made).toISOString() : ""; },
  // Open the box: what this member has, for the one next job (sigmund-first-job.mjs).
  firstJob: {
    house: userId => isHouseAccount(userId),
    kits: async userId => (await connectorEpks(userId, true)).map(({ id, artistName, published, missing, updatedAt }) => ({ id, name: artistName, published, missing, updatedAt })),
    build: async userId => {
      const read = async slot => (await db.send(new GetItemCommand({ TableName: toursTable, Key: { userId: { S: userId }, tourId: { S: slot } }, ConsistentRead: true }))).Item;
      const [credits, active] = await Promise.all([read(AI_EPK_KEYS.credits), read(AI_EPK_KEYS.active)]), jobId = active?.jobId?.S || "";
      let status = ""; if (jobId) { try { status = JSON.parse((await read(AI_EPK_KEYS.job(jobId)))?.data?.S || "{}").status || ""; } catch { status = ""; } }
      return { credits: Number(credits?.builds?.N || 0), status };
    }
  },
  booking: { plan: sigmundRun, towns: ask => sigmundData().towns(ask), mails: clubsWithMail, open: pickedClubs },
  docs: sigmundDocs(),
  // "Roast this EPK": the member's own EPKs by the ids My EPKs uses, read as a visitor would see them.
  epks: {
    list: async userId => (await epkSummaries(userId)).map(({ epkId, label, artistName, publicId, published, updatedAt }) => ({ id: epkId, label, artistName, link: publicId, published, updatedAt })),
    words: async (userId, id) => {
      const epkId = id ? epkIdOf(id) : ""; if (!epkId) return null;
      const { Item } = await db.send(new GetItemCommand({ TableName: toursTable, Key: { userId: { S: userId }, tourId: { S: epkRecordId(epkId) } }, ConsistentRead: true })), kit = epkKitOf(Item);
      return kit ? { name: String(Item.label?.S || kit.artistName || "").slice(0, 80), text: epkWords(epkForViewer(kit, true)) } : null;
    },
    // Sigmund's fixes come with the paid AI EPK and use 1 of its redesigns (owner 2026-12-23), the same 3 every 24 hours as the builder's.
    redesigns: {
      status: async userId => {
        const [{ Item }, uses] = await Promise.all([db.send(new GetItemCommand({ TableName: toursTable, Key: { userId: { S: userId }, tourId: { S: AI_EPK_KEYS.credits } }, ConsistentRead: true })), aiLimit().status(userId, "epk-redesign")]);
        return { owned: ownsAiEpk(Item), usesLeft: uses.usesLeft, nextAt: uses.nextAt ? new Date(uses.nextAt).toISOString() : "", totalCents: AI_EPK_TOTAL_CENTS };
      },
      take: userId => aiLimit().take(userId, "epk-redesign"),
      giveBack: (userId, usedAt) => aiLimit().giveBack(userId, "epk-redesign", usedAt),
      count: userId => db.send(new UpdateItemCommand({ TableName: toursTable, Key: { userId: { S: userId }, tourId: { S: AI_EPK_KEYS.credits } }, UpdateExpression: "ADD usedRedesigns :one SET updatedAt = :at", ExpressionAttributeValues: { ":one": { N: "1" }, ":at": { S: new Date().toISOString() } } }))
    }
  },
  // "Fix my profile" (owner 2026-12-23: "Same with profiles"): with the paid AI profile, 1 of its 3 drafts every 24 hours.
  profiles: {
    status: async userId => {
      const [{ Item }, uses] = await Promise.all([db.send(new GetItemCommand({ TableName: toursTable, Key: { userId: { S: userId }, tourId: { S: AI_PROFILE_KEYS.credits } }, ConsistentRead: true })), aiLimit().status(userId, "profile-draft")]);
      return { owned: ownsAiProfile(Item), usesLeft: uses.usesLeft, nextAt: uses.nextAt ? new Date(uses.nextAt).toISOString() : "", totalCents: AI_EPK_TOTAL_CENTS };
    },
    take: userId => aiLimit().take(userId, "profile-draft"),
    giveBack: (userId, usedAt) => aiLimit().giveBack(userId, "profile-draft", usedAt),
    count: userId => db.send(new UpdateItemCommand({ TableName: toursTable, Key: { userId: { S: userId }, tourId: { S: AI_PROFILE_KEYS.credits } }, UpdateExpression: "ADD drafts :one SET lastDraftAt = :at", ExpressionAttributeValues: { ":one": { N: "1" }, ":at": { S: new Date().toISOString() } } }))
  },
  log: (message, details) => console.log(message, details)
});
// The owner's "Run the test" (sigmund-eval.mjs, finder.md Part 24): the 55 listing questions answered as a signed-in
// member would be, saved in the private bucket under sigmund-eval/ (DanzStakSigmundPromptRead's SigmundEval statement).
let sigmundEvalInstance = null;
const sigmundEval = () => sigmundEvalInstance ||= createSigmundEval({
  authenticate: event => getAuthenticatedSession(event, { touch: false }), isOwner: userId => ops.isOwner(userId), corsHeaders, allowedOrigins,
  answer: request => sigmundHandler().answer(request),
  putObject: (key, body) => s3.send(new PutObjectCommand({ Bucket: sigmundPromptBucket, Key: key, Body: body, ContentType: "application/json" })),
  getObject: async key => (await s3.send(new GetObjectCommand({ Bucket: sigmundPromptBucket, Key: key }))).Body.transformToString(),
  log: (message, details) => console.log(message, details)
});
// His nightly self-test: one question per event from its own timer (rule DANZSTAK-Sigmund-SelfTest, made only on the owner's yes).
// A job of Sigmund's that waits while the owner's lockdown switch closes it (sigmund-lockdown.mjs).
const whenOpen = (closedAt, run) => (...given) => unlessLocked(() => lockdown.lockdownLevel(), closedAt, () => run(...given));
let selfTestInstance = null;
const selfTest = () => selfTestInstance ||= whenOpen(WORK_CLOSED, createSelfTest({
  answer: request => sigmundHandler().answer(request), complete: request => sigmundHandler().complete(request), costCents: result => sigmundHandler().costOf(result),
  putObject: (key, body) => s3.send(new PutObjectCommand({ Bucket: sigmundPromptBucket, Key: key, Body: body, ContentType: "application/json" })),
  getObject: async key => (await s3.send(new GetObjectCommand({ Bucket: sigmundPromptBucket, Key: key }))).Body.transformToString(),
  log: (message, details) => console.log(message, details)
}));
// His exam on another model (sigmund-model-test.mjs): only by a direct call to this function, never from the site.
const testBrain = async setup => { await aiEpkHandler(); return aiLlmFor?.(setup) || null; }; // another writing model: the two tests, and his posts (POST_MODEL)
const examObjects = { putObject: (key, body) => s3.send(new PutObjectCommand({ Bucket: sigmundPromptBucket, Key: key, Body: body, ContentType: "application/json" })), getObject: async key => (await s3.send(new GetObjectCommand({ Bucket: sigmundPromptBucket, Key: key }))).Body.transformToString() };
const examTest = whenOpen(WORK_CLOSED, createModelTest({
  answer: request => sigmundHandler().answer(request), brainFor: testBrain, costCents: result => sigmundHandler().costOf(result),
  ...examObjects, log: (message, details) => console.log(message, details)
}));
const turnTest = whenOpen(WORK_CLOSED, createTurnTest({ turn: (ask, charge) => sigmundHandler().turn(ask, charge), answer: request => sigmundHandler().answer(request), post: (ask, charge) => sigmundHandler().post(ask, charge), story: (ask, charge) => sigmundHandler().story(ask, charge), tell: (ask, charge) => sigmundHandler().tell(ask, charge), hear: (ask, charge) => sigmundHandler().hear(ask, charge), club: (ask, charge) => sigmundHandler().club(ask, charge), boxes: (ask, charge) => sigmundHandler().boxes(ask, charge), brainFor: testBrain, ...examObjects })); // his teacher's lines for the one door
const modelTest = () => event => (event.turns || event.talks || event.imagines || event.tells || event.clubs || event.boxes ? turnTest : examTest)(event);
// Sigmund, the connector (sigmund-mcp.mjs, SIGMUND-MCP part 1): the tools that need no sign-in. The directory is read
// once and kept 10 minutes; only the fields a public card uses are read (never email, phone or contact fields).
let sigmundMcpInstance = null, mcpDirectoryCache = { at: 0, value: [] };
const sv = value => value?.S ?? (value?.SS ? value.SS : value?.L ? value.L.map(item => item.S).filter(Boolean) : value?.N !== undefined ? Number(value.N) : "");
// Every row, whatever the directory grows to: a cap of 20,000 hid 6,058 places on 25 Dec 2026, so the cap is far above the
// directory, and scanAll says so in the log if a read ever reaches it.
const directoryRows = () => sigmundCached(mcpDirectoryCache, async () => (await scanSegments({
  TableName: venueDirectoryTable,
  ProjectionExpression: "venueKey, #kind, #name, locality, address, website, categories, genres, regions, languages, country, tier, #status, outletStatus, outletKind, rejectedWhy, contactVerdict, checkedAt, lastSeenAt, bookings, replies, payToPlayTickets, payToPlayFee",
  ExpressionAttributeNames: { "#kind": "kind", "#name": "name", "#status": "status" }
}, DIRECTORY_MAX)).map(item => Object.fromEntries(Object.entries(item).map(([field, value]) => [field, sv(value)]))));
// Sigmund's open page (sigmund-guest.mjs): a few questions or a press kit roast for anyone, before joining.
let sigmundGuestInstance = null;
const sigmundGuest = () => sigmundGuestInstance ||= createSigmundGuest({
  db, commands: { UpdateItemCommand }, tableName: toursTable, corsHeaders,
  answer: request => sigmundHandler().answer(request), draft: request => sigmundHandler().draft(request),
  salt: process.env.AWS_LAMBDA_FUNCTION_NAME || "danzstak", log: (message, details) => console.log(message, details)
});
const sigmundMcp = () => sigmundMcpInstance ||= createSigmundMcp({
  db, commands: { UpdateItemCommand }, tableName: toursTable,
  loadDirectory: () => directoryRows(),
  ask: question => sigmundHandler().answer(question),
  write: request => sigmundHandler().draft(request),
  // Sign-in, part B: the signed-in tools, only while SIGMUND_SIGNIN=on and only with the sign-in's own access token.
  member: {
    enabled: () => process.env.SIGMUND_SIGNIN === "on",
    bearer: event => sigmundOauth.checkBearer(event),
    epks: userId => connectorEpks(userId),
    pitches: userId => connectorPitches(userId)
  },
  salt: process.env.AWS_LAMBDA_FUNCTION_NAME || "danzstak",
  log: (message, details) => console.log(message, details)
});
// my_epk (part B): each of the member's EPKs as My EPKs shows it, with what epkGate says is still missing. The public
// link only for a published EPK that isn't held for review; never the kit's booking email or phone themselves.
async function connectorEpks(userId, withId = false) {
  const [main, others] = await Promise.all([
    db.send(new GetItemCommand({ TableName: toursTable, Key: { userId: { S: userId }, tourId: { S: EPK_WORKSPACE_KEY } }, ConsistentRead: true })).then(result => result.Item || null),
    queryAll({ TableName: toursTable, KeyConditionExpression: "userId = :user AND begins_with(tourId, :prefix)", ExpressionAttributeValues: { ":user": { S: userId }, ":prefix": { S: epkRecordPrefix } }, ConsistentRead: true }, 50)
  ]);
  const rows = [...(main ? [["main", main]] : []), ...others.map(item => [item.tourId.S.slice(epkRecordPrefix.length), item]).filter(([id]) => epkIdPattern.test(id))];
  const keyOf = new Map(EPK_REQUIREMENTS.map(([key, label]) => [label, key]));
  return rows.map(([id, item]) => {
    const gate = epkGate(item), publicId = validEpkId(item.publicId?.S) ? item.publicId.S : "";
    const shown = gate.published && publicId && item.impersonationHold?.BOOL !== true;
    return { ...(withId ? { id } : {}), label: item.label?.S || "", artistName: item.artistName?.S || epkKitOf(item)?.artistName || "", published: gate.published, link: shown ? epkShareLink(publicId) : "", missing: gate.missing.map(label => keyOf.get(label)).filter(Boolean), updatedAt: item.updatedAt?.S || "" };
  });
}
// my_pitches (part B): the member's first pitches (not follow-ups) that went out, newest first, with whether the EPK
// link was opened, a reply came, and the place's stage on The Stage. Only the place's name and dates leave here: never
// the recipient address, the subject or the message.
async function connectorPitches(userId) {
  const sent = new Set(["provider_accepted", "sent", "delivered", "bounced", "complained", "replied", "opted_out"]);
  const [sends, workspace, opened] = await Promise.all([
    queryAll({ TableName: toursTable, KeyConditionExpression: "userId = :user AND begins_with(tourId, :prefix)", ExpressionAttributeValues: { ":user": { S: userId }, ":prefix": { S: "TOUR_MANAGER#EMAIL_SEND#" } }, ProjectionExpression: "tourId, venueKey, venueName, #status, sentAt, providerAcceptedAt, createdAt, followUpTo, repliedAt", ExpressionAttributeNames: { "#status": "status" }, ConsistentRead: true }, 500),
    db.send(new GetItemCommand({ TableName: toursTable, Key: { userId: { S: userId }, tourId: { S: bookingWorkspaceId } }, ProjectionExpression: "#plan", ExpressionAttributeNames: { "#plan": "plan" }, ConsistentRead: true })).then(result => result.Item || null),
    openedOutreachIds(userId)
  ]);
  let venues = [];
  try { venues = JSON.parse(workspace?.plan?.S || "{}").venues || []; } catch { venues = []; }
  const stages = new Map((Array.isArray(venues) ? venues : []).map(venue => [String(venue?.venueKey || ""), stageOf(venue?.booking?.status)]));
  return sends.filter(item => !item.followUpTo?.S && sent.has(item.status?.S || "")).map(item => ({
    venueName: item.venueName?.S || "", sentAt: item.sentAt?.S || item.providerAcceptedAt?.S || item.createdAt?.S || "", status: item.status?.S || "",
    replied: Boolean(item.repliedAt?.S), opened: Boolean(opened?.has(item.tourId.S.slice("TOUR_MANAGER#EMAIL_SEND#".length))), stage: stages.get(item.venueKey?.S || "") || ""
  })).sort((a, b) => b.sentAt.localeCompare(a.sentAt));
}
// Sigmund sign-in (spec 64 section 5, part A): off until SIGMUND_SIGNIN=on (owner's yes after the 24 Dec submissions).
const sigmundOauth = createSigmundOauth({
  db, commands: { GetItemCommand, PutItemCommand, DeleteItemCommand, UpdateItemCommand, QueryCommand },
  sessionsTable: tableName, grantsTable: toursTable,
  sessionOf: async event => (session => session ? { userId: session.userId, authenticatedAt: Number(session.authenticatedAt) || 0 } : null)(await getAuthenticatedSession(event, { touch: false })),
  // A paused account, or one waiting to be deleted, can't connect apps or use them.
  blocked: async userId => Boolean(await accountRestriction(userId)) || Boolean((await accountDeletion.status(userId))?.pending),
  cors: origin => corsHeaders(origin), siteUrl,
  enabled: () => process.env.SIGMUND_SIGNIN === "on",
  salt: process.env.AWS_LAMBDA_FUNCTION_NAME || "danzstak",
  log: (message, details) => console.log(message, details)
});
async function optionalAiSecret(name, fields) {
  try { return secretText(await secretsManager.send(new GetSecretValueCommand({ SecretId: name })), fields); }
  catch (error) { console.warn("AI secret unavailable", { name, reason: error.name || "error" }); return ""; }
}
// D0-4: the model provider per purpose. Extraction on Amazon Bedrock (Haiku 4.5, DanzStakBedrockInvoke), writing on the
// Anthropic API (key above) until AWS opens Sonnet on Bedrock for this account. AI_EXTRACT_PROVIDER / AI_WRITE_PROVIDER
// = bedrock | anthropic switch either one with no code change. The Bedrock client comes from the AWS SDK that ships in
// the Lambda runtime (createRequire, no new package). If it can't load, extraction falls back to the Anthropic API.
let bedrockRuntime;
function bedrockAdapter(spare = null) {
  if (bedrockRuntime === undefined) {
    try {
      const { BedrockRuntimeClient, ConverseCommand } = createRequire(import.meta.url)("@aws-sdk/client-bedrock-runtime");
      bedrockRuntime = { client: new BedrockRuntimeClient({ region: process.env.AI_BEDROCK_REGION || process.env.AWS_REGION || "us-west-1", maxAttempts: 1 }), Command: ConverseCommand };
    } catch (error) { console.warn("Bedrock runtime unavailable", { reason: error.code || error.name || "error" }); bedrockRuntime = null; }
  }
  if (!bedrockRuntime) return null;
  return bedrockLlm({ ...bedrockRuntime, spare, extractModel: process.env.AI_BEDROCK_EXTRACT_MODEL || BEDROCK_MODELS.haiku, writeModel: process.env.AI_BEDROCK_WRITE_MODEL || BEDROCK_MODELS.sonnet });
}
// Task 21: live translated captions in SYNC calls (call-translate.mjs). Amazon Translate comes from the AWS SDK that
// ships in the Lambda runtime (createRequire, no new package); without it every /call-translate route says unavailable.
let translateRuntime, callTranslateInstance = null;
function translateText({ text, from, to }) {
  if (translateRuntime === undefined) {
    try {
      const { TranslateClient, TranslateTextCommand } = createRequire(import.meta.url)("@aws-sdk/client-translate");
      translateRuntime = { client: new TranslateClient({ region: process.env.AWS_REGION || "us-west-1", maxAttempts: 2 }), Command: TranslateTextCommand };
    } catch (error) { console.warn("Translate unavailable", { reason: error.code || error.name || "error" }); translateRuntime = null; }
  }
  if (!translateRuntime) throw Object.assign(new Error("Translate unavailable"), { name: "TranslateUnavailable" });
  return translateRuntime.client.send(new translateRuntime.Command({ Text: text, SourceLanguageCode: from, TargetLanguageCode: to })).then(result => result.TranslatedText || "");
}
const callTranslateService = () => callTranslateInstance ||= createCallTranslate({
  db, commands: { UpdateItemCommand, GetItemCommand }, tableName: toursTable, authenticate: getAuthenticatedUser,
  corsHeaders, originAllowed: origin => allowedOrigins.has(origin), translate: translateText
});
let aiLlmFor = null; // another writing model: his answers (sigmund-answer-model.mjs) and the model test (sigmund-model-test.mjs)
function aiProviders(anthropicKey, { writeModel, writeEffort, timeoutMs } = {}) {
  const anthropic = anthropicLlm({ apiKey: anthropicKey, extractModel: process.env.AI_EPK_EXTRACT_MODEL || "claude-haiku-4-5", writeModel: writeModel || process.env.AI_EPK_WRITE_MODEL || "claude-sonnet-5-5", ...(writeEffort ? { writeEffort } : {}), ...(timeoutMs ? { timeoutMs } : {}) });
  const pick = (setting, fallback) => (String(process.env[setting] || fallback).trim().toLowerCase() === "bedrock" ? bedrockAdapter(anthropic) : anthropic);
  const extract = pick("AI_EXTRACT_PROVIDER", "bedrock") || anthropic, write = writeModel ? anthropic : pick("AI_WRITE_PROVIDER", "anthropic");
  return routedLlm({ extract, write });
}
function aiEpkHandler() {
  if (aiEpkPromise && Date.now() - aiEpkLoadedAt < 10 * 60 * 1000) return aiEpkPromise;
  aiEpkLoadedAt = Date.now();
  aiEpkPromise = (async () => {
    const [anthropicKey, braveKey] = await Promise.all([
      optionalAiSecret(anthropicSecretName, ["apiKey", "ANTHROPIC_API_KEY", "key", "value"]),
      braveSearchKey()
    ]);
    const llm = aiProviders(anthropicKey);
    aiLlmClient = llm; aiLlmFor = setup => aiProviders(anthropicKey, setup);
    sigmundSearch = braveSearch({ apiKey: braveKey });
    // Write it with AI (task 19) shares the provider and the key.
    aiShop = createAiShop({ aiLog, db, commands: { GetItemCommand, UpdateItemCommand }, authenticate: getAuthenticatedUser, corsHeaders, tableName: toursTable, llm, fetchImage: safeFetchImage() });
    aiProfile = createAiProfile({ aiLog, db, commands: { GetItemCommand, UpdateItemCommand }, authenticate: getAuthenticatedUser, corsHeaders, tableName: toursTable, llm, fetchPage: safeFetchPage({ timeoutMs: 4000, maxBytes: 300000 }) });
    return createAiEpk({
      db, aiLog,
      commands: { GetItemCommand, PutItemCommand, UpdateItemCommand, TransactWriteItemsCommand },
      authenticate: getAuthenticatedUser,
      corsHeaders,
      tableName: toursTable,
      llm,
      search: braveSearch({ apiKey: braveKey }),
      fetchPage: safeFetchPage(),
      fetchPicture: safeFetchPicture(),
      fetchMixcloud: safeFetchMixcloud(),
      findStreaming: (() => { const fetchJson = safeFetchJson(), fetchPage = safeFetchPage(); return options => findReleases({ fetchJson, fetchPage }, options); })(),
      discogs: (() => { const fetchJson = safeFetchDiscogs({ token: discogsToken, log: (message, details) => console.warn(message, details) }); return options => researchDiscogs(fetchJson, options); })()
    });
  })();
  return aiEpkPromise;
}

// $5 of DanzStak credit from a card (card-credit.mjs; owner 2026-12-10).
const cardCredit = createCardCredit({ db, commands: { GetItemCommand, QueryCommand, TransactWriteItemsCommand, UpdateItemCommand }, tableName: toursTable, contactPartition: MAIL_CONTACT_PARTITION, hash: value => sha256(value) });

// GET /card-credit: what this member can spend. POST /card-credit/claim { token }: the card's button.
async function cardCreditRoute(event, method, path) {
  const origin = event.headers?.origin || event.headers?.Origin || "";
  const headers = corsHeaders(origin);
  const reply = (statusCode, body) => ({ statusCode, headers, body: JSON.stringify(body) });
  if (!allowedOrigins.has(origin)) return reply(403, { error: "Forbidden." });
  const userId = await getAuthenticatedUser(event);
  if (!userId) return reply(401, { error: "Sign in to claim your credit." });
  try {
    if (method === "GET" && path === "/card-credit") return reply(200, await cardCredit.balance(userId));
    if (method === "POST" && path === "/card-credit/claim") {
      let body = {};
      try { body = JSON.parse(event.isBase64Encoded ? Buffer.from(event.body || "", "base64").toString("utf8") : event.body || "{}") || {}; } catch { return reply(400, { error: "Bad request." }); }
      const result = await cardCredit.claim(userId, String(body.token || "").toLowerCase());
      const errors = { unknown: [404, "This link doesn't hold a credit. Check you opened the button from your card."], used: [409, "This card's credit was already claimed."], already: [409, "Your account already has its card credit."], ended: [410, "This credit ended on 31 January 2027."] };
      if (result.error) return reply(errors[result.error][0], { error: errors[result.error][1], reason: result.error });
      return reply(200, { ...result, balance: await cardCredit.balance(userId) });
    }
    return reply(405, { error: "Method not allowed." });
  } catch (error) { console.error("Card credit unavailable", error?.name || "Error"); return reply(503, { error: "That didn't work just now. Try again in a minute." }); }
}

// What the AI wrote for a band, and what went out (ai-log.mjs). Its rows go through the same store as Sigmund's other rows, which is made further down.
const aiLog = createAiLog({ store: { put: (...row) => machineStore.put(...row), list: (...row) => machineStore.list(...row) }, log: (message, details) => console.warn(message, details) });
const clubAnswer = createReplyReader({
  db, aiLog, commands: { GetItemCommand, QueryCommand, UpdateItemCommand }, tableName: toursTable, authenticate: getAuthenticatedUser, headersFor: event => corsHeaders(event.headers?.origin || event.headers?.Origin),
  ask: async request => await lockdown.lockdownLevel() >= WORK_CLOSED ? undefined : sigmundHandler().club(request), log: (message, details) => console.log(message, details)
});
const tourManagerBilling = createTourManagerBilling({
  db, aiLog,
  cardCredit,
  commands: { GetItemCommand, PutItemCommand, QueryCommand, TransactWriteItemsCommand, UpdateItemCommand },
  authenticate: getAuthenticatedUser,
  corsHeaders,
  tableName: toursTable,
  env: stripeEnvironment,
  validateOutreachEpkLink: validateBookingOutreachEpkLink,
  // Task 20: booking emails go out only for a verified act; replies stop while an EPK is on an impersonation hold.
  verifyArtist: ({ userId, epkItem, purpose }) => artistVerificationService().gate({ userId, artistName: kitArtistName(epkItem), epkItem, purpose }),
  accountEmail: userId => accountForSub(userId),
  aiEpkReady: async (userId, kind) => kind === "news" ? (await newsAiHandler()).checkoutReady(userId) : kind === "shop" ? (await aiShopHandler()).checkoutReady(userId) : kind === "profile" ? (await aiProfileHandler()).checkoutReady(userId) : (await aiEpkHandler()).checkoutReady(userId, kind),
  // DanzStak's own purchases (booking emails, DS number, AI) reach the buyer like any other order.
  notifyPurchase: purchase => tellMember({ ...purchase, type: "purchase" }),
  onCreditsBought: userId => bandMail().address({ userId }), // paying for booking credits sets up the band's own address (band-mail.mjs)
  // Bell notification when a venue answers through the reply page (owner 2026-11-16).
  notifyBookingReply: async ({ artistId, outreachId, dedupe, action, preview, proposedDate, at }) => {
    const send = (await db.send(new GetItemCommand({ TableName: toursTable, Key: { userId: { S: artistId }, tourId: { S: `TOUR_MANAGER#EMAIL_SEND#${outreachId}` } }, ConsistentRead: true }))).Item;
    const artistEmail = send?.artistEmail?.S || await accountForSub(artistId);
    const notice = bookingReplyNotice({ tableName: engagementNotificationsTable, artistEmail, outreachId, dedupe, venueName: send?.venueName?.S, action, preview, proposedDate, at });
    if (notice) await db.send(new TransactWriteItemsCommand({ TransactItems: bookingNoticeWrites(notice, activityPushOutboxTable) })); // 16-F: bell + lock-screen push
  },
  sendBookingEmail: async ({ userId, sendId, artistName, venueName, to, subject, message, replyToken, verified = false, epkItem = null }) => {
    if (!/^[a-f0-9]{64}$/.test(replyToken || "")) throw new Error("Booking reply route is invalid");
    // The EPK preview card in the HTML part (pitch-email.mjs); a lookup that fails sends the email with the plain button.
    const epk = await bookingEpkCard({ userId, epkItem, artistName }).catch(() => null);
    const safeArtistName = String(artistName || "Artist").replace(/[\r\n"<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, 120) || "Artist";
    const language = clubMailLanguage(message), replyTo = `${replyToken}@reply.danzstak.com`; // without an address of their own, the thread is found by this one
    // From the band's own address (band-mail.mjs), <booking@danzstak.com> until SES may send from it.
    const result = await sendAs(await bandMail().address({ userId, artistName: safeArtistName }), from => ses.send(new SendEmailCommand({
      FromEmailAddress: `"${safeArtistName} via DanzStak" <${from}>`,
      ConfigurationSetName: "DanzStakTourManager",
      EmailTags: [
        { Name: "DanzStakArtistId", Value: userId },
        { Name: "DanzStakSendId", Value: sendId },
        { Name: "DanzStakRecipientHash", Value: createHash("sha256").update(String(to).trim().toLowerCase()).digest("hex") }
      ],
      Destination: { ToAddresses: [to] },
      ...(from === BOOKING_SENDER ? { ReplyToAddresses: [replyTo] } : {}), // Reply goes to the band's own address; the thread is found by the mail it answers (booking-inbound/thread.mjs)
      Content: { Simple: {
        Subject: { Data: subject, Charset: "UTF-8" },
        // The text is the exact email the artist previewed; the HTML is that same text laid out (owner 13 Dec 2026).
        Body: {
          Text: { Data: `${message}\n\n${pitchFooter({ artistName, venueName, verified, language })}`, Charset: "UTF-8" },
          Html: { Data: bookingEmailHtml({ body: message, footer: pitchFooter({ artistName, venueName, verified, language }), title: subject, epk, language }), Charset: "UTF-8" }
        }
      } }
    })), BOOKING_SENDER);
    return { messageId: result.MessageId || "" };
  },
  sendBookingReply: async ({ userId, artistName, venueName, to, subject, message, replyToken, language = "", answers = "" }) => {
    if (!/^[a-f0-9]{64}$/.test(replyToken || "")) throw new Error("Booking reply route is invalid");
    const safeArtistName = String(artistName || "Artist").replace(/[\r\n"<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, 120) || "Artist";
    const replyTo = `${replyToken}@reply.danzstak.com`;
    const footer = replyFooter({ artistName: safeArtistName, venueName, language });
    const result = await sendAs(await bandMail().address({ userId, artistName: safeArtistName }), from => ses.send(new SendEmailCommand({
      FromEmailAddress: `"${safeArtistName} via DanzStak" <${from}>`,
      ConfigurationSetName: "DanzStakTourManager",
      Destination: { ToAddresses: [to] },
      ...(from === BOOKING_SENDER ? { ReplyToAddresses: [replyTo] } : {}),
      Content: { Simple: {
        ...(/^[\w-]{20,100}$/.test(answers) ? { Headers: ["In-Reply-To", "References"].map(Name => ({ Name, Value: `<${answers}@email.amazonses.com>` })) } : {}), // the club's mail program keeps it under the pitch, and their next answer names the pitch
        Subject: { Data: `Re: ${String(subject || "Booking pitch").replace(/^Re:\s*/i, "")}`.slice(0, 200), Charset: "UTF-8" },
        Body: {
          Text: { Data: `${message}\n\n${footer}`, Charset: "UTF-8" },
          Html: { Data: bookingEmailHtml({ body: message, footer, language, title: subject }), Charset: "UTF-8" }
        }
      } }
    })), BOOKING_SENDER);
    return { messageId: result.MessageId || "" };
  }
});

const marketplace = createMarketplace({
  db, aiWrote: (userId, fields) => aiLog.anyOf(userId, fields),
  commands: { GetItemCommand, PutItemCommand, QueryCommand, TransactWriteItemsCommand },
  authenticate: getAuthenticatedUser,
  corsHeaders,
  tableName: marketplaceTable,
  env: process.env,
  mediaOwnerPrefix: userId => mediaOwnerPrefixForUser(userId),
  signMedia: key => signedMediaUrl(key, 3600)
});
const ticketing = createTicketing({
  db,
  commands: { GetItemCommand, PutItemCommand, QueryCommand, TransactWriteItemsCommand },
  authenticate: getAuthenticatedUser,
  corsHeaders,
  tableName: marketplaceTable,
  mediaOwnerPrefix: userId => mediaOwnerPrefixForUser(userId),
  signMedia: key => signedMediaUrl(key, 3600)
});

const now = () => Math.floor(Date.now() / 1000);

// Marketplace payouts read the same Stripe secret but never depend on the tour-manager webhook setup.
let payoutKeyPromise = null;
// Marketplace (Stripe Connect payouts and ticket sales) tests in the Stripe sandbox "DanzStak Test",
// separate from the main account's test mode used by DanzStak's own products (owner 2026-11-17).
const marketplaceStripeSecretName = process.env.MARKETPLACE_STRIPE_SECRET_NAME || "danzstak/stripe/sandbox-secret-key";
async function payoutStripeKey() {
  if (!payoutKeyPromise) payoutKeyPromise = secretsManager.send(new GetSecretValueCommand({ SecretId: marketplaceStripeSecretName })).then(result => secretText(result, ["STRIPE_SECRET_KEY", "secretKey", "key", "value"])).catch(error => { payoutKeyPromise = null; throw error; });
  return payoutKeyPromise;
}
const marketplaceWebhookSecretName = process.env.MARKETPLACE_WEBHOOK_SECRET_NAME || "danzstak/stripe/marketplace-webhook-secret";
let marketplaceWebhookPromise = null;
async function marketplaceWebhookSecret() {
  if (!marketplaceWebhookPromise) marketplaceWebhookPromise = secretsManager.send(new GetSecretValueCommand({ SecretId: marketplaceWebhookSecretName })).then(result => secretText(result, ["webhookSecret", "secret", "value"])).catch(() => { marketplaceWebhookPromise = null; return ""; });
  return marketplaceWebhookPromise;
}
const mimeSafe = value => String(value || "").replace(/[\r\n]/g, " ").trim();
// LANG 4d: the member's own language (saved setting, else the language they bought in), never English by default.
async function savedLanguage(accountEmail) {
  if (!accountEmail) return "";
  try { return (await db.send(new GetItemCommand({ TableName: settingsTable, Key: { userEmail: { S: accountEmail } }, ConsistentRead: true, ProjectionExpression: "#language", ExpressionAttributeNames: { "#language": "language" } }))).Item?.language?.S || ""; }
  catch (error) { console.error("Saved language unavailable", { errorName: error?.name || "Error" }); return ""; }
}
async function sendTicketEmail({ to, event, tier, named, orderId, tickets, language = "" }) {
  const words = ticketEmailWords(memberLanguage({ saved: await savedLanguage(to), acceptLanguage: language })), t = words.fill;
  const when = ticketWhen(event.startsAt, event.timezone, words.language), tierName = words.tier(tier);
  const boundary = "ds-" + randomUUID(), related = "dsr-" + randomUUID();
  const lines = tickets.map((ticket, i) => `${t("ticket", { n: i + 1 })}: ${ticket.code}${ticket.name ? `  —  ${ticket.name}` : ""}`).join("\n");
  const rule = named ? t("named") : t("transferable");
  const text = `${t("heading", { title: event.title })}\n${when}\n${event.venue}\n${tierName}\n\n${lines}\n\n${rule}\n${t("door")}\n${t("order", { id: orderId })}\n\n${t("sold")}`;
  const esc = v => String(v || "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const html = `<div lang="${words.language}" style="font-family:Arial,sans-serif;color:#121418;max-width:560px"><p style="font:700 12px monospace;letter-spacing:.08em;color:#d9480f;text-transform:uppercase">${esc(t("label"))}</p><h1 style="margin:0 0 4px">${esc(event.title)}</h1><p style="margin:0">${esc(when)}<br>${esc(event.venue)}<br>${esc(tierName)}</p>${tickets.map((ticket, i) => `<div style="border-top:1px dashed #999;margin-top:16px;padding-top:12px"><img src="cid:qr${i}" width="200" height="200" alt="${esc(t("qr", { code: ticket.code }))}"><p style="font:700 22px monospace;margin:6px 0">${esc(ticket.code)}</p>${ticket.name ? `<p style="margin:0">${esc(ticket.name)}</p>` : ""}</div>`).join("")}<p style="margin-top:16px">${esc(rule)}<br>${esc(t("door"))}</p><p style="color:#626b78;font-size:12px">${esc(t("order", { id: orderId }))} · ${esc(t("sold"))}</p></div>`;
  const parts = [`From: "DanzStak Tickets" <tickets@danzstak.com>`, `To: ${mimeSafe(to)}`, `Subject: =?UTF-8?B?${Buffer.from(t("subject", { title: mimeSafe(event.title) })).toString("base64")}?=`, `Content-Language: ${words.language}`, "MIME-Version: 1.0", `Content-Type: multipart/alternative; boundary="${boundary}"`, "", `--${boundary}`, "Content-Type: text/plain; charset=UTF-8", "Content-Transfer-Encoding: base64", "", Buffer.from(text).toString("base64"), `--${boundary}`, `Content-Type: multipart/related; boundary="${related}"`, "", `--${related}`, "Content-Type: text/html; charset=UTF-8", "Content-Transfer-Encoding: base64", "", Buffer.from(html).toString("base64")];
  tickets.forEach((ticket, i) => parts.push(`--${related}`, "Content-Type: image/png", "Content-Transfer-Encoding: base64", `Content-ID: <qr${i}>`, `Content-Disposition: inline; filename="ticket-${ticket.code}.png"`, "", ticket.qrPng.toString("base64")));
  parts.push(`--${related}--`, `--${boundary}--`, "");
  await ses.send(new SendEmailCommand({ ConfigurationSetName: "DanzStakTourManager", Content: { Raw: { Data: Buffer.from(parts.join("\r\n")) } } }));
}
// Owner 2026-12-22 ("email, sync, notifications"): one bell notice per step, which SYNC's Orders chat reads too, then one
// email in the member's language. The notice is written first and only once, so Stripe's retry never emails twice.
async function tellMember({ type, userId, id, title, quantity = 1, product = "", ticketEventId = "", at, test = false }) {
  const email = await accountForSub(userId);
  if (!email) return;
  const notice = type === "shop_sale" ? saleNotice({ tableName: engagementNotificationsTable, email, orderId: id, title, quantity, at }) : orderNotice({ tableName: engagementNotificationsTable, email, type, id, title, quantity, product, ticketEventId, at });
  if (!notice) return;
  try { await db.send(new PutItemCommand(notice)); }
  catch (error) { if (error?.name === "ConditionalCheckFailedException") return; throw error; }
  const mail = orderEmail({ type, language: memberLanguage({ saved: await savedLanguage(email) }), title, quantity, product, test });
  if (mail) await ses.send(new SendEmailCommand({ FromEmailAddress: "DanzStak <support@danzstak.com>", Destination: { ToAddresses: [email] }, Content: { Simple: { Subject: { Data: mail.subject, Charset: "UTF-8" }, Body: { Text: { Data: mail.text, Charset: "UTF-8" } } } } }));
}
async function memberProfileName(userId) {
  const email = await accountForSub(userId);
  if (!email) return "";
  const profile = (await db.send(new GetItemCommand({ TableName: settingsTable, Key: { userEmail: { S: email } }, ProjectionExpression: "profileName" }))).Item;
  return String(profile?.profileName?.S || "").trim().slice(0, 80);
}
// The people who bought tickets for a gig, and the promoter's message to them (gig-messages.mjs).
const gigBuyers = createGigBuyers({ db, commands: { GetItemCommand, QueryCommand }, tableName: marketplaceTable, memberName: memberProfileName });
const gigMessages = createGigMessages({ db, commands: { GetItemCommand, PutItemCommand, DeleteItemCommand, QueryCommand }, authenticate: getAuthenticatedUser, corsHeaders, tableName: marketplaceTable, noticesTable: engagementNotificationsTable, gigBuyers, emailForUser: userId => accountForSub(userId), isBlocked: (viewer, member) => isBlockedPair(viewer, member), newsletter: (artistId, memberId, options) => fanList.forMember(artistId, memberId, options) });
// A new release of a member's own act: one bell notice that opens Sigmund's chat over their royalty sheet (release-watch.mjs).
const releaseWatch = createReleaseWatch({ db, commands: { GetItemCommand, PutItemCommand, QueryCommand }, toursTable, noticesTable: engagementNotificationsTable, publicPartition: "epk-public", emailForUser: userId => accountForSub(userId), fetchJson: safeFetchJson({ hosts: ["api.deezer.com", "itunes.apple.com"], timeoutMs: 4000 }), paused: async userId => Boolean(await accountRestriction(userId)) || Boolean((await accountDeletion.status(userId))?.pending) });
// Track lists for royalties (set-lists.mjs): the member's own lists and the reminder the day after a gig.
const setLists = createSetLists({ releases: releaseWatch, db, commands: { GetItemCommand, PutItemCommand, DeleteItemCommand, QueryCommand, ScanCommand }, authenticate: getAuthenticatedUser, corsHeaders, toursTable, noticesTable: engagementNotificationsTable, emailForUser: userId => accountForSub(userId), newId: length => randomUUID().replace(/-/g, "").slice(0, length) });
// Connect Facebook (facebook-connect.mjs): Meta's own permission for a Page. Off until the secret danzstak/meta/app-key is there (JSON {"appId",
// "appSecret","tokenKey"}); read once per 10 minutes. The rows sit with the member's own records, so Delete my account takes them too.
let metaKeyCache = { value: null, at: 0 };
async function metaKey() {
  if (Date.now() - metaKeyCache.at < 10 * 60 * 1000) return metaKeyCache.value;
  let value = null; try { value = JSON.parse((await secretsManager.send(new GetSecretValueCommand({ SecretId: "danzstak/meta/app-key" }))).SecretString || "null"); }
  catch (error) { if (!["ResourceNotFoundException", "AccessDeniedException"].includes(error.name)) console.warn("Meta key unavailable", { reason: error.name || "error" }); }
  metaKeyCache = { value, at: Date.now() }; return value;
}
// Sigmund Server's link to a band's laptop (sigmund-machine.mjs, spec 88): the two house accounts only, until it is on sale.
const machineStore = createMachineStore({ db, commands: { DeleteItemCommand, PutItemCommand, QueryCommand, UpdateItemCommand }, tableName: toursTable });
const machineMail = ({ to, subject, text, replyTo = "" }) => ses.send(new SendEmailCommand({ FromEmailAddress: "Sigmund at DanzStak <support@danzstak.com>", Destination: { ToAddresses: [to] }, ...(replyTo ? { ReplyToAddresses: [replyTo] } : {}), Content: { Simple: { Subject: { Data: subject, Charset: "UTF-8" }, Body: { Text: { Data: text, Charset: "UTF-8" } } } } }));
const setupThink = async request => { if (await sigmundHandler().resting()) throw Object.assign(new Error("resting"), { name: "Resting" }); await aiEpkHandler(); if (!aiLlmClient) throw new Error("no model"); const result = await aiLlmClient.complete({ purpose: "extract", ...request }); await sigmundHandler().spend(result); if (!result.json) throw new Error("no answer"); return result.json; };
// Setting him up (sigmund-setup.mjs, spec 89): what he reads, the private press kit he starts, and the one note to the band's public email.
const machineSetup = {
  find: {
    acts: name => findActs(name, { fetchJson: safeFetchJson() }),
    records: (links, name) => findReleases({ fetchJson: safeFetchJson(), fetchPage: safeFetchPage() }, { links, name }).then(found => (found.releases || found || []).map(one => ({ title: one.title, kind: one.kind || "", date: one.date || (one.year ? `${one.year}-01-01` : ""), url: one.url }))),
    pages: async (name, known) => { await aiEpkHandler(); if (!sigmundSearch) throw new Error("no search"); return findPages(name, known, { search: (query, count) => sigmundSearch.search(query, count), fetchPage: safeFetchPage(), think: setupThink, log: (message, details) => console.warn(message, details) }); },
    facts: (name, known, urls, today) => findFacts(name, known, urls, { fetchPage: safeFetchPage(), think: setupThink, today }),
    email: site => findEmail(site, { fetchPage: safeFetchPage(), fetchHtml: fetchPublicPage })
  },
  epks: async userId => (await connectorEpks(userId, true)).map(kit => ({ id: kit.id, name: kit.artistName, label: kit.label, published: kit.published })),
  // The band's own press kit, whole, for facts it already says. Only their own rows are looked at.
  kit: async (userId, id) => { const item = (await db.send(new GetItemCommand({ TableName: toursTable, Key: { userId: { S: userId }, tourId: { S: epkRecordId(id) } }, ConsistentRead: true }))).Item; return item ? epkKitOf(item) : null; },
  // Always a private draft of the band's own; nothing is published here, and an account that is full keeps what it has.
  startEpk: async (userId, data) => {
    const kit = cleanEpk(data); if (!kit || epkCapError(await epkSummaries(userId), kit.artistName)) return ""; const id = randomBytes(5).toString("hex"), at = new Date().toISOString();
    await db.send(new PutItemCommand({ TableName: toursTable, Item: { userId: { S: userId }, tourId: { S: epkRecordId(id) }, name: { S: `${kit.artistName} EPK` }, plan: { S: JSON.stringify(kit) }, label: { S: "Sigmund" }, artistName: { S: kit.artistName }, published: { BOOL: false }, createdAt: { S: at }, updatedAt: { S: at } }, ConditionExpression: "attribute_not_exists(tourId)" })); return id;
  },
  // Names only: the row holds the Page's key, which never leaves the server.
  connected: async userId => { const page = facebookData((await db.send(new GetItemCommand({ ...facebookRow(userId, "FACEBOOK#PAGE"), ConsistentRead: true }))).Item); return { facebook: String(page?.name || ""), instagram: String(page?.instagram?.name || "") }; },
  sendNote: async ({ userId, to, subject, text, until }) => {
    if (await lockdown.mailClosed()) return false;
    const out = (await db.send(new GetItemCommand({ TableName: toursTable, Key: { userId: { S: "TOUR_MANAGER#GLOBAL_SUPPRESSION" }, tourId: { S: sha256(to.trim().toLowerCase()) } }, ConsistentRead: true }))).Item; if (out) return false;
    const token = randomBytes(32).toString("hex"); await machineStore.put(NOTE_TOKENS, noteTokenHash(token), { owner: userId, until }); await machineStore.put(userId, NOTE_ROW, { to });
    await machineMail({ to, subject, text, replyTo: `${token}@reply.danzstak.com` }); return true;
  }
};
// What goes between the band's phone, DanzStak and the laptop's Sigmund folder.
const sigmundFiles = createSigmundFiles({
    store: machineStore, read: async key => { try { return Buffer.from(await (await s3.send(new GetObjectCommand({ Bucket: mediaBucket, Key: key }))).Body.transformToByteArray()); } catch (error) { if (error?.name === "NoSuchKey") return null; throw error; } }, randomId: () => randomUUID().replace(/-/g, ""), signPut: signedMediaPut, signGet: (key, seconds) => signedMediaUrl(key, seconds, { "response-content-type": "application/octet-stream" }),
    keyOf: async (userId, id) => `users/${await mediaOwnerPrefixForUser(userId)}/laptop/sigmund/${id}`, drop: key => s3.send(new DeleteObjectCommand({ Bucket: mediaBucket, Key: key })),
    head: async key => { try { return { size: Number((await s3.send(new HeadObjectCommand({ Bucket: mediaBucket, Key: key }))).ContentLength || 0) }; } catch (error) { if (["NotFound", "NoSuchKey"].includes(error?.name)) return null; throw error; } }
  });
const sigmundOpens = createSigmundOpens({ store: machineStore, randomId: () => randomUUID().replace(/-/g, "") });
const sigmundPress = createSigmundPress({ store: machineStore, randomId: () => randomUUID().replace(/-/g, "") });
const sigmundFilm = createSigmundFilm({ store: machineStore, randomId: () => randomUUID().replace(/-/g, "") });
// A message to one person goes through the two doors the member's own pages use, with the sign-in that came with this very call: who may write to whom is decided there.
const sigmundVinyl = createSigmundVinyl({ store: machineStore });
// The sheet for a release takes what stands on their royalty sheet already: their name, their society, who wrote which song.
const sigmundRelease = createSigmundRelease({ store: machineStore, vinyl: sigmundVinyl, facts: async userId => {
  const soft = (run, none) => Promise.resolve().then(run).catch(() => none), [sheet, picks, artist] = await Promise.all([soft(() => royaltySheetOf(userId), null), soft(() => sigmundConnects.mine(userId), []), soft(() => sigmundMachine.act(userId).then(({ band }) => band), "")]), name = one => [one?.first, one?.last].filter(Boolean).join(" ");
  return { artist: artist || "", me: name(sheet?.me), society: sheet?.answers?.pro || "", picks, songs: (sheet?.songs || []).map(song => ({ title: song.title, isrc: song.isrc || "", writers: (song.writers || []).map(one => ({ name: name(one), share: one.share, ipi: one.ipi || "" })) })) };
} });
const sigmundTells = createSigmundTells({ store: machineStore, randomId: () => randomUUID(), log: (message, details) => console.warn(message, details) });
const asMember = event => async (method, path, body) => {
  const cookie = [...(event.cookies || []), ...String(event.headers?.cookie || "").split(";")].map(one => String(one).trim()).find(one => one.startsWith("__Host-danzstak_session=")), bearer = event.headers?.authorization || event.headers?.Authorization;
  try { const got = await fetch(`https://api.danzstak.com${path}`, { method, redirect: "error", signal: AbortSignal.timeout(7000), headers: { origin: "https://danzstak.com", ...(cookie ? { cookie } : {}), ...(bearer ? { authorization: bearer } : {}), ...(body ? { "content-type": "application/json" } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) }); return { status: got.status, data: await got.json().catch(() => null) }; }
  catch (error) { console.warn("sigmund door didn't answer", { path, reason: error?.name || "Error" }); return { status: 0, data: null }; }
};
// The laptop has no sign-in of its own, only its key, and that key belongs to one band (owner, 30 Dec 2026: "it should come from the server"). So each knock on a message door gets a pass
// for that band: these doors only, half a minute at most, taken back at once, and never handed to the laptop. It is no device of theirs, so it isn't listed as one.
const BAND_DOORS = new Set(["GET /friends", "GET /conversations", "GET /tour-manager/outreach", "POST /messages", "POST /tour-manager/outreach/reply"]);
const asBand = userId => async (method, path, body) => {
  if (!isHouseAccount(userId) || !BAND_DOORS.has(`${method} ${path}`)) return { status: 403, data: null };
  const pass = randomValue(), key = { sessionId: { S: sha256(pass) } }, at = { N: String(now()) };
  await db.send(new PutItemCommand({ TableName: tableName, Item: { ...key, type: { S: "user_session" }, userId: { S: userId }, deviceId: { S: "sigmund-server" }, deviceLabel: { S: "Sigmund Server" }, createdAt: at, authenticatedAt: { N: "0" }, lastUsedAt: at, expiresAt: { N: String(now() + 30) } }, ConditionExpression: "attribute_not_exists(sessionId)" }));
  try { return await asMember({ headers: { authorization: `Bearer ${pass}` } })(method, path, body); }
  finally { await db.send(new DeleteItemCommand({ TableName: tableName, Key: key })).catch(error => console.warn("sigmund pass wasn't taken back", { reason: error?.name || "Error" })); }
};
const doorOf = event => typeof event.door === "function" ? event.door : asMember(event); // a door is a function of this server: no request can carry one
const sigmundMachine = createSigmundMachine({
  opens: sigmundOpens, press: sigmundPress, film: sigmundFilm, tells: sigmundTells,
  store: machineStore, setup: machineSetup,
  // Once for each time it goes quiet: the notice's own id holds the last moment it was heard.
  quiet: (userId, seenAt) => surroundings().todo("laptop_quiet", `${userId}#${seenAt}`, "ops.html#sigmund"),
  // The band answered the note. The owner is told, and "this isn't the band" is answered to the address the note went to, never to whoever wrote.
  said: async (userId, what, to) => { await surroundings().todo(what === "band" ? "not_band" : "band_stop", `${userId}#${new Date().toISOString().slice(0, 10)}`, "ops.html#sigmund"); if (what === "band" && to) await machineMail({ to, subject: "Sigmund has stopped", text: `${NOTE_THANKS}\n\nSigmund, AI manager, DanzStak` }); }, authenticate: getAuthenticatedUser, isOwner: userId => ops.isOwner(userId), isOpen: userId => isHouseAccount(userId),
  posts: { hold: userId => facebook.hold(userId), waiting: userId => facebook.waiting(userId), putBack: (...given) => facebook.putBack(...given), leave: userId => facebook.leave(userId) },
  work: (userId, body, here, event) => sigmundBench(userId, body, here, event && asMember(event)),
  files: sigmundFiles,
  bandName: async userId => (await connectorEpks(userId)).map(kit => kit.artistName).find(Boolean) || await memberProfileName(userId), lockdownLevel: () => lockdown.lockdownLevel(), corsHeaders, allowedOrigin: origin => allowedOrigins.has(origin),
  audit: async ({ action, by, act, at }) => { await db.send(new PutItemCommand({ TableName: toursTable, Item: { userId: { S: "ops-log" }, tourId: { S: `sigmund#${randomUUID()}` }, action: { S: `sigmund_${action}` }, accountId: { S: act }, reason: { S: "" }, note: { S: "" }, by: { S: by }, createdAt: { S: at } } })); },
  log: (message, details) => console.error(message, details)
});
const sigmundFlyers = createSigmundFlyers({
  store: machineStore, plan: async userId => { const item = (await db.send(new GetItemCommand({ TableName: toursTable, Key: { userId: { S: userId }, tourId: { S: bookingWorkspaceId } }, ConsistentRead: true }))).Item, saved = JSON.parse(item?.plan?.S || "{}"); return saved.artist?.name ? saved : { ...saved, artist: { name: await sigmundMachine.act(userId).then(({ band }) => band) } }; },
  picture: async (userId, file, language) => { const got = file ? (await sigmundDocs().load(userId, [file], language)).files?.[0] : null; return got?.type?.startsWith("image/") && got.bytes.length < 4e6 ? got : null; }
});
const notOurs = createNotOurs({ get: async (userId, key) => facebookData((await db.send(new GetItemCommand({ ...facebookRow(userId, key), ConsistentRead: true }))).Item), put: (userId, key, value) => db.send(new PutItemCommand({ TableName: toursTable, Item: { ...facebookRow(userId, key).Key, data: { S: JSON.stringify(value) } } })) });
// A post on DanzStak itself, made the way the member's own posts are.
const sigmundHome = createSigmundHome({
  aiLog,
  store: machineStore, clip: sigmundFiles.clipThere, used: sigmundFiles.clipUsed, randomId: () => randomUUID(), signPicture: key => signedMediaUrl(key, 3600), log: (message, details) => console.warn(message, details),
  folderOf: async userId => { const prefix = await mediaOwnerPrefixForUser(userId); if (!prefix) throw new Error("no folder"); return `users/${prefix}/`; },
  copy: (from, to, type) => s3.send(new CopyObjectCommand({ Bucket: mediaBucket, Key: to, CopySource: `${mediaBucket}/${from.split("/").map(encodeURIComponent).join("/")}`, ContentType: type, MetadataDirective: "REPLACE", CacheControl: "private, max-age=31536000, immutable" })),
  publish: async (userId, body) => { const out = await createSecurePost({ headers: { origin: "https://danzstak.com", "content-type": "application/json" }, body: JSON.stringify(body) }, userId); return { status: out.statusCode, data: JSON.parse(out.body || "{}") }; }
});
const sigmundBench = createSigmundBench({
  home: sigmundHome, tells: sigmundTells, vinyl: sigmundVinyl, release: sigmundRelease, band: asBand, jobs: { add: (...given) => sigmundJobs.add(...given), look: (...given) => sigmundJobs.look(...given), lines: (...given) => sigmundJobs.lines(...given), show: (...given) => sigmundJobs.show(...given), skip: (...given) => sigmundJobs.skip(...given), stop: (...given) => sigmundJobs.stop(...given), done: (...given) => sigmundJobs.done(...given), again: (...given) => sigmundJobs.again(...given) }, flyers: sigmundFlyers, notOurs, shelf: sigmundFiles, opens: sigmundOpens, press: sigmundPress, film: sigmundFilm, shows: showsOf, signal: (userId, story) => signalService().publishFor(userId, story),
  facebook: event => facebook.handle(event, "POST", "/sigmund/chat"), chat: event => sigmundHandler()(event), as: asLaptop, isOwner: userId => ops.isOwner(userId), sign: (userId, files, language) => sigmundDocs().sign(userId, files, language),
  put: async (url, bytes) => { const got = await fetch(url, { method: "PUT", headers: { "content-type": "image/jpeg" }, body: bytes, signal: AbortSignal.timeout(10000) }); if (!got.ok) throw new Error("upload"); }, log: (message, details) => console.warn(message, details)
});
// Several jobs in one message (sigmund-jobs.mjs): each is another run of this very function, started and not waited for, so no phone has to stay open. The role may start only itself
// (SigmundJobsSelf in aws-deploy-auth-api.ps1), and AWS tries a run that died twice more.
const sigmundJobs = createSigmundJobs({
  store: machineStore, work: (userId, body) => sigmundBench.aside(userId, body), renew: (...given) => sigmundBench.renew(...given), randomId: () => randomUUID(), log: (message, details) => console.warn(message, details),
  start: async event => { const { client, InvokeCommand } = lambdaCalls(); await client.send(new InvokeCommand({ FunctionName: process.env.AWS_LAMBDA_FUNCTION_NAME, InvocationType: "Event", Payload: Buffer.from(JSON.stringify(event)) })); },
  may: async userId => isHouseAccount(userId) && !await sigmundMachine.stopped(userId) && await lockdown.lockdownLevel() < 2,
  tell: async (userId, list, n) => {
    const email = await accountForSub(userId), language = await savedLanguage(String(email || "").trim().toLowerCase()) || "en", notice = surroundingNotice({ tableName: engagementNotificationsTable, email, language, at: new Date().toISOString(), event: { type: TODO_TYPE, kind: "list_done", key: `${userId}#${list}`, url: LIST_PLACE, n } });
    if (notice) await db.send(new PutItemCommand(notice)).catch(error => { if (error?.name !== "ConditionalCheckFailedException") throw error; });
  }
});
const facebookRow = (userId, tourId) => ({ TableName: toursTable, Key: { userId: { S: userId }, tourId: { S: tourId } } }), facebookData = item => { try { return JSON.parse(item?.data?.S || "null"); } catch { return null; } };
const facebook = createFacebook({
  aiLog,
  closed: async language => await lockdown.mailClosed() ? lockdownWords(language) : "",
  secret: metaKey, authenticate: bandOrMember, isOwner: userId => ops.isOwner(userId), isHouse: userId => isHouseAccount(userId), corsHeaders, allowedOrigin: origin => allowedOrigins.has(origin), randomId: () => randomUUID().replace(/-/g, ""),
  store: {
    get: async (userId, key) => facebookData((await db.send(new GetItemCommand({ ...facebookRow(userId, key), ConsistentRead: true }))).Item),
    put: (userId, key, value) => db.send(new PutItemCommand({ TableName: toursTable, Item: { ...facebookRow(userId, key).Key, data: { S: JSON.stringify(value) } } })),
    take: async (userId, key) => facebookData((await db.send(new DeleteItemCommand({ ...facebookRow(userId, key), ReturnValues: "ALL_OLD" }))).Attributes),
    list: async (userId, prefix) => { const out = []; let ExclusiveStartKey; do { const page = await db.send(new QueryCommand({ TableName: toursTable, KeyConditionExpression: "userId = :user AND begins_with(tourId, :prefix)", ExpressionAttributeValues: { ":user": { S: userId }, ":prefix": { S: prefix } }, ConsistentRead: true, ExclusiveStartKey })); for (const item of page.Items || []) { const value = facebookData(item); if (value) out.push({ key: item.tourId.S, value }); } ExclusiveStartKey = page.LastEvaluatedKey; } while (ExclusiveStartKey); return out; }
  },
  // Whose Instagram post is due and when, nothing else (instagram-posts.mjs).
  queue: {
    put: async ({ at, userId, id }) => { const key = `${at}#${userId}#${id}`; await db.send(new PutItemCommand({ TableName: toursTable, Item: facebookRow("INSTAGRAM#DUE", key).Key })); return key; },
    take: async key => Boolean(key && (await db.send(new DeleteItemCommand({ ...facebookRow("INSTAGRAM#DUE", key), ReturnValues: "ALL_OLD" }))).Attributes),
    due: async until => ((await db.send(new QueryCommand({ TableName: toursTable, KeyConditionExpression: "userId = :due AND tourId <= :until", ExpressionAttributeValues: { ":due": { S: "INSTAGRAM#DUE" }, ":until": { S: `${until}~` } }, ConsistentRead: true, Limit: 25 }))).Items || []).map(item => { const [, userId, id] = item.tourId.S.split("#"); return { key: item.tourId.S, userId, id }; })
  },
  // Whose post is tomorrow, and when to tell them (post-week.mjs): that and nothing else.
  remind: {
    put: async ({ at, userId, id }) => { const key = `${at}#${userId}#${id}`; await db.send(new PutItemCommand({ TableName: toursTable, Item: facebookRow("FACEBOOK#REMIND", key).Key })); return key; },
    take: async key => Boolean(key && (await db.send(new DeleteItemCommand({ ...facebookRow("FACEBOOK#REMIND", key), ReturnValues: "ALL_OLD" }))).Attributes),
    due: async until => ((await db.send(new QueryCommand({ TableName: toursTable, KeyConditionExpression: "userId = :due AND tourId <= :until", ExpressionAttributeValues: { ":due": { S: "FACEBOOK#REMIND" }, ":until": { S: `${until}~` } }, ConsistentRead: true, Limit: 50 }))).Items || []).map(item => { const [, userId, id] = item.tourId.S.split("#"); return { key: item.tourId.S, userId, id }; })
  },
  tellMember: async (userId, said) => { const email = await accountForSub(userId), notice = weekNotice({ tableName: engagementNotificationsTable, email, language: await savedLanguage(String(email || "").trim().toLowerCase()).catch(() => "") || "en", at: new Date().toISOString(), ...said }); if (notice) await db.send(new PutItemCommand(notice)).catch(error => { if (error?.name !== "ConditionalCheckFailedException") throw error; }); },
  pictures: (userId, keys, language) => sigmundDocs().load(userId, keys, language), clips: { read: sigmundFiles.clipRead, used: sigmundFiles.clipUsed },
  house: {
    think: async request => { const result = await sigmundHandler().complete({ purpose: "write", ...request }); await sigmundHandler().spend(result); return result.json; },
    aiLog, resting: () => sigmundHandler().resting(), actHeld: userId => sigmundMachine.stopped(userId), calls: stageOpenCalls, red: async () => Number((await morningSecurity())?.red) > 0,
    tell: (n, key, kind = "page_comments") => surroundings().todo(kind, key, "ops.html#sigmund", { n }),
    audit: async ({ action, by, at }) => { await db.send(new PutItemCommand({ TableName: toursTable, Item: { userId: { S: "ops-log" }, tourId: { S: `sigmund#${randomUUID()}` }, action: { S: `sigmund_${action}` }, accountId: { S: "" }, reason: { S: "" }, note: { S: "" }, by: { S: by }, createdAt: { S: at } } })); }
  },
  write: (event, userId, body) => sigmundHandler()({ ...event, fromFacebook: true, isBase64Encoded: false, body: JSON.stringify(body) }),
  // The act picked when Sigmund was set up counts alone; before that, any of the member's press kits.
  acts: async userId => { const [kits, set] = await Promise.all([connectorEpks(userId, true), sigmundMachine.act(userId)]), picked = kits.find(kit => kit.id === set.kit); return (set.kit && (picked || set.band) ? [set.band, picked?.artistName] : set.band ? [set.band] : kits.map(kit => kit.artistName)).filter(Boolean); },
  stopped: userId => sigmundMachine.stopped(userId),
  // For the Page's About: the published EPK's own address, the booking email only when the EPK shows it to everyone, and the act's links, DanzStak's first.
  contact: async (userId, id) => {
    const epkId = epkIdOf(id); if (!epkId) return null;
    const { Item } = await db.send(new GetItemCommand({ TableName: toursTable, Key: { userId: { S: userId }, tourId: { S: epkRecordId(epkId) } }, ConsistentRead: true })), kit = epkKitOf(Item); if (!kit) return null;
    const seen = epkForViewer(kit, true), epk = Item.published?.BOOL === true && Item.publicId?.S ? epkShareLink(Item.publicId.S) : "", urls = list => (Array.isArray(list) ? list : []).map(link => String(link?.url || ""));
    return { website: epk || String(seen.website || ""), email: String(seen.bookingEmail || ""), links: [...new Set([epk, seen.website, ...urls(seen.musicLinks), ...urls(seen.videoLinks), ...urls(seen.socialLinks)].filter(Boolean))] };
  }
});

// My Numbers (spec 68): the member's own records sold, from paid Bazaar orders and what they report after a show.
// YouTube's official API, for the counts of a member's own videos (my-watch.mjs): the key is in Secrets Manager danzstak/youtube/data-key
// (JSON {"apiKey": ...}). Read once per 10 minutes; without it the YouTube part of My Numbers stays hidden.
let youtubeKeyCache = { value: "", at: 0 };
async function youtubeKey() {
  if (Date.now() - youtubeKeyCache.at < 10 * 60 * 1000) return youtubeKeyCache.value;
  let value = ""; try { value = secretText(await secretsManager.send(new GetSecretValueCommand({ SecretId: "danzstak/youtube/data-key" })), ["apiKey", "key", "value"]); }
  catch (error) { if (error.name !== "ResourceNotFoundException") console.warn("YouTube key unavailable", { reason: error.name || "error" }); }
  youtubeKeyCache = { value: String(value || "").trim(), at: Date.now() }; return youtubeKeyCache.value;
}
const myWatch = createMyWatch({ db, commands: { GetItemCommand, PutItemCommand, DeleteItemCommand, QueryCommand }, toursTable, noticesTable: engagementNotificationsTable, newId: length => randomUUID().replace(/-/g, "").slice(0, length), youtubeKey, soldBy: (...args) => myNumbers.soldBy(...args), emailForUser: userId => accountForSub(userId),
  // The videos on the member's own EPKs: offered, and theirs only when they say so.
  epkVideos: async userId => (await Promise.all((await epkSummaries(userId)).slice(0, 5).map(async ({ tourId }) => epkKitOf((await db.send(new GetItemCommand({ TableName: toursTable, Key: { userId: { S: userId }, tourId: { S: tourId } }, ConsistentRead: true }))).Item)?.videoLinks || []))).flat() });
// DanzStak Chart - Weekly in The Signal (signal-chart.mjs): opted-in releases only, published by the hourly schedule on Fridays.
const signalChart = createSignalChart({ db, commands: { PutItemCommand, DeleteItemCommand, QueryCommand }, toursTable, corsHeaders, newId: length => randomUUID().replace(/-/g, "").slice(0, length), salesOf: (...args) => myNumbers.chartSales(...args), hidden: async userId => Boolean(await accountRestriction(userId)) || Boolean((await accountDeletion.status(userId))?.pending) });
const myNumbers = createMyNumbers({ db, commands: { GetItemCommand, PutItemCommand, DeleteItemCommand, QueryCommand }, authenticate: getAuthenticatedUser, corsHeaders, toursTable, marketplaceTable, watch: myWatch, chart: signalChart, newId: length => randomUUID().replace(/-/g, "").slice(0, length) });
const savedGigs = createSavedGigs({ db, commands: { GetItemCommand, PutItemCommand }, tableName: toursTable, newId: length => randomBytes(Math.ceil(length / 2)).toString("hex").slice(0, length) });
// Payment records (owner 2026-12-30): paid Stripe payments that didn't fit their order, one list a day in the sessions
// table, for the owner's Admin page. Order, what didn't fit, test or live, and the time only.
const paymentChecks = createPaymentChecks({
  async save(id, entry, expiresAt, cap) {
    const item = { M: { at: { S: entry.at }, orderKind: { S: entry.orderKind }, orderId: { S: entry.orderId }, kind: { S: entry.kind }, what: { S: entry.what.join(",") }, mode: { S: entry.mode } } };
    await db.send(new UpdateItemCommand({
      TableName: tableName, Key: { sessionId: { S: id } },
      UpdateExpression: "SET #type = :type, expiresAt = if_not_exists(expiresAt, :expires), entries = list_append(if_not_exists(entries, :none), :one)",
      ConditionExpression: "attribute_not_exists(entries) OR size(entries) < :cap",
      ExpressionAttributeNames: { "#type": "type" },
      ExpressionAttributeValues: { ":type": { S: "payment_check_day" }, ":expires": { N: String(expiresAt) }, ":none": { L: [] }, ":one": { L: [item] }, ":cap": { N: String(cap) } }
    }));
  },
  async read(id) {
    const found = await db.send(new GetItemCommand({ TableName: tableName, Key: { sessionId: { S: id } } }));
    return (found.Item?.entries?.L || []).map(({ M = {} }) => Object.fromEntries(Object.entries(M).map(([name, value]) => [name, value.S || ""])));
  },
  log: (...parts) => console.error(...parts)
});
const ticketOrders = createTicketOrders({
  db,
  commands: { GetItemCommand, PutItemCommand, QueryCommand, UpdateItemCommand, TransactWriteItemsCommand },
  authenticate: getAuthenticatedUser,
  corsHeaders,
  tableName: marketplaceTable,
  getStripeKey: payoutStripeKey,
  getWebhookSecret: marketplaceWebhookSecret,
  emailForUser: userId => accountForSub(userId),
  sendTicketEmail,
  notifyMember: tellMember,
  paymentCheck: paymentChecks.note,
  memberName: memberProfileName,
  gigBuyers,
  joinNewsletter: (artistId, memberId, language) => fanList.forMember(artistId, memberId, { join: true, language }),
  renderQr: value => QRCode.toBuffer(value, { type: "png", width: 400, margin: 2, errorCorrectionLevel: "M" }),
  signMedia: key => signedMediaUrl(key, 3600),
  otherStripeEvents: payload => shopOrders.stripeEvent(payload),
  ticketDispute: payload => ticketRelease.dispute(payload),
  ticketRefund: payload => ticketRelease.refund(payload),
  paused: async userId => Boolean(await accountRestriction(userId))
});
// Bazaar payouts (PAYOUT part 2a): run by the hourly schedule, never by a web request.
const shopRelease = createShopRelease({ db, commands: { GetItemCommand, QueryCommand, TransactWriteItemsCommand, DeleteItemCommand }, tableName: marketplaceTable, getStripeKey: payoutStripeKey, paused: async userId => Boolean(await accountRestriction(userId)), refund: payload => shopOrders.stripeEvent(payload) });
// Ticket payouts (task 01; STRIPE-LIVE): promoters are paid from the held ticket money 3 days after the event, by the same
// hourly schedule, never by a web request.
const ticketRelease = createTicketRelease({ db, commands: { GetItemCommand, QueryCommand, TransactWriteItemsCommand, DeleteItemCommand }, tableName: marketplaceTable, getStripeKey: payoutStripeKey, paused: async userId => Boolean(await accountRestriction(userId)) });
// Bazaar checkout (PAYOUT part 1): its Stripe events arrive on the ticket webhook, which checks the signature first.
const shopOrders = createShopOrders({
  db,
  commands: { GetItemCommand, PutItemCommand, QueryCommand, UpdateItemCommand, TransactWriteItemsCommand },
  authenticate: getAuthenticatedUser,
  corsHeaders,
  tableName: marketplaceTable,
  getStripeKey: payoutStripeKey,
  emailForUser: userId => accountForSub(userId),
  signMedia: key => signedMediaUrl(key, 3600),
  paused: async userId => Boolean(await accountRestriction(userId)),
  notifySeller: async ({ sellerId, orderId, title, quantity, at, test }) => { if (!test) await myWatch.saw(sellerId).catch(error => console.error("Sales watch not noted", { errorName: error?.name || "Error" })); return await tellMember({ type: "shop_sale", userId: sellerId, id: orderId, title, quantity, at, test }); },
  notifyMember: tellMember,
  paymentCheck: paymentChecks.note
});
const payouts = createPayouts({
  db,
  commands: { GetItemCommand, PutItemCommand },
  authenticate: getAuthenticatedUser,
  corsHeaders,
  tableName: marketplaceTable,
  getStripeKey: payoutStripeKey,
  emailForUser: userId => accountForSub(userId)
});


// Event flyers/videos must live under the organizer's own media prefix.
async function mediaOwnerPrefixForUser(userId) {
  const email = await accountForSub(userId);
  return email ? sha256(email).slice(0, 24) : "";
}

async function scanAll(request, maximumItems = 5000) {
  const items = [];
  let ExclusiveStartKey;
  do {
    const page = await db.send(new ScanCommand({ ...request, ExclusiveStartKey }));
    items.push(...(page.Items || []));
    ExclusiveStartKey = page.LastEvaluatedKey;
  } while (ExclusiveStartKey && items.length < maximumItems);
  if (ExclusiveStartKey || items.length > maximumItems) console.warn("Scan stopped at its cap", { table: request.TableName, cap: maximumItems });
  return items.slice(0, maximumItems);
}
// The whole club directory in four parts at once, so reading every row stays quick. The same cap holds for all of it.
const DIRECTORY_MAX = 200000, DIRECTORY_SEGMENTS = 4;
async function scanSegments(request, maximumItems) {
  const parts = await Promise.all(Array.from({ length: DIRECTORY_SEGMENTS }, (_, Segment) => scanAll({ ...request, Segment, TotalSegments: DIRECTORY_SEGMENTS }, Math.ceil(maximumItems / DIRECTORY_SEGMENTS))));
  return parts.flat();
}

async function queryAll(request, maximumItems = 5000) {
  const items = [];
  let ExclusiveStartKey;
  do {
    const page = await db.send(new QueryCommand({ ...request, ExclusiveStartKey }));
    items.push(...(page.Items || []));
    ExclusiveStartKey = page.LastEvaluatedKey;
  } while (ExclusiveStartKey && items.length < maximumItems);
  return items.slice(0, maximumItems);
}

async function mapLimit(items, limit, worker) {
  const results = new Array(items.length);
  let nextIndex = 0;
  async function run() {
    while (nextIndex < items.length) {
      const index = nextIndex++;
      results[index] = await worker(items[index], index);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, run));
  return results;
}

async function runCleanup(tasks, attempts = 3) {
  let pending = tasks;
  for (let attempt = 0; pending.length && attempt < attempts; attempt += 1) {
    const failed = [];
    for (let offset = 0; offset < pending.length; offset += 25) {
      const batch = pending.slice(offset, offset + 25);
      const results = await Promise.allSettled(batch.map(task => task()));
      results.forEach((result, index) => { if (result.status === "rejected") failed.push(batch[index]); });
    }
    pending = failed;
    if (pending.length && attempt + 1 < attempts) await new Promise(resolve => setTimeout(resolve, 50 * (attempt + 1)));
  }
  return pending.length;
}

async function batchGetFriendships(viewerEmail, friendEmails) {
  const items = [];
  for (let offset = 0; offset < friendEmails.length; offset += 100) {
    let keys = friendEmails.slice(offset, offset + 100).map(email => ({
      userEmail: { S: viewerEmail },
      friendEmail: { S: email }
    }));
    for (let attempt = 0; keys.length && attempt < 4; attempt += 1) {
      const result = await db.send(new BatchGetItemCommand({
        RequestItems: {
          [friendsTable]: {
            Keys: keys,
            ConsistentRead: true,
            ProjectionExpression: "friendEmail, #status",
            ExpressionAttributeNames: { "#status": "status" }
          }
        }
      }));
      items.push(...(result.Responses?.[friendsTable] || []));
      keys = result.UnprocessedKeys?.[friendsTable]?.Keys || [];
    }
  }
  return items;
}

async function isBlockedPair(viewerEmail, memberEmail) {
  if (!viewerEmail || !memberEmail || viewerEmail === memberEmail) return false;
  const relationship = await db.send(new GetItemCommand({
    TableName: friendsTable,
    Key: { userEmail: { S: viewerEmail }, friendEmail: { S: memberEmail } },
    ConsistentRead: true,
    ProjectionExpression: "#status",
    ExpressionAttributeNames: { "#status": "status" }
  }));
  return ["blocked", "blocked_by"].includes(relationship.Item?.status?.S);
}

const sha256 = value =>
  createHash("sha256").update(value).digest("hex");

const randomValue = () =>
  randomBytes(32).toString("hex");

const encodeAws = value => encodeURIComponent(value).replace(/[!'()*]/g, character => "%" + character.charCodeAt(0).toString(16).toUpperCase());
const hmac = (key, value, encoding) => createHmac("sha256", key).update(value).digest(encoding);
function signedMediaUrl(key, expires = 900, responseHeaders = {}) {
  if (!mediaBucket || !key) return "";
  // Viewing media goes through the CDN (same URL for hours, so it caches); downloads with a filename stay on S3.
  if (!Object.keys(responseHeaders).length) { const cdn = mediaCdn.url(key); if (cdn) return cdn; }
  const region = process.env.AWS_REGION, access = process.env.AWS_ACCESS_KEY_ID, secret = process.env.AWS_SECRET_ACCESS_KEY, token = process.env.AWS_SESSION_TOKEN;
  const date = new Date(), stamp = date.toISOString().replace(/[:-]|\.\d{3}/g, ""), day = stamp.slice(0, 8), scope = `${day}/${region}/s3/aws4_request`;
  const host = `${mediaBucket}.s3.${region}.amazonaws.com`, uri = "/" + key.split("/").map(encodeAws).join("/");
  const responseQuery = Object.entries(responseHeaders).filter(([name, value]) => /^response-[a-z-]+$/.test(name) && value);
  const query = [["X-Amz-Algorithm", "AWS4-HMAC-SHA256"], ["X-Amz-Credential", `${access}/${scope}`], ["X-Amz-Date", stamp], ["X-Amz-Expires", String(expires)], ["X-Amz-Security-Token", token], ["X-Amz-SignedHeaders", "host"], ...responseQuery].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0).map(([name, value]) => `${encodeAws(name)}=${encodeAws(value)}`).join("&");
  const canonical = `GET\n${uri}\n${query}\nhost:${host}\n\nhost\nUNSIGNED-PAYLOAD`, toSign = `AWS4-HMAC-SHA256\n${stamp}\n${scope}\n${sha256(canonical)}`;
  const signing = hmac(hmac(hmac(hmac("AWS4" + secret, day), region), "s3"), "aws4_request"), signature = hmac(signing, toSign, "hex");
  return `https://${host}${uri}?${query}&X-Amz-Signature=${signature}`;
}

// A signed upload (PUT) into the media bucket, the same signature as signedMediaUrl: only the Auth API's own folders
// for it (SIGMUND-DOCS: users/<prefix>/sigmund/). The browser sends the file's type; the server checks it when it reads.
function signedMediaPut(key, expires = 900) {
  if (!mediaBucket || !key) return "";
  const region = process.env.AWS_REGION, access = process.env.AWS_ACCESS_KEY_ID, secret = process.env.AWS_SECRET_ACCESS_KEY, token = process.env.AWS_SESSION_TOKEN;
  const date = new Date(), stamp = date.toISOString().replace(/[:-]|\.\d{3}/g, ""), day = stamp.slice(0, 8), scope = `${day}/${region}/s3/aws4_request`;
  const host = `${mediaBucket}.s3.${region}.amazonaws.com`, uri = "/" + key.split("/").map(encodeAws).join("/");
  const query = [["X-Amz-Algorithm", "AWS4-HMAC-SHA256"], ["X-Amz-Credential", `${access}/${scope}`], ["X-Amz-Date", stamp], ["X-Amz-Expires", String(expires)], ["X-Amz-Security-Token", token], ["X-Amz-SignedHeaders", "host"]].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0).map(([name, value]) => `${encodeAws(name)}=${encodeAws(value)}`).join("&");
  const canonical = `PUT\n${uri}\n${query}\nhost:${host}\n\nhost\nUNSIGNED-PAYLOAD`, toSign = `AWS4-HMAC-SHA256\n${stamp}\n${scope}\n${sha256(canonical)}`;
  const signing = hmac(hmac(hmac(hmac("AWS4" + secret, day), region), "s3"), "aws4_request"), signature = hmac(signing, toSign, "hex");
  return `https://${host}${uri}?${query}&X-Amz-Signature=${signature}`;
}

function epkDownloadName(value, key) {
  const extension = String(key || "").match(/\.(jpg|png|webp|pdf)$/i)?.[0]?.toLowerCase() || "";
  const base = String(value || "press-material").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9._ -]+/g, "-").replace(/[\r\n"\\/]+/g, "-").replace(/\s+/g, " ").trim().slice(0, 120) || "press-material";
  return base.toLowerCase().endsWith(extension) ? base : `${base}${extension}`;
}

function validEpkQrUrl(value) {
  let url;
  try { url = new URL(String(value || "")); } catch { return false; }
  if (url.origin !== allowedOrigin || url.pathname !== "/epk.html") return false;
  const parameters = [...url.searchParams.entries()];
  if (parameters.length !== 1) return false;
  const [kind, identifier] = parameters[0];
  const fragment = new URLSearchParams(url.hash.slice(1));
  if (kind === "id") return /^[a-z0-9-]{3,64}$/.test(identifier) && !url.hash;
  if (!/^(share|outreach)$/.test(kind) || fragment.size !== 1 || !fragment.has("token")) return false;
  if (!/^[a-f0-9]{64}$/.test(fragment.get("token") || "")) return false;
  return kind === "share" ? /^[a-z0-9-]{3,64}$/.test(identifier) : /^[a-f0-9]{32}$/.test(identifier);
}

async function epkQr(event) {
  const origin = event.headers?.origin;
  const headers = { ...corsHeaders(origin), "content-type": "image/svg+xml; charset=utf-8", "cache-control": "no-store, private" };
  if (!allowedOrigins.has(origin)) return { statusCode: 404, headers, body: "EPK link not found." };
  const url = String(parseJsonBody(event)?.url || "");
  if (!validEpkQrUrl(url)) return { statusCode: 400, headers, body: "The EPK link is not valid." };
  const body = await QRCode.toString(url, { type: "svg", errorCorrectionLevel: "M", margin: 2, width: 512 });
  return { statusCode: 200, headers, body };
}

function corsHeaders(origin) {
  const headers = {
    ...securityHeaders,
    "content-type": "application/json",
    "cache-control": "no-store",
    "vary": "Origin"
  };

  if (allowedOrigins.has(origin)) {
    headers["access-control-allow-origin"] = origin;
    headers["access-control-allow-credentials"] = "true";
  }

  return headers;
}

function redirect(location, cookies = []) {
  return {
    statusCode: 302,
    headers: {
      ...securityHeaders,
      location,
      "cache-control": "no-store",
      "referrer-policy": "no-referrer"
    },
    cookies
  };
}

function errorResponse(statusCode, message, cookies = []) {
  return {
    statusCode,
    headers: {
      ...securityHeaders,
      "content-type": "application/json",
      "cache-control": "no-store"
    },
    cookies,
    body: JSON.stringify({ error: message })
  };
}

function getCookie(event, name) {
  const allCookies = [
    ...(Array.isArray(event.cookies) ? event.cookies : []),
    event.headers?.cookie || ""
  ];

  for (const cookieHeader of allCookies) {
    for (const part of cookieHeader.split(";")) {
      const trimmed = part.trim();
      if (trimmed.startsWith(name + "=")) {
        return trimmed.substring(name.length + 1);
      }
    }
  }

  return null;
}

function getSessionId(event) {
  const authorization = event.headers?.authorization || event.headers?.Authorization || "";
  const bearer = /^Bearer\s+([a-f0-9]{64})$/i.exec(authorization)?.[1];
  const value = bearer || getCookie(event, sessionCookieName);
  return value && /^[a-f0-9]{64}$/.test(value)
    ? value
    : null;
}

const requestLanguage = event => String(event?.headers?.["accept-language"] || event?.headers?.["Accept-Language"] || "").slice(0, 200);

function sessionDeviceLabel(event) {
  const value = String(event?.headers?.["user-agent"] || event?.headers?.["User-Agent"] || "");
  const browser = /Edg\//.test(value) ? "Edge" : /Firefox\//.test(value) ? "Firefox" : /CriOS\//.test(value) ? "Chrome" : /Chrome\//.test(value) ? "Chrome" : /Safari\//.test(value) ? "Safari" : "Browser";
  const device = /Android/i.test(value) ? "Android" : /iPhone|iPad|iPod/i.test(value) ? "iPhone or iPad" : /Windows/i.test(value) ? "Windows" : /Macintosh|Mac OS X/i.test(value) ? "Mac" : /Linux/i.test(value) ? "Linux" : "device";
  return `${browser} on ${device}`.slice(0, 80);
}

function secureCookie(name, value, maxAge) {
  return (
    name + "=" + value +
    "; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=" +
    maxAge
  );
}

function clearCookie(name) {
  return secureCookie(name, "", 0);
}

function safeEqual(a, b) {
  if (
    typeof a !== "string" ||
    typeof b !== "string"
  ) {
    return false;
  }

  const first = Buffer.from(a);
  const second = Buffer.from(b);

  if (first.length !== second.length) {
    return false;
  }

  return timingSafeEqual(first, second);
}

// VERIFY COGNITO ID TOKEN DIGITAL SIGNATURE
async function verifyIdToken(token, expectedNonce, expectedSub) {
  if (typeof token !== "string" || token.length > 20000) {
    throw new Error("Invalid identity token");
  }

  const parts = token.split(".");

  if (parts.length !== 3) {
    throw new Error("Invalid identity token structure");
  }

  let header;
  let claims;

  try {
    header = JSON.parse(
      Buffer.from(parts[0], "base64url").toString("utf8")
    );

    claims = JSON.parse(
      Buffer.from(parts[1], "base64url").toString("utf8")
    );
  } catch {
    throw new Error("Invalid identity token encoding");
  }

  if (
    header.alg !== "RS256" ||
    typeof header.kid !== "string" ||
    !header.kid
  ) {
    throw new Error("Unsupported identity token signature");
  }

  const jwksUrl = issuer + "/.well-known/jwks.json";

  const jwksResponse = await fetch(jwksUrl, {
    signal: AbortSignal.timeout(8000)
  });

  if (!jwksResponse.ok) {
    throw new Error("Unable to obtain Cognito signing keys");
  }

  const jwks = await jwksResponse.json();

  if (!Array.isArray(jwks.keys)) {
    throw new Error("Invalid Cognito signing keys");
  }

  const jwk = jwks.keys.find(key =>
    key.kid === header.kid &&
    key.kty === "RSA" &&
    key.use === "sig" &&
    key.alg === "RS256"
  );

  if (!jwk) {
    throw new Error("Cognito signing key not found");
  }

  const publicKey = createPublicKey({
    key: jwk,
    format: "jwk"
  });

  const signedContent = Buffer.from(
    parts[0] + "." + parts[1]
  );

  const signature = Buffer.from(parts[2], "base64url");

  const validSignature = verify(
    "RSA-SHA256",
    signedContent,
    publicKey,
    signature
  );

  if (!validSignature) {
    throw new Error("Invalid Cognito token signature");
  }

  const currentTime = now();

  if (
    claims.iss !== issuer ||
    claims.aud !== clientId ||
    claims.token_use !== "id" ||
    claims.nonce !== expectedNonce ||
    claims.sub !== expectedSub ||
    typeof claims.sub !== "string" ||
    !claims.sub ||
    !Number.isInteger(claims.exp) ||
    claims.exp <= currentTime ||
    !Number.isInteger(claims.iat) ||
    claims.iat > currentTime + 60 ||
    claims.iat > claims.exp
  ) {
    throw new Error("Identity token claims verification failed");
  }

  return claims;
}

// START SECURE COGNITO LOGIN OR SIGNUP
// Answer to join (owner 2026-11-18): after signup or login, a call invitee returns to the
// SYNC screen that redeems their invite. Only this exact path shape is accepted, never an
// arbitrary URL, so the parameter cannot be used as an open redirect.
function safeReturnPath(value) {
  const path = String(value || "");
  if (path === "/ops.html" || path === "/redeem.html" || path === "/numbers.html" || path === "/royalties.html" || path === "/social.html" || path === "/facebook-page.html" || path === "/sigmund-works.html" || path === "/post-gig.html" || path === "/flyer.html" || path === "/show-pack.html" || path === "/trademark.html" || path === "/sigmund-app" || path === "/sigmund-server.html") return path; // /sigmund-app is no page here: his own address (sigmundOrigin)
  // Sigmund sign-in: back to the connect screen after DanzStak sign-in (sigmund-oauth.mjs); only this exact shape.
  if (/^\/connect\.html\?req=[A-Za-z0-9_-]{43}$/.test(path)) return path;
  // The track list reminder: back to that gig's list (set-lists.js). Percent-encoded words only, so no other address fits.
  if (/^\/setlists\.html(\?gig=[A-Za-z0-9%._~*()'!-]{1,1500})?$/.test(path)) return path;
  return /^\/messages\.html\?invite=[A-Za-z0-9_-]{43}$/.test(path) ? path : "";
}

async function startLogin(mode = "login", legalAcceptanceId = "", returnPath = "", acceptLanguage = "", passCode = "", source = "", referral = "") {
  const state = randomValue();
  const verifier = randomValue();
  const nonce = randomValue();

  // This secret binds the OAuth request to this browser.
  const browserSecret = randomValue();

  const pendingItem = {
      sessionId: { S: sha256("oauth:" + state) },
      type: { S: "oauth_pending" },
      verifier: { S: verifier },
      nonce: { S: nonce },
      browserHash: { S: sha256(browserSecret) },
      expiresAt: { N: String(now() + loginHandoffSeconds) }
  };
  if (legalAcceptanceId) pendingItem.legalAcceptanceId = { S: legalAcceptanceId };
  if (safeReturnPath(returnPath)) pendingItem.returnPath = { S: safeReturnPath(returnPath) };
  if (mode === "reauth") pendingItem.reauthentication = { BOOL: true };
  if (mode === "signup" && validPassCode(passCode)) pendingItem.passCode = { S: passCode };
  if (mode === "signup") pendingItem.source = { S: sourceTag(source) }; // GROWTH part 3: counted once, only if the account is new
  // REFERRAL: an invite code from ?ref= or typed at sign-up. Kept only if it looks like one; checked at the callback.
  if (mode === "signup" && cleanReferralCode(referral)) pendingItem.referral = { S: cleanReferralCode(referral) };

  await db.send(new PutItemCommand({
    TableName: tableName,
    Item: pendingItem,
    ConditionExpression: "attribute_not_exists(sessionId)"
  }));

  const challenge = createHash("sha256")
    .update(verifier)
    .digest("base64url");

  const url = new URL(
    mode === "signup"
      ? "/signup"
      : mode === "reset"
        ? "/forgotPassword"
        : "/oauth2/authorize",
    cognitoDomain
  );

  url.searchParams.set("response_type", "code");
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("redirect_uri", callbackUrl);
  url.searchParams.set("scope", "openid email");
  url.searchParams.set("state", state);
  url.searchParams.set("nonce", nonce);
  url.searchParams.set("code_challenge", challenge);
  url.searchParams.set("code_challenge_method", "S256");
  // Never reuse Cognito's remembered-account chooser for an explicit DanzStak
  // login. Members must always receive a fresh credential prompt so they can
  // correct an address, switch accounts, or recover from a failed attempt.
  if (mode === "login" || mode === "reauth") url.searchParams.set("prompt", "login");
  // LANG 4d: Cognito's sign-in, sign-up and reset pages in the browser's language (managed login's own `lang`).
  const pageLanguage = cognitoLanguage(acceptLanguage);
  if (pageLanguage) url.searchParams.set("lang", pageLanguage);

  const browserCookie = secureCookie(
    oauthCookieName,
    browserSecret,
    loginHandoffSeconds
  );

  return redirect(url.toString(), [browserCookie]);
}

// Doors open for a limited number of accounts (signup-cap.mjs). Records live in the sessions table, without an expiry.
const seatValue = value => typeof value === "number" ? { N: String(value) } : { S: String(value) };
// A pass from the owner's "Let in" (spec 49 part 4): a one-time code in the let-in email's link, kept 30 days. Sign Up lets
// it through when every place is taken, the sign-in carries it, and the place check uses it once.
const validPassCode = code => /^[a-f0-9]{48}$/.test(String(code || ""));
const waitlistPassKey = code => ({ sessionId: { S: `waitlist-pass#${sha256(`waitlist-pass:${code}`)}` } });
async function waitlistPassValid(code) {
  if (!validPassCode(code)) return false;
  const found = await db.send(new GetItemCommand({ TableName: tableName, Key: waitlistPassKey(code), ConsistentRead: true }));
  return found.Item?.type?.S === "waitlist_pass" && Number(found.Item.expiresAt?.N || 0) > now();
}
const signupCap = createSignupCap({
  sha256,
  async usePass(code) {
    if (!validPassCode(code)) return false;
    try {
      await db.send(new DeleteItemCommand({ TableName: tableName, Key: waitlistPassKey(code), ConditionExpression: "attribute_exists(sessionId) AND expiresAt > :now", ExpressionAttributeValues: { ":now": { N: String(now()) } } }));
      return true;
    } catch (error) { if (error?.name === "ConditionalCheckFailedException") return false; throw error; }
  },
  log: (message, detail) => console.error(message, detail),
  async getItem(id) {
    const found = await db.send(new GetItemCommand({ TableName: tableName, Key: { sessionId: { S: id } }, ConsistentRead: true }));
    return found.Item ? Object.fromEntries(Object.entries(found.Item).map(([name, value]) => [name, value.N !== undefined ? Number(value.N) : value.S])) : null;
  },
  async putItem(id, fields, { onlyIfNew = false } = {}) {
    await db.send(new PutItemCommand({
      TableName: tableName,
      Item: { sessionId: { S: id }, ...Object.fromEntries(Object.entries(fields).map(([name, value]) => [name, seatValue(value)])) },
      ...(onlyIfNew ? { ConditionExpression: "attribute_not_exists(sessionId)" } : {})
    }));
  },
  async addOne(id, cap) {
    await db.send(new UpdateItemCommand({
      TableName: tableName, Key: { sessionId: { S: id } },
      UpdateExpression: "ADD #count :one", ConditionExpression: "attribute_exists(sessionId) AND #count < :cap",
      ExpressionAttributeNames: { "#count": "count" }, ExpressionAttributeValues: { ":one": { N: "1" }, ":cap": { N: String(cap) } }
    }));
  },
  async removeOne(id) {
    await db.send(new UpdateItemCommand({
      TableName: tableName, Key: { sessionId: { S: id } },
      UpdateExpression: "ADD #count :minus", ConditionExpression: "#count > :zero",
      ExpressionAttributeNames: { "#count": "count" }, ExpressionAttributeValues: { ":minus": { N: "-1" }, ":zero": { N: "0" } }
    }));
  },
  // Every account that exists when the limit starts keeps its place. The directory answers 60 at a time.
  async listAccounts() {
    let total = 0, token;
    for (let page = 0; page < 40; page++) {
      const result = await cognito.send(new ListUsersCommand({ UserPoolId: userPoolId, Limit: 60, AttributesToGet: [], ...(token ? { PaginationToken: token } : {}) }));
      total += result.Users?.length || 0;
      token = result.PaginationToken;
      if (!token) break;
    }
    return total;
  },
  async accountCreatedAt(sub) {
    if (!/^[a-f0-9-]{36}$/.test(String(sub))) return "";
    const result = await cognito.send(new ListUsersCommand({ UserPoolId: userPoolId, Filter: `sub = "${sub}"`, Limit: 1, AttributesToGet: [] }));
    const created = result.Users?.[0]?.UserCreateDate;
    return created ? new Date(created).toISOString() : "";
  }
});

// GET /signup/status: whether a place is free (the landing page asks before it offers Sign Up).
async function signupStatus(event) {
  const headers = corsHeaders(event.headers?.origin);
  const visit = visitField(event.queryStringParameters?.visit);
  if (visit) await ops.bump({ [visit]: 1 });
  const { open, left, gift } = await signupCap.status();
  // How many places are left, so the landing page can say so (owner 2026-12-03: "do what it takes to get users").
  return { statusCode: 200, headers: { ...headers, "cache-control": "no-store" }, body: JSON.stringify({ open, ...(Number.isFinite(left) ? { left } : {}), ...(open && gift ? { gift: true } : {}) }) };
}

// Owner dashboard (ops.mjs). Daily counts live in the sessions table, one record a day, removed after 120 days.
const opsNumber = value => value?.N !== undefined ? Number(value.N) : null;
let opsCloudWatch = null;
const cloudWatch = region => (opsCloudWatch ||= {})[region] ||= (() => {
  const { CloudWatchClient, GetMetricDataCommand, DescribeAlarmsCommand } = createRequire(import.meta.url)("@aws-sdk/client-cloudwatch");
  return { client: new CloudWatchClient({ region, maxAttempts: 2 }), Command: GetMetricDataCommand, Describe: DescribeAlarmsCommand };
})();
// The alarms from infrastructure/monitoring (spec 49 part 5): the app's in us-west-1, the mail ones in us-east-1 (SES).
async function opsAlarms() {
  const all = [];
  for (const region of ["us-west-1", "us-east-1"]) {
    const { client, Describe } = cloudWatch(region);
    const result = await client.send(new Describe({ AlarmNamePrefix: "DanzStak-", AlarmTypes: ["MetricAlarm"], MaxRecords: 100 }));
    for (const alarm of result.MetricAlarms || []) all.push({ name: alarm.AlarmName, state: alarm.StateValue });
  }
  return all;
}
async function opsMetrics(region, queries) {
  const { client, Command } = cloudWatch(region), end = new Date(), start = new Date(end.getTime() - 86400000);
  const result = await client.send(new Command({ StartTime: start, EndTime: end, MetricDataQueries: queries.map(({ id, namespace, name, dimensions = [], stat }) => ({ Id: id, ReturnData: true, MetricStat: { Metric: { Namespace: namespace, MetricName: name, Dimensions: dimensions }, Period: 86400, Stat: stat } })) }));
  return Object.fromEntries((result.MetricDataResults || []).map(item => [item.Id, item.Values?.length ? Number(item.Values[0]) : 0]));
}
const lambdaQueries = (prefix, functionName) => [["Errors", "Sum"], ["Invocations", "Sum"], ["Throttles", "Sum"], ["Duration", "p95"]].map(([name, stat]) => ({ id: `${prefix}${name.toLowerCase()}`, namespace: "AWS/Lambda", name, stat, dimensions: [{ Name: "FunctionName", Value: functionName }] }));
async function opsGithubRun(workflow) {
  const response = await fetch(`https://api.github.com/repos/danzstak/danzstak-web/actions/workflows/${workflow}/runs?per_page=1&branch=main`, { headers: { accept: "application/vnd.github+json", "user-agent": "DanzStak-ops" }, signal: AbortSignal.timeout(4000) });
  if (!response.ok) throw Object.assign(new Error("GitHub runs unavailable"), { name: "GitHubUnavailable" });
  const run = (await response.json()).workflow_runs?.[0];
  return run ? { number: Number(run.run_number) || null, status: String(run.status || ""), conclusion: String(run.conclusion || ""), at: String(run.updated_at || ""), url: /^https:\/\/github\.com\//.test(run.html_url || "") ? run.html_url : "" } : null;
}
// Owner admin (ops.mjs): the member list, finding one account, its balances, and Give credits.
const opsAttr = (user, name) => user?.Attributes?.find(attribute => attribute.Name === name)?.Value || "";
const opsClaim = value => String(value || "").normalize("NFKC").trim().replace(/\s+/g, " ").toLocaleLowerCase("en-US");
async function opsProfiles(emails) {
  const found = new Map(), unique = [...new Set(emails.filter(Boolean))];
  for (let index = 0; index < unique.length; index += 100) {
    let keys = unique.slice(index, index + 100).map(email => ({ userEmail: { S: email } }));
    for (let tries = 0; keys.length && tries < 4; tries += 1) {
      const result = await db.send(new BatchGetItemCommand({ RequestItems: { [settingsTable]: { Keys: keys, ProjectionExpression: "userEmail, profileName, profileHandle" } } }));
      for (const item of result.Responses?.[settingsTable] || []) found.set(item.userEmail.S, item);
      keys = result.UnprocessedKeys?.[settingsTable]?.Keys || [];
    }
  }
  return found;
}
const opsMember = (user, profile) => ({ userId: opsAttr(user, "sub"), name: profile?.profileName?.S || opsAttr(user, "name"), handle: String(profile?.profileHandle?.S || opsAttr(user, "preferred_username") || "").replace(/^@+/, ""), joined: user.UserCreateDate ? new Date(user.UserCreateDate).toISOString() : "", active: user.Enabled !== false, codePending: user.UserStatus === "UNCONFIRMED" });
async function opsUserBy(filter) { return (await cognito.send(new ListUsersCommand({ UserPoolId: userPoolId, Filter: filter, Limit: 1 }))).Users?.[0] || null; }
const opsNum = (item, field) => Number(item?.[field]?.N || 0);
// The balance updates a gift makes (Give credits and gift codes): the same fields a purchase adds to, in gifted* form.
function opsCreditItems(accountId, plan, at) {
  return plan.updates.map(({ partition = "", slot, add }) => {
    const names = Object.keys(add);
    return { Update: { TableName: toursTable, Key: { userId: { S: partition + accountId }, tourId: { S: slot } },
      UpdateExpression: `SET updatedAt = :at ADD ${names.map((name, index) => `#g${index} :g${index}`).join(", ")}`,
      ExpressionAttributeNames: Object.fromEntries(names.map((name, index) => [`#g${index}`, name])),
      ExpressionAttributeValues: { ":at": { S: at }, ...Object.fromEntries(names.map((name, index) => [`:g${index}`, { N: String(add[name]) }])) } } };
  });
}
function opsAdmin() {
  let membersCache = null, membersAt = 0;
  async function everyone() {
    if (membersCache && Date.now() - membersAt < 60000) return membersCache;
    const users = []; let token;
    do {
      const page = await cognito.send(new ListUsersCommand({ UserPoolId: userPoolId, Limit: 60, ...(token ? { PaginationToken: token } : {}) }));
      users.push(...(page.Users || [])); token = page.PaginationToken;
    } while (token && users.length < 5000);
    const profiles = await opsProfiles(users.map(user => opsAttr(user, "email").trim().toLowerCase()));
    membersCache = users.map(user => opsMember(user, profiles.get(opsAttr(user, "email").trim().toLowerCase()))); membersAt = Date.now();
    return membersCache;
  }
  return {
    async listMembers() {
      const paused = await opsMemberActions.pausedIds().catch(() => new Set());
      return (await everyone()).map(member => ({ ...member, paused: paused.has(member.userId) }));
    },
    async findAccount(query) {
      let user = null;
      if (/^[a-f0-9-]{36}$/.test(query)) user = await opsUserBy(`sub = "${query}"`);
      else if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(query)) user = await opsUserBy(`email = "${query.toLowerCase().replace(/["\\]/g, "")}"`);
      else {
        const handle = query.replace(/^@+/, "");
        if (!/^[A-Za-z0-9._]{2,24}$/.test(handle)) return null;
        const claim = await db.send(new GetItemCommand({ TableName: "DanzStak-ProfileNames", Key: { claim: { S: "handle#" + opsClaim(handle) } } }));
        const email = claim.Item?.userEmail?.S;
        if (email) user = await opsUserBy(`email = "${email.replace(/["\\]/g, "")}"`);
      }
      if (!user) return null;
      const email = opsAttr(user, "email").trim().toLowerCase();
      return opsMember(user, (await opsProfiles([email])).get(email));
    },
    async accountExists(sub) { return Boolean(await opsUserBy(`sub = "${sub.replace(/["\\]/g, "")}"`)); },
    async balances(userId) {
      const get = (partition, slot) => db.send(new GetItemCommand({ TableName: toursTable, Key: { userId: { S: partition + userId }, tourId: { S: slot } }, ConsistentRead: true })).then(found => found.Item || null);
      const [epk, emails, profile, shop, minutes, sends, questions] = await Promise.all([get("", "AI_EPK#CREDITS"), get("", OPS_BOOKING_SLOT), get("", "AI_PROFILE#CREDITS"), get("", "AI_SHOP#CREDITS"), get("call-translate#", "trial"), get("", OPS_SIGNAL_SEND_SLOT), get("", OPS_SIGMUND_EXTRA_SLOT)]);
      const shopBought = Math.max(0, opsNum(shop, "purchased") + opsNum(shop, "gifted") - opsNum(shop, "refunded"));
      return {
        aiEpk: opsNum(epk, "builds"),
        aiProfile: opsNum(profile, "purchased") + opsNum(profile, "gifted") - opsNum(profile, "refunded") > 0 ? 1 : 0,
        aiShop: Math.max(0, shopBought * 10 - opsNum(shop, "listingsUsed")),
        bookingEmails: opsNum(emails, "credits"),
        translationMinutes: Math.max(0, 10 + opsNum(minutes, "giftedMinutes") - opsNum(minutes, "minutes")),
        signalSends: Math.max(0, opsNum(sends, "sends") - opsNum(sends, "used")),
        sigmundQuestions: Math.max(0, opsNum(questions, "gifted") - opsNum(questions, "used"))
      };
    },
    async giveCredits({ accountId, plan, note, by, requestId, at }) {
      const items = opsCreditItems(accountId, plan, at);
      if (plan.ledger) items.push({ Put: { TableName: toursTable, Item: { userId: { S: accountId }, tourId: { S: `TOUR_MANAGER#LEDGER#${at}#gift-${requestId}` }, entryType: { S: "gift" }, paymentMethod: { S: "gift" }, delta: { N: String(plan.quantity) }, status: { S: "settled" }, description: { S: `${plan.quantity} booking email credits from DanzStak` }, createdAt: { S: at } } } });
      // The member hears about it in their bell (gift-notice.mjs), in the same transaction as the credits.
      const notice = giftNotice({ tableName: engagementNotificationsTable, email: await accountForSub(accountId), product: plan.product, quantity: plan.quantity, requestId, at });
      if (notice) items.push({ Put: notice });
      items.push({ Put: { TableName: toursTable, ConditionExpression: "attribute_not_exists(tourId)", Item: { userId: { S: "ops-log" }, tourId: { S: `credits#${requestId}` }, action: { S: "give_credits" }, product: { S: plan.product }, quantity: { N: String(plan.quantity) }, accountId: { S: accountId }, by: { S: by }, note: { S: note }, createdAt: { S: at } } } });
      await db.send(new TransactWriteItemsCommand({ TransactItems: items }));
    }
  };
}
// Paused accounts (spec 49 part 2). One record per paused account plus one index record listing them, so the admin
// page can mark paused members without reading a record per member.
const RESTRICTION_INDEX = RESTRICTION_PREFIX + "index";
async function accountRestriction(userId) {
  if (!/^[a-f0-9-]{36}$/.test(String(userId || ""))) return null;
  const found = await db.send(new GetItemCommand({ TableName: tableName, Key: { sessionId: { S: restrictionKey(userId) } }, ConsistentRead: true }));
  return restrictionOf(found.Item);
}
const opsLogLine = ({ action, accountId, reason, note, by, requestId, at }, extra = {}) => ({ Put: { TableName: toursTable, ConditionExpression: "attribute_not_exists(tourId)", Item: { userId: { S: "ops-log" }, tourId: { S: `action#${requestId}` }, action: { S: action }, accountId: { S: accountId }, reason: { S: reason }, ...(note ? { note: { S: note } } : {}), by: { S: by }, createdAt: { S: at }, ...extra } } });
const opsMemberActions = {
  restriction: accountRestriction,
  async pausedIds() {
    const found = await db.send(new GetItemCommand({ TableName: tableName, Key: { sessionId: { S: RESTRICTION_INDEX } }, ConsistentRead: true }));
    return new Set(found.Item?.paused?.SS || []);
  },
  async setRestriction(entry) {
    if (entry.paused) await sigmundOauth.disconnectAll(entry.accountId); // a pause ends connected AI apps too
    const key = { sessionId: { S: restrictionKey(entry.accountId) } }, index = { sessionId: { S: RESTRICTION_INDEX } };
    await db.send(new TransactWriteItemsCommand({ TransactItems: entry.paused ? [
      { Put: { TableName: tableName, Item: { ...key, type: { S: "account_restriction" }, status: { S: "paused" }, userId: { S: entry.accountId }, reason: { S: entry.reason }, at: { S: entry.at }, by: { S: entry.by } } } },
      { Update: { TableName: tableName, Key: index, UpdateExpression: "SET #type = :type ADD paused :id", ExpressionAttributeNames: { "#type": "type" }, ExpressionAttributeValues: { ":type": { S: "account_restriction_index" }, ":id": { SS: [entry.accountId] } } } },
      opsLogLine(entry)
    ] : [
      { Delete: { TableName: tableName, Key: key } },
      { Update: { TableName: tableName, Key: index, UpdateExpression: "SET #type = :type DELETE paused :id", ExpressionAttributeNames: { "#type": "type" }, ExpressionAttributeValues: { ":type": { S: "account_restriction_index" }, ":id": { SS: [entry.accountId] } } } },
      opsLogLine(entry)
    ] }));
  },
  // Ends every signed-in device of that account: the same two deletes a member's own "sign out other devices" makes.
  // The log line is written first and only once, so a double tap never runs it twice.
  async signOutEverywhere(entry) {
    await db.send(new PutItemCommand(opsLogLine(entry).Put));
    await sigmundOauth.disconnectAll(entry.accountId); // and every AI app connected with Sigmund sign-in
    let devices = 0, start;
    do {
      const page = await db.send(new QueryCommand({ TableName: sessionDevicesTable, KeyConditionExpression: "userId = :u", ExpressionAttributeValues: { ":u": { S: entry.accountId } }, ConsistentRead: true, ...(start ? { ExclusiveStartKey: start } : {}) }));
      for (const item of page.Items || []) {
        const sessionHash = item.sessionHash?.S || "";
        if (/^[a-f0-9]{64}$/.test(sessionHash)) {
          await db.send(new DeleteItemCommand({ TableName: tableName, Key: { sessionId: { S: sessionHash } }, ConditionExpression: "attribute_not_exists(sessionId) OR userId = :u", ExpressionAttributeValues: { ":u": { S: entry.accountId } } })).catch(error => { if (error?.name !== "ConditionalCheckFailedException") throw error; });
        }
        await db.send(new DeleteItemCommand({ TableName: sessionDevicesTable, Key: { userId: { S: entry.accountId }, deviceId: item.deviceId } }));
        devices += 1;
      }
      start = page.LastEvaluatedKey;
    } while (start && devices < 500);
    await db.send(new UpdateItemCommand({ TableName: toursTable, Key: { userId: { S: "ops-log" }, tourId: { S: `action#${entry.requestId}` } }, UpdateExpression: "SET devices = :d", ExpressionAttributeValues: { ":d": { N: String(devices) } } })).catch(() => {});
    return devices;
  },
  async readLog() {
    const lines = []; let start;
    do {
      const page = await db.send(new QueryCommand({ TableName: toursTable, KeyConditionExpression: "userId = :p", ExpressionAttributeValues: { ":p": { S: "ops-log" } }, ...(start ? { ExclusiveStartKey: start } : {}) }));
      for (const item of page.Items || []) lines.push({ action: item.action?.S, product: item.product?.S, quantity: Number(item.quantity?.N || 0), reason: item.reason?.S, note: item.note?.S, accountId: item.accountId?.S, by: item.by?.S, createdAt: item.createdAt?.S });
      start = page.LastEvaluatedKey;
    } while (start && lines.length < 2000);
    return lines;
  }
};

// The owner's lockdown switch (lockdown.mjs): one settings record, a log line for every change, and Sign everyone out.
const lockdown = createLockdown({
  async readSetting() {
    const found = await db.send(new GetItemCommand({ TableName: tableName, Key: { sessionId: { S: "ops#lockdown" } }, ConsistentRead: true }));
    return found.Item ? { level: Number(found.Item.level?.N || 0), at: found.Item.at?.S || "", by: found.Item.by?.S || "" } : null;
  },
  async saveLevel({ level, at, by, requestId, reason, note }) {
    await db.send(new TransactWriteItemsCommand({ TransactItems: [
      { Put: { TableName: tableName, Item: { sessionId: { S: "ops#lockdown" }, type: { S: "ops_lockdown" }, level: { N: String(level) }, at: { S: at }, by: { S: by } } } },
      opsLogLine({ action: "lockdown_set", accountId: "", reason, note: [`level ${level}`, note].filter(Boolean).join(" · "), by, requestId, at })
    ] }));
    // Locked first, then what waits at Facebook comes off (posts-held.mjs). It never holds the lock up; the hourly job goes on with what is left.
    if (level >= OUT_CLOSED) await Promise.race([facebook.holdAll({ deadline: Date.now() + 6000 }), new Promise(done => setTimeout(done, 8000))]).catch(error => console.error("Posts not held in the lockdown", { reason: error?.name || "Error" }));
  },
  // The lockdown code: only its salted hash, in its own record; changing it writes a log line (never the code).
  async readCode() {
    const found = await db.send(new GetItemCommand({ TableName: tableName, Key: { sessionId: { S: "ops#lockdown-code" } }, ConsistentRead: true }));
    return found.Item ? { hash: found.Item.hash?.S || "", salt: found.Item.salt?.S || "", wrong: Number(found.Item.wrong?.N || 0), waitUntil: Number(found.Item.waitUntil?.N || 0) } : null;
  },
  async saveCode({ hash, salt, at, by, requestId, reason, changed }) {
    await db.send(new TransactWriteItemsCommand({ TransactItems: [
      { Put: { TableName: tableName, Item: { sessionId: { S: "ops#lockdown-code" }, type: { S: "ops_lockdown_code" }, hash: { S: hash }, salt: { S: salt }, at: { S: at }, by: { S: by }, wrong: { N: "0" }, waitUntil: { N: "0" } } } },
      opsLogLine({ action: "lockdown_code", accountId: "", reason, note: changed ? "changed" : "chosen", by, requestId, at })
    ] }));
  },
  async saveWrong({ wrong, waitUntil }) {
    await db.send(new UpdateItemCommand({ TableName: tableName, Key: { sessionId: { S: "ops#lockdown-code" } }, UpdateExpression: "SET #wrong = :w, #wait = :u", ConditionExpression: "attribute_exists(#hash)", ExpressionAttributeNames: { "#wrong": "wrong", "#wait": "waitUntil", "#hash": "hash" }, ExpressionAttributeValues: { ":w": { N: String(wrong) }, ":u": { N: String(waitUntil) } } }));
  },
  // Ends every signed-in device except the owners' and the one asking, for up to 20 seconds a run (run again to go on).
  // The log line is written first and once per tap, so a double tap never runs it twice.
  async signOutAll({ by, keepSession, requestId, reason, note, at }) {
    await db.send(new PutItemCommand(opsLogLine({ action: "lockdown_signout", accountId: "", reason, note, by, requestId, at }).Put));
    // Member by member from Admin's member list, each one's devices read the way "sign out other devices" reads them.
    const deadline = Date.now() + 20000, members = await opsAdmin().listMembers();
    let devices = 0, more = false;
    for (const member of members) {
      const userId = String(member.userId || "");
      if (!/^[a-f0-9-]{36}$/.test(userId) || await ops.isOwner(userId)) continue;
      if (Date.now() > deadline) { more = true; break; }
      let start;
      do {
        const page = await db.send(new QueryCommand({ TableName: sessionDevicesTable, KeyConditionExpression: "userId = :u", ExpressionAttributeValues: { ":u": { S: userId } }, ConsistentRead: true, ...(start ? { ExclusiveStartKey: start } : {}) }));
        for (const item of page.Items || []) {
          const sessionHash = item.sessionHash?.S || "";
          if (sessionHash === keepSession) continue;
          if (/^[a-f0-9]{64}$/.test(sessionHash)) await db.send(new DeleteItemCommand({ TableName: tableName, Key: { sessionId: { S: sessionHash } }, ConditionExpression: "attribute_not_exists(sessionId) OR userId = :u", ExpressionAttributeValues: { ":u": { S: userId } } })).catch(error => { if (error?.name !== "ConditionalCheckFailedException") throw error; });
          await db.send(new DeleteItemCommand({ TableName: sessionDevicesTable, Key: { userId: { S: userId }, deviceId: item.deviceId } }));
          devices += 1;
        }
        start = page.LastEvaluatedKey;
      } while (start);
    }
    await db.send(new UpdateItemCommand({ TableName: toursTable, Key: { userId: { S: "ops-log" }, tourId: { S: `action#${requestId}` } }, UpdateExpression: "SET devices = :d", ExpressionAttributeValues: { ":d": { N: String(devices) } } }));
    return { devices, more };
  },
  authenticate: event => getAuthenticatedSession(event, { touch: false }),
  isOwner: userId => ops.isOwner(userId),
  corsHeaders, language: event => requestLanguage(event),
  log: (message, errorName) => console.error(message, { errorName })
});

const opsReports = {
  async listReports() {
    const rows = []; let start;
    do {
      const page = await db.send(new QueryCommand({ TableName: toursTable, KeyConditionExpression: "userId = :p", ExpressionAttributeValues: { ":p": { S: "ops-reports" } }, ...(start ? { ExclusiveStartKey: start } : {}) }));
      for (const item of page.Items || []) rows.push({ key: item.tourId.S, reportId: item.reportId?.S, status: item.status?.S || "open", outcome: item.outcome?.S, reason: item.reason?.S, details: item.details?.S, targetType: item.targetType?.S, postId: item.postId?.S, groupId: item.groupId?.S, gigId: item.gigId?.S, gigText: item.gigText?.S, reportedUserId: item.reportedUserId?.S, createdAt: item.createdAt?.S, closedAt: item.closedAt?.S });
      start = page.LastEvaluatedKey;
    } while (start && rows.length < 2000);
    return rows;
  },
  async postPreview(postId) {
    if (!/^[a-f0-9-]{36}$/.test(String(postId || ""))) return null;
    const found = (await db.send(new GetItemCommand({ TableName: postsTable, Key: { postId: { S: postId } }, ConsistentRead: true }))).Item;
    if (!found) return null;
    const picture = found.mediaType?.S === "video" ? found.posterKey?.S : found.mediaKey?.S;
    return { text: String(found.content?.S || ""), mediaType: found.mediaType?.S || "", mediaUrl: picture ? signedMediaUrl(picture, 3600) : "" };
  },
  async closeReports({ reports, outcome, at, ...entry }) {
    const items = reports.slice(0, 20).map(report => ({ Update: { TableName: toursTable, Key: { userId: { S: "ops-reports" }, tourId: { S: report.key } }, UpdateExpression: "SET #status = :closed, outcome = :outcome, closedAt = :at", ConditionExpression: "#status = :open", ExpressionAttributeNames: { "#status": "status" }, ExpressionAttributeValues: { ":closed": { S: "closed" }, ":open": { S: "open" }, ":outcome": { S: outcome }, ":at": { S: at } } } }));
    items.push(opsLogLine({ ...entry, at }, { reportIds: { SS: reports.slice(0, 20).map(report => report.reportId) }, ...(entry.postId ? { postId: { S: entry.postId } } : {}) }));
    await db.send(new TransactWriteItemsCommand({ TransactItems: items }));
    for (const report of reports.slice(0, 20)) await db.send(new UpdateItemCommand({ TableName: reportsTable, Key: { reportId: { S: report.reportId } }, UpdateExpression: "SET #status = :closed, outcome = :outcome, closedAt = :at", ExpressionAttributeNames: { "#status": "status" }, ExpressionAttributeValues: { ":closed": { S: "closed" }, ":outcome": { S: outcome }, ":at": { S: at } } })).catch(error => console.error("Report row could not be closed", { errorName: error?.name || "Error" }));
  },
  // The post goes through Delete everywhere as its author; then the author is told why, in their language.
  async takeDown({ postId, gigId, reason }) {
    if (gigId) return postedGigs.takeDown(gigId);
    const found = (await db.send(new GetItemCommand({ TableName: postsTable, Key: { postId: { S: postId } }, ConsistentRead: true }))).Item;
    if (!found) return { gone: true };
    const authorId = found.userId?.S || "", excerpt = found.content?.S || "", authorEmail = found.userEmail?.S || "";
    const result = await deleteSecurePost({ headers: {} }, { authorId, postId });
    if (JSON.parse(result.body || "{}").deleted !== true) return { gone: false };
    if (authorEmail) {
      try {
        const notice = takeDownEmail(memberLanguage({ saved: await savedLanguage(authorEmail) }), reason, excerpt);
        await ses.send(new SendEmailCommand({ FromEmailAddress: "DanzStak Support <support@danzstak.com>", Destination: { ToAddresses: [authorEmail] }, Content: { Simple: { Subject: { Data: notice.subject, Charset: "UTF-8" }, Body: { Text: { Data: notice.text, Charset: "UTF-8" } } } } }));
      } catch (error) { console.error("Take-down notice could not be sent", { errorName: error?.name || "Error" }); }
    }
    return { gone: true };
  }
};

const opsWaitlist = {
  async readWaitlist() {
    const rows = []; let start;
    do {
      const page = await db.send(new QueryCommand({ TableName: toursTable, KeyConditionExpression: "userId = :p", ExpressionAttributeValues: { ":p": { S: "waitlist" } }, ...(start ? { ExclusiveStartKey: start } : {}) }));
      for (const item of page.Items || []) rows.push({ id: item.tourId.S, email: item.email?.S || "", language: item.language?.S || "en", createdAt: item.createdAt?.S, letInAt: item.letInAt?.S });
      start = page.LastEvaluatedKey;
    } while (start && rows.length < 20000);
    return rows;
  },
  // Let in: the pass (30 days), the row marked, the waiting count down by one and the log line, together; then the email.
  async letIn({ row, at, ...entry }) {
    const code = randomBytes(24).toString("hex");
    await db.send(new TransactWriteItemsCommand({ TransactItems: [
      { Put: { TableName: tableName, Item: { ...waitlistPassKey(code), type: { S: "waitlist_pass" }, expiresAt: { N: String(now() + 30 * 86400) } } } },
      { Update: { TableName: toursTable, Key: { userId: { S: "waitlist" }, tourId: { S: row.id } }, UpdateExpression: "SET letInAt = :at", ConditionExpression: "attribute_exists(tourId) AND attribute_not_exists(letInAt)", ExpressionAttributeValues: { ":at": { S: at } } } },
      { Update: { TableName: tableName, Key: { sessionId: { S: `${SEAT_COUNTER_ID}-waitlist` } }, UpdateExpression: "ADD #count :minus", ConditionExpression: "#count > :zero", ExpressionAttributeNames: { "#count": "count" }, ExpressionAttributeValues: { ":minus": { N: "-1" }, ":zero": { N: "0" } } } },
      opsLogLine({ ...entry, at })
    ] }));
    try {
      const mail = letInEmail(row.language, code);
      await ses.send(new SendEmailCommand({ FromEmailAddress: "DanzStak <support@danzstak.com>", Destination: { ToAddresses: [row.email] }, Content: { Simple: { Subject: { Data: mail.subject, Charset: "UTF-8" }, Body: { Text: { Data: mail.text, Charset: "UTF-8" } } } } }));
    } catch (error) { console.error("Waitlist let-in email could not be sent", { errorName: error?.name || "Error" }); }
  },
  async removeFromWaitlist({ row, at, ...entry }) {
    await db.send(new TransactWriteItemsCommand({ TransactItems: [
      { Delete: { TableName: toursTable, Key: { userId: { S: "waitlist" }, tourId: { S: row.id } }, ConditionExpression: "attribute_exists(tourId)" } },
      ...(row.letInAt ? [] : [{ Update: { TableName: tableName, Key: { sessionId: { S: `${SEAT_COUNTER_ID}-waitlist` } }, UpdateExpression: "ADD #count :minus", ConditionExpression: "#count > :zero", ExpressionAttributeNames: { "#count": "count" }, ExpressionAttributeValues: { ":minus": { N: "-1" }, ":zero": { N: "0" } } } }]),
      opsLogLine({ ...entry, at })
    ] }));
  }
};

// Gift codes (F24). The table keeps only a keyed hash of each code (HMAC with the phone-verification pepper, its own
// "gift-code:" prefix), so the codes can't be read back from it; the owner sees each one once, when it is made.
const giftCodeKey = async code => createHmac("sha256", await phoneVerificationSecret()).update(`gift-code:${code}`).digest("hex");
const giftRow = item => item ? { id: item.tourId.S, kind: item.kind?.S, tail: item.tail?.S || "", state: item.state?.S || "unused", createdAt: item.createdAt?.S, expiresAt: item.expiresAt?.S || "", redeemedBy: item.redeemedBy?.S || "", redeemedAt: item.redeemedAt?.S || "" } : null;
const opsCodes = {
  async makeCodes({ kind, count, expiresAt, by, requestId, at }) {
    const codes = [];
    while (codes.length < count) { const code = makeCode(randomBytes); if (!codes.includes(code)) codes.push(code); }
    const keys = await Promise.all(codes.map(giftCodeKey));
    await db.send(new TransactWriteItemsCommand({ TransactItems: [
      ...keys.map((key, index) => ({ Put: { TableName: toursTable, ConditionExpression: "attribute_not_exists(tourId)", Item: { userId: { S: GIFT_PARTITION }, tourId: { S: key }, kind: { S: kind }, tail: { S: codeTail(codes[index]) }, state: { S: "unused" }, batch: { S: requestId }, createdAt: { S: at }, expiresAt: { S: expiresAt }, createdBy: { S: by } } } })),
      { Put: { TableName: toursTable, ConditionExpression: "attribute_not_exists(tourId)", Item: { userId: { S: "ops-log" }, tourId: { S: `codes#${requestId}` }, action: { S: "make_codes" }, product: { S: kind }, quantity: { N: String(count) }, accountId: { S: "" }, by: { S: by }, createdAt: { S: at } } } }
    ] }));
    return codes.map((code, index) => ({ id: keys[index], code: formatCode(code), link: GIFT_LINK + formatCode(code) }));
  },
  async listCodes() {
    const rows = []; let start;
    do {
      const page = await db.send(new QueryCommand({ TableName: toursTable, KeyConditionExpression: "userId = :p", ExpressionAttributeValues: { ":p": { S: GIFT_PARTITION } }, ConsistentRead: true, ...(start ? { ExclusiveStartKey: start } : {}) }));
      rows.push(...(page.Items || []).map(giftRow));
      start = page.LastEvaluatedKey;
    } while (start && rows.length < 5000);
    return rows;
  },
  async cancelCode({ id, row, by, requestId, at }) {
    await db.send(new TransactWriteItemsCommand({ TransactItems: [
      { Update: { TableName: toursTable, Key: { userId: { S: GIFT_PARTITION }, tourId: { S: id } }, UpdateExpression: "SET #state = :cancelled, cancelledAt = :at, cancelledBy = :by", ConditionExpression: "#state = :unused", ExpressionAttributeNames: { "#state": "state" }, ExpressionAttributeValues: { ":cancelled": { S: "cancelled" }, ":unused": { S: "unused" }, ":at": { S: at }, ":by": { S: by } } } },
      { Put: { TableName: toursTable, ConditionExpression: "attribute_not_exists(tourId)", Item: { userId: { S: "ops-log" }, tourId: { S: `codes#${requestId}` }, action: { S: "cancel_code" }, product: { S: row.kind }, accountId: { S: "" }, note: { S: `…${row.tail}` }, by: { S: by }, createdAt: { S: at } } } }
    ] }));
  }
};
const giftRedeem = createGiftRedeem({
  authenticate: event => getAuthenticatedSession(event, { touch: false }),
  corsHeaders: event => corsHeaders(event.headers?.origin), allowedOrigins, giftPlan, keyOf: giftCodeKey,
  async readCode(key) {
    const found = await db.send(new GetItemCommand({ TableName: toursTable, Key: { userId: { S: GIFT_PARTITION }, tourId: { S: key } }, ConsistentRead: true }));
    return giftRow(found.Item);
  },
  // The code is used, the balances go up and one log line is written, together: a code can only ever give once.
  async redeem({ key, row, plan, accountId, at }) {
    await db.send(new TransactWriteItemsCommand({ TransactItems: [
      { Update: { TableName: toursTable, Key: { userId: { S: GIFT_PARTITION }, tourId: { S: key } }, UpdateExpression: "SET #state = :redeemed, redeemedBy = :who, redeemedAt = :at", ConditionExpression: "#state = :unused AND expiresAt > :at", ExpressionAttributeNames: { "#state": "state" }, ExpressionAttributeValues: { ":redeemed": { S: "redeemed" }, ":unused": { S: "unused" }, ":who": { S: accountId }, ":at": { S: at } } } },
      ...opsCreditItems(accountId, plan, at),
      { Put: { TableName: toursTable, ConditionExpression: "attribute_not_exists(tourId)", Item: { userId: { S: "ops-log" }, tourId: { S: `redeem#${key}` }, action: { S: "redeem_code" }, product: { S: row.kind }, quantity: { N: String(plan.quantity) }, accountId: { S: accountId }, by: { S: accountId }, note: { S: `…${row.tail}` }, createdAt: { S: at } } } }
    ] }));
  },
  // Ten tries an hour per account and per network (the network kept only as a keyed hash).
  async countTry(userId, event) {
    const hour = Math.floor(now() / 3600), pepper = await phoneVerificationSecret();
    const network = createHmac("sha256", pepper).update(`gift-try:${String(event.requestContext?.http?.sourceIp || "unknown")}`).digest("hex");
    for (const id of [`giftrate#a#${sha256(userId)}#${hour}`, `giftrate#n#${network}#${hour}`]) {
      try {
        await db.send(new UpdateItemCommand({ TableName: tableName, Key: { sessionId: { S: id } }, UpdateExpression: "SET #type = :type, expiresAt = :exp ADD tries :one", ConditionExpression: "attribute_not_exists(tries) OR tries < :max", ExpressionAttributeNames: { "#type": "type" }, ExpressionAttributeValues: { ":type": { S: "gift_rate" }, ":exp": { N: String((hour + 2) * 3600) }, ":one": { N: "1" }, ":max": { N: String(TRIES_PER_HOUR) } } }));
      } catch (error) { if (error?.name === "ConditionalCheckFailedException") return false; throw error; }
    }
    return true;
  },
  balances: userId => opsAdmin().balances(userId),
  log: (message, name, tail) => console.error(message, { errorName: name, ...(tail ? { codeEnd: tail } : {}) })
});

// The founding member gift (founding-gift.mjs): an AI EPK and an AI profile for every account in the first places.
const foundingKey = accountId => ({ userId: { S: FOUNDING_PARTITION }, tourId: { S: foundingTourId(accountId) } });
const foundingGift = createFoundingGift({
  tableName: toursTable, giftPlan, creditItems: opsCreditItems,
  transact: items => db.send(new TransactWriteItemsCommand({ TransactItems: items })),
  noticeFor: async (accountId, at) => giftNotice({ tableName: engagementNotificationsTable, email: await accountForSub(accountId), product: FOUNDING_NOTICE_PRODUCT, quantity: 1, requestId: foundingNoticeId(accountId), at }),
  async givenIds() {
    const ids = new Set(); let start;
    do {
      const page = await db.send(new QueryCommand({ TableName: toursTable, KeyConditionExpression: "userId = :p", ExpressionAttributeValues: { ":p": { S: FOUNDING_PARTITION } }, ProjectionExpression: "accountId", ...(start ? { ExclusiveStartKey: start } : {}) }));
      for (const item of page.Items || []) if (item.accountId?.S) ids.add(item.accountId.S);
      start = page.LastEvaluatedKey;
    } while (start);
    return ids;
  },
  // Every account that finished signing up (confirmed) and is enabled; the directory answers 60 at a time.
  async listAccounts() {
    const accounts = []; let token;
    for (let page = 0; page < 100; page++) {
      const result = await cognito.send(new ListUsersCommand({ UserPoolId: userPoolId, Limit: 60, ...(token ? { PaginationToken: token } : {}) }));
      for (const user of result.Users || []) {
        const id = user.Attributes?.find(attribute => attribute.Name === "sub")?.Value || "";
        accounts.push({ id, active: user.Enabled !== false && ["CONFIRMED", "EXTERNAL_PROVIDER"].includes(user.UserStatus) });
      }
      token = result.PaginationToken;
      if (!token) break;
    }
    return accounts;
  },
  async passSeat(accountId) {
    const found = await db.send(new GetItemCommand({ TableName: tableName, Key: { sessionId: { S: signupSeatId(sha256, accountId) } }, ConsistentRead: true }));
    return found.Item?.via?.S === "pass";
  },
  async getMarker(accountId) {
    const found = await db.send(new GetItemCommand({ TableName: toursTable, Key: foundingKey(accountId), ConsistentRead: true }));
    return found.Item ? { closedAt: found.Item.closedAt?.S || "" } : null;
  },
  async epkBuildsLeft(accountId) {
    const found = await db.send(new GetItemCommand({ TableName: toursTable, Key: { userId: { S: accountId }, tourId: { S: "AI_EPK#CREDITS" } }, ConsistentRead: true }));
    return Number(found.Item?.builds?.N || 0);
  },
  async closeCard(accountId, at) {
    await db.send(new UpdateItemCommand({ TableName: toursTable, Key: foundingKey(accountId), UpdateExpression: "SET closedAt = :at", ConditionExpression: "attribute_exists(tourId)", ExpressionAttributeValues: { ":at": { S: at } } }));
  },
  authenticate: event => getAuthenticatedSession(event, { touch: false }),
  corsHeaders, allowedOrigins,
  log: (message, detail) => console.error(message, detail)
});

// REFERRAL (referral.mjs): every member's invite code, who brought whom, and the credits at a friend's 75% profile.
async function referralAccount(accountId) {
  if (!/^[a-f0-9-]{36}$/.test(String(accountId || ""))) return null;
  const user = await opsUserBy(`sub = "${accountId}"`);
  if (!user) return null;
  return { user, email: opsAttr(user, "email").trim().toLowerCase(), active: user.Enabled !== false && ["CONFIRMED", "EXTERNAL_PROVIDER"].includes(user.UserStatus) };
}
const referral = createReferral({
  tableName: toursTable, giftPlan, creditItems: opsCreditItems, randomBytes, noticeTable: engagementNotificationsTable,
  transact: items => db.send(new TransactWriteItemsCommand({ TransactItems: items })),
  getItem: async key => (await db.send(new GetItemCommand({ TableName: toursTable, Key: key, ConsistentRead: true }))).Item || null,
  queryItems: async partition => (await queryAll({ TableName: toursTable, KeyConditionExpression: "userId = :p", ExpressionAttributeValues: { ":p": { S: partition } }, ConsistentRead: true })),
  account: referralAccount,
  // The values GET /profiles answers with (call-signaling), read from the same records, so 75% here is 75% on the page.
  async readProfile(accountId, known) {
    const found = known?.user ? known : await referralAccount(accountId);
    if (!found?.email) return null;
    const item = (await db.send(new GetItemCommand({ TableName: settingsTable, Key: { userEmail: { S: found.email } }, ConsistentRead: true }))).Item || {};
    const text = field => String(item[field]?.S || "");
    return {
      picture: text("profileAvatarKey") || opsAttr(found.user, "picture"), cover: text("profileCoverKey"),
      name: text("profileName") || opsAttr(found.user, "name") || opsAttr(found.user, "preferred_username") || "DanzStak member",
      handle: text("profileHandle") || opsAttr(found.user, "preferred_username") || "danzstak-member",
      bio: text("profileBio"), location: text("profileLocation"), story: text("profileStory"), website: text("profileWebsite")
    };
  },
  paused: async accountId => Boolean(await accountRestriction(accountId)),
  authenticate: event => getAuthenticatedSession(event, { touch: false }),
  corsHeaders, allowedOrigins,
  log: (message, detail) => console.error(message, detail)
});

// The member's published EPK: the act, genres and town, and its photo and logo (never a draft). The Signal and booked news.
async function signalEpkOf(userId) {
  const page = await db.send(new QueryCommand({ TableName: toursTable, KeyConditionExpression: "userId = :p", FilterExpression: "ownerId = :o", ExpressionAttributeValues: { ":p": { S: epkPublicPartition }, ":o": { S: userId } }, ProjectionExpression: "tourId, #plan, updatedAt", ExpressionAttributeNames: { "#plan": "plan" } }));
  const item = (page.Items || []).sort((a, b) => String(b.updatedAt?.S || "").localeCompare(String(a.updatedAt?.S || "")))[0];
  if (!item) return null;
  let kit = null; try { kit = JSON.parse(item.plan?.S || "null"); } catch { kit = null; }
  const entry = epkIndexEntry(item.tourId?.S || "", kit, item.updatedAt?.S);
  return entry ? { epkId: entry.publicId, act: entry.name, genres: entry.genres, hometown: entry.hometown, photoKey: entry.photoKey, logoKey: entry.logoKey } : null;
}
// LAUNCH-KIT part 4: a first booking is news, only with the artist's yes (booked-news.mjs). The booking is read from the
// member's saved workspace here, never from the page, so only a Confirmed booking can be announced.
async function bookedNewsBookings(userId) {
  const item = (await db.send(new GetItemCommand({ TableName: toursTable, Key: { userId: { S: userId }, tourId: { S: bookingWorkspaceId } }, ConsistentRead: true }))).Item;
  let venues = []; try { venues = item?.plan?.S ? JSON.parse(item.plan.S).venues || [] : []; } catch { venues = []; }
  return venues.filter(venue => venue && typeof venue === "object").map(venue => {
    const booking = venue.booking || {}, status = legacyBookingStatuses.get(booking.stage) || booking.status || booking.stage;
    return { id: pipelineVenueId(venue), name: String(venue.name || ""), address: String(venue.address || ""), status: String(status || ""), showDate: String(booking.showDate || "") };
  });
}
const bookedNews = createBookedNews({
  tableName: toursTable, postsTable, noticeTable: engagementNotificationsTable,
  transact: items => db.send(new TransactWriteItemsCommand({ TransactItems: items })),
  getItem: async (table, key) => (await db.send(new GetItemCommand({ TableName: table, Key: key, ConsistentRead: true }))).Item || null,
  readBookings: userId => bookedNewsBookings(userId),
  epkOf: userId => signalEpkOf(userId),
  nameOf: userId => newsActName(userId),
  async officialAccount() { const id = await danzstakNewsAccount(); const found = id ? await referralAccount(id) : null; return found?.email ? { id, email: found.email } : null; },
  async owners() { const subs = await listOwnerSubs(); const found = await Promise.all(subs.map(sub => referralAccount(sub).catch(() => null))); return found.map(account => account?.email).filter(Boolean); },
  isOwner: userId => ops.isOwner(userId),
  authenticate: event => getAuthenticatedSession(event, { touch: false }),
  corsHeaders: origin => corsHeaders(origin), allowedOrigins,
  paused: async userId => Boolean(await accountRestriction(userId)),
  newId: () => randomUUID(),
  log: (message, name) => console.warn(message, name)
});

// NEWS part 1: fan email lists (fan-list.mjs). One list per artist account, joined from a published EPK or the profile.
const fanEmailKey = async email => createHmac("sha256", await phoneVerificationSecret()).update(`fan-email:${email}`).digest("hex");
const fanRecord = item => item ? { artistId: item.userId.S.slice(5), emailKey: item.tourId.S, email: item.email?.S || "", status: item.status?.S || "pending", language: item.language?.S || "en", act: item.act?.S || "", unsubToken: item.unsubToken?.S || "", confirmToken: item.confirmToken?.S || "", memberId: item.memberId?.S || "", createdAt: item.createdAt?.S || "", confirmedAt: item.confirmedAt?.S || "" } : null;
const fanStore = {
  async get(artistId, emailKey) { return fanRecord((await db.send(new GetItemCommand({ TableName: toursTable, Key: { userId: { S: FAN_PARTITION(artistId) }, tourId: { S: emailKey } }, ConsistentRead: true }))).Item); },
  async put(record) {
    const item = { userId: { S: FAN_PARTITION(record.artistId) }, tourId: { S: record.emailKey }, email: { S: record.email }, status: { S: record.status }, language: { S: record.language }, act: { S: record.act || "" }, unsubToken: { S: record.unsubToken }, createdAt: { S: record.createdAt || new Date().toISOString() } };
    for (const field of ["confirmToken", "memberId", "confirmedAt"]) if (record[field]) item[field] = { S: record[field] };
    await db.send(new PutItemCommand({ TableName: toursTable, Item: item }));
  },
  async setStatus(artistId, emailKey, fields) {
    const names = {}, values = {}, sets = [];
    for (const [key, value] of Object.entries(fields)) { names[`#${key}`] = key; values[`:${key}`] = { S: String(value) }; sets.push(`#${key} = :${key}`); }
    await db.send(new UpdateItemCommand({ TableName: toursTable, Key: { userId: { S: FAN_PARTITION(artistId) }, tourId: { S: emailKey } }, UpdateExpression: "SET " + sets.join(", "), ConditionExpression: "attribute_exists(tourId)", ExpressionAttributeNames: names, ExpressionAttributeValues: values }));
  },
  async getToken(token) {
    const item = (await db.send(new GetItemCommand({ TableName: toursTable, Key: { userId: { S: FAN_TOKEN_PARTITION }, tourId: { S: token } }, ConsistentRead: true }))).Item;
    return item ? { kind: item.kind?.S, artistId: item.artistId?.S, emailKey: item.emailKey?.S, expiresAt: Number(item.expiresAt?.N || 0) } : null;
  },
  async putToken({ token, kind, artistId, emailKey, expiresAt }) {
    await db.send(new PutItemCommand({ TableName: toursTable, ConditionExpression: "attribute_not_exists(tourId)", Item: { userId: { S: FAN_TOKEN_PARTITION }, tourId: { S: token }, kind: { S: kind }, artistId: { S: artistId }, emailKey: { S: emailKey }, ...(expiresAt ? { expiresAt: { N: String(expiresAt) } } : {}) } }));
  },
  // Counts only: on the list, joined this week, waiting to confirm. Never an address.
  async counts(artistId, sinceIso) {
    const result = { fans: 0, thisWeek: 0, pending: 0 }; let start;
    do {
      const page = await db.send(new QueryCommand({ TableName: toursTable, KeyConditionExpression: "userId = :p", ExpressionAttributeValues: { ":p": { S: FAN_PARTITION(artistId) } }, ProjectionExpression: "#status, confirmedAt", ExpressionAttributeNames: { "#status": "status" }, ...(start ? { ExclusiveStartKey: start } : {}) }));
      for (const item of page.Items || []) {
        if (item.status?.S === "yes") { result.fans += 1; if ((item.confirmedAt?.S || "") >= sinceIso) result.thisWeek += 1; }
        else if (item.status?.S === "pending") result.pending += 1;
      }
      start = page.LastEvaluatedKey;
    } while (start);
    return result;
  }
};
const fanList = createFanList({
  onUnsubscribe: (artistId, newsId) => newsletter.unsubscribed(artistId, newsId),
  authenticate: event => getAuthenticatedSession(event, { touch: false }),
  accountEmail: userId => accountForSub(userId),
  corsHeaders: event => corsHeaders(event.headers?.origin), allowedOrigins,
  async target({ epk, member }) {
    if (epk) {
      if (!validEpkId(epk)) return null;
      const found = (await db.send(new GetItemCommand({ TableName: toursTable, Key: { userId: { S: epkPublicPartition }, tourId: { S: epk } } }))).Item;
      if (!found?.ownerId?.S) return null;
      let act = "";
      try { act = JSON.parse(found.plan?.S || "{}")?.artistName || ""; } catch { act = ""; }
      return { artistId: found.ownerId.S, act: cleanActName(act || String(found.name?.S || "").replace(/ EPK$/, "")) };
    }
    // DanzStak News (owner 9 Dec: "danzstak should be putting out a newsletter every 7-10 days"): the list of
    // DanzStak's own account (@danzstak), joined from Mix and Edit profile.
    if (member === "danzstak") { const official = await danzstakNewsAccount(); return official ? { artistId: official, act: "DanzStak" } : null; }
    // Every member has a list (owner 9 Dec: "Anybody should be able to make a newsletter", no EPK needed).
    if (!/^[a-f0-9-]{36}$/.test(member || "")) return null;
    const email = await accountForSub(member);
    if (!email) return null;
    const profile = (await db.send(new GetItemCommand({ TableName: settingsTable, Key: { userEmail: { S: email } }, ProjectionExpression: "profileName" }))).Item;
    return { artistId: member, act: cleanActName(profile?.profileName?.S || "") };
  },
  store: fanStore,
  keyOf: fanEmailKey,
  randomToken: () => randomBytes(16).toString("hex"),
  async sendConfirm({ to, language, act, token }) {
    const mail = confirmEmail(language, act, token);
    await ses.send(new SendEmailCommand({ FromEmailAddress: "DanzStak <support@danzstak.com>", Destination: { ToAddresses: [to] }, Content: { Simple: { Subject: { Data: mail.subject, Charset: "UTF-8" }, Body: { Text: { Data: mail.text, Charset: "UTF-8" } } } } }));
  },
  // Signed-out joins: 10 an hour per network, 3 confirm emails a day per address (both kept only as keyed hashes).
  async countJoin(event, emailKey) {
    const hour = Math.floor(now() / 3600), day = Math.floor(now() / 86400), pepper = await phoneVerificationSecret();
    const network = createHmac("sha256", pepper).update(`fan-join:${String(event.requestContext?.http?.sourceIp || "unknown")}`).digest("hex");
    for (const [id, max, expires] of [[`fanrate#n#${network}#${hour}`, JOINS_PER_HOUR_PER_NETWORK, (hour + 2) * 3600], [`fanrate#e#${emailKey}#${day}`, CONFIRM_MAILS_PER_DAY_PER_ADDRESS, (day + 2) * 86400]]) {
      try {
        await db.send(new UpdateItemCommand({ TableName: tableName, Key: { sessionId: { S: id } }, UpdateExpression: "SET #type = :type, expiresAt = :exp ADD tries :one", ConditionExpression: "attribute_not_exists(tries) OR tries < :max", ExpressionAttributeNames: { "#type": "type" }, ExpressionAttributeValues: { ":type": { S: "fan_rate" }, ":exp": { N: String(expires) }, ":one": { N: "1" }, ":max": { N: String(max) } } }));
      } catch (error) { if (error?.name === "ConditionalCheckFailedException") return false; throw error; }
    }
    return true;
  },
  log: (message, name) => console.error(message, { errorName: name })
});

// NEWS part 2: newsletters to the fan list (newsletter.mjs). Free; one a day; batches with a brake.
const newsJson = (value, fallback) => { try { return value?.S ? JSON.parse(value.S) : fallback; } catch { return fallback; } };
const newsAttr = value => value?.N !== undefined ? Number(value.N) : value?.S ?? "";
const newsJob = item => item ? { artistId: item.userId.S.slice(5), id: item.tourId.S, act: newsAttr(item.act), subject: newsAttr(item.subject), text: newsAttr(item.text), status: newsAttr(item.status), total: newsAttr(item.total) || 0, sent: newsAttr(item.sent) || 0, bounced: newsAttr(item.bounced) || 0, complained: newsAttr(item.complained) || 0, cursor: newsAttr(item.cursor), day: newsAttr(item.day), sentToday: newsAttr(item.sentToday) || 0, createdAt: newsAttr(item.createdAt), finishedAt: newsAttr(item.finishedAt), stoppedFor: newsAttr(item.stoppedFor), resumeAt: newsAttr(item.resumeAt), leaseUntil: newsAttr(item.leaseUntil) || 0, stopAsked: newsAttr(item.stopAsked) || "", by: newsAttr(item.by), byName: newsAttr(item.byName), preheader: newsAttr(item.preheader), images: newsJson(item.images, []), tracks: newsJson(item.tracks, []), video: newsJson(item.video, null), button: newsJson(item.button, null), issue: newsAttr(item.issue) || 0, look: newsAttr(item.look) || "backstage", mix: newsAttr(item.mix), opens: newsAttr(item.opens) || 0, unsubs: newsAttr(item.unsubs) || 0, taps: Object.fromEntries(Object.entries(item).filter(([key]) => /^tap_[a-z]+_\d+$/.test(key)).map(([key, value]) => [key, Number(value.N || 0)])) } : null;
const newsKey = (artistId, id) => ({ userId: { S: NEWS_PARTITION(artistId) }, tourId: { S: id } });
const newsValue = value => typeof value === "number" ? { N: String(value) } : { S: String(value ?? "") };
const mimeWord = value => /^[\x20-\x7e]*$/.test(value) ? value : `=?UTF-8?B?${Buffer.from(value).toString("base64")}?=`;
async function newsActName(userId) {
  const email = await accountForSub(userId);
  if (!email) return "";
  const profile = (await db.send(new GetItemCommand({ TableName: settingsTable, Key: { userEmail: { S: email } }, ProjectionExpression: "profileName" }))).Item;
  return cleanActName(profile?.profileName?.S || "");
}
// NEWS part 3: labels, managers and agencies the artist adds by @username (news-senders.mjs).
const newsSenderAttr = (item, name) => item?.[name]?.S || "";
const newsSenderStore = {
  async senders(artistId) {
    const page = await db.send(new QueryCommand({ TableName: toursTable, KeyConditionExpression: "userId = :p", ExpressionAttributeValues: { ":p": { S: SENDERS_PARTITION(artistId) } }, ConsistentRead: true, Limit: 50 }));
    return (page.Items || []).map(item => ({ userId: item.tourId.S, name: newsSenderAttr(item, "name"), handle: newsSenderAttr(item, "handle"), addedAt: newsSenderAttr(item, "addedAt") }));
  },
  async sendsFor(senderId) {
    const page = await db.send(new QueryCommand({ TableName: toursTable, KeyConditionExpression: "userId = :p", ExpressionAttributeValues: { ":p": { S: SENDS_FOR_PARTITION(senderId) } }, ConsistentRead: true, Limit: 50 }));
    return (page.Items || []).map(item => ({ artistId: item.tourId.S, act: newsSenderAttr(item, "act"), addedAt: newsSenderAttr(item, "addedAt") }));
  },
  async add({ artistId, act, sender, at }) {
    try {
      await db.send(new TransactWriteItemsCommand({ TransactItems: [
        { Put: { TableName: toursTable, ConditionExpression: "attribute_not_exists(tourId)", Item: { userId: { S: SENDERS_PARTITION(artistId) }, tourId: { S: sender.userId }, name: { S: sender.name || "" }, handle: { S: sender.handle || "" }, addedAt: { S: at } } } },
        { Put: { TableName: toursTable, ConditionExpression: "attribute_not_exists(tourId)", Item: { userId: { S: SENDS_FOR_PARTITION(sender.userId) }, tourId: { S: artistId }, act: { S: act || "" }, addedAt: { S: at } } } }
      ] }));
      return true;
    } catch (error) { if (error?.name === "TransactionCanceledException") return false; throw error; }
  },
  async remove(artistId, senderId) {
    await db.send(new TransactWriteItemsCommand({ TransactItems: [
      { Delete: { TableName: toursTable, Key: { userId: { S: SENDERS_PARTITION(artistId) }, tourId: { S: senderId } } } },
      { Delete: { TableName: toursTable, Key: { userId: { S: SENDS_FOR_PARTITION(senderId) }, tourId: { S: artistId } } } }
    ] }));
  },
  async allowed(senderId, artistId) {
    return Boolean((await db.send(new GetItemCommand({ TableName: toursTable, Key: { userId: { S: SENDERS_PARTITION(artistId) }, tourId: { S: senderId } }, ConsistentRead: true }))).Item);
  }
};
// DanzStak's own account: the oldest account in the owner group (the official DanzStak profile), kept 10 minutes.
let danzstakNewsCache = { at: 0, id: "" };
async function danzstakNewsAccount() {
  if (danzstakNewsCache.id && Date.now() - danzstakNewsCache.at < 600000) return danzstakNewsCache.id;
  let id = "";
  try {
    const users = []; let token;
    do {
      const result = await cognito.send(new ListUsersInGroupCommand({ UserPoolId: userPoolId, GroupName: OPS_GROUP, Limit: 60, ...(token ? { NextToken: token } : {}) }));
      users.push(...(result.Users || [])); token = result.NextToken;
    } while (token);
    users.sort((a, b) => new Date(a.UserCreateDate || 0) - new Date(b.UserCreateDate || 0));
    const sub = users[0]?.Attributes?.find(attribute => attribute.Name === "sub")?.Value || "";
    id = /^[a-f0-9-]{36}$/.test(sub) ? sub : "";
  } catch (error) { console.error("DanzStak news account not found:", error.name); }
  danzstakNewsCache = { at: Date.now(), id };
  return id;
}
async function newsMemberByHandle(handle) {
  const claim = await db.send(new GetItemCommand({ TableName: "DanzStak-ProfileNames", Key: { claim: { S: "handle#" + opsClaim(handle) } } }));
  const email = claim.Item?.userEmail?.S;
  if (!email) return null;
  const user = await opsUserBy(`email = "${email.replace(/["\\]/g, "")}"`);
  if (!user) return null;
  const lower = opsAttr(user, "email").trim().toLowerCase();
  return opsMember(user, (await opsProfiles([lower])).get(lower));
}
const newsSenders = createNewsSenders({
  authenticate: event => getAuthenticatedSession(event, { touch: false }),
  corsHeaders: event => corsHeaders(event.headers?.origin), allowedOrigins,
  findMember: newsMemberByHandle,
  actOf: newsActName,
  paused: async userId => Boolean(await accountRestriction(userId)),
  store: newsSenderStore,
  log: (message, name) => console.error(message, { errorName: name })
});
// NEWS part 4: Sigmund writes the newsletter ($6.30 each, free with an AI EPK; news-ai.mjs). Made once the AI provider is loaded.
let newsAiShared = null;
async function newsAiHandler() {
  if (newsAiShared) return newsAiShared;
  await aiEpkHandler().catch(() => null); // loads the AI provider (the same one the AI EPK uses)
  return newsAiShared = createNewsAi({
    aiLog, db, commands: { GetItemCommand, TransactWriteItemsCommand, UpdateItemCommand, DeleteItemCommand, PutItemCommand }, tableName: toursTable, llm: aiLlmClient, limit: aiLimit(),
    // Owner 9 Dec: Sigmund's newsletters are free for a writer who owns an AI EPK.
    ownsAiEpk: async userId => ownsAiEpk((await db.send(new GetItemCommand({ TableName: toursTable, Key: { userId: { S: userId }, tourId: { S: AI_EPK_KEYS.credits } }, ConsistentRead: true }))).Item),
    kitOf: async artistId => { try { return JSON.parse((await db.send(new GetItemCommand({ TableName: toursTable, Key: { userId: { S: artistId }, tourId: { S: epkWorkspaceId } }, ConsistentRead: true }))).Item?.plan?.S || "null"); } catch { return null; } },
    log: (message, details) => console.warn(message, details)
  });
}
// The press kit in the club's own language (epk-languages.mjs).
let epkLanguagesShared = null;
async function epkLanguages(writer = false) {
  if (writer) await aiEpkHandler().catch(() => null); // loads the AI provider
  if (epkLanguagesShared && (!writer || epkLanguagesShared.llm === aiLlmClient)) return epkLanguagesShared.use;
  const planOf = Item => { try { return JSON.parse(Item?.plan?.S || "null"); } catch { return null; } }, read = async (userId, tourId) => (await db.send(new GetItemCommand({ TableName: toursTable, Key: { userId: { S: userId }, tourId: { S: tourId } }, ConsistentRead: true }))).Item;
  const llm = aiLlmClient, use = createEpkLanguages({
    db, commands: { GetItemCommand, UpdateItemCommand, DeleteItemCommand }, tableName: toursTable, llm, aiLog,
    limit: createAiLimit({ db, commands: { GetItemCommand, UpdateItemCommand }, tableName: toursTable, uses: 9 }),
    kitOf: async (userId, epk) => planOf(await read(userId, epkRecordId(epk))),
    publicKitOf: async (userId, epk) => { const own = await read(userId, epkRecordId(epk)); return own?.published?.BOOL === true && validEpkId(own.publicId?.S) ? planOf(await read(epkPublicPartition, own.publicId.S)) : null; },
    log: (message, details) => console.warn(message, details)
  });
  epkLanguagesShared = { llm, use };
  return use;
}
const epkOfTour = tourId => /^epk#([a-f0-9]{10})$/.exec(tourId || "")?.[1] || "main";
async function epkWordsRoute(event, method) {
  const headers = corsHeaders(event.headers?.origin), reply = (statusCode, data) => ({ statusCode, headers, body: JSON.stringify(data) });
  if (!allowedOrigins.has(event.headers?.origin)) return reply(403, { error: "Forbidden origin" });
  const userId = await getAuthenticatedUser(event); if (!userId) return reply(401, { error: "Authentication required." });
  const data = method === "POST" ? parseJsonBody(event) || {} : {}, epkId = epkIdOf(method === "POST" ? data.epkId : event.queryStringParameters?.epk); if (!epkId) return reply(400, { error: "Choose one of your EPKs." });
  const words = await epkLanguages(data.action === "make"), answer = method === "GET" ? await words.look(userId, epkId) : await words.act(userId, epkId, data);
  return reply(answer.status, answer.body);
}
const newsAi = {
  status: async (userId, artistId) => (await newsAiHandler()).status(userId, artistId),
  draft: async (userId, artistId, body) => (await newsAiHandler()).draft(userId, artistId, body),
  close: async (userId, artistId) => (await newsAiHandler()).close(userId, artistId)
};
const newsletter = createNewsletter({
  ai: newsAi,
  // Pictures (owner 9 Dec): the writer's own EPK-purpose uploads; a sent newsletter's pictures through GET /fans/img/….
  imagePrefix: userId => mediaOwnerPrefixForUser(userId),
  imageLink: (artistId, newsId, index) => `https://api.danzstak.com/fans/img/${artistId}/${newsId}/${index}`,
  // NEWS-DASHBOARD: counted taps and opens (counts only).
  tapLink: (artistId, newsId, kind, index) => `https://api.danzstak.com/fans/go/${artistId}/${newsId}/${kind}/${index}`,
  openLink: (artistId, newsId) => `https://api.danzstak.com/fans/o/${artistId}/${newsId}`,
  signImage: key => signedMediaUrl(key, 7 * 86400),
  epkUrlOf: async artistId => {
    const page = await db.send(new QueryCommand({ TableName: toursTable, KeyConditionExpression: "userId = :p", FilterExpression: "ownerId = :o", ExpressionAttributeValues: { ":p": { S: epkPublicPartition }, ":o": { S: artistId } }, ProjectionExpression: "tourId" }));
    const id = page.Items?.[0]?.tourId?.S || "";
    return /^[a-z0-9-]{6,64}$/i.test(id) ? `https://danzstak.com/e/${id}` : "";
  },
  authenticate: event => getAuthenticatedSession(event, { touch: false }),
  canSendFor: (senderId, artistId) => newsSenderStore.allowed(senderId, artistId),
  paused: async userId => Boolean(await accountRestriction(userId)),
  nameOf: newsActName,
  accountEmail: userId => accountForSub(userId),
  actOf: newsActName,
  corsHeaders: event => corsHeaders(event.headers?.origin), allowedOrigins,
  // A test has no list record: its link opens the unsubscribe page and changes nothing.
  // A sent newsletter's link names it (?n=), so its unsubscribes are counted against it.
  unsubscribeLink: (token, newsId) => fanUnsubscribeLink(token || "0".repeat(32)) + (newsId && /^[a-z0-9-]{8,40}$/.test(newsId) ? `?n=${newsId}` : ""),
  newId: ms => `${ms.toString(36).padStart(9, "0")}-${randomBytes(4).toString("hex")}`,
  store: {
    async fansPage(artistId, afterKey, limit) {
      const page = await db.send(new QueryCommand({ TableName: toursTable, KeyConditionExpression: "userId = :p", ExpressionAttributeValues: { ":p": { S: FAN_PARTITION(artistId) } }, ProjectionExpression: "tourId, email, #status, #language, unsubToken", ExpressionAttributeNames: { "#status": "status", "#language": "language" }, Limit: limit, ...(afterKey ? { ExclusiveStartKey: { userId: { S: FAN_PARTITION(artistId) }, tourId: { S: afterKey } } } : {}) }));
      return { items: (page.Items || []).map(item => ({ emailKey: item.tourId.S, email: item.email?.S || "", status: item.status?.S || "", language: item.language?.S || "en", unsubToken: item.unsubToken?.S || "" })), next: Boolean(page.LastEvaluatedKey) };
    },
    async fanCount(artistId) { return (await fanStore.counts(artistId, new Date().toISOString())).fans; },
    async latest(artistId) { return newsJob((await db.send(new QueryCommand({ TableName: toursTable, KeyConditionExpression: "userId = :p", ExpressionAttributeValues: { ":p": { S: NEWS_PARTITION(artistId) } }, ScanIndexForward: false, Limit: 1, ConsistentRead: true }))).Items?.[0]); },
    async getJob(artistId, id) { return newsJob((await db.send(new GetItemCommand({ TableName: toursTable, Key: newsKey(artistId, id), ConsistentRead: true }))).Item); },
    async createJob(job, gateUntilMs) {
      const item = { ...newsKey(job.artistId, job.id) };
      for (const field of ["act", "subject", "text", "status", "total", "sent", "bounced", "complained", "day", "sentToday", "createdAt", "preheader", "issue", "look", "mix"]) item[field] = newsValue(job[field]);
      for (const field of ["images", "tracks", "video", "button"]) if (job[field] && (!Array.isArray(job[field]) || job[field].length)) item[field] = { S: JSON.stringify(job[field]) };
      if (job.by) { item.by = { S: job.by }; item.byName = { S: job.byName || "" }; }
      try {
        await db.send(new TransactWriteItemsCommand({ TransactItems: [
          { Put: { TableName: toursTable, Item: { userId: { S: NEWS_GATE }, tourId: { S: job.artistId }, untilMs: { N: String(gateUntilMs) } }, ConditionExpression: "attribute_not_exists(tourId) OR untilMs < :now", ExpressionAttributeValues: { ":now": { N: String(Date.now()) } } } },
          { Put: { TableName: toursTable, Item: item, ConditionExpression: "attribute_not_exists(tourId)" } }
        ] }));
        return true;
      } catch (error) { if (error?.name === "TransactionCanceledException") return false; throw error; }
    },
    async claim(artistId, id, nowMs) {
      const nowSec = Math.floor(nowMs / 1000);
      try {
        const result = await db.send(new UpdateItemCommand({ TableName: toursTable, Key: newsKey(artistId, id), UpdateExpression: "SET leaseUntil = :until", ConditionExpression: "#status = :sending AND (attribute_not_exists(leaseUntil) OR leaseUntil < :now)", ExpressionAttributeNames: { "#status": "status" }, ExpressionAttributeValues: { ":until": { N: String(nowSec + LEASE_SECONDS) }, ":sending": { S: "sending" }, ":now": { N: String(nowSec) } }, ReturnValues: "ALL_NEW" }));
        return newsJob(result.Attributes);
      } catch (error) { if (error?.name === "ConditionalCheckFailedException") return null; throw error; }
    },
    async progress(artistId, id, fields) {
      const { keepLease, ...rest } = fields, names = {}, values = { ":lease": { N: String(keepLease ? Math.floor(Date.now() / 1000) + LEASE_SECONDS : 0) } }, sets = ["leaseUntil = :lease"];
      for (const [key, value] of Object.entries(rest)) { names[`#${key}`] = key; values[`:${key}`] = newsValue(value); sets.push(`#${key} = :${key}`); }
      await db.send(new UpdateItemCommand({ TableName: toursTable, Key: newsKey(artistId, id), UpdateExpression: "SET " + sets.join(", "), ConditionExpression: "attribute_exists(tourId)", ...(Object.keys(names).length ? { ExpressionAttributeNames: names } : {}), ExpressionAttributeValues: values }));
    },
    // Admin's Stop: its own mark, so a batch going out can't write over it. Only a send still going out takes it.
    async askStop(artistId, id) {
      try {
        const result = await db.send(new UpdateItemCommand({ TableName: toursTable, Key: newsKey(artistId, id), UpdateExpression: "SET stopAsked = :owner", ConditionExpression: "#status IN (:sending, :waiting)", ExpressionAttributeNames: { "#status": "status" }, ExpressionAttributeValues: { ":owner": { S: "owner" }, ":sending": { S: "sending" }, ":waiting": { S: "waiting" } }, ReturnValues: "ALL_NEW" }));
        return newsJob(result.Attributes);
      } catch (error) { if (error?.name === "ConditionalCheckFailedException") return null; throw error; }
    },
    async addEvent(artistId, id, field) {
      const result = await db.send(new UpdateItemCommand({ TableName: toursTable, Key: newsKey(artistId, id), UpdateExpression: "ADD #field :one", ConditionExpression: "attribute_exists(tourId)", ExpressionAttributeNames: { "#field": field }, ExpressionAttributeValues: { ":one": { N: "1" } }, ReturnValues: "ALL_NEW" }));
      return newsJob(result.Attributes);
    },
    async fanOff(artistId, emailKey, why) {
      try { await fanStore.setStatus(artistId, emailKey, { status: "off", offAt: new Date().toISOString(), offReason: why }); }
      catch (error) { if (error?.name !== "ConditionalCheckFailedException") throw error; }
    },
    async waiting(job, resumeMs) { await db.send(new PutItemCommand({ TableName: toursTable, Item: { userId: { S: NEWS_WAITING }, tourId: { S: `${job.artistId}#${job.id}` }, resumeMs: { N: String(resumeMs) } } })); },
    async dueWaiting(nowMs) {
      const page = await db.send(new QueryCommand({ TableName: toursTable, KeyConditionExpression: "userId = :p", FilterExpression: "resumeMs <= :now", ExpressionAttributeValues: { ":p": { S: NEWS_WAITING }, ":now": { N: String(nowMs) } }, Limit: 50 }));
      return (page.Items || []).map(item => { const [artistId, id] = item.tourId.S.split("#"); return { artistId, id }; });
    },
    async unwait(artistId, id) { await db.send(new DeleteItemCommand({ TableName: toursTable, Key: { userId: { S: NEWS_WAITING }, tourId: { S: `${artistId}#${id}` } } })); },
    // NEWS-MIX: one public record per newsletter put in Mix ("news-mix", newest first by its time-ordered id).
    async mixAdd(entry) {
      const item = { userId: { S: NEWS_MIX_PARTITION }, tourId: { S: `${entry.id}#${entry.artistId}` }, ownerId: { S: entry.artistId } };
      for (const field of ["id", "act", "subject", "preheader", "createdAt", "picture"]) item[field] = { S: String(entry[field] || "") };
      await db.send(new PutItemCommand({ TableName: toursTable, Item: item }));
    },
    async count(artistId, id, field) { await db.send(new UpdateItemCommand({ TableName: toursTable, Key: newsKey(artistId, id), UpdateExpression: "ADD #field :one", ConditionExpression: "attribute_exists(tourId)", ExpressionAttributeNames: { "#field": field }, ExpressionAttributeValues: { ":one": { N: "1" } } })); },
    async history(artistId, limit) { return ((await db.send(new QueryCommand({ TableName: toursTable, KeyConditionExpression: "userId = :p", ExpressionAttributeValues: { ":p": { S: NEWS_PARTITION(artistId) } }, ScanIndexForward: false, Limit: limit }))).Items || []).map(newsJob); },
    async setMix(artistId, id, value) { await db.send(new UpdateItemCommand({ TableName: toursTable, Key: newsKey(artistId, id), UpdateExpression: "SET mix = :mix", ConditionExpression: "attribute_exists(tourId)", ExpressionAttributeValues: { ":mix": { S: value } } })); },
    async mixRemove(artistId, id) { await db.send(new DeleteItemCommand({ TableName: toursTable, Key: { userId: { S: NEWS_MIX_PARTITION }, tourId: { S: `${id}#${artistId}` } } })); },
    // The writer's own templates: one record in their tours partition (erased with the account).
    async templates(userId) {
      const item = (await db.send(new GetItemCommand({ TableName: toursTable, Key: { userId: { S: userId }, tourId: { S: "NEWS#TEMPLATES" } }, ConsistentRead: true }))).Item;
      try { const list = JSON.parse(item?.list?.S || "[]"); return Array.isArray(list) ? list : []; } catch { return []; }
    },
    async saveTemplates(userId, list) {
      if (!list.length) { await db.send(new DeleteItemCommand({ TableName: toursTable, Key: { userId: { S: userId }, tourId: { S: "NEWS#TEMPLATES" } } })); return; }
      await db.send(new PutItemCommand({ TableName: toursTable, Item: { userId: { S: userId }, tourId: { S: "NEWS#TEMPLATES" }, list: { S: JSON.stringify(list) }, updatedAt: { S: new Date().toISOString() } } }));
    },
    // The act's sign-off: one record in the artist's tours partition (erased with the account).
    async signoff(artistId) {
      const item = (await db.send(new GetItemCommand({ TableName: toursTable, Key: { userId: { S: artistId }, tourId: { S: "NEWS#SIGNOFF" } } }))).Item;
      return item?.text?.S || "";
    },
    async saveSignoff(artistId, text) {
      const key = { userId: { S: artistId }, tourId: { S: "NEWS#SIGNOFF" } };
      if (!text) { await db.send(new DeleteItemCommand({ TableName: toursTable, Key: key })); return; }
      await db.send(new PutItemCommand({ TableName: toursTable, Item: { ...key, text: { S: text }, updatedAt: { S: new Date().toISOString() } } }));
    },
    async countTest(artistId, day) {
      try {
        await db.send(new UpdateItemCommand({ TableName: tableName, Key: { sessionId: { S: `newstest#${artistId}#${day}` } }, UpdateExpression: "SET #type = :type, expiresAt = :exp ADD tries :one", ConditionExpression: "attribute_not_exists(tries) OR tries < :max", ExpressionAttributeNames: { "#type": "type" }, ExpressionAttributeValues: { ":type": { S: "news_test" }, ":exp": { N: String(Math.floor(Date.parse(day) / 1000) + 2 * 86400) }, ":one": { N: "1" }, ":max": { N: String(TESTS_PER_DAY) } } }));
        return true;
      } catch (error) { if (error?.name === "ConditionalCheckFailedException") return false; throw error; }
    }
  },
  mail: {
    async send({ to, act, subject, text, html, unsubscribeLink, tags }) {
      const from = String(act || "DanzStak").replace(/[\r\n"<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80) || "DanzStak";
      const base64 = value => Buffer.from(value).toString("base64").replace(/.{76}/g, "$&\r\n");
      const boundary = `ds-${randomBytes(12).toString("hex")}`;
      // The designed email with its plain-text copy (multipart/alternative); plain text alone when there's no HTML.
      const content = html
        ? [`Content-Type: multipart/alternative; boundary="${boundary}"`, "", `--${boundary}`, "Content-Type: text/plain; charset=UTF-8", "Content-Transfer-Encoding: base64", "", base64(text), `--${boundary}`, "Content-Type: text/html; charset=UTF-8", "Content-Transfer-Encoding: base64", "", base64(html), `--${boundary}--`, ""]
        : ["Content-Type: text/plain; charset=UTF-8", "Content-Transfer-Encoding: base64", "", base64(text), ""];
      const lines = [`From: ${mimeWord(`${from} via DanzStak`)} <${FROM_ADDRESS}>`, `To: ${mimeSafe(to)}`, `Subject: ${mimeWord(mimeSafe(subject))}`, `List-Unsubscribe: <${unsubscribeLink}>`, "List-Unsubscribe-Post: List-Unsubscribe=One-Click", "MIME-Version: 1.0", ...content];
      await ses.send(new SendEmailCommand({ ConfigurationSetName: "DanzStakTourManager", EmailTags: [{ Name: "DanzStakNewsArtist", Value: tags.artistId }, { Name: "DanzStakNewsId", Value: tags.newsId }, { Name: "DanzStakNewsFan", Value: tags.fanKey }], Content: { Raw: { Data: Buffer.from(lines.join("\r\n")) } } }));
    }
  },
  log: (message, name) => console.error(message, { errorName: name })
});

// Press replies in SYNC (PRESS-REPLIES): reply tokens for DanzStak's own press sends, the outlets' replies in the official
// account's SYNC → Press, and the owner's answers from the same reply address. Owner group only (press-replies.mjs).
let pressRepliesInstance;
const pressReplies = () => pressRepliesInstance ||= createPressReplies({
  db, commands: { GetItemCommand, PutItemCommand, QueryCommand, TransactWriteItemsCommand, UpdateItemCommand }, tableName: toursTable,
  authenticate: event => getAuthenticatedSession(event, { touch: false }), isOwner: userId => ops.isOwner(userId), corsHeaders, allowedOrigins,
  async readOutlet(key) {
    const item = (await db.send(new GetItemCommand({ TableName: venueDirectoryTable, Key: { venueKey: { S: key } }, ConsistentRead: true }))).Item;
    return item?.kind?.S === "outlet" ? outletView(item) : null;
  },
  // One plain reply, From The Signal, Reply-To the same <token>@reply.danzstak.com the outlet wrote to.
  async sendReply({ to, subject, message, replyToken, outletKey }) {
    if (!/^[a-f0-9]{64}$/.test(replyToken || "")) throw new Error("Press reply route is invalid");
    const footer = "The Signal by DanzStak · press@danzstak.com\nReply to this email to keep the conversation going.";
    const result = await ses.send(new SendEmailCommand({
      FromEmailAddress: `"${INVITE_FROM_NAME}" <${INVITE_FROM}>`,
      ConfigurationSetName: "DanzStakTourManager",
      EmailTags: [{ Name: "DanzStakPressReply", Value: createHash("sha256").update(outletKey).digest("hex").slice(0, 32) }],
      Destination: { ToAddresses: [to] },
      ReplyToAddresses: [`${replyToken}@reply.danzstak.com`],
      Content: { Simple: {
        Subject: { Data: `Re: ${String(subject || "The Signal by DanzStak").replace(/^(re:\s*)+/i, "")}`.slice(0, 200), Charset: "UTF-8" },
        Body: { Text: { Data: `${message}\n\n${footer}`, Charset: "UTF-8" } }
      } }
    }));
    return { messageId: result.MessageId || "" };
  }
});

// Press release results (OPS-PRESS), read by Admin → Watch and by a sender's own dashboard (MEMBER-DASH b).
const pressResults = createPressResults({
    // One paged Query per partition, never a scan.
    async readPartition(partition) {
      const items = []; let start;
      do {
        const page = await db.send(new QueryCommand({ TableName: toursTable, KeyConditionExpression: "userId = :p", ExpressionAttributeValues: { ":p": { S: partition } }, ...(start ? { ExclusiveStartKey: start } : {}) }));
        items.push(...(page.Items || [])); start = page.LastEvaluatedKey;
      } while (start && items.length < 5000);
      return items;
    },
    // Only the fields the panel shows: never the outlet's address or its invite token. GetItem, 10 at a time (the
    // directory role reads one key at a time; no new permission).
    async readOutlets(hosts) {
      const found = {};
      await mapLimit(hosts.slice(0, 5000), 10, async host => {
        const result = await db.send(new GetItemCommand({ TableName: venueDirectoryTable, Key: { venueKey: { S: `outlet:${host}` } }, ProjectionExpression: "venueKey, #n, regions, outletStatus, joinedAt, leftAt, signalGrade, signalGradeWhy", ExpressionAttributeNames: { "#n": "name" } }));
        if (result.Item) found[host] = result.Item;
      });
      return found;
    },
    async readWire(id) { return (await db.send(new GetItemCommand({ TableName: tableName, Key: { sessionId: { S: id } } }))).Item || null; }
  });

// Who really published each press release (PRESS-PICKUP): runs on the hourly schedule after the account eraser.
const pickupQuery = async partition => {
  const items = []; let start;
  do {
    const page = await db.send(new QueryCommand({ TableName: toursTable, KeyConditionExpression: "userId = :p", ExpressionAttributeValues: { ":p": { S: partition } }, ...(start ? { ExclusiveStartKey: start } : {}) }));
    items.push(...(page.Items || [])); start = page.LastEvaluatedKey;
  } while (start && items.length < 5000);
  return items;
};
let pressPickupInstance = null;
const pressPickup = () => pressPickupInstance ||= createPressPickup({
  readFeed: createFeedFetcher({ agent: BOT_AGENT }),
  log: (message, name) => console.warn(message, name),
  store: {
    sends: id => pickupQuery(`press-${id}`),
    async progress(id) { return new Map((await pickupQuery(pickupPartition(id))).map(item => [item.tourId.S, { check1At: item.check1At?.S || "", check2At: item.check2At?.S || "" }])); },
    async publishedHosts(id) { return new Set((await pickupQuery(`press-${id}-published`)).map(item => item.tourId.S)); },
    // Sigmund's pickups (SIGMUND-WATCH part 3b): the list his watch keeps on ops#sigmund, read whole once a pass.
    async watchPickups() { return watchPickups((await db.send(new GetItemCommand({ TableName: tableName, Key: { sessionId: { S: "ops#sigmund" } }, ProjectionExpression: "watch" }))).Item?.watch?.S); },
    async outlet(host) { return (await db.send(new GetItemCommand({ TableName: venueDirectoryTable, Key: { venueKey: { S: `outlet:${host}` } }, ProjectionExpression: "signalGrade, feedUrls, platform, lastPostAt" }))).Item || null; },
    async markChecked(id, host, check, at) { await db.send(new UpdateItemCommand({ TableName: toursTable, Key: { userId: { S: pickupPartition(id) }, tourId: { S: host } }, UpdateExpression: `SET check${check === 2 ? 2 : 1}At = :at`, ExpressionAttributeValues: { ":at": { S: at } } })); },
    async saveOutlet(host, fields) {
      const names = Object.keys(fields);
      if (!names.length) return;
      await db.send(new UpdateItemCommand({ TableName: venueDirectoryTable, Key: { venueKey: { S: `outlet:${host}` } }, ConditionExpression: "attribute_exists(venueKey)",
        UpdateExpression: `SET ${names.map((name, index) => `#f${index} = :v${index}`).join(", ")}`,
        ExpressionAttributeNames: Object.fromEntries(names.map((name, index) => [`#f${index}`, name])),
        ExpressionAttributeValues: Object.fromEntries(names.map((name, index) => [`:v${index}`, Array.isArray(fields[name]) ? { SS: fields[name] } : { S: String(fields[name]) }])) })).catch(error => { if (error?.name !== "ConditionalCheckFailedException") throw error; });
    },
    // Being found published always wins; ignored and silent never replace a grade a person or a bounce set.
    async setGrade(host, grade, why) {
      const keep = grade === "publisher" ? "attribute_exists(venueKey)" : "attribute_exists(venueKey) AND (attribute_not_exists(signalGrade) OR signalGrade IN (:silent, :ignored))";
      await db.send(new UpdateItemCommand({ TableName: venueDirectoryTable, Key: { venueKey: { S: `outlet:${host}` } }, ConditionExpression: keep, UpdateExpression: "SET signalGrade = :g, signalGradeWhy = :w",
        ExpressionAttributeValues: { ":g": { S: grade }, ":w": { S: why.slice(0, 200) }, ...(grade === "publisher" ? {} : { ":silent": { S: "silent" }, ":ignored": { S: "ignored" } }) } })).catch(error => { if (error?.name !== "ConditionalCheckFailedException") throw error; });
    },
    async writePublished(id, host, row) {
      await db.send(new PutItemCommand({ TableName: toursTable, ConditionExpression: "attribute_not_exists(tourId)", Item: { userId: { S: `press-${id}-published` }, tourId: { S: host }, url: { S: row.url }, title: { S: row.title }, publishedAt: { S: row.publishedAt }, foundAt: { S: row.foundAt }, foundBy: { S: row.foundBy } } })).catch(error => { if (error?.name !== "ConditionalCheckFailedException") throw error; });
    },
    async writeSummary(id, fields) {
      const names = Object.keys(fields);
      await db.send(new UpdateItemCommand({ TableName: tableName, Key: { sessionId: { S: `ops#press#${id}` } },
        UpdateExpression: `SET ${names.map((name, index) => `#f${index} = :v${index}`).join(", ")}`,
        ExpressionAttributeNames: Object.fromEntries(names.map((name, index) => [`#f${index}`, name])),
        ExpressionAttributeValues: Object.fromEntries(names.map((name, index) => [`:v${index}`, typeof fields[name] === "number" ? { N: String(fields[name]) } : { S: String(fields[name]) }])) }));
    }
  }
});

// What a member uses (sigmund-connects.mjs): one record beside the Control Panel's layout, so the eraser takes it with the rest.
const connectsRow = member => ({ userId: { S: DASH_PARTITION + member }, tourId: { S: CONNECTS_KEY } });
const sigmundConnects = createSigmundConnects({ assets: async member => {
  // The member's own five newest press kits and their royalty sheet. One that can't be read only leaves its own part out.
  const [kits, sheet] = await Promise.all([epkSummaries(member).then(list => Promise.all(list.slice(0, 5).map(({ epkId }) => db.send(new GetItemCommand({ TableName: toursTable, Key: { userId: { S: member }, tourId: { S: epkRecordId(epkId) } } })).then(({ Item }) => epkKitOf(Item)).catch(() => null)))).catch(() => []), royaltySheetOf(member).catch(() => null)]), at = item => typeof item === "string" ? item : item?.url;
  return { links: kits.filter(Boolean).flatMap(kit => [...(kit.musicLinks || []), ...(kit.socialLinks || []), ...(kit.videoLinks || [])].map(at)), society: sheet?.answers?.pro || "" };
}, store: {
  read: async member => { const text = (await db.send(new GetItemCommand({ TableName: toursTable, Key: connectsRow(member) }))).Item?.data?.S; try { return text ? JSON.parse(text) : null; } catch { return null; } },
  write: (member, value) => db.send(new PutItemCommand({ TableName: toursTable, Item: { ...connectsRow(member), data: { S: JSON.stringify(value) } } })),
  drop: member => db.send(new DeleteItemCommand({ TableName: toursTable, Key: connectsRow(member) }))
} });
// Your dashboard (spec 60): each member's own counts, one record a day in the tours table, one Query per read.
const memberDash = createMemberDashboard({
  async readDays(member, from) {
    const items = []; let start;
    do {
      const page = await db.send(new QueryCommand({ TableName: toursTable, KeyConditionExpression: "userId = :p AND tourId BETWEEN :a AND :b", ExpressionAttributeValues: { ":p": { S: DASH_PARTITION + member }, ":a": { S: from }, ":b": { S: DASH_SINCE_KEY } }, ...(start ? { ExclusiveStartKey: start } : {}) }));
      items.push(...(page.Items || [])); start = page.LastEvaluatedKey;
    } while (start);
    const since = items.find(item => item.tourId.S === DASH_SINCE_KEY)?.since?.S || "";
    return { since, days: items.filter(item => item.tourId.S !== DASH_SINCE_KEY).map(item => ({ day: item.tourId.S, counts: Object.fromEntries(Object.entries(item).filter(([name, value]) => value.N !== undefined && name !== "expiresAt").map(([name, value]) => [name, Number(value.N)])) })) };
  },
  async addToDay(member, day, counts, expiresAt) {
    const names = Object.keys(counts);
    await db.send(new UpdateItemCommand({
      TableName: toursTable, Key: { userId: { S: DASH_PARTITION + member }, tourId: { S: day } },
      UpdateExpression: `SET expiresAt = if_not_exists(expiresAt, :expires) ADD ${names.map((name, index) => `#f${index} :v${index}`).join(", ")}`,
      ExpressionAttributeNames: Object.fromEntries(names.map((name, index) => [`#f${index}`, name])),
      ExpressionAttributeValues: { ":expires": { N: String(expiresAt) }, ...Object.fromEntries(names.map((name, index) => [`:v${index}`, { N: String(counts[name]) }])) }
    }));
    await db.send(new UpdateItemCommand({ TableName: toursTable, Key: { userId: { S: DASH_PARTITION + member }, tourId: { S: DASH_SINCE_KEY } }, UpdateExpression: "SET since = if_not_exists(since, :day)", ExpressionAttributeValues: { ":day": { S: day } } }));
  },
  // Your Control Panel layout: one record in the same partition (the eraser wipes medash#<member> with the rest).
  async readLayout(member) {
    const result = await db.send(new GetItemCommand({ TableName: toursTable, Key: { userId: { S: DASH_PARTITION + member }, tourId: { S: CP_KEY } } }));
    const text = result.Item?.layout?.S;
    if (!text) return null;
    try { return JSON.parse(text); } catch { return null; }
  },
  writeLayout: (member, layout) => db.send(new PutItemCommand({ TableName: toursTable, Item: { userId: { S: DASH_PARTITION + member }, tourId: { S: CP_KEY }, layout: { S: JSON.stringify(layout) } } })),
  deleteLayout: member => db.send(new DeleteItemCommand({ TableName: toursTable, Key: { userId: { S: DASH_PARTITION + member }, tourId: { S: CP_KEY } } })),
  followCounts: member => followsService().counts(member),
  connects: sigmundConnects,
  // Signal sends a member made. Members' own sends start with The Signal's distribution; until then DanzStak's own
  // releases belong to the owner group's accounts.
  signalCampaigns: async member => (await ops.isOwner(member)) ? (await pressResults.list()).releases : [],
  log: (message, name) => console.warn(message, name)
});

// The owner group's accounts (Admin), read from Cognito. Hoisted: ops and campaign results both use it.
async function listOwnerSubs() {
  const subs = []; let token;
  do {
    const result = await cognito.send(new ListUsersInGroupCommand({ UserPoolId: userPoolId, GroupName: OPS_GROUP, Limit: 60, ...(token ? { NextToken: token } : {}) }));
    for (const user of result.Users || []) { const sub = user.Attributes?.find(attribute => attribute.Name === "sub")?.Value; if (sub) subs.push(sub); }
    token = result.NextToken;
  } while (token);
  return subs;
}

// Campaign results (CAMPAIGN-RESULTS): every DanzStak email campaign's sends, broken down for Admin → Watch, and the
// SES open, click, delivery, bounce and complaint events of the DanzStakCampaigns configuration set.
// The directory fields a breakdown uses, kept 10 minutes in a warm function (2,000 outlets are 200 rounds of 10 reads).
const campaignOutletCache = new Map();
const campaignResults = createCampaignResults({
  readIndex: () => pickupQuery("campaigns"),
  readPartition: partition => pickupQuery(partition),
  async readOutlets(hosts) {
    const found = {}, now = Date.now();
    await mapLimit(hosts.slice(0, 20000), 10, async host => {
      const cached = campaignOutletCache.get(host);
      if (cached && cached.at > now - 600000) { if (cached.item) found[host] = cached.item; return; }
      const result = await db.send(new GetItemCommand({ TableName: venueDirectoryTable, Key: { venueKey: { S: `outlet:${host}` } }, ProjectionExpression: "regions, outletStatus, outletKind, zine" }));
      campaignOutletCache.set(host, { at: now, item: result.Item || null });
      if (result.Item) found[host] = result.Item;
    });
    return found;
  },
  async readSend(campaign, send) { return (await db.send(new GetItemCommand({ TableName: toursTable, Key: { userId: { S: campaign }, tourId: { S: send } }, ProjectionExpression: "userId, messageId" }))).Item || null; },
  apply: params => db.send(new UpdateItemCommand({ TableName: toursTable, ...params })),
  // DanzStak's own newsletters (sent from the owner group's accounts): their counters only, never a reader.
  async readNewsletters() {
    const jobs = [], official = await danzstakNewsAccount();
    for (const sub of (await listOwnerSubs()).slice(0, 10)) {
      const page = await db.send(new QueryCommand({ TableName: toursTable, KeyConditionExpression: "userId = :p", ExpressionAttributeValues: { ":p": { S: NEWS_PARTITION(sub) } }, ScanIndexForward: false, Limit: 20 }));
      for (const job of (page.Items || []).map(newsJob)) if (job && (job.sent > 0 || ["sending", "waiting"].includes(job.status))) jobs.push({ id: job.id, status: job.status, stoppedFor: job.stoppedFor || "", canStop: sub === official && ["sending", "waiting"].includes(job.status), subject: String(job.subject || "").slice(0, 120), sentAt: job.createdAt || "", sent: job.sent, bounced: job.bounced, complained: job.complained, opens: job.opens, unsubs: job.unsubs, tapped: Object.values(job.taps || {}).reduce((sum, value) => sum + value, 0) });
    }
    return jobs.sort((a, b) => String(b.sentAt).localeCompare(String(a.sentAt))).slice(0, 30);
  },
  log: (message, name) => console.warn(message, name)
});

// MEDIA-SAFETY: what DANZSTAK-Safety (infrastructure/safety) hid or marked, and the owner's tap on it.
const safetyDesk = createSafetyDesk({
  async rows() {
    const found = await queryAll({ TableName: toursTable, KeyConditionExpression: "userId = :p", ExpressionAttributeValues: { ":p": { S: "safety" } }, ConsistentRead: true }, 2000);
    return found.map(item => ({ ...Object.fromEntries(Object.entries(item).map(([name, value]) => [name, value.S ?? (value.N !== undefined ? Number(value.N) : value.BOOL)])), id: item.tourId.S }));
  },
  async invoke(event) {
    const { client, InvokeCommand } = lambdaCalls();
    const answer = await client.send(new InvokeCommand({ FunctionName: process.env.SAFETY_FUNCTION || "DANZSTAK-Safety", InvocationType: "RequestResponse", Payload: Buffer.from(JSON.stringify(event)) }));
    if (answer.FunctionError) throw new Error("Safety function failed");
    return JSON.parse(Buffer.from(answer.Payload || []).toString("utf8") || "{}");
  },
  // Never through the CDN: a five-minute link that isn't kept anywhere.
  url: (key, type) => signedMediaUrl(key, 300, { "response-cache-control": "private, no-store", ...(type ? { "response-content-type": type } : {}) }),
  prefixOf: email => sha256(String(email).trim().toLowerCase()).slice(0, 24),
  close: (id, { status, by, at }) => db.send(new UpdateItemCommand({ TableName: toursTable, Key: { userId: { S: "safety" }, tourId: { S: id } }, UpdateExpression: "SET #status = :status, decidedBy = :by, decidedAt = :at REMOVE #text", ConditionExpression: "#status = :waiting", ExpressionAttributeNames: { "#status": "status", "#text": "text" }, ExpressionAttributeValues: { ":status": { S: status }, ":by": { S: by }, ":at": { S: at }, ":waiting": { S: "waiting" } } })),
  takeDown: entry => opsReports.takeDown(entry),
  deleteComment: ({ postId, commentId }) => db.send(new DeleteItemCommand({ TableName: commentsTable, Key: { postId: { S: postId }, commentId: { S: commentId } } })),
  pause: entry => opsMemberActions.setRestriction(entry),
  isOwner: userId => ops.isOwner(userId),
  logLine: entry => db.send(new PutItemCommand(opsLogLine(entry).Put)),
  log: (message, name) => console.error(message, { errorName: name })
});

const ops = createOps({
  authenticate: event => getAuthenticatedSession(event, { touch: false }), hasServer: userId => isHouseAccount(userId),
  pressResults,
  campaignResults,
  makeCodes: opsCodes.makeCodes, listCodes: opsCodes.listCodes, cancelCode: opsCodes.cancelCode, readAlarms: opsAlarms,
  safetyList: members => safetyDesk.list(members), safetyAct: entry => safetyDesk.act(entry),
  readWaitlist: opsWaitlist.readWaitlist, letIn: opsWaitlist.letIn, removeFromWaitlist: opsWaitlist.removeFromWaitlist,
  listReports: opsReports.listReports, postPreview: opsReports.postPreview, closeReports: opsReports.closeReports, takeDown: opsReports.takeDown,
  restriction: opsMemberActions.restriction, setRestriction: opsMemberActions.setRestriction, signOutEverywhere: opsMemberActions.signOutEverywhere, readLog: opsMemberActions.readLog,
  removeAccount: entry => removeAccountNow(entry),
  foundingBackfill: ({ by }) => foundingGift.backfill({ by, deadline: Date.now() + 22000 }),
  broughtBy: () => referral.broughtBy(),
  ownerSubs: listOwnerSubs,
  corsHeaders, allowedOrigins, sha256,
  async getDay(id) {
    const found = await db.send(new GetItemCommand({ TableName: tableName, Key: { sessionId: { S: id } } }));
    if (!found.Item) return null;
    return { ...Object.fromEntries(Object.entries(found.Item).filter(([, value]) => value.N !== undefined).map(([name, value]) => [name, Number(value.N)])), activeCount: found.Item.activeSet?.SS?.length || 0 };
  },
  async addToDay(id, counts, expiresAt) {
    const names = Object.keys(counts);
    await db.send(new UpdateItemCommand({
      TableName: tableName, Key: { sessionId: { S: id } },
      UpdateExpression: `SET #type = :type, expiresAt = if_not_exists(expiresAt, :expires) ADD ${names.map((name, index) => `#f${index} :v${index}`).join(", ")}`,
      ExpressionAttributeNames: { "#type": "type", ...Object.fromEntries(names.map((name, index) => [`#f${index}`, name])) },
      ExpressionAttributeValues: { ":type": { S: "ops_day" }, ":expires": { N: String(expiresAt) }, ...Object.fromEntries(names.map((name, index) => [`:v${index}`, { N: String(counts[name]) }])) }
    }));
  },
  async markActive(id, hash, expiresAt) {
    await db.send(new UpdateItemCommand({
      TableName: tableName, Key: { sessionId: { S: id } },
      UpdateExpression: "SET #type = :type, expiresAt = if_not_exists(expiresAt, :expires) ADD activeSet :hash",
      ExpressionAttributeNames: { "#type": "type" },
      ExpressionAttributeValues: { ":type": { S: "ops_day" }, ":expires": { N: String(expiresAt) }, ":hash": { SS: [hash] } }
    }));
  },
  async places() { const status = await signupCap.status({ fresh: true }); return Number.isFinite(status.taken) ? { taken: status.taken, cap: status.cap } : null; },
  async waitlist() { const found = await db.send(new GetItemCommand({ TableName: tableName, Key: { sessionId: { S: `${SEAT_COUNTER_ID}-waitlist` } } })); return opsNumber(found.Item?.count) ?? 0; },
  async epksPublished() {
    let total = 0, start;
    do {
      const page = await db.send(new QueryCommand({ TableName: toursTable, KeyConditionExpression: "userId = :p", ExpressionAttributeValues: { ":p": { S: "epk-public" } }, Select: "COUNT", ...(start ? { ExclusiveStartKey: start } : {}) }));
      total += page.Count || 0; start = page.LastEvaluatedKey;
    } while (start);
    return total;
  },
  async lambdaHealth() {
    const values = await opsMetrics("us-west-1", [...lambdaQueries("a", "DANZSTAK-Auth-API"), ...lambdaQueries("s", "DANZSTAK-Call-Signaling")]);
    const pick = prefix => ({ errors: values[`${prefix}errors`] ?? null, invocations: values[`${prefix}invocations`] ?? null, throttles: values[`${prefix}throttles`] ?? null, p95Ms: values[`${prefix}duration`] ? Math.round(values[`${prefix}duration`]) : null });
    return { authApi: pick("a"), callSignaling: pick("s") };
  },
  async emailHealth() {
    const values = await opsMetrics("us-east-1", [{ id: "bounce", namespace: "AWS/SES", name: "Reputation.BounceRate", stat: "Maximum" }, { id: "complaint", namespace: "AWS/SES", name: "Reputation.ComplaintRate", stat: "Maximum" }, { id: "sent", namespace: "AWS/SES", name: "Send", stat: "Sum" }]);
    return { sent24h: values.sent ?? null, bounceRate: values.bounce ?? null, complaintRate: values.complaint ?? null };
  },
  async githubRuns() {
    const [deploy, liveCheck] = await Promise.all([opsGithubRun("deploy.yml").catch(() => null), opsGithubRun("live-check.yml").catch(() => null)]);
    return { deploy, liveCheck };
  },
  ...opsAdmin(),
  ...assetOps(),
  // A tight database (owner 2026-12-13: "make a tight dbase"): the last count, and Count again counts it afresh.
  readTight: () => tightStore().read(),
  readPaymentChecks: () => paymentChecks.recent(),
  recountTight: () => tightStore().count({ deadline: Date.now() + 20000 }),
  // The owner's Fill countries: the country from each row's own address, guarded, until done or 22 s (run again to go on).
  fillCountries: () => countryFill().fill({ deadline: Date.now() + 22000 }),
  markDoubles: () => duplicateMarks().mark({ deadline: Date.now() + 22000 }),
  moveOutAddresses: () => addressMoveOut().moveOut({ deadline: Date.now() + 22000 }),
  ...outletOps(),
  log: (message, detail) => console.error(message, { errorName: detail })
});

// Ad spaces (spec 59): The Signal and the Bazaar only. Public routes read no member and set no cookie.
const ads = createAds({
  db, commands: { QueryCommand, UpdateItemCommand, TransactWriteItemsCommand }, tableName: toursTable,
  authenticate: event => getAuthenticatedSession(event, { touch: false }), isOwner: userId => ops.isOwner(userId),
  corsHeaders, allowedOrigins, mediaPrefix: userId => mediaOwnerPrefixForUser(userId), signedUrl: key => signedMediaUrl(key, 3600),
  randomId: () => randomBytes(6).toString("hex"), log: (message, name) => console.error(message, { errorName: name })
});

// Run now (finder.md Part 4): one call to the finder's own function, without waiting for it. The Lambda client comes from
// the AWS SDK that ships in the Lambda runtime (createRequire, no new package), like Bedrock's above. The role may call
// only that function (SigmundRunNow in aws-deploy-auth-api.ps1).
let sigmundLambda;
function lambdaCalls() {
  if (!sigmundLambda) {
    const { LambdaClient, InvokeCommand } = createRequire(import.meta.url)("@aws-sdk/client-lambda");
    sigmundLambda = { client: new LambdaClient({ region: process.env.AWS_REGION || "us-west-1", maxAttempts: 1 }), InvokeCommand };
  }
  return sigmundLambda;
}
async function startSigmundFinder(event) {
  const { client, InvokeCommand } = lambdaCalls();
  await client.send(new InvokeCommand({ FunctionName: process.env.SIGMUND_FINDER_FUNCTION || "DANZSTAK-Sigmund-Finder", InvocationType: "Event", Payload: Buffer.from(JSON.stringify(event)) }));
}

// Admin → Sigmund (owner 13 Dec 2026): the owner gives the finder a job in plain words; the finder runs it.
const sigmundTasks = createSigmundTasks({
  db, commands: { GetItemCommand, TransactWriteItemsCommand }, tableName, logTable: toursTable,
  authenticate: event => getAuthenticatedSession(event, { touch: false }), isOwner: userId => ops.isOwner(userId),
  corsHeaders, allowedOrigins, llm: async () => { await aiEpkHandler(); return aiLlmClient; }, runFinder: startSigmundFinder,
  randomId: () => randomBytes(6).toString("hex"), log: (message, name) => console.error(message, { errorName: name })
});

// Admin → Watch → Security by day (security-days.mjs): the saved morning reports, read only (DanzStakSigmundPromptRead).
const securityDays = createSecurityDays({
  db, commands: { GetItemCommand, TransactWriteItemsCommand }, tableName, logTable: toursTable,
  authenticate: event => getAuthenticatedSession(event, { touch: false }), isOwner: userId => ops.isOwner(userId), corsHeaders, allowedOrigins,
  listReports: async () => { const keys = []; for (let token; ;) { const page = await s3.send(new ListObjectsV2Command({ Bucket: sigmundPromptBucket, Prefix: "reports/", ...(token ? { ContinuationToken: token } : {}) })); keys.push(...(page.Contents || []).map(item => item.Key)); token = page.NextContinuationToken; if (!token) return keys; } },
  getReport: async key => (await s3.send(new GetObjectCommand({ Bucket: sigmundPromptBucket, Key: key }))).Body.transformToString(),
  log: (message, name) => console.error(message, { errorName: name })
});

// SIGMUND-ART (sigmund-art.mjs): pictures behind Sigmund's `art` connector, saved in the media bucket under sigmund/art/.
// A member's photo goes in their own folder (the same prefix as their other media).
// Pictures come from FLUX.1-schnell through Hugging Face Inference Providers (the owner's choice, 18 Dec 2026: "Hugging
// Face schnell", after Stability retired its image API), with the token read from Secrets Manager
// danzstak/huggingface/sigmund-art (DanzStakHuggingFaceKeyRead), once per 10 minutes like Brave's.
let artKeyCache = { value: "", at: 0 };
async function artKey() {
  if (artKeyCache.value && Date.now() - artKeyCache.at < 10 * 60 * 1000) return artKeyCache.value;
  const value = await optionalAiSecret(process.env.HF_SECRET_NAME || HF_SECRET, ["apiKey", "key", "value"]);
  artKeyCache = { value: String(value || "").trim(), at: Date.now() };
  return artKeyCache.value;
}
const sigmundArt = createSigmundArt({
  db, commands: { GetItemCommand, PutItemCommand, QueryCommand, DeleteItemCommand, UpdateItemCommand, TransactWriteItemsCommand },
  tableName, toursTable,
  authenticate: event => getAuthenticatedSession(event, { touch: false }), isOwner: userId => ops.isOwner(userId),
  corsHeaders, allowedOrigins,
  mediaPrefixOf: userId => mediaOwnerPrefixForUser(userId),
  putObject: ({ key, body, contentType }) => s3.send(new PutObjectCommand({ Bucket: mediaBucket, Key: key, Body: body, ContentType: contentType, CacheControl: "private, max-age=31536000, immutable" })),
  deleteObject: key => s3.send(new DeleteObjectCommand({ Bucket: mediaBucket, Key: key })),
  signedUrl: key => signedMediaUrl(key, 3600),
  // Saved media: an upload made with the site's signed upload (POST /stories) is checked, then copied under sigmund/art/.
  async headObject(key) {
    try { const head = await s3.send(new HeadObjectCommand({ Bucket: mediaBucket, Key: key })); return { bytes: Number(head.ContentLength || 0), contentType: head.ContentType || "" }; }
    catch (error) { if (error?.name === "NotFound" || error?.$metadata?.httpStatusCode === 404) return null; throw error; }
  },
  copyObject: ({ from, to, contentType }) => s3.send(new CopyObjectCommand({ Bucket: mediaBucket, Key: to, CopySource: `${mediaBucket}/${from.split("/").map(encodeURIComponent).join("/")}`, ContentType: contentType, MetadataDirective: "REPLACE", CacheControl: "private, max-age=31536000, immutable" })),
  paint: hfSchnell({ apiKey: artKey }),
  randomId: () => randomBytes(8).toString("hex"), log: (message, name) => console.error(message, { errorName: name })
});

// EVENT-ART (event-art.mjs): free logos and flyers for a promoter whose event sells tickets on DanzStak, from the same
// model, connector and caps as SIGMUND-ART, kept in the organizer's own media folder under sigmund/event-art/.
const eventArt = createEventArt({
  db, commands: { GetItemCommand, PutItemCommand, QueryCommand, DeleteItemCommand, UpdateItemCommand, TransactWriteItemsCommand },
  marketplaceTable, toursTable, tableName,
  authenticate: event => getAuthenticatedSession(event, { touch: false }),
  corsHeaders, allowedOrigins,
  mediaPrefixOf: userId => mediaOwnerPrefixForUser(userId),
  putObject: ({ key, body, contentType }) => s3.send(new PutObjectCommand({ Bucket: mediaBucket, Key: key, Body: body, ContentType: contentType, CacheControl: "private, max-age=31536000, immutable" })),
  deleteObject: key => s3.send(new DeleteObjectCommand({ Bucket: mediaBucket, Key: key })),
  signedUrl: key => signedMediaUrl(key, 3600),
  paint: hfSchnell({ apiKey: artKey }), model: "black-forest-labs/FLUX.1-schnell",
  randomId: () => randomBytes(8).toString("hex"), log: (message, name) => console.error(message, { errorName: name })
});

// SIGMUND-BACKLINKS step 1 (sigmund-outreach.mjs): Sigmund's one-to-one email behind his `outreach-mail` connector. One
// email per owner's Yes, through this SES sender, tagged DanzStakOutreach so its bounces and complaints come back to it.
const sigmundBuilds = createSigmundBuilds({ db, commands: { GetItemCommand }, enabled: String(process.env.SIGMUND_ENABLED || "true").trim().toLowerCase() !== "false", authenticate: getAuthenticatedUser, corsHeaders, bump: counts => ops.bump(counts), log: (message, details) => console.warn(message, details) });
const sigmundOutreach = createSigmundOutreach({
  closed: async () => await lockdown.mailClosed() ? lockdownWords("en") : "",
  db, commands: { GetItemCommand, PutItemCommand, QueryCommand, UpdateItemCommand, TransactWriteItemsCommand }, toursTable,
  authenticate: event => getAuthenticatedSession(event, { touch: false }), isOwner: userId => ops.isOwner(userId),
  corsHeaders, allowedOrigins,
  async sendMail({ from, fromName, replyTo, to, subject, text, unsubscribeLink, tag }) {
    const lines = [`From: ${mimeWord(fromName)} <${from}>`, `Reply-To: ${replyTo}`, `To: ${mimeSafe(to)}`, `Subject: ${mimeWord(mimeSafe(subject))}`, `List-Unsubscribe: <${unsubscribeLink}>`, "List-Unsubscribe-Post: List-Unsubscribe=One-Click", "MIME-Version: 1.0",
      "Content-Type: text/plain; charset=UTF-8", "Content-Transfer-Encoding: base64", "", Buffer.from(text).toString("base64").replace(/.{76}/g, "$&\r\n"), ""];
    const result = await ses.send(new SendEmailCommand({ ConfigurationSetName: "DanzStakTourManager", EmailTags: [{ Name: OUTREACH_TAG, Value: tag }], Content: { Raw: { Data: Buffer.from(lines.join("\r\n")) } } }));
    return result?.MessageId || "";
  },
  log: (message, name) => console.error(message, { errorName: name })
});

// POST /waitlist { email }: one record per address, kept only to write once when places open.
async function joinWaitlist(event) {
  const headers = corsHeaders(event.headers?.origin);
  const reply = (statusCode, data) => ({ statusCode, headers, body: JSON.stringify(data) });
  if (!allowedOrigins.has(event.headers?.origin)) return reply(403, { error: "Forbidden origin" });
  const data = parseJsonBody(event) || {};
  const email = String(data.email || "").trim().toLowerCase();
  if (!validWaitlistEmail(email)) return reply(400, { error: "Enter a valid email address." });
  const key = { userId: { S: "waitlist" }, tourId: { S: sha256(`waitlist:${email}`) } };
  const counterKey = { sessionId: { S: `${SEAT_COUNTER_ID}-waitlist` } };
  try {
    await db.send(new PutItemCommand({
      TableName: toursTable, ConditionExpression: "attribute_not_exists(tourId)",
      Item: { ...key, email: { S: email }, language: { S: waitlistLanguage(data.language || requestLanguage(event)) }, createdAt: { S: new Date().toISOString() } }
    }));
    try {
      await db.send(new UpdateItemCommand({
        TableName: tableName, Key: counterKey, UpdateExpression: "ADD #count :one",
        ConditionExpression: "attribute_not_exists(#count) OR #count < :max",
        ExpressionAttributeNames: { "#count": "count" }, ExpressionAttributeValues: { ":one": { N: "1" }, ":max": { N: String(WAITLIST_MAX) } }
      }));
    } catch (error) {
      if (error.name !== "ConditionalCheckFailedException") throw error;
      await db.send(new DeleteItemCommand({ TableName: toursTable, Key: key }));
      return reply(503, { error: "The waitlist is full for now. Try again later." });
    }
    await ops.source("waitlist", data.source); // GROWTH part 3: a new name on the list, counted by where they came from
  } catch (error) {
    if (error.name !== "ConditionalCheckFailedException") throw error; // already on the list: the same answer
  }
  return reply(200, { joined: true });
}

// ACCT (owner 2026-11-30): Delete my account. A request signs the member out everywhere and locks the account;
// everything is erased 7 days later unless they sign in and keep it (account-deletion.mjs, account-eraser.mjs).
const accountDeletion = createAccountDeletion({ db, commands: { GetItemCommand, PutItemCommand, DeleteItemCommand, QueryCommand }, toursTable, sessionsTable: tableName });

async function revokeEverySession(userId) {
  await sigmundOauth.disconnectAll(userId); // AI apps connected with Sigmund sign-in end too
  let start, revoked = 0;
  do {
    const page = await db.send(new QueryCommand({ TableName: sessionDevicesTable, KeyConditionExpression: "userId = :userId", ExpressionAttributeValues: { ":userId": { S: userId } }, ConsistentRead: true, ...(start ? { ExclusiveStartKey: start } : {}) }));
    for (const item of page.Items || []) {
      const deviceId = item.deviceId?.S || "", sessionHash = item.sessionHash?.S || "";
      if (/^[a-f0-9]{64}$/.test(sessionHash)) {
        try {
          await db.send(new DeleteItemCommand({ TableName: tableName, Key: { sessionId: { S: sessionHash } }, ConditionExpression: "#type = :sessionType AND userId = :userId", ExpressionAttributeNames: { "#type": "type" }, ExpressionAttributeValues: { ":sessionType": { S: "user_session" }, ":userId": { S: userId } } }));
        } catch (error) { if (error?.name !== "ConditionalCheckFailedException") throw error; }
      }
      if (deviceId) await db.send(new DeleteItemCommand({ TableName: sessionDevicesTable, Key: { userId: { S: userId }, deviceId: { S: deviceId } } }));
      revoked += 1;
    }
    start = page.LastEvaluatedKey;
  } while (start);
  return revoked;
}

// The place among the 250 is given back when the account is erased.
async function releaseSeat(userId) {
  const old = await db.send(new DeleteItemCommand({ TableName: tableName, Key: { sessionId: { S: sha256(`seat:${userId}`) } }, ReturnValues: "ALL_OLD" }));
  if (!old.Attributes) return false;
  try { await db.send(new UpdateItemCommand({ TableName: tableName, Key: { sessionId: { S: SEAT_COUNTER_ID } }, UpdateExpression: "ADD #count :minus", ConditionExpression: "#count > :zero", ExpressionAttributeNames: { "#count": "count" }, ExpressionAttributeValues: { ":minus": { N: "-1" }, ":zero": { N: "0" } } })); }
  catch (error) { if (error?.name !== "ConditionalCheckFailedException") throw error; }
  return true;
}

async function subForEmail(email) {
  const address = String(email || "").trim().toLowerCase();
  if (!/^[^\s@"\\]+@[^\s@"\\]+$/.test(address)) return "";
  const result = await cognito.send(new ListUsersCommand({ UserPoolId: userPoolId, Filter: `email = "${address}"`, Limit: 1 }));
  return result.Users?.[0]?.Attributes?.find(attribute => attribute.Name === "sub")?.Value || "";
}

const accountEraser = createAccountEraser({
  store: dynamoStore(db, { QueryCommand, ScanCommand, GetItemCommand, PutItemCommand, DeleteItemCommand, UpdateItemCommand }),
  tables: {
    tours: toursTable, posts: postsTable, comments: commentsTable, reactions: reactionsTable, notifications: engagementNotificationsTable,
    reviews: reviewsTable, reports: reportsTable, support: supportTicketsTable, marketplace: marketplaceTable, sessions: tableName,
    groups: groupsTable, friends: friendsTable, stories: storiesTable, settings: settingsTable, presence: presenceTable,
    conversations: "DanzStak-Conversations", messages: "DanzStak-Messages", messageReactions: "DanzStak-MessageReactions",
    callSignals: "DANZSTAK-CallSignals", pushSubscriptions: "DANZSTAK-PushSubscriptions", callingDevices: "DANZSTAK-CallingDevices",
    callInvites: "DanzStak-CallInvites", plans: "DanzStak-Plans", profileNames: "DanzStak-ProfileNames"
  },
  eraseGigs: userId => postedGigs.erase(userId),
  // The same Delete everywhere a member's own bin runs; a post still being removed is tried again next run.
  async deletePost(authorId, postId) {
    const result = await deleteSecurePost({ headers: {} }, { authorId, postId });
    if (![200, 404].includes(result.statusCode)) throw new Error("A post is still being removed.");
  },
  revokeSessions: revokeEverySession,
  releaseSeat,
  removePhone: userId => personalPhoneAdapter.remove(userId),
  fanEmailKey,
  subForEmail,
  eraseMedia: prefixes => eraseMediaPrefixes({ s3, bucket: mediaBucket, ListObjectVersionsCommand, DeleteObjectsCommand, prefixes, invalidate: paths => mediaCdnInvalidate(paths.map(path => path.slice(1))) }),
  async deleteSignIn(userId) {
    const found = await cognito.send(new ListUsersCommand({ UserPoolId: userPoolId, Filter: `sub = "${String(userId).replace(/["\\]/g, "")}"`, Limit: 1 }));
    const username = found.Users?.[0]?.Username;
    if (username) await cognito.send(new AdminDeleteUserCommand({ UserPoolId: userPoolId, Username: username }));
  },
  log: (message, detail) => console.info(message, detail)
});

// SIGNUP-TIMEOUT (owner 2026-12-21): sign-ups that never entered their email code are cleared after 24 hours, so the
// address can sign up again (signup-timeout.mjs). Runs in the hourly schedule; counts only in logs.
const signupTimeout = createSignupTimeout({
  ...awsSignupTimeoutDeps({ cognito, db, commands: { ListUsersCommand, AdminGetUserCommand, AdminDeleteUserCommand, QueryCommand, GetItemCommand, PutItemCommand }, userPoolId, toursTable, sessionsTable: tableName, sessionDevicesTable, seatKeyFor: sub => signupSeatId(sha256, sub) }),
  log: (message, counts) => console.info(message, counts)
});

async function accountDeletionStatus(event) {
  const headers = { ...corsHeaders(event.headers?.origin || event.headers?.Origin), "cache-control": "no-store, private" };
  const userId = await getAuthenticatedUser(event);
  if (!userId) return { statusCode: 401, headers, body: JSON.stringify({ error: "Authentication required." }) };
  return { statusCode: 200, headers, body: JSON.stringify(await accountDeletion.status(userId) || { pending: false }) };
}

async function requestAccountDeletion(event) {
  const headers = { ...corsHeaders(event.headers?.origin || event.headers?.Origin), "cache-control": "no-store, private" };
  if (!accountSecurityOriginAllowed(event)) return { statusCode: 403, headers, body: JSON.stringify({ error: "Forbidden origin" }) };
  const authenticated = await getAuthenticatedSession(event, { touch: false });
  if (!authenticated) return { statusCode: 401, headers, body: JSON.stringify({ error: "Authentication required." }) };
  // A stolen, long-open phone must not be able to delete the account: the member signs in again first.
  if (!(authenticated.authenticatedAt > now() - recentAuthenticationSeconds)) return { statusCode: 403, headers, body: JSON.stringify({ error: "Sign in again before deleting your account.", reauthenticationRequired: true, reauthenticationUrl: "https://api.danzstak.com/auth/reauth" }) };
  if (String(parseJsonBody(event)?.confirm || "") !== deleteConfirmWord) return { statusCode: 400, headers, body: JSON.stringify({ error: "Type DELETE to confirm." }) };
  const email = await accountForSub(authenticated.userId);
  if (!email) return { statusCode: 503, headers, body: JSON.stringify({ error: "That didn't go through. Try again in a moment." }) };
  const record = await accountDeletion.request(authenticated.userId, { email });
  await revokeEverySession(authenticated.userId);
  console.info("Account deletion requested", { member: sha256(authenticated.userId).slice(0, 12) });
  return { statusCode: 200, headers, cookies: [clearCookie(sessionCookieName)], body: JSON.stringify(record) };
}

// The leaving member signed in and chose to stay: the one-time pass from that sign-in cancels the request.
async function keepAccount(event) {
  const origin = event.headers?.origin || event.headers?.Origin, headers = { ...corsHeaders(origin), "cache-control": "no-store, private" };
  if (!allowedOrigins.has(origin)) return { statusCode: 403, headers, body: JSON.stringify({ error: "Forbidden origin" }) };
  const userId = await accountDeletion.redeemKeepPass(parseJsonBody(event)?.pass);
  if (!userId) return { statusCode: 410, headers, body: JSON.stringify({ error: "That link has expired. Log in again to keep your account." }) };
  if (!(await accountDeletion.cancel(userId))) return { statusCode: 409, headers, body: JSON.stringify({ error: "Erasing has already started." }) };
  console.info("Account deletion cancelled", { member: sha256(userId).slice(0, 12) });
  return { statusCode: 200, headers, body: JSON.stringify({ kept: true }) };
}

// The owner's Remove (admin page, spec 49 part 2): the account is signed out, hidden and erased at once, with no wait.
async function removeAccountNow(entry) {
  const email = await accountForSub(entry.accountId);
  if (!email) return { erased: false, missing: true };
  await db.send(new PutItemCommand(opsLogLine(entry).Put));
  await accountDeletion.request(entry.accountId, { email, waitDays: 0, by: "owner" });
  await revokeEverySession(entry.accountId);
  const result = await accountEraser.eraseOne(entry.accountId, { deadline: Date.now() + 18000 });
  return { erased: result.done };
}

async function acceptLegalTerms(event) {
  const origin = event.headers?.origin || event.headers?.Origin;
  if (!allowedOrigins.has(origin)) return errorResponse(403, "DanzStak origin required");
  let body;
  try { body = JSON.parse(event.body || "{}"); }
  catch { return errorResponse(400, "Invalid legal acceptance"); }
  if (body.version !== legalVersion || body.termsAccepted !== true || body.privacyAcknowledged !== true) {
    return errorResponse(400, "Terms and Privacy Policy acceptance required");
  }
  const token = randomValue();
  const acceptanceId = sha256("legal:" + token);
  await db.send(new PutItemCommand({
    TableName: tableName,
    Item: {
      sessionId: { S: acceptanceId },
      type: { S: "legal_pending" },
      legalVersion: { S: legalVersion },
      acceptedAt: { S: new Date().toISOString() },
      expiresAt: { N: String(now() + 1800) }
    },
    ConditionExpression: "attribute_not_exists(sessionId)"
  }));
  return { statusCode: 201, headers: corsHeaders(origin), cookies: [secureCookie(legalCookieName, token, 1800)], body: JSON.stringify({ accepted: true, version: legalVersion }) };
}

async function startSignup(event) {
  const token = getCookie(event, legalCookieName);
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return redirect(siteUrl + "/?legal=required");
  const acceptanceId = sha256("legal:" + token);
  const result = await db.send(new GetItemCommand({ TableName: tableName, Key: { sessionId: { S: acceptanceId } }, ConsistentRead: true }));
  const acceptance = result.Item;
  if (acceptance?.type?.S !== "legal_pending" || acceptance.legalVersion?.S !== legalVersion || Number(acceptance.expiresAt?.N || 0) <= now()) {
    return redirect(siteUrl + "/?legal=required", [clearCookie(legalCookieName)]);
  }
  const passCode = String(event.queryStringParameters?.pass || "");
  const passed = validPassCode(passCode) && await waitlistPassValid(passCode);
  if (!passed && !(await signupCap.status({ fresh: true })).open) return redirect(siteUrl + "/?signup=full");
  return startLogin("signup", acceptanceId, event.queryStringParameters?.next, requestLanguage(event), passed ? passCode : "", event.queryStringParameters?.src, event.queryStringParameters?.ref);
}

// COMPLETE SECURE LOGIN
async function completeLogin(event) {
  const params = event.queryStringParameters || {};
  const code = params.code;
  const state = params.state;

  const expiredBrowserCookie = clearCookie(oauthCookieName);

  if (
    typeof code !== "string" ||
    code.length < 1 ||
    code.length > 4096 ||
    typeof state !== "string" ||
    !/^[a-f0-9]{64}$/.test(state)
  ) {
    return redirect(siteUrl + "/?signin=failed", [expiredBrowserCookie]);
  }

  const browserSecret = getCookie(event, oauthCookieName);

  if (
    !browserSecret ||
    !/^[a-f0-9]{64}$/.test(browserSecret)
  ) {
    return redirect(siteUrl + "/?signin=expired", [expiredBrowserCookie]);
  }

  const pendingKey = {
    sessionId: { S: sha256("oauth:" + state) }
  };

  const pendingResult = await db.send(new GetItemCommand({
    TableName: tableName,
    Key: pendingKey,
    ConsistentRead: true
  }));

  const pending = pendingResult.Item;
  const pendingExpiry = Number(pending?.expiresAt?.N);

  if (
    !pending ||
    pending.type?.S !== "oauth_pending" ||
    !Number.isFinite(pendingExpiry) ||
    pendingExpiry <= now() ||
    !pending.verifier?.S ||
    !pending.nonce?.S ||
    !pending.browserHash?.S
  ) {
    return redirect(siteUrl + "/?signin=expired", [expiredBrowserCookie]);
  }

  if (
    !safeEqual(
      pending.browserHash.S,
      sha256(browserSecret)
    )
  ) {
    return redirect(siteUrl + "/?signin=expired", [expiredBrowserCookie]);
  }

  // Consume the OAuth request exactly once.
  try {
    await db.send(new DeleteItemCommand({
      TableName: tableName,
      Key: pendingKey,
      ConditionExpression:
        "attribute_exists(sessionId) AND #t = :pending AND browserHash = :browserHash",
      ExpressionAttributeNames: {
        "#t": "type"
      },
      ExpressionAttributeValues: {
        ":pending": { S: "oauth_pending" },
        ":browserHash": { S: pending.browserHash.S }
      }
    }));
  } catch (error) {
    if (error.name === "ConditionalCheckFailedException") {
      return redirect(siteUrl + "/?signin=expired", [expiredBrowserCookie]);
    }

    throw error;
  }

  const tokenBody = new URLSearchParams({
    grant_type: "authorization_code",
    client_id: clientId,
    code,
    redirect_uri: callbackUrl,
    code_verifier: pending.verifier.S
  });

  const tokenResponse = await fetch(
    new URL("/oauth2/token", cognitoDomain),
    {
      method: "POST",
      headers: {
        "content-type": "application/x-www-form-urlencoded"
      },
      body: tokenBody.toString(),
      signal: AbortSignal.timeout(8000)
    }
  );

  if (!tokenResponse.ok) {
    return redirect(siteUrl + "/?signin=failed", [expiredBrowserCookie]);
  }

  const tokens = await tokenResponse.json();

  if (
    typeof tokens.access_token !== "string" ||
    typeof tokens.id_token !== "string"
  ) {
    return redirect(siteUrl + "/?signin=failed", [expiredBrowserCookie]);
  }

  const userResponse = await fetch(
    new URL("/oauth2/userInfo", cognitoDomain),
    {
      headers: {
        authorization: "Bearer " + tokens.access_token
      },
      signal: AbortSignal.timeout(8000)
    }
  );

  if (!userResponse.ok) {
    return redirect(siteUrl + "/?signin=failed", [expiredBrowserCookie]);
  }

  const user = await userResponse.json();

  if (typeof user.sub !== "string" || !user.sub) {
    return redirect(siteUrl + "/?signin=failed", [expiredBrowserCookie]);
  }

  try {
    await verifyIdToken(
      tokens.id_token,
      pending.nonce.S,
      user.sub
    );
  } catch (error) {
    console.error(
      "Cognito token verification:",
      error.message
    );

    return redirect(siteUrl + "/?signin=failed", [expiredBrowserCookie]);
  }

  // A member who asked to delete the account gets no session: only a 15-minute pass that can keep the account.
  const leavingAccount = await accountDeletion.status(user.sub);
  if (leavingAccount) return redirect(`${siteUrl}/?account=leaving&on=${leavingAccount.eraseAfter.slice(0, 10)}#keep=${leavingAccount.erasing ? "" : await accountDeletion.issueKeepPass(user.sub)}`, [expiredBrowserCookie]);

  // A new account takes one of the places; when none is left the sign-in ends on the waitlist screen.
  const seat = await signupCap.claim(user.sub, pending.passCode?.S || "");
  if (!seat.ok) { ops.metric({ signupsRefused: 1 }); return redirect(siteUrl + "/?signup=full", [expiredBrowserCookie]); }
  // REFERRAL: a new account keeps who brought it (once, never yourself); a sign-up with a code counts as source "ref".
  const brought = seat.existing === false && pending.referral?.S ? await referral.attach(user.sub, pending.referral.S, seat) : "none";
  if (seat.existing === false) { await ops.bump({ signups: 1 }); if (brought === "attached") await ops.source("signup", REF_SOURCE); else if (pending.source?.S) await ops.source("signup", pending.source.S); }
  // A new place under the limit brings the founding member gift (never a place given past it by a waitlist pass).
  await foundingGift.onSignup(user.sub, seat);
  await ops.active(user.sub);

  let acceptedLegal = null;
  if (pending.legalAcceptanceId?.S) {
    const legalKey = { sessionId: { S: pending.legalAcceptanceId.S } };
    const accepted = await db.send(new GetItemCommand({ TableName: tableName, Key: legalKey, ConsistentRead: true }));
    if (accepted.Item?.type?.S !== "legal_pending" || accepted.Item.legalVersion?.S !== legalVersion || Number(accepted.Item.expiresAt?.N || 0) <= now()) {
      return redirect(siteUrl + "/?legal=required", [expiredBrowserCookie, clearCookie(legalCookieName)]);
    }
    acceptedLegal = { key: legalKey, item: accepted.Item };
  }

  const sessionId = randomValue();
  const issuedAt = now();
  const expiresAt = issuedAt + sessionLifetimeSeconds;
  const deviceId = randomUUID();
  const deviceLabel = sessionDeviceLabel(event);

  let hasExistingDevice = false;
  try {
    const existing = await db.send(new QueryCommand({
      TableName: sessionDevicesTable,
      KeyConditionExpression: "userId = :userId",
      ExpressionAttributeValues: { ":userId": { S: user.sub } },
      ProjectionExpression: "deviceId",
      Limit: 1
    }));
    hasExistingDevice = Boolean(existing.Items?.length);
  } catch (error) {
    console.error("Session device history could not be checked", { errorName: error?.name || "Error" });
  }

  await db.send(new PutItemCommand({
    TableName: tableName,
    Item: {
      sessionId: { S: sha256(sessionId) },
      type: { S: "user_session" },
      userId: { S: user.sub },
      deviceId: { S: deviceId },
      deviceLabel: { S: deviceLabel },
      createdAt: { N: String(issuedAt) },
      authenticatedAt: { N: String(issuedAt) },
      lastUsedAt: { N: String(issuedAt) },
      expiresAt: { N: String(expiresAt) }
    },
    ConditionExpression: "attribute_not_exists(sessionId)"
  }));

  try {
    await db.send(new PutItemCommand({
      TableName: sessionDevicesTable,
      Item: {
        userId: { S: user.sub },
        deviceId: { S: deviceId },
        sessionHash: { S: sha256(sessionId) },
        deviceLabel: { S: deviceLabel },
        createdAt: { N: String(issuedAt) },
        authenticatedAt: { N: String(issuedAt) },
        lastUsedAt: { N: String(issuedAt) },
        expiresAt: { N: String(expiresAt) }
      },
      ConditionExpression: "attribute_not_exists(userId) AND attribute_not_exists(deviceId)"
    }));
  } catch (error) {
    try { await db.send(new DeleteItemCommand({ TableName: tableName, Key: { sessionId: { S: sha256(sessionId) } } })); }
    catch (cleanupError) { console.error("Incomplete session cleanup", { errorName: cleanupError?.name || "Error" }); }
    throw error;
  }

  if (hasExistingDevice) {
    try {
      const accountEmail = await accountForSub(user.sub);
      const alert = accountEmail ? signInAlertEmail(memberLanguage({ saved: await savedLanguage(accountEmail), acceptLanguage: requestLanguage(event) }), deviceLabel) : null;
      if (alert) await ses.send(new SendEmailCommand({
        FromEmailAddress: "DanzStak Support <support@danzstak.com>",
        Destination: { ToAddresses: [accountEmail] },
        Content: { Simple: {
          Subject: { Data: alert.subject, Charset: "UTF-8" },
          Body: { Text: { Data: alert.text, Charset: "UTF-8" } }
        } }
      }));
    } catch (error) {
      console.error("New sign-in alert could not be sent", { errorName: error?.name || "Error" });
    }
  }

  const sessionCookie = secureCookie(
    sessionCookieName,
    sessionId,
    sessionLifetimeSeconds
  );

  const responseCookies = [sessionCookie, expiredBrowserCookie];
  if (acceptedLegal) {
    await db.send(new PutItemCommand({
      TableName: tableName,
      Item: {
        sessionId: { S: sha256("legal-account:" + user.sub) },
        type: { S: "legal_acceptance" },
        userId: { S: user.sub },
        legalVersion: { S: legalVersion },
        acceptedAt: { S: acceptedLegal.item.acceptedAt?.S || new Date().toISOString() }
      }
    }));
    await db.send(new DeleteItemCommand({ TableName: tableName, Key: acceptedLegal.key }));
    responseCookies.push(clearCookie(legalCookieName));
  }

  const returnPath = safeReturnPath(pending.returnPath?.S);
  if (returnPath === "/sigmund-app") return redirect(sigmundOrigin + "/sigmund-server.html?app=1", responseCookies);
  return redirect(pending.reauthentication?.BOOL && !returnPath ? siteUrl + "/feed.html?view=settings&security=1" : siteUrl + (returnPath || "/"), responseCookies);
}

// VALIDATE SERVER-SIDE SESSION
async function getAuthenticatedSession(event, { touch = true } = {}) {
  const sessionId = getSessionId(event);

  if (!sessionId) {
    return null;
  }

  const sessionHash = sha256(sessionId);
  const result = await db.send(new GetItemCommand({
    TableName: tableName,
    Key: {
      sessionId: { S: sessionHash }
    },
    ConsistentRead: true
  }));

  const session = result.Item;
  const expiresAt = Number(session?.expiresAt?.N);

  if (
    !session ||
    session.type?.S !== "user_session" ||
    !session.userId?.S ||
    !Number.isFinite(expiresAt) ||
    expiresAt <= now()
  ) {
    return null;
  }

  let deviceId = session.deviceId?.S || "";
  let deviceLabel = session.deviceLabel?.S || sessionDeviceLabel(event);
  if (!deviceId && typeof sessionDevicesTable === "string" && sessionDevicesTable) {
    try {
      const proposedDeviceId = randomUUID();
      const updated = await db.send(new UpdateItemCommand({
        TableName: tableName,
        Key: { sessionId: { S: sessionHash } },
        UpdateExpression: "SET deviceId = if_not_exists(deviceId, :deviceId), deviceLabel = if_not_exists(deviceLabel, :deviceLabel), createdAt = if_not_exists(createdAt, :createdAt), authenticatedAt = if_not_exists(authenticatedAt, :authenticatedAt), lastUsedAt = if_not_exists(lastUsedAt, :lastUsedAt)",
        ConditionExpression: "#type = :sessionType AND userId = :userId AND expiresAt > :now",
        ExpressionAttributeNames: { "#type": "type" },
        ExpressionAttributeValues: {
          ":deviceId": { S: proposedDeviceId }, ":deviceLabel": { S: deviceLabel },
          ":createdAt": { N: String(now()) }, ":authenticatedAt": { N: String(now()) }, ":lastUsedAt": { N: String(now()) },
          ":sessionType": { S: "user_session" }, ":userId": { S: session.userId.S }, ":now": { N: String(now()) }
        },
        ReturnValues: "ALL_NEW"
      }));
      deviceId = updated.Attributes?.deviceId?.S || proposedDeviceId;
      deviceLabel = updated.Attributes?.deviceLabel?.S || deviceLabel;
      await db.send(new PutItemCommand({
        TableName: sessionDevicesTable,
        Item: {
          userId: { S: session.userId.S }, deviceId: { S: deviceId }, sessionHash: { S: sessionHash }, deviceLabel: { S: deviceLabel },
          createdAt: updated.Attributes?.createdAt || { N: String(now()) },
          authenticatedAt: updated.Attributes?.authenticatedAt || { N: String(now()) },
          lastUsedAt: updated.Attributes?.lastUsedAt || { N: String(now()) }, expiresAt: { N: String(expiresAt) }
        }
      }));
    } catch (error) {
      console.error("Legacy session device registration failed", { errorName: error?.name || "Error" });
    }
  }

  const lastUsedAt = Number(session.lastUsedAt?.N || 0);
  if (touch && deviceId && lastUsedAt <= now() - sessionTouchIntervalSeconds) {
    const touchedAt = now();
    try {
      await Promise.all([
        db.send(new UpdateItemCommand({
          TableName: tableName, Key: { sessionId: { S: sessionHash } },
          UpdateExpression: "SET lastUsedAt = :lastUsedAt", ConditionExpression: "#type = :sessionType AND userId = :userId AND expiresAt > :now",
          ExpressionAttributeNames: { "#type": "type" },
          ExpressionAttributeValues: { ":lastUsedAt": { N: String(touchedAt) }, ":sessionType": { S: "user_session" }, ":userId": { S: session.userId.S }, ":now": { N: String(touchedAt) } }
        })),
        db.send(new UpdateItemCommand({
          TableName: sessionDevicesTable, Key: { userId: { S: session.userId.S }, deviceId: { S: deviceId } },
          UpdateExpression: "SET lastUsedAt = :lastUsedAt, expiresAt = :expiresAt",
          ExpressionAttributeValues: { ":lastUsedAt": { N: String(touchedAt) }, ":expiresAt": { N: String(expiresAt) } }
        }))
      ]);
    } catch (error) {
      console.error("Session activity update failed", { errorName: error?.name || "Error" });
    }
  }

  return {
    userId: session.userId.S,
    sessionHash,
    deviceId,
    deviceLabel,
    createdAt: Number(session.createdAt?.N || 0),
    authenticatedAt: Number(session.authenticatedAt?.N || session.createdAt?.N || 0),
    lastUsedAt: Math.max(lastUsedAt, touch ? now() : 0),
    expiresAt
  };
}

async function getAuthenticatedUser(event) {
  return (await getAuthenticatedSession(event))?.userId || null;
}

const groupCategories = new Set(["Artists", "DJs & Producers", "Fans", "Venues & Promoters", "Events", "Local Scenes", "Creators", "Industry Networking", "Politics", "Religion"]);
const defaultGroupIds = new Set(["default-0", "default-1", "default-2", "default-3", "default-4", "default-5", "default-6", "default-7", "default-8", "default-9"]);

async function groupExists(groupId) {
  if (defaultGroupIds.has(groupId)) return true;
  if (!/^[a-f0-9-]{36}$/.test(groupId)) return false;
  const found = await db.send(new GetItemCommand({
    TableName: groupsTable,
    Key: { userEmail: { S: `GROUP#${groupId}` }, groupId: { S: "META" } },
    ConsistentRead: true
  }));
  return Boolean(found.Item && found.Item.deletionState?.S !== "pending");
}

async function groupRecord(groupId) {
  if (!/^[a-f0-9-]{36}$/.test(groupId)) return null;
  const found = await db.send(new GetItemCommand({
    TableName: groupsTable,
    Key: { userEmail: { S: `GROUP#${groupId}` }, groupId: { S: "META" } },
    ConsistentRead: true
  }));
  return found.Item?.deletionState?.S === "pending" ? null : found.Item || null;
}

async function groupMembership(groupId, userEmail) {
  if (!userEmail || !defaultGroupIds.has(groupId) && !/^[a-f0-9-]{36}$/.test(groupId)) return null;
  const found = await db.send(new GetItemCommand({
    TableName: groupsTable,
    Key: { userEmail: { S: userEmail }, groupId: { S: groupId } },
    ConsistentRead: true
  }));
  return found.Item || null;
}

async function requireGroupMember(groupId, userId) {
  if (!defaultGroupIds.has(groupId) && !/^[a-f0-9-]{36}$/.test(groupId)) return { error: "Invalid Tribe.", statusCode: 400 };
  if (!(await groupExists(groupId))) return { error: "Tribe not found.", statusCode: 404 };
  const userEmail = await accountForSub(userId);
  if (!userEmail) return { error: "Account email could not be verified.", statusCode: 409 };
  const membership = await groupMembership(groupId, userEmail);
  if (!membership) return { error: "Join this Tribe to view or post in its discussion.", statusCode: 403 };
  return { userEmail, membership };
}

async function listGroups(event) {
  const headers = corsHeaders(event.headers?.origin);
  const userId = await getAuthenticatedUser(event);
  if (!userId) return { statusCode: 401, headers, body: JSON.stringify({ error: "Authentication required." }) };
  const viewerEmail = await accountForSub(userId);
  const items = await scanAll({ TableName: groupsTable, FilterExpression: "groupId = :meta", ExpressionAttributeValues: { ":meta": { S: "META" } }, ConsistentRead: true });
  const memberships = await scanAll({ TableName: groupsTable, FilterExpression: "groupId <> :meta", ExpressionAttributeValues: { ":meta": { S: "META" } }, ConsistentRead: true });
  const counts = new Map();
  for (const item of memberships) counts.set(item.groupId.S, (counts.get(item.groupId.S) || 0) + 1);
  const viewerMemberships = new Map(memberships.filter(item => item.userEmail?.S === viewerEmail).map(item => [item.groupId.S, item]));
  const groups = items.filter(item => item.groupId?.S === "META" && item.userEmail?.S?.startsWith("GROUP#") && item.deletionState?.S !== "pending").map(item => {
    const id = item.userEmail.S.slice(6), isOwner = item.ownerId?.S === userId, membership = viewerMemberships.get(id);
    const storedDescription = item.description?.S || "";
    const description = storedDescription === "A new DanzStak community group." ? "A new DanzStak Tribe." : storedDescription || "A DanzStak Tribe.";
    return { id, name: item.name?.S || "Tribe", category: item.category?.S || "Creators", description, coverUrl: item.coverKey?.S ? signedMediaUrl(item.coverKey.S, 3600) : "", coverPosition: groupCoverPosition(item), createdAt: item.createdAt?.S || "", memberCount: counts.get(id) || 0, joined: Boolean(membership), isOwner, isElder: isOwner || membership?.role?.S === "elder" };
  }).sort((a, b) => a.name.localeCompare(b.name));
  return { statusCode: 200, headers, body: JSON.stringify({ groups }) };
}

async function createGroup(event) {
  const headers = corsHeaders(event.headers?.origin);
  if (!allowedOrigins.has(event.headers?.origin)) return { statusCode: 403, headers, body: JSON.stringify({ error: "Forbidden origin" }) };
  const userId = await getAuthenticatedUser(event);
  if (!userId) return { statusCode: 401, headers, body: JSON.stringify({ error: "Authentication required." }) };
  let data; try { data = JSON.parse(event.body || "{}"); } catch { return { statusCode: 400, headers, body: JSON.stringify({ error: "Invalid JSON." }) }; }
  const name = String(data.name || "").trim(), category = String(data.category || "").trim(), description = String(data.description || "A new DanzStak Tribe.").trim();
  if (!name || name.length > 80 || !groupCategories.has(category) || description.length > 240 || data.communityStandards !== true) return { statusCode: 400, headers, body: JSON.stringify({ error: "Valid Tribe details and Community Standards agreement are required." }) };
  const ownerEmail = await accountForSub(userId);
  if (!ownerEmail) return { statusCode: 409, headers, body: JSON.stringify({ error: "Account email could not be verified." }) };
  const id = randomUUID(), createdAt = new Date().toISOString();
  await db.send(new PutItemCommand({ TableName: groupsTable, Item: { userEmail: { S: `GROUP#${id}` }, groupId: { S: "META" }, ownerId: { S: userId }, name: { S: name }, category: { S: category }, description: { S: description }, createdAt: { S: createdAt } }, ConditionExpression: "attribute_not_exists(userEmail)" }));
  await db.send(new PutItemCommand({ TableName: groupsTable, Item: { userEmail: { S: ownerEmail }, groupId: { S: id }, joinedAt: { S: createdAt }, role: { S: "elder" } } }));
  return { statusCode: 201, headers, body: JSON.stringify({ group: { id, name, category, description, createdAt, memberCount: 1, joined: true, isOwner: true, isElder: true } }) };
}

async function listGroupMembers(event) {
  const headers = corsHeaders(event.headers?.origin), userId = await getAuthenticatedUser(event), id = String(event.pathParameters?.groupId || "");
  if (!userId) return { statusCode: 401, headers, body: JSON.stringify({ error: "Authentication required." }) };
  const access = await requireGroupMember(id, userId);
  if (access.error) return { statusCode: access.statusCode, headers, body: JSON.stringify({ error: access.error }) };
  const meta = await groupRecord(id);
  const rows = await scanAll({ TableName: groupsTable, FilterExpression: "groupId = :id", ExpressionAttributeValues: { ":id": { S: id } }, ConsistentRead: true });
  const emails = rows.map(item => item.userEmail?.S).filter(email => email && !email.startsWith("GROUP#"));
  const profiles = await loadFeedAuthorProfiles(emails.map(email => ({ userEmail: { S: email } })));
  const members = [];
  for (const email of emails) {
    const result = await cognito.send(new ListUsersCommand({ UserPoolId: userPoolId, Filter: `email = "${email.replace(/["\\]/g, "")}"`, Limit: 1 }));
    const memberId = result.Users?.[0]?.Attributes?.find(attribute => attribute.Name === "sub")?.Value || "";
    if (!memberId) continue;
    const row = rows.find(item => item.userEmail?.S === email), profile = profiles.get(email) || {};
    members.push({ memberId, name: profile.name || "DanzStak member", picture: profile.picture || "", role: meta?.ownerId?.S === memberId || row?.role?.S === "elder" ? "elder" : "member", isMe: memberId === userId });
  }
  members.sort((a, b) => Number(b.role === "elder") - Number(a.role === "elder") || a.name.localeCompare(b.name));
  const callerIsElder = meta?.ownerId?.S === userId || access.membership?.role?.S === "elder";
  return { statusCode: 200, headers, body: JSON.stringify({ members, canManageElders: callerIsElder }) };
}

async function manageGroupElder(event) {
  const headers = corsHeaders(event.headers?.origin), userId = await getAuthenticatedUser(event), id = String(event.pathParameters?.groupId || "");
  if (!allowedOrigins.has(event.headers?.origin)) return { statusCode: 403, headers, body: JSON.stringify({ error: "Forbidden origin" }) };
  if (!userId) return { statusCode: 401, headers, body: JSON.stringify({ error: "Authentication required." }) };
  const meta = await groupRecord(id);
  if (!meta) return { statusCode: 404, headers, body: JSON.stringify({ error: "Tribe not found." }) };
  const callerEmail = await accountForSub(userId), callerMembership = await groupMembership(id, callerEmail);
  if (meta.ownerId?.S !== userId && callerMembership?.role?.S !== "elder") return { statusCode: 403, headers, body: JSON.stringify({ error: "Only an Elder can invite or manage other Elders." }) };
  const data = parseJsonBody(event), memberId = String(data?.memberId || ""), elder = data?.elder === true;
  if (!/^[a-f0-9-]{36}$/.test(memberId) || memberId === userId || memberId === meta.ownerId?.S) return { statusCode: 400, headers, body: JSON.stringify({ error: "Choose another Crew member. The founding Elder cannot be changed." }) };
  const memberEmail = await accountForSub(memberId);
  if (!memberEmail || !(await groupMembership(id, memberEmail))) return { statusCode: 404, headers, body: JSON.stringify({ error: "That member is not in this Tribe." }) };
  await db.send(new UpdateItemCommand({ TableName: groupsTable, Key: { userEmail: { S: memberEmail }, groupId: { S: id } }, UpdateExpression: elder ? "SET #role = :elder" : "REMOVE #role", ExpressionAttributeNames: { "#role": "role" }, ...(elder ? { ExpressionAttributeValues: { ":elder": { S: "elder" } } } : {}) }));
  return { statusCode: 200, headers, body: JSON.stringify({ memberId, role: elder ? "elder" : "member" }) };
}

const groupCoverKeyPattern = /^users\/[a-f0-9]{24}\/[a-f0-9-]{36}\.(jpg|png|webp|gif)$/;

async function cleanupGroupCoverObjects(id, keys, { allowActive = false } = {}) {
  const candidates = [...new Set((keys || []).filter(Boolean))];
  const resolved = candidates.filter(key => !groupCoverKeyPattern.test(key));
  const pending = [];
  for (const key of candidates.filter(key => groupCoverKeyPattern.test(key))) {
    const claim = randomUUID(), claimExpiresAt = now() + 300;
    try {
      await db.send(new UpdateItemCommand({
        TableName: groupsTable,
        Key: { userEmail: { S: `GROUP#${id}` }, groupId: { S: "META" } },
        UpdateExpression: "SET coverCleanupClaim = :claim, coverCleanupClaimKey = :candidate, coverCleanupClaimExpiresAt = :expires",
        ConditionExpression: (allowActive ? "attribute_exists(userEmail)" : "contains(coverCleanup, :candidate)") + " AND (attribute_not_exists(coverCleanupClaim) OR coverCleanupClaimExpiresAt < :now)" + (allowActive ? "" : " AND (attribute_not_exists(coverKey) OR coverKey <> :candidate)"),
        ExpressionAttributeValues: { ":claim": { S: claim }, ":candidate": { S: key }, ":expires": { N: String(claimExpiresAt) }, ":now": { N: String(now()) } }
      }));
    } catch (error) {
      if (error.name === "ConditionalCheckFailedException") {
        const current = await db.send(new GetItemCommand({
          TableName: groupsTable,
          Key: { userEmail: { S: `GROUP#${id}` }, groupId: { S: "META" } },
          ConsistentRead: true,
          ProjectionExpression: "coverKey, coverCleanup"
        }));
        if (!allowActive && current.Item?.coverKey?.S === key) {
          try {
            await db.send(new UpdateItemCommand({
              TableName: groupsTable,
              Key: { userEmail: { S: `GROUP#${id}` }, groupId: { S: "META" } },
              UpdateExpression: "DELETE coverCleanup :resolved",
              ConditionExpression: "coverKey = :candidate",
              ExpressionAttributeValues: { ":resolved": { SS: [key] }, ":candidate": { S: key } }
            }));
            resolved.push(key);
          } catch { pending.push(key); }
        } else if (!(current.Item?.coverCleanup?.SS || []).includes(key)) resolved.push(key);
        else pending.push(key);
        continue;
      }
      throw error;
    }
    let removed = false;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        await s3.send(new DeleteObjectCommand({ Bucket: mediaBucket, Key: key }));
        removed = true;
        break;
      } catch (error) {
        if (attempt === 2) console.error("Tribe cover cleanup remains pending", { id, key, error });
      }
    }
    if (removed) {
      try {
        await db.send(new UpdateItemCommand({
          TableName: groupsTable,
          Key: { userEmail: { S: `GROUP#${id}` }, groupId: { S: "META" } },
          UpdateExpression: "DELETE coverCleanup :resolved REMOVE coverCleanupClaim, coverCleanupClaimKey, coverCleanupClaimExpiresAt",
          ConditionExpression: "coverCleanupClaim = :claim AND coverCleanupClaimKey = :candidate",
          ExpressionAttributeValues: { ":resolved": { SS: [key] }, ":claim": { S: claim }, ":candidate": { S: key } }
        }));
        resolved.push(key);
      } catch (error) {
        console.error("Tribe cover cleanup acknowledgement remains pending", { id, key, error });
        pending.push(key);
      }
    } else {
      pending.push(key);
      try {
        await db.send(new UpdateItemCommand({
          TableName: groupsTable,
          Key: { userEmail: { S: `GROUP#${id}` }, groupId: { S: "META" } },
          UpdateExpression: "REMOVE coverCleanupClaim, coverCleanupClaimKey, coverCleanupClaimExpiresAt",
          ConditionExpression: "coverCleanupClaim = :claim AND coverCleanupClaimKey = :candidate",
          ExpressionAttributeValues: { ":claim": { S: claim }, ":candidate": { S: key } }
        }));
      } catch (error) {
        console.error("Tribe cover cleanup lease release remains pending", { id, key, error });
      }
    }
  }
  const invalid = resolved.filter(key => !groupCoverKeyPattern.test(key));
  if (invalid.length) {
    try {
      await db.send(new UpdateItemCommand({
        TableName: groupsTable,
        Key: { userEmail: { S: `GROUP#${id}` }, groupId: { S: "META" } },
        UpdateExpression: "DELETE coverCleanup :resolved",
        ExpressionAttributeValues: { ":resolved": { SS: invalid } },
        ConditionExpression: "attribute_exists(userEmail)"
      }));
    } catch (error) {
      console.error("Tribe cover cleanup queue remains pending", { id, error });
    }
  }
  return { cleaned: candidates.length - pending.length, pending: pending.length };
}

// Directive F12: where the Tribe cover sits in its box (the wide cover and the square Tribe picture use the same point).
function groupCoverPosition(item) {
  const read = (field, low, high, start) => { const value = Number(item?.[field]?.N); return Number.isFinite(value) ? Math.max(low, Math.min(high, value)) : start; };
  return { x: read("coverX", 0, 100, 50), y: read("coverY", 0, 100, 50), zoom: read("coverZoom", 1, 3, 1) };
}
function requestedCoverPosition(data) {
  const position = data?.position;
  if (!position || typeof position !== "object") return null;
  const read = (value, low, high, start) => { const number = Number(value); return Math.round(Math.max(low, Math.min(high, Number.isFinite(number) ? number : start)) * 100) / 100; };
  return { x: read(position.x, 0, 100, 50), y: read(position.y, 0, 100, 50), zoom: read(position.zoom, 1, 3, 1) };
}

async function updateGroupCover(event) {
  const headers = corsHeaders(event.headers?.origin), userId = await getAuthenticatedUser(event), id = String(event.pathParameters?.groupId || "");
  if (!allowedOrigins.has(event.headers?.origin)) return { statusCode: 403, headers, body: JSON.stringify({ error: "Forbidden origin" }) };
  if (!userId) return { statusCode: 401, headers, body: JSON.stringify({ error: "Authentication required." }) };
  const meta = await groupRecord(id);
  if (!meta) return { statusCode: 404, headers, body: JSON.stringify({ error: "Tribe not found." }) };
  const callerEmail = await accountForSub(userId), membership = await groupMembership(id, callerEmail);
  if (meta.ownerId?.S !== userId && membership?.role?.S !== "elder") return { statusCode: 403, headers, body: JSON.stringify({ error: "Only an Elder can change the Tribe cover." }) };
  const data = parseJsonBody(event), mediaKey = String(data?.mediaKey || ""), ownerPrefix = sha256(callerEmail).slice(0, 24), position = requestedCoverPosition(data);
  if (!mediaKey && position) {
    if (!meta.coverKey?.S) return { statusCode: 400, headers, body: JSON.stringify({ error: "Add a cover photo first." }) };
    try {
      await db.send(new UpdateItemCommand({
        TableName: groupsTable,
        Key: { userEmail: { S: `GROUP#${id}` }, groupId: { S: "META" } },
        UpdateExpression: "SET coverX = :x, coverY = :y, coverZoom = :zoom, updatedAt = :updated",
        ConditionExpression: "attribute_exists(userEmail) AND attribute_not_exists(deletionState) AND coverKey = :cover",
        ExpressionAttributeValues: { ":x": { N: String(position.x) }, ":y": { N: String(position.y) }, ":zoom": { N: String(position.zoom) }, ":updated": { S: new Date().toISOString() }, ":cover": { S: meta.coverKey.S } }
      }));
    } catch (error) {
      if (error.name === "ConditionalCheckFailedException") return { statusCode: 409, headers, body: JSON.stringify({ error: "The Tribe cover changed on another device. Try again." }) };
      throw error;
    }
    return { statusCode: 200, headers, body: JSON.stringify({ coverUrl: signedMediaUrl(meta.coverKey.S, 3600), coverPosition: position }) };
  }
  if (!new RegExp(`^users/${ownerPrefix}/[a-f0-9-]{36}\\.(jpg|png|webp|gif)$`).test(mediaKey)) return { statusCode: 403, headers, body: JSON.stringify({ error: "Choose a photo you uploaded." }) };
  try { await s3.send(new HeadObjectCommand({ Bucket: mediaBucket, Key: mediaKey })); }
  catch { return { statusCode: 404, headers, body: JSON.stringify({ error: "Uploaded cover photo was not found." }) }; }
  const oldKey = meta.coverKey?.S || "";
  const replacedKey = oldKey && oldKey !== mediaKey && groupCoverKeyPattern.test(oldKey) ? oldKey : "";
  const pendingCoverCleanup = [...new Set([...(meta.coverCleanup?.SS || []), replacedKey].filter(key => key && key !== mediaKey))];
  const placed = position || { x: 50, y: 50, zoom: 1 };
  const expressionValues = { ":cover": { S: mediaKey }, ":updated": { S: new Date().toISOString() }, ":now": { N: String(now()) }, ":x": { N: String(placed.x) }, ":y": { N: String(placed.y) }, ":zoom": { N: String(placed.zoom) } };
  if (pendingCoverCleanup.length) expressionValues[":coverCleanup"] = { SS: pendingCoverCleanup };
  if (oldKey) expressionValues[":oldCover"] = { S: oldKey };
  try {
    await db.send(new UpdateItemCommand({
      TableName: groupsTable,
      Key: { userEmail: { S: `GROUP#${id}` }, groupId: { S: "META" } },
      UpdateExpression: "SET coverKey = :cover, coverX = :x, coverY = :y, coverZoom = :zoom, updatedAt = :updated" + (pendingCoverCleanup.length ? ", coverCleanup = :coverCleanup REMOVE " : " REMOVE coverCleanup, ") + "coverCleanupClaim, coverCleanupClaimKey, coverCleanupClaimExpiresAt",
      ExpressionAttributeValues: expressionValues,
      ConditionExpression: "attribute_exists(userEmail) AND attribute_not_exists(deletionState) AND (attribute_not_exists(coverCleanupClaim) OR coverCleanupClaimExpiresAt < :now) AND " + (oldKey ? "coverKey = :oldCover" : "attribute_not_exists(coverKey)")
    }));
  } catch (error) {
    if (error.name === "ConditionalCheckFailedException") return { statusCode: 409, headers, body: JSON.stringify({ error: "The Tribe cover changed on another device. Try again." }) };
    throw error;
  }
  const cleanup = await cleanupGroupCoverObjects(id, pendingCoverCleanup);
  return { statusCode: 200, headers, body: JSON.stringify({ coverUrl: signedMediaUrl(mediaKey, 3600), coverPosition: placed, cleanupPending: cleanup.pending }) };
}

async function deleteGroup(event) {
  const headers = corsHeaders(event.headers?.origin);
  if (!allowedOrigins.has(event.headers?.origin)) return { statusCode: 403, headers, body: JSON.stringify({ error: "Forbidden origin" }) };
  const userId = await getAuthenticatedUser(event), id = String(event.pathParameters?.groupId || "");
  if (!userId) return { statusCode: 401, headers, body: JSON.stringify({ error: "Authentication required." }) };
  if (!/^[a-f0-9-]{36}$/.test(id)) return { statusCode: 400, headers, body: JSON.stringify({ error: "Valid Tribe required." }) };
  const key = { userEmail: { S: `GROUP#${id}` }, groupId: { S: "META" } };
  const found = await db.send(new GetItemCommand({ TableName: groupsTable, Key: key, ConsistentRead: true }));
  if (!found.Item) return { statusCode: 404, headers, body: JSON.stringify({ error: "Tribe not found." }) };
  if (found.Item.ownerId?.S !== userId) return { statusCode: 403, headers, body: JSON.stringify({ error: "Only the Tribe founder can delete it." }) };
  const storedCoverKey = found.Item.coverKey?.S || "";
  if (found.Item.deletionState?.S !== "pending") {
    const pendingValues = { ":owner": { S: userId }, ":pending": { S: "pending" }, ":started": { S: new Date().toISOString() }, ":now": { N: String(now()) } };
    const pendingConditions = ["ownerId = :owner", "attribute_not_exists(deletionState)", "(attribute_not_exists(coverCleanupClaim) OR coverCleanupClaimExpiresAt < :now)"];
    if (storedCoverKey) { pendingValues[":cover"] = { S: storedCoverKey }; pendingConditions.push("coverKey = :cover"); }
    else pendingConditions.push("attribute_not_exists(coverKey)");
    try {
      await db.send(new UpdateItemCommand({
        TableName: groupsTable,
        Key: key,
        UpdateExpression: "SET deletionState = :pending, deletionStartedAt = :started REMOVE coverCleanupClaim, coverCleanupClaimKey, coverCleanupClaimExpiresAt",
        ConditionExpression: pendingConditions.join(" AND "),
        ExpressionAttributeValues: pendingValues
      }));
      found.Item.deletionState = { S: "pending" };
      found.Item.deletionStartedAt = pendingValues[":started"];
    } catch (error) {
      if (error.name !== "ConditionalCheckFailedException") throw error;
      const current = await db.send(new GetItemCommand({ TableName: groupsTable, Key: key, ConsistentRead: true }));
      if (current.Item?.ownerId?.S !== userId || current.Item?.deletionState?.S !== "pending") return { statusCode: 409, headers, body: JSON.stringify({ error: "The Tribe changed on another device. Try deletion again.", deleted: false }) };
      found.Item = current.Item;
    }
  }
  let members;
  try {
    members = await scanAll({ TableName: groupsTable, FilterExpression: "groupId = :id", ExpressionAttributeValues: { ":id": { S: id } }, ProjectionExpression: "userEmail, groupId", ConsistentRead: true });
  } catch (error) {
    console.error("Tribe member discovery remains pending", { id, error });
    return { statusCode: 503, headers, body: JSON.stringify({ error: "Tribe deletion is safely pending. Try again.", deleted: false, deletionPending: true }) };
  }
  let pendingMemberDeletes = members.map(item => () => db.send(new DeleteItemCommand({ TableName: groupsTable, Key: { userEmail: item.userEmail, groupId: item.groupId } })));
  for (let attempt = 0; attempt < 3 && pendingMemberDeletes.length; attempt += 1) {
    const settled = await Promise.allSettled(pendingMemberDeletes.map(remove => remove()));
    pendingMemberDeletes = pendingMemberDeletes.filter((remove, index) => settled[index].status === "rejected");
  }
  if (pendingMemberDeletes.length) return { statusCode: 503, headers, body: JSON.stringify({ error: "Tribe deletion is safely pending. Try again.", deleted: false, deletionPending: true }) };
  const coverCleanup = await cleanupGroupCoverObjects(id, [found.Item.coverKey?.S || "", ...(found.Item.coverCleanup?.SS || [])], { allowActive: true });
  if (coverCleanup.pending) return { statusCode: 503, headers, body: JSON.stringify({ error: "Tribe deletion is safely pending. Try again.", deleted: false, deletionPending: true }) };
  let deleted = false;
  const deleteValues = { ":owner": { S: userId }, ":pending": { S: "pending" } };
  const pendingCoverKey = found.Item.coverKey?.S || "";
  if (pendingCoverKey) deleteValues[":cover"] = { S: pendingCoverKey };
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      await db.send(new DeleteItemCommand({ TableName: groupsTable, Key: key, ConditionExpression: "ownerId = :owner AND deletionState = :pending AND " + (pendingCoverKey ? "coverKey = :cover" : "attribute_not_exists(coverKey)"), ExpressionAttributeValues: deleteValues }));
      deleted = true;
      break;
    } catch (error) {
      if (attempt === 2) console.error("Tribe deletion remains pending", { id, error });
    }
  }
  if (!deleted) return { statusCode: 503, headers, body: JSON.stringify({ error: "Tribe deletion is safely pending. Try again.", deleted: false, deletionPending: true }) };
  return { statusCode: 200, headers, body: JSON.stringify({ deleted: true }) };
}

async function broadcastGroup(event) {
  const headers = corsHeaders(event.headers?.origin);
  if (!allowedOrigins.has(event.headers?.origin)) return { statusCode: 403, headers, body: JSON.stringify({ error: "Forbidden origin" }) };
  const userId = await getAuthenticatedUser(event), id = String(event.pathParameters?.groupId || "");
  if (!userId) return { statusCode: 401, headers, body: JSON.stringify({ error: "Authentication required." }) };
  if (!/^[a-f0-9-]{36}$/.test(id)) return { statusCode: 400, headers, body: JSON.stringify({ error: "Valid Tribe required." }) };
  const data = parseJsonBody(event), message = String(data?.message || "").trim();
  if (!message || message.length > 500) return { statusCode: 400, headers, body: JSON.stringify({ error: "Announcement must contain 1–500 characters." }) };
  const meta = await groupRecord(id);
  if (!meta) return { statusCode: 404, headers, body: JSON.stringify({ error: "Tribe not found." }) };
  if (meta.ownerId?.S !== userId) return { statusCode: 403, headers, body: JSON.stringify({ error: "Only the Tribe creator can notify @everyone." }) };
  const actorEmail = await accountForSub(userId);
  if (!actorEmail) return { statusCode: 409, headers, body: JSON.stringify({ error: "Account email could not be verified." }) };
  const members = (await scanAll({ TableName: groupsTable, FilterExpression: "groupId = :id", ExpressionAttributeValues: { ":id": { S: id } }, ProjectionExpression: "userEmail" }))
    .map(item => item.userEmail?.S).filter(email => email && email !== actorEmail && !email.startsWith("GROUP#"));
  const createdAt = new Date().toISOString(), eventId = `group_everyone#${id}#${randomUUID()}`, groupName = meta.name?.S || "your Tribe";
  for (let offset = 0; offset < members.length; offset += 25) {
    await Promise.all(members.slice(offset, offset + 25).map(userEmail => db.send(new PutItemCommand({
      TableName: engagementNotificationsTable,
      Item: { userEmail: { S: userEmail }, eventId: { S: eventId }, type: { S: "group_everyone" }, actorEmail: { S: actorEmail }, groupId: { S: id }, groupName: { S: groupName.slice(0, 80) }, preview: { S: message }, createdAt: { S: createdAt }, read: { BOOL: false }, expiresAt: { N: String(now() + 2592000) } }
    }))));
  }
  return { statusCode: 200, headers, body: JSON.stringify({ notified: members.length, createdAt }) };
}

async function canViewProfileMedia(viewerEmail, profileEmail) {
  if (viewerEmail === profileEmail) return true;
  const friendship = await db.send(new GetItemCommand({
    TableName: friendsTable,
    Key: { userEmail: { S: viewerEmail }, friendEmail: { S: profileEmail } },
    ConsistentRead: true
  }));
  if (["blocked", "blocked_by"].includes(friendship.Item?.status?.S)) return false;
  if (friendship.Item?.status?.S === "friends") return true;
  // The official DanzStak profile is public to every member (owner 8 Dec): "the danzstak profile should always be public".
  if (await ops.isOwner(await subForEmail(profileEmail).catch(() => ""))) return true;
  const memberships = await scanAll({
    TableName: groupsTable,
    ProjectionExpression: "userEmail, groupId",
    FilterExpression: "userEmail = :viewer OR userEmail = :profile",
    ExpressionAttributeValues: { ":viewer": { S: viewerEmail }, ":profile": { S: profileEmail } }
  });
  const viewerGroups = new Set(memberships.filter(item => item.userEmail?.S === viewerEmail).map(item => item.groupId?.S));
  const sharedGroups = [...new Set(memberships.filter(item => item.userEmail?.S === profileEmail && viewerGroups.has(item.groupId?.S)).map(item => item.groupId?.S))];
  for (const groupId of sharedGroups) if (await groupExists(groupId)) return true;
  return false;
}

async function getProfileVideo(event) {
  const headers = corsHeaders(event.headers?.origin), userId = await getAuthenticatedUser(event);
  if (!userId) return { statusCode: 401, headers, body: JSON.stringify({ error: "Authentication required." }) };
  const viewerEmail = await accountForSub(userId);
  if (!viewerEmail) return { statusCode: 409, headers, body: JSON.stringify({ error: "Account email could not be verified." }) };
  const memberId = String(event.queryStringParameters?.member || "");
  if (memberId && !/^[a-f0-9-]{36}$/.test(memberId)) return { statusCode: 400, headers, body: JSON.stringify({ error: "Valid member required." }) };
  const profileEmail = memberId ? await accountForSub(memberId) : String(event.queryStringParameters?.email || viewerEmail).trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profileEmail)) return { statusCode: 400, headers, body: JSON.stringify({ error: "Valid profile required." }) };
  if (!(await canViewProfileMedia(viewerEmail, profileEmail))) return { statusCode: 403, headers, body: JSON.stringify({ error: "Profile media is available to friends and members of the same Tribe." }) };
  const found = await db.send(new GetItemCommand({ TableName: settingsTable, Key: { userEmail: { S: profileEmail } }, ConsistentRead: true }));
  const mediaKey = found.Item?.profileVideoKey?.S || "";
  return { statusCode: 200, headers, body: JSON.stringify({ mediaKey, mediaUrl: signedMediaUrl(mediaKey, 3600) }) };
}

async function cleanupProfileMediaObjects(accountEmail, keys) {
  const prefix = `users/${sha256(accountEmail).slice(0, 24)}/`;
  const candidates = [...new Set((keys || []).filter(Boolean))];
  const owned = candidates.filter(key => key.startsWith(prefix));
  const resolved = candidates.filter(key => !key.startsWith(prefix));
  const pending = [];
  for (const key of owned) {
    const claim = randomUUID(), claimExpiresAt = now() + 300;
    try {
      await db.send(new UpdateItemCommand({
        TableName: settingsTable,
        Key: { userEmail: { S: accountEmail } },
        UpdateExpression: "SET profileMediaCleanupClaim = :claim, profileMediaCleanupClaimKey = :candidate, profileMediaCleanupClaimExpiresAt = :expires",
        ConditionExpression: "contains(profileMediaCleanup, :candidate) AND (attribute_not_exists(profileMediaCleanupClaim) OR profileMediaCleanupClaimExpiresAt < :now) AND (attribute_not_exists(profileAvatarKey) OR profileAvatarKey <> :candidate) AND (attribute_not_exists(profileCoverKey) OR profileCoverKey <> :candidate) AND (attribute_not_exists(profileVideoKey) OR profileVideoKey <> :candidate) AND (attribute_not_exists(profileShowcaseKey) OR profileShowcaseKey <> :candidate)",
        ExpressionAttributeValues: { ":claim": { S: claim }, ":candidate": { S: key }, ":expires": { N: String(claimExpiresAt) }, ":now": { N: String(now()) } }
      }));
    } catch (error) {
      if (error.name === "ConditionalCheckFailedException") {
        const current = await db.send(new GetItemCommand({ TableName: settingsTable, Key: { userEmail: { S: accountEmail } }, ConsistentRead: true, ProjectionExpression: "profileAvatarKey, profileCoverKey, profileVideoKey, profileShowcaseKey, profileMediaCleanup" }));
        const active = new Set([current.Item?.profileAvatarKey?.S, current.Item?.profileCoverKey?.S, current.Item?.profileVideoKey?.S, current.Item?.profileShowcaseKey?.S].filter(Boolean));
        if (active.has(key)) {
          const activeConditions = ["profileAvatarKey = :candidate", "profileCoverKey = :candidate", "profileVideoKey = :candidate", "profileShowcaseKey = :candidate"].join(" OR ");
          try {
            await db.send(new UpdateItemCommand({
              TableName: settingsTable,
              Key: { userEmail: { S: accountEmail } },
              UpdateExpression: "DELETE profileMediaCleanup :resolved",
              ConditionExpression: activeConditions,
              ExpressionAttributeValues: { ":resolved": { SS: [key] }, ":candidate": { S: key } }
            }));
            resolved.push(key);
          } catch { pending.push(key); }
        } else if (!(current.Item?.profileMediaCleanup?.SS || []).includes(key)) resolved.push(key);
        else pending.push(key);
        continue;
      }
      throw error;
    }
    let removed = false;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        await s3.send(new DeleteObjectCommand({ Bucket: process.env.MEDIA_BUCKET, Key: key }));
        removed = true;
        break;
      } catch (error) {
        if (attempt === 2) console.error("Profile media cleanup remains pending", { key, error });
      }
    }
    if (removed) {
      try {
        await db.send(new UpdateItemCommand({
          TableName: settingsTable,
          Key: { userEmail: { S: accountEmail } },
          UpdateExpression: "DELETE profileMediaCleanup :resolved REMOVE profileMediaCleanupClaim, profileMediaCleanupClaimKey, profileMediaCleanupClaimExpiresAt",
          ConditionExpression: "profileMediaCleanupClaim = :claim AND profileMediaCleanupClaimKey = :candidate",
          ExpressionAttributeValues: { ":resolved": { SS: [key] }, ":claim": { S: claim }, ":candidate": { S: key } }
        }));
        resolved.push(key);
      } catch (error) {
        console.error("Profile media cleanup acknowledgement remains pending", { accountEmail, key, error });
        pending.push(key);
      }
    } else {
      pending.push(key);
      try {
        await db.send(new UpdateItemCommand({
          TableName: settingsTable,
          Key: { userEmail: { S: accountEmail } },
          UpdateExpression: "REMOVE profileMediaCleanupClaim, profileMediaCleanupClaimKey, profileMediaCleanupClaimExpiresAt",
          ConditionExpression: "profileMediaCleanupClaim = :claim AND profileMediaCleanupClaimKey = :candidate",
          ExpressionAttributeValues: { ":claim": { S: claim }, ":candidate": { S: key } }
        }));
      } catch (error) {
        console.error("Profile media cleanup lease release remains pending", { accountEmail, key, error });
      }
    }
  }
  const invalid = resolved.filter(key => !key.startsWith(prefix));
  if (invalid.length) {
    try {
      await db.send(new UpdateItemCommand({
        TableName: settingsTable,
        Key: { userEmail: { S: accountEmail } },
        UpdateExpression: "DELETE profileMediaCleanup :resolved",
        ExpressionAttributeValues: { ":resolved": { SS: invalid } }
      }));
    } catch (error) {
      console.error("Profile media cleanup queue remains pending", { accountEmail, error });
    }
  }
  return { cleaned: resolved.length, pending: pending.length };
}

async function setProfileVideo(event) {
  const headers = corsHeaders(event.headers?.origin);
  if (!allowedOrigins.has(event.headers?.origin) && !/^Bearer\s+[a-f0-9]{64}$/i.test(event.headers?.authorization || event.headers?.Authorization || "")) return { statusCode: 403, headers, body: JSON.stringify({ error: "Forbidden origin" }) };
  const userId = await getAuthenticatedUser(event);
  if (!userId) return { statusCode: 401, headers, body: JSON.stringify({ error: "Authentication required." }) };
  let body;
  try { body = JSON.parse(event.body || "{}"); } catch { return { statusCode: 400, headers, body: JSON.stringify({ error: "Invalid JSON." }) }; }
  const accountEmail = await accountForSub(userId), mediaKey = String(body.mediaKey || "");
  if (!accountEmail) return { statusCode: 409, headers, body: JSON.stringify({ error: "Account email could not be verified." }) };
  const ownerPrefix = sha256(accountEmail).slice(0, 24);
  if (mediaKey && !new RegExp(`^users/${ownerPrefix}/[a-f0-9-]{36}\\.(mp4|webm|mov)$`).test(mediaKey)) return { statusCode: 403, headers, body: JSON.stringify({ error: "Invalid profile video." }) };
  const key = { userEmail: { S: accountEmail } }, current = await db.send(new GetItemCommand({ TableName: settingsTable, Key: key, ConsistentRead: true }));
  const oldKey = current.Item?.profileVideoKey?.S || "";
  const replacedKey = oldKey && oldKey !== mediaKey && oldKey.startsWith(`users/${ownerPrefix}/`) ? oldKey : "";
  if (mediaKey) {
    try { await s3.send(new HeadObjectCommand({ Bucket: process.env.MEDIA_BUCKET, Key: mediaKey })); }
    catch { return { statusCode: 404, headers, body: JSON.stringify({ error: "Uploaded profile video was not found." }) }; }
  }
  const active = new Set([current.Item?.profileAvatarKey?.S, current.Item?.profileCoverKey?.S, current.Item?.profileShowcaseKey?.S, mediaKey].filter(Boolean));
  const pendingProfileMedia = [...new Set([...(current.Item?.profileMediaCleanup?.SS || []), replacedKey].filter(candidate => candidate && !active.has(candidate)))];
  const expressionValues = { ":video": { S: mediaKey }, ":updated": { S: new Date().toISOString() }, ":now": { N: String(now()) } };
  const conditions = ["attribute_not_exists(profileMediaCleanupClaim) OR profileMediaCleanupClaimExpiresAt < :now"];
  for (const [field, token] of [["profileAvatarKey", "avatar"], ["profileCoverKey", "cover"], ["profileVideoKey", "oldVideo"], ["profileShowcaseKey", "showcase"]]) {
    const value = current.Item?.[field]?.S || "";
    if (value) { expressionValues[`:${token}`] = { S: value }; conditions.push(`${field} = :${token}`); }
    else conditions.push(`attribute_not_exists(${field})`);
  }
  if (pendingProfileMedia.length) expressionValues[":profileCleanup"] = { SS: pendingProfileMedia };
  try {
    await db.send(new UpdateItemCommand({
      TableName: settingsTable,
      Key: key,
      UpdateExpression: "SET profileVideoKey = :video, updatedAt = :updated" + (pendingProfileMedia.length ? ", profileMediaCleanup = :profileCleanup REMOVE " : " REMOVE profileMediaCleanup, ") + "profileMediaCleanupClaim, profileMediaCleanupClaimKey, profileMediaCleanupClaimExpiresAt",
      ConditionExpression: conditions.map(condition => `(${condition})`).join(" AND "),
      ExpressionAttributeValues: expressionValues
    }));
  } catch (error) {
    if (error.name === "ConditionalCheckFailedException") return { statusCode: 409, headers, body: JSON.stringify({ error: "Your profile media changed on another device. Reload and try again." }) };
    throw error;
  }
  await cleanupProfileMediaObjects(accountEmail, pendingProfileMedia);
  return { statusCode: 200, headers, body: JSON.stringify({ mediaKey }) };
}

// CHECK SESSION
// Owner 2026-12-02: "make sync stay on … when users have the app signed in that sync stays awake on its own. user would
// have to sign out to close sync". A sign-in lasted a fixed 30 days, so an installed SYNC signed itself out after a month
// and calls stopped reaching that phone. Now every check renews it (at most once a day) to 30 days from the last use, so
// it only ends when the member signs out, revokes the device in Your devices, or leaves the phone unused for 30 days.
const sessionRenewAfterSeconds = 24 * 60 * 60;
async function renewSession(event, session) {
  const sessionId = getSessionId(event), renewedAt = now(), expiresAt = renewedAt + sessionLifetimeSeconds;
  if (!sessionId || !session?.sessionHash || session.expiresAt - renewedAt > sessionLifetimeSeconds - sessionRenewAfterSeconds) return null;
  try {
    await db.send(new UpdateItemCommand({
      TableName: tableName, Key: { sessionId: { S: session.sessionHash } },
      UpdateExpression: "SET expiresAt = :expiresAt", ConditionExpression: "#type = :sessionType AND userId = :userId AND expiresAt > :now",
      ExpressionAttributeNames: { "#type": "type" },
      ExpressionAttributeValues: { ":expiresAt": { N: String(expiresAt) }, ":sessionType": { S: "user_session" }, ":userId": { S: session.userId }, ":now": { N: String(renewedAt) } }
    }));
    if (session.deviceId && sessionDevicesTable) await db.send(new UpdateItemCommand({ TableName: sessionDevicesTable, Key: { userId: { S: session.userId }, deviceId: { S: session.deviceId } }, UpdateExpression: "SET expiresAt = :expiresAt", ExpressionAttributeValues: { ":expiresAt": { N: String(expiresAt) } } })).catch(() => null);
    return secureCookie(sessionCookieName, sessionId, sessionLifetimeSeconds);
  } catch (error) {
    if (error?.name !== "ConditionalCheckFailedException") console.error("Session renewal failed", { errorName: error?.name || "Error" });
    return null;
  }
}

async function checkSession(event) {
  const headers = corsHeaders(event.headers?.origin);
  const session = await getAuthenticatedSession(event), userId = session?.userId || null;
  const email = userId ? await accountForSub(userId) : "";
  const renewed = userId ? await renewSession(event, session) : null;
  if (userId) await ops.active(userId);
  const paused = userId ? await accountRestriction(userId).catch(() => null) : null;

  return {
    statusCode: userId ? 200 : 401,
    headers,
    ...(renewed ? { cookies: [renewed] } : {}),
    body: JSON.stringify({
      authenticated: Boolean(userId),
      user: userId && email ? { email } : undefined,
      ...(paused ? { paused: true, pausedMessage: pausedWords(requestLanguage(event)) } : {})
    })
  };
}

// RESOLVE THE CURRENT ACCOUNT WITHOUT EXPOSING TOKENS TO THE BROWSER
// The sign-in service answers only so many of these a second for the whole site, and one page asks for the same member many times:
// an answer is kept five minutes, and a "too many requests" is asked again twice.
const accountEmails = new Map();
// A band's own booking address, named after their @username (band-mail.mjs).
const BOOKING_SENDER = "booking@danzstak.com";
let bandMailInstance = null;
const bandMail = () => bandMailInstance ||= createBandMail({
  db, commands: { GetItemCommand, TransactWriteItemsCommand }, tableName: toursTable, house: isHouseAccount, log: (message, details) => console.error(message, details),
  who: async userId => {
    const email = await accountForSub(userId); if (!email) return { handle: "", email: "" };
    const { Item } = await db.send(new GetItemCommand({ TableName: settingsTable, Key: { userEmail: { S: email } }, ProjectionExpression: "profileHandle, profileName" }));
    return { handle: Item?.profileHandle?.S || Item?.profileName?.S || "", name: Item?.profileName?.S || "", email };
  }
});
async function accountForSub(userId) {
  const known = accountEmails.get(userId);
  if (known && known.until > Date.now()) return known.email;
  const ask = () => cognito.send(new ListUsersCommand({
    UserPoolId: userPoolId,
    Filter: `sub = "${String(userId).replace(/["\\]/g, "")}"`,
    Limit: 1
  }));
  let result;
  for (let turn = 0; ; turn++) {
    try { result = await ask(); break; }
    catch (error) {
      if (error?.name !== "TooManyRequestsException" || turn === 2) throw error;
      await new Promise(done => setTimeout(done, 200 * (turn + 1) + Math.random() * 300));
    }
  }
  const account = result.Users?.[0];
  const email = account?.Attributes?.find(attribute => attribute.Name === "email")?.Value;
  const found = typeof email === "string" ? email.trim().toLowerCase() : "";
  if (found) {
    if (accountEmails.size >= 500) accountEmails.clear();
    accountEmails.set(userId, { email: found, until: Date.now() + 300000 });
  }
  return found;
}

// READ POSTS WITH SERVER-SIDE AUDIENCE ENFORCEMENT
function postEditHistory(item) {
  try {
    const history = JSON.parse(item?.editHistory?.S || "[]");
    if (!Array.isArray(history)) return [];
    return history.filter(entry => entry && typeof entry.content === "string" && typeof entry.editedAt === "string").slice(-20);
  } catch { return []; }
}

async function loadFeedAuthorProfiles(items) {
  const emails = [...new Set(items.map(item => String(item.userEmail?.S || "").trim().toLowerCase()).filter(Boolean))];
  const profiles = new Map();
  let next = 0;
  async function worker() {
    while (next < emails.length) {
      const email = emails[next++];
      let picture = "";
      try {
        const found = await db.send(new GetItemCommand({
          TableName: settingsTable, Key: { userEmail: { S: email } },
          ProjectionExpression: "profileName, profileAvatarKey", ConsistentRead: true
        }));
        const name = String(found.Item?.profileName?.S || "").trim().slice(0, 80);
        const avatarKey = String(found.Item?.profileAvatarKey?.S || "");
        picture = avatarKey ? signedMediaUrl(avatarKey, 3600) : "";
        if (name) {
          profiles.set(email, { name, picture });
          continue;
        }
      } catch (error) { console.warn("Feed display-name lookup failed", error.name || "UnknownError"); }
      try {
        const result = await cognito.send(new ListUsersCommand({
          UserPoolId: userPoolId,
          Filter: `email = "${email.replace(/["\\]/g, "")}"`,
          Limit: 1
        }));
        const attributes = result.Users?.[0]?.Attributes || [];
        const publicName = String(attributes.find(attribute => attribute.Name === "name")?.Value || attributes.find(attribute => attribute.Name === "preferred_username")?.Value || "").trim().slice(0, 80);
        if (publicName) profiles.set(email, { name: publicName, picture });
      } catch (error) { console.warn("Cognito display-name lookup failed", error.name || "UnknownError"); }
    }
  }
  await Promise.all(Array.from({ length: Math.min(8, emails.length) }, worker));
  return profiles;
}

async function loadFeedAuthorNames(items, existingProfiles = null) {
  const profiles = existingProfiles || await loadFeedAuthorProfiles(items);
  return new Map([...profiles].map(([email, profile]) => [email, profile.name]));
}

// Posts the member removed from their own Mix. Kept on their account by call signaling's /settings/posts.
async function removedFromMix(accountEmail) {
  try {
    const found = await db.send(new GetItemCommand({ TableName: settingsTable, Key: { userEmail: { S: accountEmail } }, ConsistentRead: true, ProjectionExpression: "hiddenPosts" }));
    return new Set(found.Item?.hiddenPosts?.SS || []);
  } catch (error) { console.error("Removed posts could not be read", { name: error?.name }); return new Set(); }
}

async function getSecurePosts(event) {
  const headers = corsHeaders(event.headers?.origin);
  const userId = await getAuthenticatedUser(event);

  if (!userId) {
    return { statusCode: 401, headers, body: JSON.stringify({ error: "Authentication required." }) };
  }

  const rawPosts = (await scanAll({ TableName: postsTable, ConsistentRead: true }))
    .filter(item => item.postId?.S && item.content?.S && item.createdAt?.S);
  const viewerEmail = await accountForSub(userId);
  const otherAuthors = [...new Set(rawPosts
    .filter(item => item.userId?.S !== userId && item.userEmail?.S)
    .map(item => item.userEmail.S))];
  const friendEmails = new Set();
  const blockedEmails = new Set();
  const viewerGroupIds = new Set();
  const activeGroupIds = new Set(defaultGroupIds);
  const groupNames = new Map([
    ["default-0", "Visual Artist"], ["default-1", "DJs & Producers"], ["default-2", "Fans"], ["default-3", "Venues"], ["default-4", "Events"],
    ["default-5", "Scenes"], ["default-6", "Bands"], ["default-7", "Industry"], ["default-8", "Politics"], ["default-9", "Religion"]
  ]);

  if (viewerEmail && otherAuthors.length) {
    const friendships = await batchGetFriendships(viewerEmail, otherAuthors);
    for (const item of friendships) {
      if (item.status?.S === "friends" && item.friendEmail?.S) friendEmails.add(item.friendEmail.S);
      if (["blocked", "blocked_by"].includes(item.status?.S) && item.friendEmail?.S) blockedEmails.add(item.friendEmail.S);
    }
  }

  if (viewerEmail && rawPosts.some(item => item.groupId?.S)) {
    const groupItems = await scanAll({ TableName: groupsTable, ConsistentRead: true });
    for (const item of groupItems) {
      if (item.userEmail?.S === viewerEmail && item.groupId?.S && item.groupId.S !== "META") viewerGroupIds.add(item.groupId.S);
      if (item.groupId?.S === "META" && item.userEmail?.S?.startsWith("GROUP#") && item.deletionState?.S !== "pending") {
        const groupId = item.userEmail.S.slice(6);
        activeGroupIds.add(groupId);
        groupNames.set(groupId, item.name?.S || "Tribe");
      }
    }
  }

  const canView = item => item.groupId?.S
    ? activeGroupIds.has(item.groupId.S) && (item.userId?.S === userId || !blockedEmails.has(item.userEmail?.S) && viewerGroupIds.has(item.groupId.S))
    : item.userId?.S === userId || !blockedEmails.has(item.userEmail?.S) && (item.audience?.S === "public" || item.audience?.S === "friends" && friendEmails.has(item.userEmail?.S));
  const accessibleSources = new Map(rawPosts.filter(canView).map(item => [item.postId.S, item]));
  // A member who asked to delete the account is hidden at once (their posts come back if they keep it).
  const leaving = typeof accountDeletion === "object" ? await accountDeletion.pendingIds() : new Set();
  const visiblePosts = rawPosts.filter(item => item.placementRemoved?.BOOL !== true && canView(item) && !(leaving.has(item.userId?.S) && item.userId?.S !== userId) && (!item.sharedPostId?.S || accessibleSources.has(item.sharedPostId.S)));
  const tagNames = visiblePosts.flatMap(item => (item.taggedUsers?.L || []).map(tag => ({userEmail:tag.M?.userEmail})));
  const authorProfiles = typeof loadFeedAuthorProfiles === "function" ? await loadFeedAuthorProfiles([...visiblePosts,...tagNames]) : new Map();
  const authorNames = await loadFeedAuthorNames([...visiblePosts,...tagNames], authorProfiles);
  const authorName = email => authorNames.get(String(email || "").trim().toLowerCase()) || "DanzStak member";
  const authorPicture = email => authorProfiles.get(String(email || "").trim().toLowerCase())?.picture || "";
  const sharedPreview = item => item ? ({postId:item.postId.S,authorMemberId:item.userId?.S || "",content:item.content.S,authorName:authorName(item.userEmail?.S),authorPicture:authorPicture(item.userEmail?.S),createdAt:item.createdAt.S,mediaType:item.mediaType?.S || "",mediaUrl:item.mediaKey?.S ? signedMediaUrl(item.mediaKey.S,3600) : "",moreMediaUrls:postMoreMedia(item).map(key => signedMediaUrl(key,3600))}) : null;
  // Mix leaves these out (owner 24 Dec 2026: "log back it that post is back in the mix"). Marked, not dropped: the same
  // list also draws profiles.
  const removed = viewerEmail && typeof removedFromMix === "function" ? await removedFromMix(viewerEmail) : new Set();
  const posts = visiblePosts.map(item => ({
      postId: item.postId.S,
      ...(removed.has(item.postId.S) ? { hidden: true } : {}),
      userId: item.userId?.S ?? null,
      isOwner: item.userId?.S === userId,
      featured: item.featured?.BOOL === true,
      profileOwnerMemberId: item.profileOwnerId?.S ?? "",
      canRemoveFromProfile: item.profileOwnerId?.S === userId && item.userId?.S !== userId,
      authorName: authorName(item.userEmail?.S),
      authorPicture: authorPicture(item.userEmail?.S),
      importSource: item.importSource?.S || "",
      content: item.content.S,
      location: item.location?.S || "",
      viewCount: Math.max(0,Number(item.viewCount?.N || 0)),
      shareCount: Math.max(0,Number(item.shareCount?.N || 0)),
      taggedUsers:(item.taggedUsers?.L || []).map(tag => ({memberId:tag.M?.memberId?.S || "",name:authorNames.get(tag.M?.userEmail?.S) || tag.M?.name?.S || "DanzStak member",isMe:tag.M?.memberId?.S === userId})),
      sharedPostId:item.sharedPostId?.S || "",
      sharedPost:sharedPreview(accessibleSources.get(item.sharedPostId?.S)),
      audience: item.audience?.S ?? "public",
      groupId: item.groupId?.S || "",
      groupName: item.groupId?.S ? groupNames.get(item.groupId.S) || "Tribe" : "",
      mediaKey: item.mediaKey?.S ?? "",
      mediaUrl: item.mediaKey?.S ? signedMediaUrl(item.mediaKey.S, 3600) : "",
      mediaType: item.mediaType?.S ?? "",
      moreMediaUrls: postMoreMedia(item).map(key => signedMediaUrl(key, 3600)),
      posterUrl: /^users\/[a-f0-9]{24}\/[a-f0-9-]{36}\.(jpg|png|webp)$/.test(item.posterKey?.S || "") ? signedMediaUrl(item.posterKey.S, 3600) : "",
      mediaCrop: cleanMediaCrop(item.mediaCrop?.S),
      uploadSource: item.uploadSource?.S || "",
      albumId: item.albumId?.S || "",
      mediaRatio: Number(item.mediaRatio?.N || 0),
      reel: item.reel?.BOOL === true,
      aiContent: item.aiContent?.BOOL === true || item.aiDetected?.BOOL === true,
      commentPolicy: item.commentPolicy?.S ?? "everyone",
      editHistory: postEditHistory(item),
      updatedAt: item.updatedAt?.S ?? "",
      pinnedUntil: activePinUntil(item),
      createdAt: item.createdAt.S
    }));

  return { statusCode: 200, headers, body: JSON.stringify({ posts: orderMixPosts(posts) }) };
}

// F15b (owner 2026-11-19): the DanzStak welcome post stays first in Mix until its pinnedUntil date, then falls back into
// its chronological place. Only the owner's CloudShell script (set-welcome-post.mjs) writes pinnedUntil; no API route
// accepts it (updateSecurePost takes content, audience and comment policy only), so members can't pin.
function activePinUntil(item, now = Date.now()) {
  const until = Date.parse(item?.pinnedUntil?.S || "");
  return Number.isFinite(until) && until > now ? new Date(until).toISOString() : "";
}
function orderMixPosts(posts) {
  return [...posts].sort((a, b) => Number(Boolean(b.pinnedUntil)) - Number(Boolean(a.pinnedUntil)) || b.createdAt.localeCompare(a.createdAt));
}

// A music news video in Mix takes comments like a public post (owner 11 Dec 2026: "Make it so users can comment on the
// news video"). Its id is "nv-" + the YouTube id, and it counts only while the video is in DanzStak's news-video list.
const NEWS_VIDEO_POST = /^nv-[A-Za-z0-9_-]{11}$/;
const COMMENT_POST = id => /^[a-f0-9-]{36}$/.test(id) || NEWS_VIDEO_POST.test(id);
async function newsVideoPost(postId) {
  let list = [];
  try { list = await newsVideos(); } catch (error) { console.warn("News videos unavailable", { errorName: error?.name || "Error" }); return { error: "Comments are not available right now.", statusCode: 503 }; }
  if (!list.some(video => video.id === postId.slice(3))) return { error: "Post not found.", statusCode: 404 };
  return { post: { postId: { S: postId }, audience: { S: "public" }, newsVideo: { BOOL: true } } };
}

async function postForEngagement(postId, userId) {
  if (NEWS_VIDEO_POST.test(postId)) return newsVideoPost(postId);
  if (!/^[a-f0-9-]{36}$/.test(postId)) return { error: "Invalid post.", statusCode: 400 };
  const found = await db.send(new GetItemCommand({ TableName: postsTable, Key: { postId: { S: postId } }, ConsistentRead: true }));
  const post = found.Item;
  if (!post) return { error: "Post not found.", statusCode: 404 };
  if (post.placementRemoved?.BOOL === true) return { error: "Post is not available.", statusCode: 404 };
  if (post.userId?.S === userId) return { post };
  const viewerEmail = await accountForSub(userId);
  if (!viewerEmail) return { error: "Account email could not be verified.", statusCode: 409 };
  if (post.userEmail?.S && await isBlockedPair(viewerEmail, post.userEmail.S)) return { error: "Post is not available.", statusCode: 403 };
  if (post.groupId?.S) {
    const access = await requireGroupMember(post.groupId.S, userId);
    return access.error ? access : { post };
  }
  if (post.audience?.S === "public") return { post };
  if (post.audience?.S !== "friends" || !post.userEmail?.S) return { error: "Post is not available.", statusCode: 403 };
  const friendship = await db.send(new BatchGetItemCommand({
    RequestItems: {
      [friendsTable]: {
        Keys: [{ userEmail: { S: viewerEmail }, friendEmail: { S: post.userEmail.S } }],
        ConsistentRead: true,
        ProjectionExpression: "#status",
        ExpressionAttributeNames: { "#status": "status" }
      }
    }
  }));
  if (friendship.Responses?.[friendsTable]?.[0]?.status?.S !== "friends") return { error: "Post is not available.", statusCode: 403 };
  return { post };
}

function parseJsonBody(event) {
  try {
    const raw = event.isBase64Encoded ? Buffer.from(event.body || "", "base64").toString("utf8") : event.body || "";
    return JSON.parse(raw);
  } catch { return null; }
}

async function notifyPostOwner(post, eventId, type, actorEmail, preview) {
  const ownerEmail = post.userEmail?.S;
  if (!ownerEmail || ownerEmail === actorEmail) return;
  const settings = await db.send(new GetItemCommand({
    TableName: settingsTable,
    Key: { userEmail: { S: ownerEmail } },
    ConsistentRead: true,
    ProjectionExpression: "mutedPosts"
  }));
  if (settings.Item?.mutedPosts?.SS?.includes(post.postId.S)) return;
  const createdAt = new Date().toISOString(), expiresAt = String(now() + 2592000);
  const notification = {
    userEmail: { S: ownerEmail }, eventId: { S: eventId }, type: { S: type }, actorEmail: { S: actorEmail },
    postId: { S: post.postId.S }, preview: { S: String(preview || "").slice(0, 160) }, createdAt: { S: createdAt },
    read: { BOOL: false }, expiresAt: { N: expiresAt }
  };
  if (!activityPushOutboxTable) {
    await db.send(new PutItemCommand({ TableName: engagementNotificationsTable, Item: notification }));
    return;
  }
  const outbox = {
    eventId: { S: eventId }, recipientEmail: { S: ownerEmail }, actorEmail: { S: actorEmail }, type: { S: type },
    postId: { S: post.postId.S }, status: { S: "pending" }, createdAt: { S: createdAt }, expiresAt: { N: expiresAt }
  };
  try {
    await db.send(new TransactWriteItemsCommand({ TransactItems: [
      { Put: { TableName: engagementNotificationsTable, Item: notification, ConditionExpression: "attribute_not_exists(eventId)" } },
      { Put: { TableName: activityPushOutboxTable, Item: outbox, ConditionExpression: "attribute_not_exists(eventId)" } }
    ] }));
  } catch (error) {
    if (error.name !== "TransactionCanceledException") throw error;
    const [savedNotification, savedOutbox] = await Promise.all([
      db.send(new GetItemCommand({ TableName: engagementNotificationsTable, Key: { userEmail: { S: ownerEmail }, eventId: { S: eventId } }, ConsistentRead: true })),
      db.send(new GetItemCommand({ TableName: activityPushOutboxTable, Key: { eventId: { S: eventId } }, ConsistentRead: true }))
    ]);
    if (!savedNotification.Item) throw error;
    if (!savedOutbox.Item) {
      await db.send(new PutItemCommand({ TableName: activityPushOutboxTable, Item: outbox, ConditionExpression: "attribute_not_exists(eventId)" })).catch(repairError => {
        if (repairError.name !== "ConditionalCheckFailedException") throw repairError;
      });
    }
  }
}

async function getEngagement(event) {
  const headers = corsHeaders(event.headers?.origin);
  const userId = await getAuthenticatedUser(event);
  if (!userId) return { statusCode: 401, headers, body: JSON.stringify({ error: "Authentication required." }) };
  const postId = String(event.queryStringParameters?.postId || "");
  const access = await postForEngagement(postId, userId);
  if (!access.post) return { statusCode: access.statusCode, headers, body: JSON.stringify({ error: access.error }) };
  const [reactionItemsRaw, commentItemsRaw] = await Promise.all([
    queryAll({ TableName: reactionsTable, KeyConditionExpression: "postId = :p", ExpressionAttributeValues: { ":p": { S: postId } }, ConsistentRead: true }),
    queryAll({ TableName: commentsTable, KeyConditionExpression: "postId = :p", ExpressionAttributeValues: { ":p": { S: postId } }, ConsistentRead: true })
  ]);
  const viewerEmail = await accountForSub(userId);
  const interactionEmails = [...new Set([...reactionItemsRaw, ...commentItemsRaw].map(item => item.userEmail?.S).filter(email => email && email !== viewerEmail))];
  const blockedEmails = new Set();
  if (viewerEmail && interactionEmails.length) {
    for (const item of await batchGetFriendships(viewerEmail, interactionEmails)) {
      if (["blocked", "blocked_by"].includes(item.status?.S) && item.friendEmail?.S) blockedEmails.add(item.friendEmail.S);
    }
  }
  const reactionItems = reactionItemsRaw.filter(item => !blockedEmails.has(item.userEmail?.S));
  const commentItems = commentItemsRaw.filter(item => !blockedEmails.has(item.userEmail?.S));
  const commentReactionItems = reactionItems.filter(item => item.commentId?.S);
  const authorProfiles = await loadFeedAuthorProfiles([...commentItems, ...commentReactionItems]);
  const authorNames = await loadFeedAuthorNames([...commentItems, ...commentReactionItems], authorProfiles);
  const friends = new Set();
  if (commentReactionItems.length) {
    const viewerEmail = await accountForSub(userId), emails = [...new Set(commentReactionItems.map(item => item.userEmail?.S).filter(Boolean))];
    if (viewerEmail && emails.length) { try { for (const item of await batchGetFriendships(viewerEmail, emails)) if (item.status?.S === "friends") friends.add(item.friendEmail.S); } catch (error) { console.warn("Comment friendship lookup failed",error.name); } }
  }
  const reactionCounts = {}, commentReactions = new Map();
  let myReaction = "";
  for (const item of reactionItems) {
    const reaction = item.reaction?.S || "Like";
    if (item.commentId?.S) {
      const id = item.commentId.S, summary = commentReactions.get(id) || {reactionCounts:{}, myReaction:"", reactionTotal:0, reactors:[]};
      summary.reactionCounts[reaction] = (summary.reactionCounts[reaction] || 0) + 1; summary.reactionTotal++;
      if (item.actorUserId?.S === userId) summary.myReaction = reaction;
      summary.reactors.push({memberId:item.actorUserId?.S || "",name:authorNames.get(item.userEmail?.S) || "DanzStak member",reaction,isFriend:friends.has(item.userEmail?.S)});
      commentReactions.set(id, summary); continue;
    }
    reactionCounts[reaction] = (reactionCounts[reaction] || 0) + 1;
    if (item.userId?.S === userId) myReaction = reaction;
  }
  const commentRecords = commentItems.map(item => ({
    ...(commentReactions.get(item.commentId.S) || {reactionCounts:{}, myReaction:"", reactionTotal:0}),
    authorName:authorNames.get(item.userEmail?.S) || "DanzStak member",
    authorPicture:authorProfiles.get(String(item.userEmail?.S || "").trim().toLowerCase())?.picture || "",
    authorMemberId:item.userId?.S || "", commentId:item.commentId.S, content:item.content.S,
    createdAt: item.createdAt.S, isOwner: item.userId?.S === userId, canEdit: item.userId?.S === userId, canDelete: item.userId?.S === userId || access.post.userId?.S === userId,
    ...(item.editedAt?.S ? { editedAt: item.editedAt.S } : {}),
    ...(item.parentCommentId?.S ? { parentCommentId: item.parentCommentId.S, replyToName: item.replyToName?.S || "DanzStak member" } : {})
  }));
  const commentById = new Map(commentRecords.map(comment => [comment.commentId, comment]));
  const children = new Map();
  for (const comment of commentRecords) if (comment.parentCommentId && commentById.has(comment.parentCommentId)) {
    const list = children.get(comment.parentCommentId) || []; list.push(comment); children.set(comment.parentCommentId, list);
  }
  const comments = [], appendThread = comment => { comments.push(comment); for (const reply of (children.get(comment.commentId) || []).sort((a,b) => a.createdAt.localeCompare(b.createdAt))) appendThread(reply); };
  // Directive F1a (owner 2026-11-19): comments by time only (the app shows Newest or Oldest), never ranked by reactions.
  commentRecords.filter(comment => !comment.parentCommentId || !commentById.has(comment.parentCommentId))
    .sort((a,b) => a.createdAt.localeCompare(b.createdAt)).forEach(appendThread);
  return { statusCode: 200, headers, body: JSON.stringify({ reactionCounts, myReaction, comments }) };
}

async function recordPostView(event) {
  const headers = corsHeaders(event.headers?.origin);
  if (!allowedOrigins.has(event.headers?.origin) && !/^Bearer\s+[a-f0-9]{64}$/i.test(event.headers?.authorization || event.headers?.Authorization || "")) return {statusCode:403,headers,body:JSON.stringify({error:"Forbidden origin"})};
  const userId = await getAuthenticatedUser(event); if (!userId) return {statusCode:401,headers,body:JSON.stringify({error:"Authentication required"})};
  const data = parseJsonBody(event), postId = String(data?.postId || "");
  if (data?.share !== undefined) return await recordPostShare(postId, data.share, userId, headers);
  if (/^nv-[A-Za-z0-9_-]{11}$/.test(postId)) return {statusCode:200,headers,body:JSON.stringify({viewCount:0,recorded:false})};
  const access = await postForEngagement(postId,userId);
  if (!access.post) return {statusCode:access.statusCode,headers,body:JSON.stringify({error:access.error})};
  if (access.post.userId?.S === userId) return {statusCode:200,headers,body:JSON.stringify({viewCount:Number(access.post.viewCount?.N || 0),recorded:false})};
  if (!process.env.POST_VIEWS_TABLE) return {statusCode:503,headers,body:JSON.stringify({error:"View counting is not available yet"})};
  const day = new Date().toISOString().slice(0,10), viewerKey = day + "#" + sha256(userId);
  let recorded = true;
  try { await db.send(new TransactWriteItemsCommand({TransactItems:[
    {Put:{TableName:process.env.POST_VIEWS_TABLE,Item:{postId:{S:postId},viewerKey:{S:viewerKey},expiresAt:{N:String(now()+90*86400)}},ConditionExpression:"attribute_not_exists(postId)"}},
    {Update:{TableName:postsTable,Key:{postId:{S:postId}},UpdateExpression:"ADD viewCount :one",ExpressionAttributeValues:{":one":{N:"1"}},ConditionExpression:"attribute_exists(postId)"}}
  ]})); } catch (error) {
    if (error.name !== "TransactionCanceledException") throw error;
    if (error.CancellationReasons?.[1]?.Code === "ConditionalCheckFailed") return {statusCode:404,headers,body:JSON.stringify({error:"Post not found"})};
    const duplicate = await db.send(new GetItemCommand({TableName:process.env.POST_VIEWS_TABLE,Key:{postId:{S:postId},viewerKey:{S:viewerKey}},ConsistentRead:true}));
    if (!duplicate.Item) throw error;
    recorded = false;
  }
  if (recorded) await memberDash.bump(access.post.userId?.S, { postViews: 1 });
  const found = await db.send(new GetItemCommand({TableName:postsTable,Key:{postId:{S:postId}},ConsistentRead:true}));
  if (!found.Item) return {statusCode:404,headers,body:JSON.stringify({error:"Post not found"})};
  return {statusCode:200,headers,body:JSON.stringify({viewCount:Number(found.Item.viewCount?.N || 0),recorded})};
}

// Owner 13 Dec 2026: "I have shared this a couple of times and the share count doesn't go up". Nothing counted a share.
// A share outside DanzStak (Facebook, WhatsApp, X, Threads, Bluesky, Telegram, Reddit, Mastodon, Email, Copy link or
// More in the share sheet) counts once per member, post, place and day: a second tap on the same place that day
// is not a second share. It rides on POST /post-views, the post counter route the API already has, so no new API route
// is needed. Only Public posts can be shared outside DanzStak; the poster's own shares count too.
const POST_SHARE_PLACES = new Set(["facebook", "whatsapp", "x", "threads", "bluesky", "telegram", "reddit", "mastodon", "email", "link", "more"]);
async function recordPostShare(postId, place, userId, headers) {
  if (typeof place !== "string" || !POST_SHARE_PLACES.has(place)) return {statusCode:400,headers,body:JSON.stringify({error:"Unknown share."})};
  if (/^nv-[A-Za-z0-9_-]{11}$/.test(postId)) return {statusCode:200,headers,body:JSON.stringify({shareCount:0,recorded:false})};
  const access = await postForEngagement(postId,userId);
  if (!access.post) return {statusCode:access.statusCode,headers,body:JSON.stringify({error:access.error})};
  if (access.post.audience?.S !== "public" || access.post.groupId?.S) return {statusCode:403,headers,body:JSON.stringify({error:"Only Public posts can be shared outside DanzStak."})};
  if (!process.env.POST_VIEWS_TABLE) return {statusCode:503,headers,body:JSON.stringify({error:"Share counting is not available yet"})};
  const day = new Date().toISOString().slice(0,10), viewerKey = "share#" + day + "#" + place + "#" + sha256(userId);
  let recorded = true;
  try { await db.send(new TransactWriteItemsCommand({TransactItems:[
    {Put:{TableName:process.env.POST_VIEWS_TABLE,Item:{postId:{S:postId},viewerKey:{S:viewerKey},expiresAt:{N:String(now()+90*86400)}},ConditionExpression:"attribute_not_exists(postId)"}},
    {Update:{TableName:postsTable,Key:{postId:{S:postId}},UpdateExpression:"ADD shareCount :one",ExpressionAttributeValues:{":one":{N:"1"}},ConditionExpression:"attribute_exists(postId)"}}
  ]})); } catch (error) {
    if (error.name !== "TransactionCanceledException") throw error;
    if (error.CancellationReasons?.[1]?.Code === "ConditionalCheckFailed") return {statusCode:404,headers,body:JSON.stringify({error:"Post not found"})};
    const duplicate = await db.send(new GetItemCommand({TableName:process.env.POST_VIEWS_TABLE,Key:{postId:{S:postId},viewerKey:{S:viewerKey}},ConsistentRead:true}));
    if (!duplicate.Item) throw error;
    recorded = false;
  }
  const found = await db.send(new GetItemCommand({TableName:postsTable,Key:{postId:{S:postId}},ConsistentRead:true}));
  if (!found.Item) return {statusCode:404,headers,body:JSON.stringify({error:"Post not found"})};
  return {statusCode:200,headers,body:JSON.stringify({shareCount:Number(found.Item.shareCount?.N || 0),recorded})};
}

async function setReaction(event) {
  const headers = corsHeaders(event.headers?.origin);
  if (!allowedOrigins.has(event.headers?.origin) && !/^Bearer\s+[a-f0-9]{64}$/i.test(event.headers?.authorization || event.headers?.Authorization || "")) return { statusCode: 403, headers, body: JSON.stringify({ error: "Forbidden origin" }) };
  const userId = await getAuthenticatedUser(event);
  if (!userId) return { statusCode: 401, headers, body: JSON.stringify({ error: "Authentication required." }) };
  const data = parseJsonBody(event);
  const postId = String(data?.postId || ""), reaction = String(data?.reaction || "");
  if (reaction && !["Like", "Dislike", "Love", "Laugh", "Wow", "Sad", "Fire"].includes(reaction)) return { statusCode: 400, headers, body: JSON.stringify({ error: "Unsupported reaction." }) };
  const access = await postForEngagement(postId, userId);
  if (!access.post) return { statusCode: access.statusCode, headers, body: JSON.stringify({ error: access.error }) };
  const commentId = String(data?.commentId || "");
  if (commentId) {
    if (!/^\d{13}#[a-f0-9-]{36}$/.test(commentId)) return {statusCode:400,headers,body:JSON.stringify({error:"Invalid comment."})};
    const found = await db.send(new GetItemCommand({TableName:commentsTable,Key:{postId:{S:postId},commentId:{S:commentId}},ConsistentRead:true}));
    if (!found.Item) return {statusCode:404,headers,body:JSON.stringify({error:"Comment not found."})};
    const actorEmail = await accountForSub(userId);
    if (!actorEmail) return {statusCode:409,headers,body:JSON.stringify({error:"Account email could not be verified."})};
    const names = reaction ? await loadFeedAuthorNames([{userEmail:{S:actorEmail}}]) : new Map();
    const key = {postId:{S:postId},userId:{S:"comment#"+commentId+"#"+userId}};
    if (!reaction) await db.send(new DeleteItemCommand({TableName:reactionsTable,Key:key}));
    else await db.send(new PutItemCommand({TableName:reactionsTable,Item:{...key,commentId:{S:commentId},actorUserId:{S:userId},userEmail:{S:actorEmail},actorName:{S:names.get(actorEmail)||"DanzStak member"},reaction:{S:reaction},createdAt:{S:new Date().toISOString()}}}));
    return {statusCode:200,headers,body:JSON.stringify({reaction,commentId})};
  }
  const key = { postId: { S: postId }, userId: { S: userId } };
  const actorEmail = await accountForSub(userId);
  if (!actorEmail) return { statusCode: 409, headers, body: JSON.stringify({ error: "Account email could not be verified." }) };
  const notificationId = `reaction#${postId}#${userId}`;
  if (!reaction) {
    await db.send(new DeleteItemCommand({ TableName: reactionsTable, Key: key }));
    if (access.post.userEmail?.S) await db.send(new DeleteItemCommand({ TableName: engagementNotificationsTable, Key: { userEmail: { S: access.post.userEmail.S }, eventId: { S: notificationId } } }));
  } else {
    const previous = await db.send(new PutItemCommand({ TableName: reactionsTable, Item: { ...key, reaction: { S: reaction }, userEmail: { S: actorEmail }, createdAt: { S: new Date().toISOString() } }, ReturnValues: "ALL_OLD" }));
    if (!previous.Attributes && access.post.userId?.S !== userId) await memberDash.bump(access.post.userId?.S, { reactions: 1 });
    await notifyPostOwner(access.post, notificationId, "reaction", actorEmail, reaction);
  }
  return { statusCode: 200, headers, body: JSON.stringify({ reaction }) };
}

async function addComment(event) {
  const headers = corsHeaders(event.headers?.origin);
  if (!allowedOrigins.has(event.headers?.origin)) return { statusCode: 403, headers, body: JSON.stringify({ error: "Forbidden origin" }) };
  const userId = await getAuthenticatedUser(event);
  if (!userId) return { statusCode: 401, headers, body: JSON.stringify({ error: "Authentication required." }) };
  const data = parseJsonBody(event), postId = String(data?.postId || ""), content = String(data?.content || "").trim(), parentCommentId = String(data?.parentCommentId || "");
  if (!content || content.length > 1000) return { statusCode: 400, headers, body: JSON.stringify({ error: "Comment must contain 1–1000 characters." }) };
  const access = await postForEngagement(postId, userId);
  if (!access.post) return { statusCode: access.statusCode, headers, body: JSON.stringify({ error: access.error }) };
  const userEmail = await accountForSub(userId);
  if (!userEmail) return { statusCode: 409, headers, body: JSON.stringify({ error: "Account email could not be verified." }) };
  const actorProfiles = await loadFeedAuthorProfiles([{ userEmail: { S: userEmail } }]), actorProfile = actorProfiles.get(userEmail) || {};
  const commentPolicy = access.post.commentPolicy?.S || "everyone", ownerEmail = access.post.userEmail?.S || "";
  if (commentPolicy === "off" && access.post.userId?.S !== userId) return { statusCode: 403, headers, body: JSON.stringify({ error: "Comments are turned off for this post." }) };
  if (commentPolicy === "friends" && access.post.userId?.S !== userId) {
    const friendship = await db.send(new GetItemCommand({ TableName: friendsTable, Key: { userEmail: { S: ownerEmail }, friendEmail: { S: userEmail } }, ConsistentRead: true }));
    if (friendship.Item?.status?.S !== "friends") return { statusCode: 403, headers, body: JSON.stringify({ error: "Only friends can comment on this post." }) };
  }
  let parentComment = null, replyToName = "";
  if (parentCommentId) {
    if (!/^\d{13}#[a-f0-9-]{36}$/.test(parentCommentId)) return { statusCode: 400, headers, body: JSON.stringify({ error: "Invalid reply target." }) };
    const found = await db.send(new GetItemCommand({ TableName: commentsTable, Key: { postId: { S: postId }, commentId: { S: parentCommentId } }, ConsistentRead: true }));
    parentComment = found.Item;
    if (!parentComment) return { statusCode: 404, headers, body: JSON.stringify({ error: "The comment you are replying to no longer exists." }) };
    const names = await loadFeedAuthorNames([parentComment]);
    replyToName = names.get(parentComment.userEmail?.S) || "DanzStak member";
  }
  const commentId = `${String(Date.now()).padStart(13, "0")}#${randomUUID()}`, createdAt = new Date().toISOString();
  await db.send(new PutItemCommand({ TableName: commentsTable, Item: { postId: { S: postId }, commentId: { S: commentId }, userId: { S: userId }, userEmail: { S: userEmail }, content: { S: content }, createdAt: { S: createdAt }, ...(parentComment ? { parentCommentId: { S: parentCommentId }, replyToName: { S: replyToName } } : {}) } }));
  if (!access.post.newsVideo?.BOOL) await notifyPostOwner(access.post, `comment#${commentId}`, "comment", userEmail, content);
  if (!access.post.newsVideo?.BOOL && access.post.userId?.S !== userId) await memberDash.bump(access.post.userId?.S, { comments: 1 });
  if (!access.post.newsVideo?.BOOL && parentComment?.userEmail?.S && parentComment.userEmail.S !== access.post.userEmail?.S) await notifyPostOwner({ ...access.post, userEmail: parentComment.userEmail }, `reply#${commentId}`, "reply", userEmail, content);
  return { statusCode: 201, headers, body: JSON.stringify({ comment: { commentId, authorMemberId:userId, content, createdAt, authorName: actorProfile.name || "DanzStak member", authorPicture: actorProfile.picture || "", isOwner: true, canEdit: true, canDelete: true, ...(parentComment ? { parentCommentId, replyToName } : {}) } }) };
}

async function reportPost(event) {
  const headers = corsHeaders(event.headers?.origin);
  if (!allowedOrigins.has(event.headers?.origin)) return { statusCode: 403, headers, body: JSON.stringify({ error: "Forbidden origin" }) };
  const userId = await getAuthenticatedUser(event);
  if (!userId) return { statusCode: 401, headers, body: JSON.stringify({ error: "Authentication required." }) };
  const data = parseJsonBody(event), postId = String(data?.postId || ""), reason = String(data?.reason || ""), details = String(data?.details || "").trim();
  const allowedReasons = new Set(["copyright", "hate_speech", "harassment", "violence", "spam", "other"]);
  if (!allowedReasons.has(reason)) return { statusCode: 400, headers, body: JSON.stringify({ error: "Choose a valid report reason." }) };
  if (details.length > 500) return { statusCode: 400, headers, body: JSON.stringify({ error: "Report details cannot exceed 500 characters." }) };
  const groupReport = data?.targetType === "group", groupId = String(data?.groupId || "");
  let reportedUserId = "unknown";
  if (groupReport) {
    if (!details) return { statusCode: 400, headers, body: JSON.stringify({ error: "Describe the Tribe concern." }) };
    if (!(await groupExists(groupId))) return { statusCode: 404, headers, body: JSON.stringify({ error: "Tribe not found." }) };
  } else {
    if (/^nv-[A-Za-z0-9_-]{11}$/.test(postId)) return { statusCode: 400, headers, body: JSON.stringify({ error: "Only members' posts can be reported." }) };
    const access = await postForEngagement(postId, userId);
    if (!access.post) return { statusCode: access.statusCode, headers, body: JSON.stringify({ error: access.error }) };
    if (access.post.userId?.S === userId) return { statusCode: 400, headers, body: JSON.stringify({ error: "Only other members' posts can be reported." }) };
    reportedUserId = access.post.userId?.S || "unknown";
  }
  const reporterEmail = await accountForSub(userId);
  if (!reporterEmail) return { statusCode: 409, headers, body: JSON.stringify({ error: "Account email could not be verified." }) };
  const reportId = randomUUID(), createdAt = new Date().toISOString();
  await db.send(new PutItemCommand({
    TableName: reportsTable,
    Item: {
      reportId: { S: reportId }, reporterId: { S: userId }, reporterEmail: { S: reporterEmail },
      ...(groupReport ? { targetType: { S: "group" }, groupId: { S: groupId } } : { postId: { S: postId }, reportedUserId: { S: reportedUserId } }),
      reason: { S: reason }, details: { S: details },
      status: { S: "open" }, createdAt: { S: createdAt }
    },
    ConditionExpression: "attribute_not_exists(reportId)"
  }));
  // A row for the owner's reports queue (spec 49 part 3), so the admin page never scans the reports table.
  await db.send(new PutItemCommand({ TableName: toursTable, Item: { userId: { S: "ops-reports" }, tourId: { S: `${createdAt}#${reportId}` }, reportId: { S: reportId }, status: { S: "open" }, reason: { S: reason }, details: { S: details }, createdAt: { S: createdAt }, ...(groupReport ? { targetType: { S: "group" }, groupId: { S: groupId } } : { targetType: { S: "post" }, postId: { S: postId }, reportedUserId: { S: reportedUserId } }) } })).catch(error => console.error("Report queue row could not be written", { errorName: error?.name || "Error" }));
  await ops.bump({ reports: 1 });
  return { statusCode: 201, headers, body: JSON.stringify({ report: { reportId, status: "open", createdAt } }) };
}

// Edit a comment or reply (owner 2026-12-02: "needs to be an edit button on replies and comments"). Only the person who
// wrote it can change it (the post's owner can delete it, never put words in it); it is marked edited.
async function editComment(event) {
  const headers = corsHeaders(event.headers?.origin);
  if (!allowedOrigins.has(event.headers?.origin)) return { statusCode: 403, headers, body: JSON.stringify({ error: "Forbidden origin" }) };
  const userId = await getAuthenticatedUser(event), postId = String(event.queryStringParameters?.postId || ""), commentId = String(event.pathParameters?.commentId || decodeURIComponent(String(event.rawPath || "").split("/")[2] || ""));
  if (!userId) return { statusCode: 401, headers, body: JSON.stringify({ error: "Authentication required." }) };
  if (!COMMENT_POST(postId) || !/^\d{13}#[a-f0-9-]{36}$/.test(commentId)) return { statusCode: 400, headers, body: JSON.stringify({ error: "Invalid comment." }) };
  const content = String(parseJsonBody(event)?.content || "").trim();
  if (!content || content.length > 1000) return { statusCode: 400, headers, body: JSON.stringify({ error: "Comment must contain 1–1000 characters." }) };
  const editedAt = new Date().toISOString();
  try {
    await db.send(new UpdateItemCommand({ TableName: commentsTable, Key: { postId: { S: postId }, commentId: { S: commentId } }, UpdateExpression: "SET content = :c, editedAt = :e", ConditionExpression: "attribute_exists(commentId) AND userId = :u", ExpressionAttributeValues: { ":c": { S: content }, ":e": { S: editedAt }, ":u": { S: userId } } }));
  } catch (error) {
    if (error?.name === "ConditionalCheckFailedException") return { statusCode: 403, headers, body: JSON.stringify({ error: "Only the person who wrote this comment can edit it." }) };
    throw error;
  }
  return { statusCode: 200, headers, body: JSON.stringify({ comment: { commentId, content, editedAt } }) };
}

async function deleteComment(event) {
  const headers = corsHeaders(event.headers?.origin);
  if (!allowedOrigins.has(event.headers?.origin)) return { statusCode: 403, headers, body: JSON.stringify({ error: "Forbidden origin" }) };
  const userId = await getAuthenticatedUser(event), postId = String(event.queryStringParameters?.postId || ""), commentId = String(event.pathParameters?.commentId || "");
  if (!userId) return { statusCode: 401, headers, body: JSON.stringify({ error: "Authentication required." }) };
  if (!(/^[a-f0-9-]{36}$/.test(postId) || /^nv-[A-Za-z0-9_-]{11}$/.test(postId)) || !/^\d{13}#[a-f0-9-]{36}$/.test(commentId)) return { statusCode: 400, headers, body: JSON.stringify({ error: "Invalid comment." }) };
  const [commentResult, post] = await Promise.all([
    db.send(new GetItemCommand({ TableName: commentsTable, Key: { postId: { S: postId }, commentId: { S: commentId } }, ConsistentRead: true })),
    /^nv-[A-Za-z0-9_-]{11}$/.test(postId) ? {} : db.send(new GetItemCommand({ TableName: postsTable, Key: { postId: { S: postId } }, ConsistentRead: true }))
  ]);
  const comment = commentResult.Item;
  if (!comment) return { statusCode: 404, headers, body: JSON.stringify({ error: "Comment not found." }) };
  if (comment.userId?.S !== userId && post.Item?.userId?.S !== userId) return { statusCode: 403, headers, body: JSON.stringify({ error: "Only the comment or post owner can delete this comment." }) };
  const [comments, reactions] = await Promise.all([
    queryAll({ TableName: commentsTable, KeyConditionExpression: "postId = :p", ExpressionAttributeValues: { ":p": { S: postId } }, ProjectionExpression: "postId, commentId, userId, userEmail, parentCommentId", ConsistentRead: true }, Number.MAX_SAFE_INTEGER),
    queryAll({ TableName: reactionsTable, KeyConditionExpression: "postId = :p", ExpressionAttributeValues: { ":p": { S: postId } }, ProjectionExpression: "postId, userId, commentId", ConsistentRead: true }, Number.MAX_SAFE_INTEGER)
  ]);
  const commentsById = new Map(comments.map(item => [item.commentId?.S, item]));
  commentsById.set(commentId, comment);
  const notificationKeys = new Map();
  const rememberNotification = (userEmail, eventId) => {
    if (!userEmail || !eventId) return;
    notificationKeys.set(`${userEmail}\u0000${eventId}`, { userEmail: { S: userEmail }, eventId: { S: eventId } });
  };
  const postOwnerEmail = post.Item?.userEmail?.S || "", commentOwnerEmail = comment.userEmail?.S || "";
  if (postOwnerEmail) rememberNotification(postOwnerEmail, `comment#${commentId}`);
  const parent = commentsById.get(comment.parentCommentId?.S), parentEmail = parent?.userEmail?.S || "";
  if (parentEmail && parentEmail !== postOwnerEmail) rememberNotification(parentEmail, `reply#${commentId}`);
  for (const child of comments) if (child.parentCommentId?.S === commentId && commentOwnerEmail && commentOwnerEmail !== postOwnerEmail) {
    rememberNotification(commentOwnerEmail, `reply#${child.commentId?.S || ""}`);
  }
  const cleanupTasks = [
    ...reactions.filter(item => item.commentId?.S === commentId).map(item => () => db.send(new DeleteItemCommand({ TableName: reactionsTable, Key: { postId: item.postId, userId: item.userId } }))),
    ...[...notificationKeys.values()].map(key => () => db.send(new DeleteItemCommand({ TableName: engagementNotificationsTable, Key: key })))
  ];
  const cleanupPending = await runCleanup(cleanupTasks);
  if (cleanupPending) {
    console.error("Comment dependency deletion remains pending", { postId, commentId, cleanupPending });
    return { statusCode: 503, headers, body: JSON.stringify({ error: "The comment is still being removed. Try again.", deleted: false, cleanupPending }) };
  }
  const commentCleanupPending = await runCleanup([() => db.send(new DeleteItemCommand({
    TableName: commentsTable,
    Key: { postId: { S: postId }, commentId: { S: commentId } },
    ConditionExpression: "userId = :owner",
    ExpressionAttributeValues: { ":owner": { S: comment.userId.S } }
  }))]);
  if (commentCleanupPending) {
    console.error("Comment deletion remains pending", { postId, commentId, commentCleanupPending });
    return { statusCode: 503, headers, body: JSON.stringify({ error: "The comment is still being removed. Try again.", deleted: false, cleanupPending: commentCleanupPending }) };
  }
  return { statusCode: 200, headers, body: JSON.stringify({ deleted: true, cleanupPending: 0 }) };
}

async function getEngagementNotifications(event) {
  const headers = corsHeaders(event.headers?.origin), userId = await getAuthenticatedUser(event);
  if (!userId) return { statusCode: 401, headers, body: JSON.stringify({ error: "Authentication required." }) };
  const userEmail = await accountForSub(userId);
  if (!userEmail) return { statusCode: 200, headers, body: JSON.stringify({ notifications: [] }) };
  const items = await queryAll({ TableName: engagementNotificationsTable, KeyConditionExpression: "userEmail = :u", ExpressionAttributeValues: { ":u": { S: userEmail } }, ConsistentRead: true });
  const actorEmails = [...new Set(items.map(item => item.actorEmail?.S).filter(Boolean))];
  const [actorProfiles, actorMemberEntries] = await Promise.all([
    loadFeedAuthorProfiles(actorEmails.map(email => ({ userEmail: { S: email } }))),
    mapLimit(actorEmails, 8, async email => {
      try {
        const result = await cognito.send(new ListUsersCommand({ UserPoolId: userPoolId, Filter: `email = "${email.replace(/["\\]/g, "")}"`, Limit: 1 }));
        return [email, result.Users?.[0]?.Attributes?.find(attribute => attribute.Name === "sub")?.Value || ""];
      } catch (error) {
        console.warn("Notification member lookup failed", error.name || "UnknownError");
        return [email, ""];
      }
    })
  ]);
  const actorMembers = new Map(actorMemberEntries);
  const notifications = items.map(item => {
    const profile = actorProfiles.get(item.actorEmail?.S || "") || {};
    return { type: item.type.S, memberId: actorMembers.get(item.actorEmail?.S || "") || "", name: profile.name || "DanzStak member", picture: profile.picture || "", ...(item.postId?.S ? { postId: item.postId.S } : {}), ...(item.groupId?.S ? { groupId: item.groupId.S, groupName: item.groupName?.S || "Tribe" } : {}), ...(item.type.S === "booking_reply" ? { name: item.venueName?.S || "A venue", outreachId: item.outreachId?.S || "", venueName: item.venueName?.S || "A venue", verb: item.verb?.S || "answered your pitch", proposedDate: item.proposedDate?.S || "" } : {}), preview: item.preview?.S || "", ...giftNoticeFields(item), ...saleNoticeFields(item), ...orderNoticeFields(item), ...gigMessageFields(item), ...referralNoticeFields(item), ...bookedNoticeFields(item), ...setListNoticeFields(item), ...salesJumpFields(item), ...releaseNoticeFields(item), ...gigPitchFields(item), ...surroundingFields(item), createdAt: item.createdAt.S, unread: item.read?.BOOL !== true };
  })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 100);
  return { statusCode: 200, headers, body: JSON.stringify({ notifications }) };
}

async function clearEngagementNotifications(event) {
  const headers = corsHeaders(event.headers?.origin), userId = await getAuthenticatedUser(event);
  if (!allowedOrigins.has(event.headers?.origin)) return { statusCode: 403, headers, body: JSON.stringify({ error: "Forbidden origin" }) };
  if (!userId) return { statusCode: 401, headers, body: JSON.stringify({ error: "Authentication required." }) };
  const userEmail = await accountForSub(userId);
  if (!userEmail) return { statusCode: 200, headers, body: JSON.stringify({ cleared: 0 }) };
  const items = await queryAll({ TableName: engagementNotificationsTable, KeyConditionExpression: "userEmail = :u", ExpressionAttributeValues: { ":u": { S: userEmail } }, ProjectionExpression: "eventId, #read", ExpressionAttributeNames: { "#read": "read" }, ConsistentRead: true });
  const unread = items.filter(item => item.read?.BOOL !== true);
  await Promise.all(unread.map(item => db.send(new UpdateItemCommand({ TableName: engagementNotificationsTable, Key: { userEmail: { S: userEmail }, eventId: { S: item.eventId.S } }, UpdateExpression: "SET #read = :read", ExpressionAttributeNames: { "#read": "read" }, ExpressionAttributeValues: { ":read": { BOOL: true } } }))));
  return { statusCode: 200, headers, body: JSON.stringify({ cleared: unread.length }) };
}

// CREATE SECURE POST
// member: only this server gives it, for a post the member said Yes to in the chat with Sigmund (sigmund-danzstak.mjs).
async function createSecurePost(event, member = "") {
  const headers = corsHeaders(event.headers?.origin);

  if (!allowedOrigins.has(event.headers?.origin) && !/^Bearer\s+[a-f0-9]{64}$/i.test(event.headers?.authorization || event.headers?.Authorization || "")) {
    return {
      statusCode: 403,
      headers,
      body: JSON.stringify({
        error: "Forbidden origin"
      })
    };
  }

  const contentType =
    event.headers?.["content-type"] || "";

  if (!/^application\/json(?:\s*;|$)/i.test(contentType)) {
    return {
      statusCode: 415,
      headers,
      body: JSON.stringify({
        error: "JSON content type required"
      })
    };
  }

  const userId = member || await getAuthenticatedUser(event);

  if (!userId) {
    return {
      statusCode: 401,
      headers,
      body: JSON.stringify({
        error: "Authentication required."
      })
    };
  }

  let data;

  try {
    const body = event.isBase64Encoded
      ? Buffer.from(event.body || "", "base64").toString("utf8")
      : event.body || "";

    data = JSON.parse(body);
  } catch {
    return {
      statusCode: 400,
      headers,
      body: JSON.stringify({
        error: "Invalid JSON request."
      })
    };
  }

  let sharedSource = null;
  if (data?.sharedPostId !== undefined) {
    if (typeof data.sharedPostId !== "string" || !/^[a-f0-9-]{36}$/.test(data.sharedPostId) || data.importSource !== undefined) return {statusCode:400,headers,body:JSON.stringify({error:"Invalid shared post."})};
    let sourceId = data.sharedPostId;
    for (let depth=0;depth<5;depth++) {
      const access = await postForEngagement(sourceId,userId);
      if (!access.post || access.post.audience?.S !== "public") return {statusCode:403,headers,body:JSON.stringify({error:"Only available Public posts can be shared."})};
      sharedSource = access.post;
      if (!sharedSource.sharedPostId?.S) break;
      sourceId = sharedSource.sharedPostId.S;
    }
    if (sharedSource.sharedPostId?.S) return {statusCode:400,headers,body:JSON.stringify({error:"Open the original post to share it."})};
  }
  const facebookImport = data?.importSource === "facebook";
  if (data?.importSource !== undefined && !facebookImport) return { statusCode: 400, headers, body: JSON.stringify({ error: "Unsupported import source." }) };
  if (facebookImport && !/^[a-f0-9]{64}$/.test(data.importKey || "")) return { statusCode: 400, headers, body: JSON.stringify({ error: "Invalid import identifier." }) };
  const importHash = facebookImport ? sha256(`facebook:${userId}:${data.importKey}`) : "";
  const importPostId = facebookImport ? `${importHash.slice(0,8)}-${importHash.slice(8,12)}-5${importHash.slice(13,16)}-a${importHash.slice(17,20)}-${importHash.slice(20,32)}` : "";
  if (facebookImport && data.importCheckOnly === true) {
    const existing = await db.send(new GetItemCommand({ TableName: postsTable, Key: { postId: { S: importPostId } }, ConsistentRead: true }));
    return { statusCode: 200, headers, body: JSON.stringify({ exists: existing.Item?.userId?.S === userId && existing.Item?.importKey?.S === data.importKey, postId: importPostId }) };
  }
  const importedDate = facebookImport ? new Date(data.originalCreatedAt) : null;
  if (facebookImport && (!Number.isFinite(importedDate.getTime()) || importedDate.getTime() < 0 || importedDate.getTime() > Date.now() + 86400000)) return { statusCode: 400, headers, body: JSON.stringify({ error: "Invalid original post date." }) };

  if (
    !data ||
    typeof data !== "object" ||
    Array.isArray(data) ||
    typeof data.content !== "string" ||
    (!data.content.trim() && !sharedSource) ||
    data.content.length > 5000
  ) {
    return {
      statusCode: 400,
      headers,
      body: JSON.stringify({
        error: "Post must contain 1–5000 characters."
      })
    };
  }

  const location = data.location === undefined ? "" : typeof data.location === "string" ? data.location.trim() : null;
  if (location === null || location.length > 120) return {statusCode:400,headers,body:JSON.stringify({error:"Location must be at most 120 characters."})};
  const content = data.content.trim() || "Shared a post.";
  if (!sharedSource && data.originalContentCertified !== true) return { statusCode: 400, headers, body: JSON.stringify({ error: "Original-content certification is required." }) };
  const requestedGroupId = data.groupId === undefined ? "" : String(data.groupId || "");
  const requestedAudience = data.audience === undefined ? "public" : String(data.audience || "");
  if (!requestedGroupId && !["public", "friends", "private"].includes(requestedAudience)) {
    return { statusCode: 400, headers, body: JSON.stringify({ error: "Invalid audience." }) };
  }
  const audience = requestedGroupId ? "group" : requestedAudience;
  const mediaKey = typeof data.mediaKey === "string" ? data.mediaKey : "";
  const mediaType = ["image", "video"].includes(data.mediaType) ? data.mediaType : "";
  // T0-A1 (owner 2026-11-18): every posted video goes into The Roll and stays there, from ANY composer — not only when a
  // client ticked a box. Facebook imports keep their history out of The Roll unless the member asks.
  const reel = mediaType === "video" && (!facebookImport || data.reel === true);
  if (sharedSource && (mediaKey || mediaType || reel)) return {statusCode:400,headers,body:JSON.stringify({error:"Shared posts reference the original media."})};
  const userEmail = await accountForSub(userId);
  if (!userEmail) return { statusCode: 409, headers, body: JSON.stringify({ error: "Account email could not be verified." }) };
  if (requestedGroupId) {
    if (facebookImport) return { statusCode: 400, headers, body: JSON.stringify({ error: "Import posts to your feed before sharing them to a Tribe." }) };
    const groupAccess = await requireGroupMember(requestedGroupId, userId);
    if (groupAccess.error) return { statusCode: groupAccess.statusCode, headers, body: JSON.stringify({ error: groupAccess.error }) };
  }
  const profileOwnerId = data.profileMemberId === undefined ? "" : String(data.profileMemberId || "");
  let profileOwnerEmail = "";
  let profilePermissionChecks = [];
  if (profileOwnerId) {
    if (requestedGroupId) return { statusCode: 400, headers, body: JSON.stringify({ error: "Choose either a Tribe or a member profile, not both." }) };
    if (!/^[a-f0-9-]{36}$/.test(profileOwnerId)) return { statusCode: 400, headers, body: JSON.stringify({ error: "Invalid profile." }) };
    profileOwnerEmail = await accountForSub(profileOwnerId);
    if (!profileOwnerEmail) return { statusCode: 404, headers, body: JSON.stringify({ error: "Profile not found." }) };
    if (profileOwnerId !== userId) {
      if (facebookImport || sharedSource) return { statusCode: 400, headers, body: JSON.stringify({ error: "Create a new post when posting on another profile." }) };
      if (audience !== "public") return { statusCode: 400, headers, body: JSON.stringify({ error: "Posts on another profile must be Public." }) };
      const [setting, friendship] = await Promise.all([
        db.send(new GetItemCommand({ TableName: settingsTable, Key: { userEmail: { S: profileOwnerEmail } }, ConsistentRead: true, ProjectionExpression: "profilePostPermission" })),
        db.send(new GetItemCommand({ TableName: friendsTable, Key: { userEmail: { S: profileOwnerEmail }, friendEmail: { S: userEmail } }, ConsistentRead: true, ProjectionExpression: "#status", ExpressionAttributeNames: { "#status": "status" } }))
      ]);
      const permission = setting.Item?.profilePostPermission?.S || "owner";
      const allowed = permission === "anyone" || (permission === "friends" && friendship.Item?.status?.S === "friends");
      if (!allowed) return { statusCode: 403, headers, body: JSON.stringify({ error: permission === "friends" ? "Only accepted friends can post on this profile." : "Only this member can post on their profile." }) };
      profilePermissionChecks = [
        { ConditionCheck: { TableName: settingsTable, Key: { userEmail: { S: profileOwnerEmail } }, ConditionExpression: "profilePostPermission = :permission", ExpressionAttributeValues: { ":permission": { S: permission } } } },
        ...(permission === "friends" ? [{ ConditionCheck: { TableName: friendsTable, Key: { userEmail: { S: profileOwnerEmail }, friendEmail: { S: userEmail } }, ConditionExpression: "#status = :friends", ExpressionAttributeNames: { "#status": "status" }, ExpressionAttributeValues: { ":friends": { S: "friends" } } } }] : [])
      ];
    }
  }
  const ownerPrefix = sha256(userEmail).slice(0, 24);
  if ((mediaKey && (!/^users\/[a-f0-9]{24}\/[a-f0-9-]{36}\.(jpg|png|webp|gif|mp4|webm|mov)$/.test(mediaKey) || !mediaKey.startsWith(`users/${ownerPrefix}/`))) || Boolean(mediaKey) !== Boolean(mediaType)) {
    return { statusCode: 400, headers, body: JSON.stringify({ error: "Invalid media reference." }) };
  }
  const posterKey = data.posterKey === undefined || data.posterKey === "" ? "" : data.posterKey;
  if (posterKey && (mediaType !== "video" || sharedSource || facebookImport || typeof posterKey !== "string" || !/^users\/[a-f0-9]{24}\/[a-f0-9-]{36}\.(jpg|png|webp)$/.test(posterKey) || !posterKey.startsWith(`users/${ownerPrefix}/`))) {
    return { statusCode: 400, headers, body: JSON.stringify({ error: "Invalid media reference." }) };
  }
  // Owner 2026-11-22: "should be able to upload multiple photos at once", "set a limit of 20 photos". A photo post carries
  // up to 19 more photos after its first (mediaKey), each the member's own upload; members swipe through them on the post.
  const morePhotosAllowed = 19, moreMediaKeys = data.moreMediaKeys === undefined ? [] : data.moreMediaKeys;
  if (!Array.isArray(moreMediaKeys) || moreMediaKeys.length > morePhotosAllowed || (moreMediaKeys.length && (mediaType !== "image" || sharedSource || facebookImport))
    || new Set([mediaKey, ...moreMediaKeys]).size !== moreMediaKeys.length + 1
    || moreMediaKeys.some(key => typeof key !== "string" || !/^users\/[a-f0-9]{24}\/[a-f0-9-]{36}\.(jpg|png|webp|gif)$/.test(key) || !key.startsWith(`users/${ownerPrefix}/`))) {
    return { statusCode: 400, headers, body: JSON.stringify({ error: `A post can hold up to ${morePhotosAllowed + 1} photos.` }) };
  }
  // Owner 2026-11-22: "User should get to choose what album that the images go into or what album the videos go into".
  // A photo or video post may name one of the poster's own albums; its photos then show in that album instead of
  // "Mobile uploads" / "Computer uploads". Albums live in the tours table under ALBUMS#<member> (albums.mjs).
  const albumId = data.albumId === undefined || data.albumId === "" ? "" : data.albumId;
  if (albumId && (typeof albumId !== "string" || !/^[a-f0-9]{32}$/.test(albumId) || !mediaKey || facebookImport || sharedSource)) {
    return { statusCode: 400, headers, body: JSON.stringify({ error: "Choose one of your albums." }) };
  }
  if (albumId && !(await db.send(new GetItemCommand({ TableName: toursTable, Key: { userId: { S: `ALBUMS#${userId}` }, tourId: { S: `ALBUM#${albumId}` } }, ProjectionExpression: "albumId", ConsistentRead: true }))).Item) {
    return { statusCode: 400, headers, body: JSON.stringify({ error: "That album is gone. Choose another one." }) };
  }
  // Owner 2026-11-22: "photo should automatically go to mobile uploads", "If they're uploaded from a computer should be a
  // computer uploads". Which automatic album a post's photos and videos belong to: the browser says ("mobile" or
  // "computer"; it can tell an iPad that reports itself as a Mac); an older app that doesn't is judged by its browser name.
  const agent = String(event.headers?.["user-agent"] || event.headers?.["User-Agent"] || "");
  const uploadSource = data.uploadSource === "mobile" || data.uploadSource === "computer" ? data.uploadSource : /Android|iPhone|iPad|iPod|Mobile/i.test(agent) ? "mobile" : "computer";
  // "AI content" (owner 31 Dec 2026: "if someone posts a picture that looks ai i want an ai label in the post similar to
  // facebook"): the poster marks the post, or a photo's own file says it was made or changed with AI (ai-media-markers.mjs).
  // The two are kept apart: a label the file gave stays when the poster's own mark is taken off.
  const aiContent = data.aiContent === true && !sharedSource;
  let aiDetected = false;
  if (mediaType === "image" && mediaKey && !sharedSource) {
    try { aiDetected = (await Promise.all([mediaKey, ...moreMediaKeys].map(key => aiMarkedMedia(key, readMediaRange)))).some(Boolean); }
    catch { aiDetected = false; }
  }
  const postId = facebookImport ? importPostId : randomUUID();
  const importedAt = new Date().toISOString();
  const createdAt = facebookImport ? importedDate.toISOString() : importedAt;

  const putPost = {
    TableName: postsTable,
    Item: {
      postId: { S: postId },
      userId: { S: userId },
      userEmail: { S: userEmail },
      ...(profileOwnerId ? { profileOwnerId: { S: profileOwnerId }, profileOwnerEmail: { S: profileOwnerEmail } } : {}),
      content: { S: content },
      ...(location ? {location:{S:location}} : {}),
      ...(sharedSource ? {sharedPostId:{S:sharedSource.postId.S}} : {}),
      ...(requestedGroupId ? { groupId: { S: requestedGroupId } } : {}),
      createdAt: { S: createdAt },
      audience: { S: audience },
      ...(facebookImport ? { importSource: { S: "facebook" }, importKey: { S: data.importKey }, importedAt: { S: importedAt } } : {}),
      ...(mediaKey ? { mediaKey: { S: mediaKey }, mediaType: { S: mediaType }, ...(reel ? { reel: { BOOL: true } } : {}) } : {}),
      ...(mediaKey && !facebookImport ? { uploadSource: { S: uploadSource } } : {}),
      ...(albumId ? { albumId: { S: albumId } } : {}),
      // The media's own shape (width / height) as the phone read it, so its frame is right before it loads (F22). A
      // value that isn't a sane shape is left out (the frame then takes the shape when the media loads).
      ...(mediaKey && Number.isFinite(Number(data.mediaRatio)) && Number(data.mediaRatio) >= 0.1 && Number(data.mediaRatio) <= 10 ? { mediaRatio: { N: String(Math.round(Number(data.mediaRatio) * 10000) / 10000) } } : {}),
      ...(moreMediaKeys.length ? { moreMedia: { L: moreMediaKeys.map(key => ({ S: key })) } } : {}),
      ...(posterKey ? { posterKey: { S: posterKey } } : {}),
      ...(aiContent ? { aiContent: { BOOL: true } } : {}),
      ...(aiDetected ? { aiDetected: { BOOL: true } } : {})
    },
    ConditionExpression: "attribute_not_exists(postId)"
  };
  try {
    if (profilePermissionChecks.length) await db.send(new TransactWriteItemsCommand({ TransactItems: [...profilePermissionChecks, { Put: putPost }] }));
    else await db.send(new PutItemCommand(putPost));
  } catch (error) {
    if (profilePermissionChecks.length && ["TransactionCanceledException", "ConditionalCheckFailedException"].includes(error.name)) return { statusCode: 409, headers, body: JSON.stringify({ error: "Profile posting permission changed. Reload the profile and try again." }) };
    if (!facebookImport || error.name !== "ConditionalCheckFailedException") throw error;
    const existing = await db.send(new GetItemCommand({ TableName: postsTable, Key: { postId: { S: postId } }, ConsistentRead: true }));
    if (existing.Item?.userId?.S !== userId || existing.Item?.importKey?.S !== data.importKey) throw error;
    return { statusCode: 200, headers, body: JSON.stringify({ postId, deduplicated: true, createdAt: existing.Item.createdAt.S }) };
  }

  // A share inside DanzStak counts on the original post (owner 13 Dec 2026: "the share count doesn't go up"). A count that
  // cannot be written never fails the share itself.
  if (sharedSource) {
    try { await db.send(new UpdateItemCommand({ TableName: postsTable, Key: { postId: { S: sharedSource.postId.S } }, UpdateExpression: "ADD shareCount :one", ConditionExpression: "attribute_exists(postId)", ExpressionAttributeValues: { ":one": { N: "1" } } })); }
    catch (error) { console.error("Share count could not be added", { error: error.name }); }
  }

  // T0-A1: every posted photo or video also goes into the member's Dailies for 24 hours, automatically. The Daily points at
  // the post's own media (no second upload); the Stories cleanup only deletes files under stories/, so the post's photo is
  // never removed with it, and deleting the post removes this Daily (linked by mediaKey). Tribe posts keep their Tribe
  // privacy: their Daily is visible only to the poster. A Daily that cannot be written never fails the post itself.
  let daily = null;
  if (mediaKey && !facebookImport && !sharedSource) {
    const expiresAt = Math.floor(Date.parse(createdAt) / 1000) + 86400;
    // Every photo of a multi-photo post is its own Daily (owner 2026-11-22), in the post's order.
    let dailies = 0;
    for (const [index, key] of [mediaKey, ...moreMediaKeys].entries()) {
      const storyId = randomUUID(), at = new Date(Date.parse(createdAt) + index).toISOString();
      try {
        await db.send(new PutItemCommand({
          TableName: storiesTable,
          Item: { storyId: { S: storyId }, userEmail: { S: userEmail }, content: { S: content.slice(0, 5000) || "Story" }, audience: { S: audience === "group" ? "private" : audience }, mediaKey: { S: key }, mediaType: { S: mediaType }, postId: { S: postId }, fromPost: { BOOL: true }, createdAt: { S: at }, expiresAt: { N: String(expiresAt) } },
          ConditionExpression: "attribute_not_exists(storyId)"
        }));
        if (!daily) daily = { storyId, expiresAt };
        dailies += 1;
      } catch (error) {
        console.error("Post Daily could not be created", { postId, error: error.name });
      }
    }
    // The clapper's TAKE N counts every Daily the member has ever posted, photos and videos (owner 2026-11-22: "I had 15
    // before and now I just uploaded four more so it should be … take 19"). It never goes down.
    if (dailies) await db.send(new UpdateItemCommand({ TableName: settingsTable, Key: { userEmail: { S: userEmail } }, UpdateExpression: "SET dailyTakeUpdatedAt = :updated ADD dailyTakeCount :count", ExpressionAttributeValues: { ":count": { N: String(dailies) }, ":updated": { S: createdAt } } })).catch(error => console.error("Daily take count could not be updated", { postId, error: error.name }));
  }

  if (!facebookImport) await ops.bump({ posts: 1, photos: mediaType === "image" ? 1 + moreMediaKeys.length : 0, videos: mediaType === "video" ? 1 : 0, dailies: daily ? 1 + moreMediaKeys.length : 0, roll: reel ? 1 : 0 });
  if (!facebookImport) await memberDash.bump(userId, { posts: 1, photos: mediaType === "image" ? 1 + moreMediaKeys.length : 0, videos: mediaType === "video" ? 1 : 0 });
  return {
    statusCode: 201,
    headers,
    body: JSON.stringify({
      postId,
      userId,
      userEmail,
      dailyCreated: Boolean(daily),
      ...(daily ? { daily } : {}),
      profileOwnerMemberId: profileOwnerId,
      content,
      audience,
      groupId: requestedGroupId,
      location,
      mediaKey,
      mediaType,
      moreMediaKeys,
      reel,
      aiContent: aiContent || aiDetected,
      createdAt
    })
  };
}

// LOG OUT
// takeDown (the owner's reports queue, spec 49 part 3) runs the same Delete everywhere as the post's own author would.
async function deleteSecurePost(event, takeDown = null) {
  const headers = corsHeaders(event.headers?.origin);
  if (!takeDown && !allowedOrigins.has(event.headers?.origin) && !/^Bearer\s+[a-f0-9]{64}$/i.test(event.headers?.authorization || event.headers?.Authorization || "")) return { statusCode: 403, headers, body: JSON.stringify({ error: "Forbidden origin" }) };
  const userId = takeDown ? takeDown.authorId : await getAuthenticatedUser(event);
  if (!userId) return { statusCode: 401, headers, body: JSON.stringify({ error: "Authentication required." }) };
  const postId = String(takeDown ? takeDown.postId : event.pathParameters?.postId || "");
  if (!/^[a-f0-9-]{36}$/.test(postId)) return { statusCode: 400, headers, body: JSON.stringify({ error: "Invalid post." }) };
  const found = await db.send(new GetItemCommand({ TableName: postsTable, Key: { postId: { S: postId } }, ConsistentRead: true }));
  if (!found.Item) return { statusCode: 404, headers, body: JSON.stringify({ error: "Post not found." }) };
  const isAuthor = found.Item.userId?.S === userId;
  const isProfileOwner = found.Item.profileOwnerId?.S === userId;
  if (!isAuthor && !isProfileOwner) return { statusCode: 403, headers, body: JSON.stringify({ error: "Only the author or profile owner can remove this post." }) };
  if (isProfileOwner && !isAuthor) {
    await db.send(new UpdateItemCommand({
      TableName: postsTable,
      Key: { postId: { S: postId } },
      UpdateExpression: "REMOVE profileOwnerId, profileOwnerEmail",
      ConditionExpression: "profileOwnerId = :owner AND userId <> :owner",
      ExpressionAttributeValues: { ":owner": { S: userId } }
    }));
    return { statusCode: 200, headers, body: JSON.stringify({ deleted: false, removedFromProfile: true }) };
  }
  const request = takeDown ? {} : parseJsonBody(event) || {};
  const mode = request.mode === "remove_here" ? "remove_here" : "delete_everywhere";
  const isShare = Boolean(found.Item.sharedPostId?.S);
  const shares = isShare ? [] : await scanAll({
    TableName: postsTable,
    FilterExpression: "sharedPostId = :source",
    ExpressionAttributeValues: { ":source": { S: postId } }
  }, Number.MAX_SAFE_INTEGER);
  if (mode === "remove_here" && !isShare && shares.length) {
    await db.send(new UpdateItemCommand({
      TableName: postsTable,
      Key: { postId: { S: postId } },
      UpdateExpression: "SET placementRemoved = :yes, placementRemovedAt = :at",
      ConditionExpression: "userId = :owner",
      ExpressionAttributeValues: { ":yes": { BOOL: true }, ":at": { S: new Date().toISOString() }, ":owner": { S: userId } }
    }));
    return { statusCode: 200, headers, body: JSON.stringify({ deleted: false, removedFromHere: true, sharesPreserved: shares.length }) };
  }
  const deletionRecords = mode === "delete_everywhere" && !isShare ? [...shares, found.Item] : [found.Item];
  let linkedStories = [];
  let mediaKey = "";
  // Every photo of the post (its first and up to 19 more), the files and their Dailies.
  const postMedia = found.Item.mediaKey?.S ? [found.Item.mediaKey.S, ...postMoreMedia(found.Item)] : [];
  if (postMedia.length) {
    const ownerPrefix = sha256(found.Item.userEmail?.S || "").slice(0, 24);
    if (postMedia.some(key => !key.startsWith(`users/${ownerPrefix}/`))) return { statusCode: 409, headers, body: JSON.stringify({ error: "Post media ownership could not be verified." }) };
    mediaKey = found.Item.mediaKey.S;
    const mediaValues = Object.fromEntries(postMedia.map((key, index) => [`:media${index}`, { S: key }]));
    linkedStories = await scanAll({
      TableName: storiesTable,
      FilterExpression: `mediaKey IN (${Object.keys(mediaValues).join(", ")}) AND userEmail = :owner`,
      ExpressionAttributeValues: { ...mediaValues, ":owner": { S: found.Item.userEmail?.S || "" } },
      ProjectionExpression: "storyId"
    }, Number.MAX_SAFE_INTEGER);
  }
  if (postMedia.length) {
    const posterMedia = /^users\/[a-f0-9]{24}\/[a-f0-9-]{36}\.(jpg|png|webp)$/.test(found.Item.posterKey?.S || "") && found.Item.posterKey.S.startsWith(`users/${sha256(found.Item.userEmail?.S || "").slice(0, 24)}/`) ? [found.Item.posterKey.S] : [];
    const mediaCleanupPending = await runCleanup([...postMedia, ...posterMedia].map(key => () => s3.send(new DeleteObjectCommand({ Bucket: process.env.MEDIA_BUCKET, Key: key }))));
    if (mediaCleanupPending) {
      console.error("Post media deletion remains pending", { postId, mediaKey, photos: postMedia.length });
      return { statusCode: 503, headers, body: JSON.stringify({ error: "Post media could not be removed yet. Try again.", deleted: false }) };
    }
  }
  const notificationCleanupTasks = [];
  const cleanupTasks = [];
  const shareDeleteTasks = [];
  let sourceDeleteTask = null;
  for (const record of deletionRecords) {
    const recordId = record.postId.S;
    const [reactions, comments, views] = await Promise.all([
      queryAll({ TableName: reactionsTable, KeyConditionExpression: "postId = :p", ExpressionAttributeValues: { ":p": { S: recordId } }, ProjectionExpression: "postId, userId, commentId", ConsistentRead: true }, Number.MAX_SAFE_INTEGER),
      queryAll({ TableName: commentsTable, KeyConditionExpression: "postId = :p", ExpressionAttributeValues: { ":p": { S: recordId } }, ProjectionExpression: "postId, commentId, userEmail, parentCommentId", ConsistentRead: true }, Number.MAX_SAFE_INTEGER),
      process.env.POST_VIEWS_TABLE ? queryAll({ TableName: process.env.POST_VIEWS_TABLE, KeyConditionExpression: "postId = :p", ExpressionAttributeValues: { ":p": { S: recordId } }, ProjectionExpression: "postId, viewerKey", ConsistentRead: true }, Number.MAX_SAFE_INTEGER) : Promise.resolve([])
    ]);
    const commentById = new Map(comments.map(item => [item.commentId?.S, item]));
    const notificationKeys = new Map();
    const rememberNotification = (userEmail, eventId) => {
      if (!userEmail || !eventId) return;
      notificationKeys.set(`${userEmail}\u0000${eventId}`, { userEmail: { S: userEmail }, eventId: { S: eventId } });
    };
    for (const reaction of reactions) if (!reaction.commentId?.S && record.userEmail?.S && reaction.userId?.S) {
      rememberNotification(record.userEmail.S, `reaction#${recordId}#${reaction.userId.S}`);
    }
    for (const comment of comments) {
      if (record.userEmail?.S && comment.commentId?.S) rememberNotification(record.userEmail.S, `comment#${comment.commentId.S}`);
      const parent = commentById.get(comment.parentCommentId?.S), parentEmail = parent?.userEmail?.S;
      if (parentEmail && parentEmail !== record.userEmail?.S && parentEmail !== comment.userEmail?.S && comment.commentId?.S) {
        rememberNotification(parentEmail, `reply#${comment.commentId.S}`);
      }
    }
    for (const tag of record.taggedUsers?.L || []) {
      const taggedEmail = tag.M?.userEmail?.S, taggedId = tag.M?.memberId?.S;
      if (taggedEmail && taggedId) rememberNotification(taggedEmail, `tag#${recordId}#${taggedId}`);
    }
    const deleteRecord = () => db.send(new DeleteItemCommand({ TableName: postsTable, Key: { postId: { S: recordId } } }));
    cleanupTasks.push(
      ...reactions.map(item => () => db.send(new DeleteItemCommand({ TableName: reactionsTable, Key: { postId: item.postId, userId: item.userId } }))),
      ...comments.map(item => () => db.send(new DeleteItemCommand({ TableName: commentsTable, Key: { postId: item.postId, commentId: item.commentId } }))),
      ...views.map(item => () => db.send(new DeleteItemCommand({ TableName: process.env.POST_VIEWS_TABLE, Key: { postId: item.postId, viewerKey: item.viewerKey } })))
    );
    notificationCleanupTasks.push(...[...notificationKeys.values()].map(key => () => db.send(new DeleteItemCommand({ TableName: engagementNotificationsTable, Key: key }))));
    if (!isShare && recordId === postId) sourceDeleteTask = deleteRecord;
    else shareDeleteTasks.push(deleteRecord);
  }
  cleanupTasks.push(...linkedStories.map(item => () => db.send(new DeleteItemCommand({ TableName: storiesTable, Key: { storyId: item.storyId } }))));
  const notificationCleanupPending = await runCleanup(notificationCleanupTasks);
  if (notificationCleanupPending) {
    console.error("Post notification deletion remains pending", { postId, notificationCleanupPending });
    return { statusCode: 503, headers, body: JSON.stringify({ error: "The post is still being removed. Try again.", deleted: false, cleanupPending: notificationCleanupPending }) };
  }
  const cleanupPending = await runCleanup(cleanupTasks);
  if (cleanupPending) {
    console.error("Post deletion cleanup remains pending", { postId, cleanupPending });
    return { statusCode: 503, headers, body: JSON.stringify({ error: "The post is still being removed. Try again.", deleted: false, cleanupPending }) };
  }
  const shareCleanupPending = await runCleanup(shareDeleteTasks);
  if (shareCleanupPending) {
    console.error("Post share deletion remains pending", { postId, shareCleanupPending });
    return { statusCode: 503, headers, body: JSON.stringify({ error: "The post is still being removed. Try again.", deleted: false, cleanupPending: shareCleanupPending }) };
  }
  const sourceCleanupPending = sourceDeleteTask ? await runCleanup([sourceDeleteTask]) : 0;
  if (sourceCleanupPending) {
    console.error("Post source deletion remains pending", { postId, sourceCleanupPending });
    return { statusCode: 503, headers, body: JSON.stringify({ error: "The post is still being removed. Try again.", deleted: false, cleanupPending: sourceCleanupPending }) };
  }
  return { statusCode: 200, headers, body: JSON.stringify({ deleted: true, deletedEverywhere: mode === "delete_everywhere" && !isShare, removedShares: mode === "delete_everywhere" && !isShare ? shares.length : 0, cleanupPending: 0 }) };
}

async function resolveMediaTags(ids, ownerId, previous, declined) {
  if (!Array.isArray(ids) || ids.length > 10 || ids.some(id => typeof id !== "string" || !/^[a-f0-9-]{36}$/.test(id))) return {error:"Choose at most 10 valid members.",statusCode:400};
  const unique = [...new Set(ids)]; if (unique.some(id => declined.has(id))) return {error:"A member removed their tag and cannot be tagged again on this post.",statusCode:409};
  const ownerEmail = await accountForSub(ownerId); if (!ownerEmail) return {error:"Account could not be verified.",statusCode:409};
  const targets = [];
  for (const id of unique) {
    const accounts = await cognito.send(new ListUsersCommand({UserPoolId:userPoolId,Filter:`sub = "${id}"`,Limit:1})), account = accounts.Users?.[0];
    const email = account?.Attributes?.find(value => value.Name === "email")?.Value?.trim().toLowerCase();
    if (!email || account.Enabled === false) return {error:"A selected member is unavailable.",statusCode:404};
    const settings = await db.send(new GetItemCommand({TableName:settingsTable,Key:{userEmail:{S:email}},ConsistentRead:true}));
    if (!previous.has(id) && id !== ownerId && settings.Item?.allowTags?.BOOL === false) return {error:"A selected friend has turned off tagging.",statusCode:409};
    const attributes = Object.fromEntries((account.Attributes || []).map(value => [value.Name,value.Value]));
    targets.push({id,email,name:settings.Item?.profileName?.S || attributes.name || attributes.preferred_username || "DanzStak member"});
  }
  if (new Set(targets.map(value=>value.email)).size !== targets.length) return {error:"Choose each person once.",statusCode:400};
  const newTargets = targets.filter(value => value.id !== ownerId && !previous.has(value.id));
  const friends = new Set((newTargets.length ? await batchGetFriendships(ownerEmail,newTargets.map(value => value.email)) : []).filter(item => item.status?.S === "friends").map(item => item.friendEmail.S));
  if (newTargets.some(value => !friends.has(value.email))) return {error:"You can tag accepted friends only.",statusCode:403};
  const checks = newTargets.flatMap(value => [
    {ConditionCheck:{TableName:settingsTable,Key:{userEmail:{S:value.email}},ConditionExpression:"attribute_not_exists(allowTags) OR allowTags = :allowed",ExpressionAttributeValues:{":allowed":{BOOL:true}}}},
    {ConditionCheck:{TableName:friendsTable,Key:{userEmail:{S:ownerEmail},friendEmail:{S:value.email}},ConditionExpression:"#status = :friends",ExpressionAttributeNames:{"#status":"status"},ExpressionAttributeValues:{":friends":{S:"friends"}}}}
  ]);
  return {checks,tags:targets.map(value => ({M:{memberId:{S:value.id},userEmail:{S:value.email},name:{S:String(value.name).slice(0,80)}}}))};
}

async function updateSecurePost(event) {
  const headers = corsHeaders(event.headers?.origin);
  if (!allowedOrigins.has(event.headers?.origin) && !/^Bearer\s+[a-f0-9]{64}$/i.test(event.headers?.authorization || event.headers?.Authorization || "")) return { statusCode: 403, headers, body: JSON.stringify({ error: "Forbidden origin" }) };
  const userId = await getAuthenticatedUser(event);
  if (!userId) return { statusCode: 401, headers, body: JSON.stringify({ error: "Authentication required." }) };
  const postId = String(event.pathParameters?.postId || ""), data = parseJsonBody(event);
  if (!/^[a-f0-9-]{36}$/.test(postId)) return { statusCode: 400, headers, body: JSON.stringify({ error: "Invalid post." }) };
  if (!data || typeof data !== "object" || Array.isArray(data)) return { statusCode: 400, headers, body: JSON.stringify({ error: "Invalid JSON request." }) };
  const found = await db.send(new GetItemCommand({ TableName: postsTable, Key: { postId: { S: postId } }, ConsistentRead: true }));
  if (!found.Item) return { statusCode: 404, headers, body: JSON.stringify({ error: "Post not found." }) };
  if (data.removeOwnTag === true) {
    const tags = found.Item.taggedUsers?.L || [], remaining = tags.filter(tag => tag.M?.memberId?.S !== userId);
    if (remaining.length === tags.length) return {statusCode:200,headers,body:JSON.stringify({removed:true})};
    const version = Number(found.Item.tagVersion?.N || 0);
    try { await db.send(new UpdateItemCommand({TableName:postsTable,Key:{postId:{S:postId}},UpdateExpression:"SET taggedUsers = :tags, tagVersion = :next, updatedAt = :updated ADD tagDeclinedBy :declined",ConditionExpression:"attribute_exists(postId) AND (attribute_not_exists(tagVersion) OR tagVersion = :previous)",ExpressionAttributeValues:{":tags":{L:remaining},":next":{N:String(version+1)},":previous":{N:String(version)},":updated":{S:new Date().toISOString()},":declined":{SS:[userId]}}})); }
    catch (error) { if (error.name === "ConditionalCheckFailedException") return {statusCode:409,headers,body:JSON.stringify({error:"Tags changed. Reload and try again."})}; throw error; }
    const taggedEmail = tags.find(tag => tag.M?.memberId?.S === userId)?.M?.userEmail?.S;
    if (taggedEmail) await db.send(new DeleteItemCommand({TableName:engagementNotificationsTable,Key:{userEmail:{S:taggedEmail},eventId:{S:"tag#"+postId+"#"+userId}}})).catch(error => console.warn("Tag notice cleanup failed",error.name));
    return {statusCode:200,headers,body:JSON.stringify({removed:true})};
  }
  if (found.Item.userId?.S !== userId) return { statusCode: 403, headers, body: JSON.stringify({ error: "Only the owner can edit this post." }) };
  const updates = [], names = {}, values = { ":updated": { S: new Date().toISOString() } };
  let tagCondition = "", tagNotices = [], removedTags = [], tagChecks = [];
  if (Object.prototype.hasOwnProperty.call(data, "featured")) {
    if (typeof data.featured !== "boolean") return {statusCode:400,headers,body:JSON.stringify({error:"Featured must be true or false."})};
    updates.push("featured = :featured"); values[":featured"] = {BOOL:data.featured};
  }
  if (Object.prototype.hasOwnProperty.call(data,"taggedMembers")) {
    if (!["image","video"].includes(found.Item.mediaType?.S)) return {statusCode:400,headers,body:JSON.stringify({error:"Tag people on photos or videos only."})};
    const current = new Set((found.Item.taggedUsers?.L || []).map(tag => tag.M?.memberId?.S)), declined = new Set(found.Item.tagDeclinedBy?.SS || []);
    const resolved = await resolveMediaTags(data.taggedMembers,userId,current,declined); if (resolved.error) return {statusCode:resolved.statusCode,headers,body:JSON.stringify({error:resolved.error})};
    tagChecks = resolved.checks || [];
    tagNotices = resolved.tags.filter(tag => !current.has(tag.M.memberId.S) && tag.M.memberId.S !== userId);
    removedTags = (found.Item.taggedUsers?.L || []).filter(tag => !resolved.tags.some(next => next.M.memberId.S === tag.M.memberId.S));
    const version = Number(found.Item.tagVersion?.N || 0); updates.push("taggedUsers = :tags", "tagVersion = :nextTagVersion"); values[":tags"] = {L:resolved.tags}; values[":nextTagVersion"] = {N:String(version+1)}; values[":oldTagVersion"] = {N:String(version)};
    tagCondition = " AND (attribute_not_exists(tagVersion) OR tagVersion = :oldTagVersion)";
  }
  if (Object.prototype.hasOwnProperty.call(data,"location")) {
    if (typeof data.location !== "string" || data.location.trim().length > 120) return {statusCode:400,headers,body:JSON.stringify({error:"Location must be at most 120 characters."})};
    names["#location"] = "location"; values[":location"] = {S:data.location.trim()}; updates.push("#location = :location");
  }
  if (Object.prototype.hasOwnProperty.call(data, "content")) {
    const content = typeof data.content === "string" ? data.content.trim() : "";
    if (!content || content.length > 5000) return { statusCode: 400, headers, body: JSON.stringify({ error: "Post must contain 1–5000 characters." }) };
    updates.push("#content = :content"); names["#content"] = "content"; values[":content"] = { S: content };
    if (content !== found.Item.content?.S) {
      const editHistory = postEditHistory(found.Item);
      editHistory.push({ content: found.Item.content?.S || "", editedAt: values[":updated"].S });
      updates.push("editHistory = :editHistory");
      values[":editHistory"] = { S: JSON.stringify(editHistory.slice(-20)) };
    }
  }
  if (Object.prototype.hasOwnProperty.call(data, "audience")) {
    const audience = String(data.audience || "");
    if (!["public", "friends", "private"].includes(audience)) return { statusCode: 400, headers, body: JSON.stringify({ error: "Invalid audience." }) };
    updates.push("audience = :audience"); values[":audience"] = { S: audience };
  }
  // Owner 2026-11-22: "they could go back through it and move those images to the specific album that they should be in".
  // A photo or video post moves to one of its owner's albums, or back ("") to Mobile uploads / Computer uploads.
  if (Object.prototype.hasOwnProperty.call(data, "albumId")) {
    const albumId = data.albumId;
    if (typeof albumId !== "string" || (albumId && !/^[a-f0-9]{32}$/.test(albumId)) || !["image", "video"].includes(found.Item.mediaType?.S) || found.Item.importSource?.S) return { statusCode: 400, headers, body: JSON.stringify({ error: "Choose one of your albums." }) };
    if (albumId && !(await db.send(new GetItemCommand({ TableName: toursTable, Key: { userId: { S: `ALBUMS#${userId}` }, tourId: { S: `ALBUM#${albumId}` } }, ProjectionExpression: "albumId", ConsistentRead: true }))).Item) return { statusCode: 400, headers, body: JSON.stringify({ error: "That album is gone. Choose another one." }) };
    updates.push("albumId = :albumId"); values[":albumId"] = { S: albumId };
  }
  // A video posted before poster frames existed gets one the first time its author's phone sees it. Set once: a
  // post's poster is never swapped for another picture later.
  if (Object.prototype.hasOwnProperty.call(data, "posterKey")) {
    const ownerPrefix = sha256(found.Item.userEmail?.S || "").slice(0, 24);
    if (found.Item.mediaType?.S !== "video" || found.Item.sharedPostId?.S || typeof data.posterKey !== "string" || !/^users\/[a-f0-9]{24}\/[a-f0-9-]{36}\.(jpg|png|webp)$/.test(data.posterKey) || !data.posterKey.startsWith(`users/${ownerPrefix}/`)) return { statusCode: 400, headers, body: JSON.stringify({ error: "Invalid media reference." }) };
    if (found.Item.posterKey?.S) return { statusCode: 200, headers, body: JSON.stringify({ updated: false }) };
    try {
      const object = await s3.send(new HeadObjectCommand({ Bucket: mediaBucket, Key: data.posterKey }));
      if (Number(object.ContentLength || 0) > POST_CARD_MAX_BYTES || !/^image\/(jpeg|png|webp)$/i.test(String(object.ContentType || ""))) return { statusCode: 400, headers, body: JSON.stringify({ error: "Invalid media reference." }) };
    } catch { return { statusCode: 400, headers, body: JSON.stringify({ error: "Invalid media reference." }) }; }
    updates.push("posterKey = :posterKey"); values[":posterKey"] = { S: data.posterKey };
  }
  // Video framing (owner 2026-12-02: "should be cropped by the server … danzstak needs to make these edits to maintain the
  // look"): the author's phone finds flat bars around the picture (a gallery app's collage, letterboxing) and the post
  // keeps the picture's box; "none" means checked and nothing to cut. Set once, never moved later.
  if (Object.prototype.hasOwnProperty.call(data, "mediaCrop")) {
    const crop = cleanMediaCrop(data.mediaCrop);
    if (found.Item.mediaType?.S !== "video" || found.Item.sharedPostId?.S || crop === undefined) return { statusCode: 400, headers, body: JSON.stringify({ error: "Invalid video framing." }) };
    if (found.Item.mediaCrop?.S) return { statusCode: 200, headers, body: JSON.stringify({ updated: false }) };
    updates.push("mediaCrop = :mediaCrop"); values[":mediaCrop"] = { S: crop };
  }
  if (Object.prototype.hasOwnProperty.call(data, "commentPolicy")) {
    const commentPolicy = String(data.commentPolicy || "");
    if (!["everyone", "friends", "off"].includes(commentPolicy)) return { statusCode: 400, headers, body: JSON.stringify({ error: "Invalid comment policy." }) };
    updates.push("commentPolicy = :commentPolicy"); values[":commentPolicy"] = { S: commentPolicy };
  }
  if (!updates.length) return { statusCode: 400, headers, body: JSON.stringify({ error: "No supported post changes were provided." }) };
  updates.push("updatedAt = :updated");
  const request = { TableName: postsTable, Key: { postId: { S: postId } }, UpdateExpression: `SET ${updates.join(", ")}`, ExpressionAttributeValues: values };
  if (Object.keys(names).length) request.ExpressionAttributeNames = names;
  values[":postOwner"] = {S:userId}; request.ConditionExpression = "attribute_exists(postId) AND userId = :postOwner" + tagCondition;
  try { if (tagChecks.length) await db.send(new TransactWriteItemsCommand({TransactItems:[...tagChecks,{Update:request}]})); else await db.send(new UpdateItemCommand(request)); } catch (error) { if (["ConditionalCheckFailedException","TransactionCanceledException"].includes(error.name)) return {statusCode:409,headers,body:JSON.stringify({error:"The post changed. Reload and try again."})}; throw error; }
  const tagNoticeTasks = removedTags.filter(tag=>tag.M.userEmail?.S).map(tag=>db.send(new DeleteItemCommand({TableName:engagementNotificationsTable,Key:{userEmail:tag.M.userEmail,eventId:{S:"tag#"+postId+"#"+tag.M.memberId.S}}})));
  if (found.Item.audience?.S !== "private") for (const tag of tagNotices) tagNoticeTasks.push(notifyPostOwner({...found.Item,userEmail:tag.M.userEmail},"tag#"+postId+"#"+tag.M.memberId.S,"tag",found.Item.userEmail?.S || "","Tagged in a photo or video"));
  if (tagNoticeTasks.length) await Promise.allSettled(tagNoticeTasks);
  return { statusCode: 200, headers, body: JSON.stringify({ updated: true, updatedAt: values[":updated"].S, editHistory: values[":editHistory"] ? JSON.parse(values[":editHistory"].S) : postEditHistory(found.Item) }) };
}

async function createSupportTicket(event) {
  const headers = corsHeaders(event.headers?.origin);
  if (!allowedOrigins.has(event.headers?.origin)) return { statusCode: 403, headers, body: JSON.stringify({ error: "Forbidden origin" }) };
  const userId = await getAuthenticatedUser(event);
  if (!userId) return { statusCode: 401, headers, body: JSON.stringify({ error: "Authentication required." }) };
  const data = parseJsonBody(event);
  if (!data || typeof data !== "object" || Array.isArray(data)) return { statusCode: 400, headers, body: JSON.stringify({ error: "Invalid JSON request." }) };
  const category = String(data.category || "").trim();
  const subject = String(data.subject || "").trim();
  const message = String(data.message || "").trim();
  const categories = new Set(["account", "safety", "copyright", "technical", "booking", "billing", "other"]);
  if (!categories.has(category)) return { statusCode: 400, headers, body: JSON.stringify({ error: "Choose a valid support category." }) };
  if (subject.length < 3 || subject.length > 120) return { statusCode: 400, headers, body: JSON.stringify({ error: "Subject must contain 3–120 characters." }) };
  if (message.length < 20 || message.length > 5000) return { statusCode: 400, headers, body: JSON.stringify({ error: "Message must contain 20–5,000 characters." }) };
  const email = await accountForSub(userId);
  if (!email) return { statusCode: 409, headers, body: JSON.stringify({ error: "Account email could not be verified." }) };
  const createdAt = new Date().toISOString();
  const windowId = Math.floor(Date.now() / 600000);
  const ticketId = sha256(`support:${userId}:${windowId}`).slice(0, 24);
  try {
    await db.send(new PutItemCommand({
      TableName: supportTicketsTable,
      Item: {
        ticketId: { S: ticketId }, userId: { S: userId }, userEmail: { S: email },
        category: { S: category }, subject: { S: subject }, message: { S: message },
        createdAt: { S: createdAt }, status: { S: "new" }, emailStatus: { S: "pending" },
        expiresAt: { N: String(now() + 63072000) }
      },
      ConditionExpression: "attribute_not_exists(ticketId)"
    }));
  } catch (error) {
    if (error.name === "ConditionalCheckFailedException") return { statusCode: 429, headers: { ...headers, "retry-after": "600" }, body: JSON.stringify({ error: "A support request was already submitted recently. Please wait up to 10 minutes before sending another." }) };
    throw error;
  }
  let emailed = false;
  try {
    await ses.send(new SendEmailCommand({
      FromEmailAddress: "DanzStak Support <support@danzstak.com>",
      Destination: { ToAddresses: ["support@danzstak.com"] },
      ReplyToAddresses: [email],
      Content: { Simple: {
        Subject: { Data: `[${category.toUpperCase()}] ${subject}`, Charset: "UTF-8" },
        Body: { Text: { Data: `Ticket: ${ticketId}\nMember: ${email}\nCreated: ${createdAt}\nCategory: ${category}\n\n${message}`, Charset: "UTF-8" } }
      } }
    }));
    emailed = true;
  } catch (error) {
    console.error("Support email notification failed:", error.name);
  }
  await db.send(new UpdateItemCommand({
    TableName: supportTicketsTable,
    Key: { ticketId: { S: ticketId } },
    UpdateExpression: "SET emailStatus = :status",
    ExpressionAttributeValues: { ":status": { S: emailed ? "sent" : "queued" } }
  }));
  return { statusCode: 201, headers, body: JSON.stringify({ ticketId, status: "received", emailed }) };
}

function publicPlace(place) {
  const websites = (place.Contacts?.Websites || []).map(item => String(item.Value || "")).filter(value => /^https:\/\//i.test(value)).slice(0, 2);
  const emails = (place.Contacts?.Emails || []).map(item => String(item.Value || "").trim().toLowerCase()).filter(value => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)).slice(0, 2);
  const phones = (place.Contacts?.Phones || []).map(item => String(item.Value || "").trim()).filter(value => /^\+?[0-9 ()-]{7,24}$/.test(value)).slice(0, 2);
  const categories = [...new Set((place.Categories || []).flatMap(item => [item.LocalizedName, item.Name, item.Id].filter(Boolean).map(String)))].slice(0, 24);
  const name = String(place.Title || "Venue").slice(0, 160);
  const address = String(place.Address?.Label || "").slice(0, 300);
  const discoveredAt = new Date(now() * 1000).toISOString();
  return {
    venueKey: createHash("sha256").update(`${name.toLowerCase()}|${address.toLowerCase()}`).digest("hex").slice(0, 20),
    name,
    address,
    locality: String(place.Address?.Locality || place.Address?.District || "").slice(0, 120),
    position: Array.isArray(place.Position) ? place.Position.slice(0, 2) : [],
    distanceMiles: Number.isFinite(place.Distance) ? Math.round(place.Distance / 160.934) / 10 : null,
    websites,
    emails,
    phones,
    categories,
    contactVerificationRequired: true,
    sourceName: "AWS Places public listing",
    sourceUrl: websites[0] || "",
    sources: [{ name: "AWS Places public listing", url: websites[0] || "" }],
    discoveredAt,
    activityEvidence: websites.length
      ? "Current public place data includes this venue website. Check its live calendar and booking instructions before pitching."
      : emails.length || phones.length
        ? "Current public place data includes a direct contact. Confirm that it handles live-show booking before pitching."
        : "No usable public contact was returned. This listing is not eligible for a DanzStak booking lead."
  };
}

// A promoter's own name says so: "Another Planet Entertainment", "Goldenvoice Productions", "Noise Pop Presents". Owner
// 2026-12-01: "another planet is a large promoter in the bayarea", keep them, tagged Promoter.
function isPromoterName(name) {
  const value = String(name || "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim();
  return /\b(entertainment|productions?|presents|promotions?|booking( agency)?|concerts)(\s+(inc|llc|ltd|group|co))?$/.test(value) && !/\b(entrance|box office|parking)\b/.test(value);
}
// A promoter found by the map search, shaped like the web search's promoter leads.
function mapPromoterLead(place) {
  return { ...place, kind: "promoter", categories: ["Promoter", ...(place.categories || []).filter(item => !/venue|hall|night_club|club/i.test(item))], activityEvidence: place.activityEvidence || "A promoter listed on the public map. Check which rooms they book before pitching.", contactVerificationRequired: true };
}

function isBookableClub(place, genre = "") {
  // Provider category IDs, OSM tags and local descriptions establish existence;
  // neither the act's genre nor the presence of a contact establishes it.
  const evidence = `${(place.categories || []).join(" ")} ${place.programmingEvidence || ""}`.toLowerCase();
  if (place.businessStatus === "CLOSED_PERMANENTLY") return false;
  // A map service files parts of a building, performing groups and companies under the hall they belong to (owner
  // 2026-12-01: "why does musicians entrance show up when that is the entrance for the san francisco symphony"; the same
  // page listed Paul Dresher Ensemble and Another Planet Entertainment). Their names say what they are, whatever the
  // category says, so the name is checked first.
  const placeName = String(place.name || "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[’']/g, "").replace(/\s+/g, " ").trim();
  if (/\b(entrance|entry|stage door|artists? door|box office|ticket office|ticket window|will call|loading dock|parking|garage|backstage|green room|coat check|restrooms?)\b/.test(placeName)) return false;
  if (!/orchestra|classical/i.test(String(genre)) && /\b(ensemble|orchestra|quartet|quintet|trio|choir|chorus|chorale|philharmonic|symphony|opera company|ballet|dance company)(\s+(inc|llc|ltd))?$/.test(placeName)) return false;
  if (isPromoterName(place.name)) return false; // a promoter books rooms; it is listed under Promoters, not as a club
  if (/\b(talent( agency)?|management|records|recordings|publishing)(\s+(inc|llc|ltd|group|co))?$/.test(placeName)) return false;
  if (/night_club|live_music_venue|performing_arts_theater|concert_hall|poppodium|muziekpodium|concertzaal|discoteca|sala concerti|salle de concert|sala de conciertos|casa de shows|ライブハウス|コンサート会場|공연장|现场音乐|演出场地|قاعة حفلات|संगीत/.test(evidence)) return true;
  if (/\b(live music|live_music|concert venue|music venue)\b/.test(evidence) && /\b(event space|community cent(?:er|re)|museum|gallery|church|theat(?:er|re)|auditorium|cocktail)\b/.test(evidence)) return true;
  const description = `${place.name} ${(place.categories || []).join(" ")} ${place.programmingEvidence || ""}`.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
  const selectedGenre = genre.toLowerCase();
  const classicalSearch = selectedGenre.includes("orchestra") || selectedGenre.includes("classical");
  const wrongScale = /\b(stadium|arena|auditorium|amphitheat(?:er|re)|pavilion|pavillon|kurpavillon|stadthalle|konzertmuschel|band shell|performing arts cent(?:er|re)|sports complex|convention cent(?:er|re)|exhibition cent(?:er|re)|raceway|speedway)\b/;
  const nonClassicalInstitution = /\b(symphony|orchestra|opera house|chamber music|kammermusik\w*|philharmoni(?:c|e))\b/;
  const wrongFormat = /\b(comedy|comic|laughs?|punch\s*l.?ne|piano bar|cocktail bar|cocktail lounge|salsa|ballroom|table\s*dance|strip club|adult entertainment|escort|dance school|dance class|kindermusik|music school|music academy|music lesson|music teacher|music instructor|music with|rehearsal|practice room|studio|choir|chorus|chorale|workshop|clinic|training(?: and development)?|promoter|promotion|productions?|entertainment company|entertainment and recreation|business services?|geschaftliche dienstleistungen|event consultant|entertainment consultant|event planner|event services?|event cent(?:er|re)|event space|mobile dj|dj services?|dj['’]?s? and event services?|party band|consumer services|photography|swimming pool|veterans? (?:memorial )?hall|fraternal order|performance hall|church|worship|jubilee|gospel\w*|christmas market|weihnachtsmarkt|variete|museum|gallery|library|retail|specialty store|music store|record store|instrument store|downtown association|business district|community cent(?:er|re)|recreation cent(?:er|re)|hotel|lodging|restaurant only|tourist attraction|park|passport|visa service|consular|government|office|real estate|realtor|property management|mortgage|insurance|financial services?|law firm|attorney|accountant|medical|dental|auto repair|car dealer)\b/;
  const eventNotRoom = /\b(concerts? in the|concert series|music festival|festival|festspiele|festival office|jazzfest|walking tour|history tour|guided tour|tourist information|tourismus|ostseebad)\b/;
  const strongVenue = /\b(live music|live entertainment[- /]?music|livemusik|live musik|musica dal vivo|musique live|musica en vivo|music venue|rock club|punk club|metal club|night ?club|concert venue|concert hall)\b/.test(description);
  const electronicOnly = /\b(dj|electronic|techno|house|night ?club)\b/.test(description) && !/\b(live music|live entertainment[- ]?music|rock|punk|metal|hardcore|diy)\b/.test(description);
  const genreEvidence = selectedGenre.includes("punk")
    ? /\b(punk|hardcore|diy)\b/.test(description) || (strongVenue && !electronicOnly)
    : selectedGenre.includes("metal")
      ? /\b(metal|hardcore)\b/.test(description) || (strongVenue && !electronicOnly)
      : selectedGenre === "rock"
        ? /\b(rock|punk|metal)\b/.test(description) || (strongVenue && !electronicOnly)
        : selectedGenre.includes("dj") || selectedGenre.includes("electronic")
          ? /\b(dj|electronic|techno|house|night ?club)\b/.test(description)
          : selectedGenre.includes("hip-hop")
            ? /\b(hip[- ]?hop|rap)\b/.test(description)
            : selectedGenre.includes("jazz")
              ? /\bjazz\b/.test(description)
              : classicalSearch
                ? /\b(classical|orchestra|symphony|chamber|opera|concert hall|recital)\b/.test(description)
                : true;
  const plausibleRoom = /\b(club|bar|pub|tavern|lounge|music hall|social hall|taproom|brewery|roadhouse)\b/.test(description);
  const musicSignal = /\b(music|musik|musica|musique|concert|live|rock|punk|metal|electronic|dj|hip[- ]?hop|jazz)\b/.test(description);
  const classicalRoom = classicalSearch && /\b(symphony|orchestra|opera house|concert hall|recital hall|chamber music)\b/.test(description);
  // Discovery and suitability are intentionally separate. A mixed-programming
  // room must remain visible even when its public category does not name the
  // requested genre. Genre evidence affects ranking, not existence.
  return !wrongScale.test(description) && (classicalSearch || !nonClassicalInstitution.test(description)) && !wrongFormat.test(description) && !eventNotRoom.test(description) && (strongVenue || classicalRoom || (plausibleRoom && musicSignal));
}

function venueDiscoveryAssessment(place, genre = "", venueType = "any") {
  const relevant = place.verifiedRoom === true || isBookableClub(place, genre);
  const typeMatch = isVenueTypeMatch(place, venueType);
  const hasContact = hasBookingContact(place);
  const description = `${place.name} ${(place.categories || []).join(" ")}`.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
  const requested = String(genre || "").toLowerCase();
  const families = requested.includes("tekno")
    ? ["tekno", "free party", "soundsystem", "hardtek", "tribe"]
    : requested.includes("hardcore") && !requested.includes("punk")
      ? ["gabber", "hardstyle", "hardcore electronic", "hardcore techno"]
    : requested.includes("techno") || requested.includes("electronic") || requested.includes("dj")
      ? ["techno", "electronic", "dj", "club", "house", "hardcore electronic"]
      : requested.includes("hardcore") && requested.includes("punk")
        ? ["hardcore punk", "punk", "diy", "all ages"]
        : requested.split(/[^\p{L}\p{N}]+/u).filter(word => word.length > 2);
  const genreMatch = !families.length || families.some(word => description.includes(word));
  const suitability = !relevant ? "not-a-venue" : hasContact && typeMatch && genreMatch ? "contact-found" : "needs-research";
  const reasons = [];
  if (!genreMatch) reasons.push("The public listing does not prove programming for this act yet.");
  if (!typeMatch) reasons.push("The public venue type does not clearly match the selected room preference.");
  if (!hasContact) reasons.push("No public booking contact was returned; check the official site or calendar.");
  return { relevant, typeMatch, genreMatch, hasContact, suitability, reasons };
}

function venueSuitability(place, genre = "") {
  const description = `${place.name} ${(place.categories || []).join(" ")}`.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
  let score = 0;
  // A human-reviewed room with an official booking page is more useful to a
  // touring act than a famous venue returned by a broad map keyword search.
  if (place.verifiedRoom) score += 40;
  if (/\b(live music|livemusik|live musik|musica dal vivo|musique live|musica en vivo|music venue|rock club|punk club|metal club|concert venue)\b/.test(description)) score += 12;
  if (/\b(club|bar|pub|tavern|lounge|music hall|taproom|brewery|roadhouse)\b/.test(description)) score += 5;
  if (/\b(independent|diy|all ages|punk|metal|rock)\b/.test(description)) score += 4;
  const genreWords = genre.toLowerCase().split(/[^a-z0-9]+/).filter(word => word.length > 2 && !["electronic", "classical", "other"].includes(word));
  if (genreWords.some(word => description.includes(word))) score += 5;
  if (place.emails?.length) score += 3;
  if (place.websites?.length) score += 2;
  if (place.phones?.length) score += 1;
  return score;
}

function isVenueTypeMatch(place, venueType = "any") {
  if (venueType === "any") return true;
  const description = `${place.name} ${(place.categories || []).join(" ")}`.toLowerCase();
  if (venueType === "diy") return /\b(diy|all ages|all-ages|community music|independent)\b/.test(description);
  if (venueType === "bar") return /\b(bar|pub|tavern|taproom|brewery|roadhouse)\b/.test(description);
  if (venueType === "club") return /\b(club|night ?club|lounge)\b/.test(description);
  if (venueType === "hall") return /\b(music hall|concert hall|concert venue|recital hall)\b/.test(description);
  // Unknown localized categories remain research leads instead of disappearing.
  return !/\b(stadium|arena|sports complex|government office|real estate|medical|school)\b/.test(description);
}

function isRecordStore(place) {
  const name = String(place.name || "").toLowerCase();
  const description = `${name} ${(place.categories || []).join(" ")}`.toLowerCase();
  const strongNameSignal = /\b(records?|record shop|record store|vinyl|turntable|music millennium|music millenium)\b/.test(name);
  const recordCategorySignal = /\brecord,? cd (?:&|and) video\b/.test(description) || (place.categories || []).includes("record,_cd_and_video");
  const descriptiveSignal = /\b(record store|record shop|vinyl records?|vinyl shop|used records?|new records?|dischi|vinili|plattenladen|schallplatten|disquaire|tienda de discos|platenzaak|platenzaken|platenwinkel)\b|レコード|唱片|레코드/.test(description)
    || (place.sourceName === osmAttribution && (place.categories || []).includes("music"));
  // A broad place-category match alone is not evidence that a shop sells records.
  // It regularly includes audio installers, video production, instrument shops,
  // bookstores and unrelated retailers. Prefer a shorter list with explicit
  // record/vinyl evidence in the public name over wasting an artist's outreach.
  const clearlyWrongName = /\b(police|sheriff|department records?|archives?|court|clerk|vital records?|government|dental|dentist|medical|county records?|public records?|records? office|real estate|realtor|video transfer|video production|audio visual|audio|best buy|dvd|airport video|grocery|instrument|guitar|piano|music school|music lessons?|recording studio|books?|press|productions?|music company|music center)\b/.test(name);
  // Owner live run 2026-11-16: "Portland Police Department Records" showed up as a record store.
  const governmentPlace = /government|community facility|police/.test(description);
  return !clearlyWrongName && !governmentPlace
    && (descriptiveSignal || strongNameSignal || recordCategorySignal);
}

const osmAttribution = "© OpenStreetMap contributors";
const defaultOsmOverpassEndpoints = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter"
];
const configuredOsmOverpassEndpoints = String(globalThis.process?.env?.OSM_OVERPASS_ENDPOINTS || globalThis.process?.env?.OSM_OVERPASS_ENDPOINT || "")
  .split(",")
  .map(value => value.trim())
  .filter(value => /^https:\/\/[^\s]+$/i.test(value));
const osmOverpassEndpoints = configuredOsmOverpassEndpoints.length ? configuredOsmOverpassEndpoints : defaultOsmOverpassEndpoints;
const discoveryCache = new Map();
const osmFailureBackoffMs = 5 * 60 * 1000;
let osmBackoffUntil = 0;

function cacheDiscovery(key, loader, ttlMs = 15 * 60 * 1000) {
  const hit = discoveryCache.get(key);
  if (hit?.expiresAt > Date.now()) return Promise.resolve(hit.value);
  return loader().then(value => {
    discoveryCache.set(key, { value, expiresAt: Date.now() + ttlMs });
    if (discoveryCache.size > 100) discoveryCache.delete(discoveryCache.keys().next().value);
    return value;
  });
}

function osmElementUrl(element) {
  const type = element.type === "node" ? "node" : element.type === "way" ? "way" : "relation";
  return `https://www.openstreetmap.org/${type}/${element.id}`;
}

function osmPosition(element) {
  const lat = Number(element.lat ?? element.center?.lat), lon = Number(element.lon ?? element.center?.lon);
  return Number.isFinite(lat) && Number.isFinite(lon) ? [lon, lat] : [];
}

function osmPlace(element) {
  const tags = element.tags || {}, position = osmPosition(element), name = String(tags.name || tags.brand || "").trim();
  if (!name || position.length !== 2) return null;
  const address = [tags["addr:housenumber"], tags["addr:street"], tags["addr:city"] || tags["addr:town"] || tags["addr:village"], tags["addr:postcode"], tags["addr:country"]].filter(Boolean).join(" ");
  const websites = [tags.website, tags["contact:website"], tags.url].filter(value => /^https:\/\//i.test(String(value || ""))).slice(0, 2);
  const emails = [tags.email, tags["contact:email"]].filter(value => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || ""))).slice(0, 2);
  const phones = [tags.phone, tags["contact:phone"]].filter(Boolean).map(String).slice(0, 2);
  const categories = [tags.amenity, tags.shop, tags.club, tags.leisure, tags.music, tags["music:genre"], tags.genre, tags.live_music === "yes" ? "live music" : "", tags.description]
    .filter(Boolean)
    .map(value => String(value).replace(/_/g, " "))
    .slice(0, 10);
  const sourceUrl = osmElementUrl(element);
  return {
    venueKey: `osm-${element.type}-${element.id}`,
    name: name.slice(0, 160), address: address.slice(0, 300),
    locality: String(tags["addr:city"] || tags["addr:town"] || tags["addr:village"] || "").slice(0, 120),
    position, websites, emails, phones, categories,
    contactVerificationRequired: true, sourceName: osmAttribution, sourceUrl,
    sources: [{ name: osmAttribution, url: sourceUrl }], discoveredAt: new Date().toISOString(),
    activityEvidence: tags.opening_hours
      ? `OpenStreetMap lists opening hours (${String(tags.opening_hours).slice(0, 160)}). Confirm the current calendar and booking contact before pitching.`
      : "A current OpenStreetMap business listing was returned. Confirm the current calendar and booking contact before pitching."
  };
}

async function overpassPlaces(point, kind, radiusMiles = 30) {
  if (osmBackoffUntil > Date.now()) {
    throw Object.assign(new Error("OpenStreetMap is cooling down after a provider failure."), { provider: "OpenStreetMap", retryAfter: osmBackoffUntil });
  }
  const radius = Math.max(1000, Math.min(100000, Math.round(radiusMiles * 1609.344)));
  const [lon, lat] = point.position;
  const selectors = kind === "record-store"
    ? [
        `["shop"="music"]`, `["shop"="video"]`,
        `["name"~"record|records|vinyl|dischi|vinili|platten|schallplatten|disquaire|discos|レコード",i]`
      ]
    : [
        `["amenity"="music_venue"]`, `["amenity"="nightclub"]`, `["club"="music"]`,
        `["live_music"="yes"]`
      ];
  // Owner 2026-12-01, "OpenStreetMap: unavailable" on a San Francisco search: all three mirrors were cut off at 7 s by
  // the name and music regular expressions over a 48 km circle. Tags only, at most 25 km for clubs, 10 s.
  const query = `[out:json][timeout:10];(${selectors.map(selector => `nwr(around:${kind === "record-store" ? radius : Math.min(radius, 25000)},${lat},${lon})${selector};`).join("")});out center tags 200;`;
  // Overpass is a community service and individual public instances can be
  // busy or unavailable. Race a small, operator-configurable mirror set under
  // one latency budget; abort the losers as soon as a valid response arrives.
  // This keeps a slow mirror from delaying an otherwise healthy AWS result.
  const controllers = osmOverpassEndpoints.map(() => new AbortController());
  const timeout = setTimeout(() => controllers.forEach(controller => controller.abort()), 10000);
  try {
    const data = await Promise.any(osmOverpassEndpoints.map(async (endpoint, index) => {
      try {
        const response = await fetch(endpoint, {
          method: "POST", signal: controllers[index].signal,
          headers: { "content-type": "application/x-www-form-urlencoded;charset=UTF-8", "user-agent": "DanzStak/1.0 (support@danzstak.com)" },
          body: new URLSearchParams({ data: query })
        });
        if (!response.ok) throw new Error(`OpenStreetMap mirror returned ${response.status}`);
        const value = await response.json();
        if (!Array.isArray(value.elements)) throw new Error("OpenStreetMap mirror returned invalid data");
        return value;
      } catch (error) {
        console.warn("OpenStreetMap mirror unavailable", { endpoint: new URL(endpoint).host, name: error.name });
        throw error;
      }
    }));
    osmBackoffUntil = 0;
    controllers.forEach(controller => controller.abort());
    return data.elements.map(osmPlace).filter(Boolean).map(place => ({
      ...place,
      distanceMiles: Math.round(approximateMilesBetween(point.position, place.position) * 10) / 10
    }));
  } catch (error) {
    osmBackoffUntil = Date.now() + osmFailureBackoffMs;
    throw Object.assign(error, { provider: "OpenStreetMap" });
  } finally {
    clearTimeout(timeout);
    controllers.forEach(controller => controller.abort());
  }
}

function discoveryBoundingBox(position, radiusMiles) {
  const [longitude, latitude] = position;
  const latitudeDelta = radiusMiles / 69;
  const longitudeDelta = radiusMiles / (69 * Math.max(0.2, Math.cos(latitude * Math.PI / 180)));
  return [longitude - longitudeDelta, latitude - latitudeDelta, longitude + longitudeDelta, latitude + latitudeDelta];
}

async function awsPlaceSearch(point, queries, radiusMiles = 30) {
  const boundingBox = discoveryBoundingBox(point.position, radiusMiles);
  const batches = await mapLimit(queries, 2, async query => {
    const result = await geoPlaces.send(new SearchTextCommand({ QueryText: query, Filter: { BoundingBox: boundingBox }, MaxResults: 50, AdditionalFeatures: ["Contact"] }));
    return (result.ResultItems || []).map(publicPlace).map(place => ({ ...place, discoveryQuery: query }));
  });
  return batches.flat();
}

const regionalVenueTerms = {
  IT: ["locale musica dal vivo", "club musicale", "sala concerti", "discoteca techno"],
  NL: ["poppodium", "muziekpodium", "live muziek", "concertzaal", "nachtclub"],
  DE: ["live musik club", "musikclub", "konzerthaus", "veranstaltungsort"],
  FR: ["salle de concert", "club de musique", "musique live", "discotheque"],
  ES: ["sala de conciertos", "club de musica", "musica en vivo"],
  PT: ["sala de concertos", "clube de musica", "musica ao vivo"],
  PL: ["klub muzyczny", "sala koncertowa", "muzyka na zywo"],
  CZ: ["hudebni klub", "koncertni sal", "ziva hudba"],
  JP: ["ライブハウス", "音楽クラブ", "コンサート会場"],
  KR: ["라이브 클럽", "공연장", "음악 공연장"],
  CN: ["现场音乐", "音乐俱乐部", "演出场地"],
  BR: ["casa de shows", "clube de musica", "musica ao vivo"],
  SE: ["musikklubb", "konsertlokal", "livemusik"],
  NO: ["musikklubb", "konsertsted", "levende musikk"],
  DK: ["musikklub", "koncertsted", "livemusik"],
  FI: ["musiikkiklubi", "konserttipaikka", "elava musiikki"],
  HU: ["zenei klub", "koncerthelyszin", "elo zene"],
  RO: ["club de muzica", "sala de concerte", "muzica live"],
  GR: ["μουσική σκηνή", "χώρος συναυλιών", "ζωντανή μουσική"],
  TR: ["muzik kulubu", "konser mekani", "canli muzik"],
  RU: ["музыкальный клуб", "концертная площадка", "живая музыка"],
  UA: ["музичний клуб", "концертний майданчик", "жива музика"],
  IN: ["live music venue", "music club", "concert hall"],
  ZA: ["live music venue", "music club", "music festival venue"],
  MX: ["foro de musica", "sala de conciertos", "musica en vivo"],
  AR: ["club de musica", "sala de conciertos", "musica en vivo"],
  CL: ["club de musica", "sala de conciertos", "musica en vivo"]
};

function venueDiscoveryQueries(point, genre = "") {
  const selected = String(genre || "").trim();
  const localTerms = regionalVenueTerms[String(point.countryCode || "").toUpperCase()] || [];
  const sceneTerms = selected.toLowerCase().includes("tekno")
    ? ["tekno soundsystem venue", "free party electronic club", "hardtek club"]
    : selected.toLowerCase().includes("hardcore") && selected.toLowerCase().includes("punk")
      ? ["hardcore punk venue", "DIY punk club", "all ages music venue"]
      : selected ? [`${selected} live venue`, `${selected} music club`] : [];
  return [...new Set([
    ...localTerms, ...sceneTerms, "live music venue", "music club", "independent music venue",
    "concert venue", "live music bar", "nightclub live music"
  ])].slice(0, 16);
}

function googlePlace(place, point, query) {
  const position = place.location && Number.isFinite(place.location.longitude) && Number.isFinite(place.location.latitude)
    ? [place.location.longitude, place.location.latitude] : [];
  const website = /^https:\/\//i.test(String(place.websiteUri || "")) ? place.websiteUri : "";
  const phone = String(place.internationalPhoneNumber || place.nationalPhoneNumber || "").trim();
  const categories = [place.primaryTypeDisplayName?.text, place.primaryType, ...(place.types || [])].filter(Boolean).map(value => String(value).replace(/_/g, " ")).slice(0, 10);
  const name = String(place.displayName?.text || "Venue").slice(0, 160);
  const address = String(place.formattedAddress || place.shortFormattedAddress || "").slice(0, 300);
  return {
    venueKey: `google-${String(place.id || createHash("sha256").update(`${name}|${address}`).digest("hex").slice(0, 20))}`,
    name, address, locality: String(place.addressComponents?.find(component => (component.types || []).includes("locality"))?.longText || "").slice(0, 120),
    position, distanceMiles: position.length === 2 ? Math.round(approximateMilesBetween(point.position, position) * 10) / 10 : null,
    websites: website ? [website] : [], emails: [], phones: phone ? [phone] : [], categories,
    businessStatus: String(place.businessStatus || ""), contactVerificationRequired: true,
    sourceName: "Google Places", sourceUrl: place.googleMapsUri || website,
    sources: [{ name: "Google Places", url: place.googleMapsUri || website }], discoveryQuery: query,
    discoveredAt: new Date().toISOString(),
    activityEvidence: place.businessStatus === "CLOSED_PERMANENTLY"
      ? "Google Places reports this location permanently closed."
      : "Google Places returned a current public business listing. Check the official calendar and booking instructions before pitching."
  };
}

async function googlePlacesSearch(point, queries, radiusMiles = 30) {
  if (!GOOGLE_PLACES_ON) return { skipped: true, places: [] };
  const apiKey = await googlePlacesKey();
  if (!apiKey) return { skipped: true, places: [] };
  const places = [];
  const radius = Math.min(50000, Math.max(1000, Math.round(radiusMiles * 1609.344)));
  await mapLimit(queries.slice(0, 5), 2, async query => {
    let pageToken = "";
    for (let page = 0; page < 2; page += 1) {
      const controller = new AbortController(), timeout = setTimeout(() => controller.abort(), 7000);
      try {
        const body = { textQuery: `${query} ${point.label}`, pageSize: 20, languageCode: point.languageCode || "en", locationBias: { circle: { center: { latitude: point.position[1], longitude: point.position[0] }, radius } } };
        if (pageToken) body.pageToken = pageToken;
        const response = await fetch("https://places.googleapis.com/v1/places:searchText", {
          method: "POST", signal: controller.signal,
          headers: {
            "content-type": "application/json", "X-Goog-Api-Key": apiKey,
            "X-Goog-FieldMask": "places.id,places.displayName,places.formattedAddress,places.shortFormattedAddress,places.addressComponents,places.location,places.primaryType,places.primaryTypeDisplayName,places.types,places.websiteUri,places.googleMapsUri,places.nationalPhoneNumber,places.internationalPhoneNumber,places.businessStatus,nextPageToken"
          }, body: JSON.stringify(body)
        });
        if (!response.ok) throw new Error(`Google Places returned ${response.status}`);
        const data = await response.json();
        places.push(...(data.places || []).map(place => googlePlace(place, point, query)).filter(place => place.position.length === 2));
        pageToken = String(data.nextPageToken || "");
        if (!pageToken) break;
      } finally { clearTimeout(timeout); }
    }
  });
  return { skipped: false, places };
}

// Promoters and party crews (owner 2026-11-16): web search in English and the city's language.
const promoterCache = new Map();
async function webPromoterResearch(point, genre = "") {
  const apiKey = await braveSearchKey();
  if (!apiKey) return { skipped: true, promoters: [] };
  const queries = promoterQueries(point, genre), cacheKey = `${queries.map(item => item.query).join("|")}`.toLowerCase();
  const cached = promoterCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) return { skipped: false, promoters: cached.promoters };
  const results = [];
  await mapLimit(queries, 2, async ({ query, language, kind }) => {
    const controller = new AbortController(), timeout = setTimeout(() => controller.abort(), 6000);
    try {
      const search = new URLSearchParams({ q: query, count: "10", search_lang: language, safesearch: "moderate" });
      if (/^[A-Z]{2}$/.test(point.countryCode || "")) search.set("country", point.countryCode);
      const response = await fetch(`https://api.search.brave.com/res/v1/web/search?${search}`, { signal: controller.signal, headers: { accept: "application/json", "X-Subscription-Token": apiKey } });
      if (!response.ok) throw new Error(`Brave Search returned ${response.status}`);
      const data = await response.json();
      for (const result of data.web?.results || []) results.push({ result, query, kind });
    } catch (error) { console.error("Promoter search failed:", error.name); }
    finally { clearTimeout(timeout); }
  });
  // Open each promoter's own page (and its contact page) for the booking email and phone. 7 s budget.
  const leads = promoterLeads(results, point), enriched = leads.slice();
  await Promise.race([
    mapLimit(leads.slice(0, 8), 4, async (lead, index) => { try { enriched[index] = await enrichPromoter(lead); } catch {} }),
    new Promise(resolve => setTimeout(resolve, 7000))
  ]);
  const promoters = enriched.map(lead => ({ ...lead })).sort((a, b) => Number(Boolean(b.emails?.length || b.phones?.length)) - Number(Boolean(a.emails?.length || a.phones?.length)));
  promoterCache.set(cacheKey, { promoters, expiresAt: Date.now() + 6 * 3600000 });
  if (promoterCache.size > 200) promoterCache.delete(promoterCache.keys().next().value);
  return { skipped: false, promoters };
}

async function webVenueResearch(point, genre = "") {
  const apiKey = await braveSearchKey();
  if (!apiKey) return { skipped: true, leads: [] };
  const queryTerms = venueDiscoveryQueries(point, genre).slice(0, 2);
  const leads = [];
  await mapLimit(queryTerms, 2, async term => {
    const controller = new AbortController(), timeout = setTimeout(() => controller.abort(), 6000);
    try {
      const search = new URLSearchParams({ q: `${term} ${point.label} official events calendar booking`, count: "10", search_lang: point.languageCode || "en", safesearch: "moderate" });
      if (/^[A-Z]{2}$/.test(point.countryCode || "")) search.set("country", point.countryCode);
      const response = await fetch(`https://api.search.brave.com/res/v1/web/search?${search}`, {
        signal: controller.signal, headers: { accept: "application/json", "X-Subscription-Token": apiKey }
      });
      if (!response.ok) throw new Error(`Brave Search returned ${response.status}`);
      const data = await response.json();
      for (const result of data.web?.results || []) {
        const url = String(result.url || "");
        // Search snippets carry HTML codes ("We&#x27;re", owner 6 Dec: "typos in the club descriptions"); decode them.
        const title = decodeHtml(String(result.title || "").replace(/<[^>]+>/g, " ")).replace(/\s+[|–—-]\s+.*$/, "").trim().slice(0, 160);
        const description = decodeHtml(String(result.description || "").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim().slice(0, 500);
        if (!title || !/^https:\/\//i.test(url)) continue;
        leads.push({ title, url, description, query: term, sourceName: "Brave Search web result", needsResearch: true });
      }
    } finally { clearTimeout(timeout); }
  });
  return { skipped: false, leads: leads.filter((lead, index, all) => all.findIndex(candidate => candidate.url === lead.url) === index).slice(0, 20) };
}

async function multiSourceDiscovery(point, kind, { genre = "", radiusMiles = 30 } = {}) {
  const awsQueries = kind === "record-store"
    ? ["record store", "vinyl record shop", "independent record store", "used records vinyl", "new and used record shop", "music store vinyl records"]
    : venueDiscoveryQueries(point, genre);
  const cacheKey = `${kind}|${point.position.map(value => value.toFixed(3)).join(",")}|${genre.toLowerCase()}|${radiusMiles}`;
  return cacheDiscovery(cacheKey, async () => {
    const googleResult = kind === "venue" ? googlePlacesSearch(point, awsQueries, radiusMiles) : Promise.resolve({ skipped: true, places: [] });
    const webResult = kind === "venue" ? webVenueResearch(point, genre) : Promise.resolve({ skipped: true, leads: [] });
    const attempts = await Promise.allSettled([
      awsPlaceSearch(point, awsQueries, radiusMiles),
      overpassPlaces(point, kind, radiusMiles),
      googleResult,
      webResult
    ]);
    const names = ["AWS Places", "OpenStreetMap", "Google Places", "Brave Search"];
    const providers = names.map((name, index) => {
      const value = attempts[index].status === "fulfilled" ? attempts[index].value : null;
      const skipped = Boolean(value?.skipped);
      const list = Array.isArray(value) ? value : value?.places || value?.leads || [];
      return { name, ok: attempts[index].status === "fulfilled" && !skipped, skipped, count: list.length, error: attempts[index].status === "rejected" ? "Provider temporarily unavailable" : skipped ? "Not configured" : "" };
    });
    const successful = attempts.filter(result => result.status === "fulfilled" && !result.value?.skipped);
    if (!successful.length) throw Object.assign(new Error("All discovery providers are temporarily unavailable."), { providerStatuses: providers });
    const placeResults = attempts.slice(0, 3).filter(result => result.status === "fulfilled" && !result.value?.skipped);
    const researchLeads = attempts[3].status === "fulfilled" ? attempts[3].value.leads || [] : [];
    return { places: deduplicateVenues(placeResults.flatMap(result => Array.isArray(result.value) ? result.value : result.value.places || [])), researchLeads, providers };
  });
}

async function recordStoreCandidates(point, maximumMiles = 45) {
  const discovery = await multiSourceDiscovery(point, "record-store", { radiusMiles: maximumMiles });
  const stores = discovery.places
    .filter(isRecordStore)
    .filter(place => approximateMilesBetween(point.position, place.position) <= maximumMiles)
    .sort((left, right) => approximateMilesBetween(point.position, left.position) - approximateMilesBetween(point.position, right.position))
    .map(place => ({
      ...place,
      activityEvidence: place.activityEvidence || "A current public record-store listing was returned. Check the store website before visiting."
    }));
  return { stores, providers: discovery.providers };
}

async function searchRecordStores(event) {
  const headers = corsHeaders(event.headers?.origin);
  const reply = (statusCode, data) => ({ statusCode, headers, body: JSON.stringify(data) });
  if (!allowedOrigins.has(event.headers?.origin)) return reply(403, { error: "Forbidden origin" });
  const userId = await getAuthenticatedUser(event);
  if (!userId) return reply(401, { error: "Authentication required." });
  const data = parseJsonBody(event);
  const location = String(data?.location || "").trim().slice(0, 120);
  if (location.length < 2) return reply(400, { error: "Enter a city or region." });
  try {
    const point = await geocodeTourPlace(location);
    const page = Math.max(0, Math.min(20, Math.trunc(Number(data?.page) || 0)));
    const radiusMiles = Math.max(5, Math.min(60, Number(data?.radiusMiles) || 30));
    const discovery = await recordStoreCandidates(point, radiusMiles);
    await saveFoundPlaces(discovery.stores, "record_shop"); // every shop found, not only this page (owner 2026-12-09)
    const offset = page * 20, stores = discovery.stores.slice(offset, offset + 20);
    return reply(200, { location: point, stores, providers: discovery.providers, page, hasMore: discovery.stores.length > offset + stores.length, canExpand: radiusMiles < 60, radiusMiles });
  } catch (error) {
    if (error.statusCode === 422) return reply(422, { error: "That location could not be found." });
    console.error("Record store search failed", { name: error.name });
    return reply(502, { error: "Record store search is temporarily unavailable.", providers: error.providerStatuses || [] });
  }
}

const recordStoreWorkspaceId = "record-store-workspace-v1";
async function recordStoreWorkspace(event, method) {
  const headers = corsHeaders(event.headers?.origin);
  const reply = (statusCode, data) => ({ statusCode, headers, body: JSON.stringify(data) });
  if (!allowedOrigins.has(event.headers?.origin)) return reply(403, { error: "Forbidden origin" });
  const userId = await getAuthenticatedUser(event);
  if (!userId) return reply(401, { error: "Authentication required." });
  const Key = { userId: { S: userId }, tourId: { S: recordStoreWorkspaceId } };
  if (method === "GET") {
    const result = await db.send(new GetItemCommand({ TableName: toursTable, Key, ConsistentRead: true }));
    return reply(200, result.Item ? { ...JSON.parse(result.Item.plan.S), revision: result.Item.revision?.S || "" } : { release: {}, stores: [], revision: "" });
  }
  const data = parseJsonBody(event);
  if (!data || !Array.isArray(data.stores) || data.stores.length > 100 || typeof data.revision !== "string") return reply(400, { error: "Provide up to 100 stores and the loaded revision." });
  const text = (value, max = 300) => typeof value === "string" ? value.trim().slice(0, max) : "";
  const https = value => /^https:\/\//i.test(text(value, 600)) ? text(value, 600) : "";
  const email = value => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text(value, 254)) ? text(value, 254).toLowerCase() : "";
  const list = (value, clean) => Array.isArray(value) ? value.slice(0, 8).map(clean).filter(Boolean) : [];
  const stages = new Set(["Research", "Ready to pitch", "Contacted", "Follow up", "Interested", "Stocking", "Passed"]);
  const stores = data.stores.map(store => {
    if (!store || typeof store !== "object" || !text(store.name, 160)) return null;
    const sources = Array.isArray(store.sources) ? store.sources.slice(0, 6).map(source => source && typeof source === "object" ? { name: text(source.name, 120), url: https(source.url) } : null).filter(source => source?.name) : [];
    return { name: text(store.name, 160), address: text(store.address), locality: text(store.locality, 160), websites: list(store.websites, https), emails: list(store.emails, email), phones: list(store.phones, item => text(item, 40)), sources, activityEvidence: text(store.activityEvidence, 1000), stage: stages.has(store.stage) ? store.stage : "Research", followUp: /^\d{4}-\d{2}-\d{2}$/.test(text(store.followUp, 10)) ? text(store.followUp, 10) : "", notes: text(store.notes, 2000), outreachDraft: text(store.outreachDraft, 5000) };
  });
  if (stores.some(store => !store)) return reply(400, { error: "Each store needs a name." });
  const release = data.release && typeof data.release === "object" ? data.release : {};
  const cleanedRelease = { artist: text(release.artist, 120), title: text(release.title, 160), format: text(release.format, 80), genre: text(release.genre, 120), releaseDate: /^\d{4}-\d{2}-\d{2}$/.test(text(release.releaseDate, 10)) ? text(release.releaseDate, 10) : "", wholesale: text(release.wholesale, 80), suggestedRetail: text(release.suggestedRetail, 80), terms: text(release.terms, 1000), epk: https(release.epk), listen: https(release.listen), contactName: text(release.contactName, 120), contactEmail: email(release.contactEmail) };
  const plan = JSON.stringify({ release: cleanedRelease, stores });
  if (Buffer.byteLength(plan, "utf8") > 250000) return reply(400, { error: "Placement workspace is too large." });
  const revision = randomUUID();
  try {
    await db.send(new PutItemCommand({ TableName: toursTable, Item: { ...Key, name: { S: "Record placement workspace" }, plan: { S: plan }, revision: { S: revision }, updatedAt: { S: new Date().toISOString() } }, ConditionExpression: data.revision ? "revision = :revision" : "attribute_not_exists(userId)", ...(data.revision ? { ExpressionAttributeValues: { ":revision": { S: data.revision } } } : {}) }));
  } catch (error) {
    if (error.name === "ConditionalCheckFailedException") return reply(409, { error: "Another device saved changes. Reload before saving again." });
    throw error;
  }
  return reply(200, { revision });
}

function hasBookingContact(place) {
  return Boolean(place.websites?.length || place.emails?.length || place.phones?.length);
}

function isSupportedBookingLead(place, genre = "") {
  // A plausible name is not a booking lead. Every result shown to an artist
  // must have positive live-room evidence and a usable public contact path.
  // Results that fail either check are omitted instead of being placed on a
  // tour calendar with invented or incomplete information.
  // Reviewed directory entries already passed a human venue/genre check. Do
  // not let broad place-search rejection words (for example "ballroom" in a
  // real venue name or "jazz" in a room that also books punk) discard that
  // stronger evidence. Unreviewed discovery results still use the strict
  // classifier above.
  return venueDiscoveryAssessment(place, genre).relevant && place.businessStatus !== "CLOSED_PERMANENTLY";
}

function normalizedVenueText(value) {
  return String(value || "").toLowerCase().normalize("NFKD").replace(/\p{M}/gu, "").replace(/^the\s+/, "").replace(/\b(inc|llc|ltd|club|venue|bar)\b/g, " ").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

function deduplicateVenues(places) {
  const unique = new Map();
  for (const place of places) {
    const streetNumber = String(place.address || "").match(/\b\d+[a-z]?\b/i)?.[0]?.toLowerCase() || "";
    const identity = `${normalizedVenueText(place.name)}|${streetNumber}|${normalizedVenueText(place.locality)}`;
    const key = identity === "||" ? place.venueKey : identity;
    const current = unique.get(key);
    // Who the record is and what of it may be saved: Google's part is shown, never kept (google-keep.mjs).
    if (!current) { unique.set(key, withProvenance(place)); continue; }
    mergeVenue(current, place);
    const merge = field => [...new Set([...(current[field] || []), ...(place[field] || [])])];
    current.websites = merge("websites").slice(0, 2);
    current.emails = merge("emails").slice(0, 2);
    current.phones = merge("phones").slice(0, 2);
    current.categories = merge("categories").slice(0, 8);
    const sources = [...(current.sources || [{ name: current.sourceName, url: current.sourceUrl }]), ...(place.sources || [{ name: place.sourceName, url: place.sourceUrl }])]
      .filter(source => source?.name)
      .filter((source, index, all) => all.findIndex(candidate => candidate.name === source.name && candidate.url === source.url) === index)
      .slice(0, 6);
    current.sources = sources;
    if (!current.sourceUrl && place.sourceUrl) current.sourceUrl = place.sourceUrl;
    if (!current.activityEvidence && place.activityEvidence) current.activityEvidence = place.activityEvidence;
  }
  return [...unique.values()];
}

let reviewedVenueCache = { expiresAt: 0, records: [] };
let reviewedVenueLoad = null;

async function reviewedVenueDirectoryRecords() {
  if (reviewedVenueCache.expiresAt > Date.now()) return reviewedVenueCache.records;
  if (reviewedVenueLoad) return reviewedVenueLoad;
  reviewedVenueLoad = scanAll({
    TableName: venueDirectoryTable,
    // Owner-approved listings plus clubs proven by DanzStak bands (replied or booked).
    FilterExpression: "(#status = :approved OR tier IN (:verified, :replied)) AND #status <> :rejected",
    ExpressionAttributeNames: { "#status": "status" },
    ExpressionAttributeValues: { ":approved": { S: "approved" }, ":verified": { S: "verified" }, ":replied": { S: "replied" }, ":rejected": { S: "rejected" } },
    Limit: 1000
  }, 5000).then(records => {
    reviewedVenueCache = { records, expiresAt: Date.now() + 300000 };
    return records;
  }).finally(() => { reviewedVenueLoad = null; });
  return reviewedVenueLoad;
}

// Club database (owner 2026-11-16): keep every club a search finds, and rank it only by what really
// happened with DanzStak bands. See club-directory.mjs for the rules.
let clubRecordCache = { records: new Map(), expiresAt: 0 }, clubStatsRun = 0, clubWritesBlocked = false;
// Until the club-database permission is granted, searches keep working and skip the writes quietly.
const clubWriteDenied = error => { if (error?.name === "AccessDeniedException") { if (!clubWritesBlocked) console.error("Club database writes need dynamodb:UpdateItem permission."); clubWritesBlocked = true; return true; } return false; };
const CLUB_STATS_META = "meta-club-stats", CLUB_STATS_EVERY_MS = 30 * 60 * 1000;
async function clubRecords() {
  if (clubRecordCache.expiresAt > Date.now()) return clubRecordCache.records;
  try {
    const items = await scanAll({ TableName: venueDirectoryTable, FilterExpression: "attribute_exists(tier)", ProjectionExpression: "venueKey, tier, pitches, replies, bookings, medianReplyHours, payToPlayTickets, payToPlayFee" }, DIRECTORY_MAX);
    clubRecordCache = { records: new Map(items.map(clubRecordFromItem).filter(Boolean).map(record => [record.venueKey, record])), expiresAt: Date.now() + 300000 };
  } catch (error) {
    console.error("Club records unavailable:", error.name);
    clubRecordCache = { records: clubRecordCache.records, expiresAt: Date.now() + 60000 };
  }
  return clubRecordCache.records;
}
// Proven clubs move up; clubs whose contact bounced or asked to stop are left out (owner: no bounces or unsubscribes).
function withClubRecords(venues, records) {
  const annotated = venues.map(venue => {
    const club = records.get(venue.venueKey) || { venueKey: venue.venueKey, tier: "found", pitches: 0, replies: 0, bookings: 0, medianReplyHours: null, payToPlay: { tickets: 0, fee: 0 } };
    return { ...venue, club: { ...club, label: clubLabel(club) } };
  }).filter(venue => venue.club.tier !== "removed");
  return sortByClubTier(annotated);
}
// Every finder saves everything it finds (owner 2026-12-09: "finders need to save all they find"): clubs and promoters,
// record shops, radio, each with its kind (never lodging: owner 2026-12-12). A place new to the directory raises its kind's running total
// (Admin → Watch, "Our assets"); a second sighting only refreshes it and fills empty fields.
async function saveFoundPlaces(places, finderKind = "") {
  if (clubWritesBlocked) return;
  const at = new Date().toISOString(), seen = new Set();
  // Only what a source other than Google gave is kept; a place only Google found is shown, never saved (google-keep.mjs).
  const found = (places || []).map(savable).filter(Boolean).map(place => clubFromPlace({ ...place, kind: kindOfPlace(place, finderKind) })).filter(club => club && !seen.has(club.venueKey) && seen.add(club.venueKey));
  if (!found.length) return;
  const work = mapLimit(found.slice(0, 400), 12, async club => {
    try {
      const saved = await db.send(new UpdateItemCommand(clubUpsert(venueDirectoryTable, club, at)));
      if (!saved.Attributes?.firstSeenAt) await assetChange(club.kind, 1);
    } catch (error) { if (error.name !== "ConditionalCheckFailedException" && !clubWriteDenied(error)) console.error("Place not saved:", error.name); }
  });
  await Promise.race([work, new Promise(resolve => setTimeout(resolve, 4000))]);
}
const saveFoundClubs = venues => saveFoundPlaces(venues);

// Running totals of the directory (spec 49 Part 6): one record with a total per kind, and the day's record with what was
// added or removed and the total as it stood. Never fails what it counts.
async function assetChange(kind, delta) {
  if (!assetKind(kind) || !Number.isInteger(delta) || !delta) return;
  try {
    const total = await db.send(new UpdateItemCommand({ TableName: tableName, Key: { sessionId: { S: ASSETS_ID } }, UpdateExpression: "SET #type = :type ADD #total :delta", ExpressionAttributeNames: { "#type": "type", "#total": totalField(kind) }, ExpressionAttributeValues: { ":type": { S: "ops_assets" }, ":delta": { N: String(delta) } }, ReturnValues: "UPDATED_NEW" }));
    const day = opsDay(Date.now()), now = Number(total.Attributes?.[totalField(kind)]?.N);
    await db.send(new UpdateItemCommand({ TableName: tableName, Key: { sessionId: { S: opsDayId(day) } }, UpdateExpression: "SET #type = :type, expiresAt = if_not_exists(expiresAt, :expires), #snap = :total ADD #moved :one", ExpressionAttributeNames: { "#type": "type", "#snap": totalField(kind), "#moved": delta > 0 ? addedField(kind) : removedField(kind) }, ExpressionAttributeValues: { ":type": { S: "ops_day" }, ":expires": { N: String(Math.floor(Date.parse(day) / 1000) + 120 * 86400) }, ":total": { N: String(Number.isFinite(now) ? now : 0) }, ":one": { N: String(Math.abs(delta)) } } }));
  } catch (error) { console.error("Asset total not saved:", error.name); }
}
async function countScan(request) {
  let total = 0, start;
  do {
    const page = await db.send(new ScanCommand({ ...request, Select: "COUNT", ...(start ? { ExclusiveStartKey: start } : {}) }));
    total += page.Count || 0; start = page.LastEvaluatedKey;
  } while (start);
  return total;
}
// The Signal's outlets (spec 53 part 1), in the club directory with kind "outlet". Read and saved only from the owner's desk.
let outletReader = null;
function outletOps() { return {
  readOutlet: website => (outletReader ||= createOutletReader())(website),
  async listOutlets() {
    const items = await scanAll({ TableName: venueDirectoryTable, FilterExpression: "#kind = :outlet", ExpressionAttributeNames: { "#kind": "kind" }, ExpressionAttributeValues: { ":outlet": { S: "outlet" } } }, DIRECTORY_MAX);
    return items.map(item => outletView(item));
  },
  get searchWeb() { return async (query, count) => { await aiEpkHandler(); if (!sigmundSearch) throw new Error("no search"); return sigmundSearch.search(query, count); }; },
  // Daily counts for Add by name (pastes and names checked): one small record a day, counts only, never a name.
  async outletQuota(field, add, max) {
    const day = new Date().toISOString().slice(0, 10);
    try {
      const saved = await db.send(new UpdateItemCommand({ TableName: tableName, Key: { sessionId: { S: `signal-paste#${day}` } }, UpdateExpression: "SET #type = :type, expiresAt = if_not_exists(expiresAt, :expires) ADD #f :add", ConditionExpression: "attribute_not_exists(#f) OR #f <= :room", ExpressionAttributeNames: { "#type": "type", "#f": field }, ExpressionAttributeValues: { ":type": { S: "signal_paste" }, ":expires": { N: String(Math.floor(Date.now() / 1000) + 3 * 86400) }, ":add": { N: String(add) }, ":room": { N: String(max - add) } }, ReturnValues: "UPDATED_NEW" }));
      return { ok: true, used: Number(saved.Attributes?.[field]?.N || add) };
    } catch (error) { if (error?.name === "ConditionalCheckFailedException") return { ok: false }; throw error; }
  },
  async saveOutlet(outlet, by, source) {
    const saved = await db.send(new UpdateItemCommand(outletUpsert(venueDirectoryTable, outlet, new Date().toISOString(), by, source)));
    if (!saved.Attributes?.firstSeenAt) await assetChange("outlet", 1);
    const item = await db.send(new GetItemCommand({ TableName: venueDirectoryTable, Key: { venueKey: { S: outlet.venueKey } } }));
    return outletView(item.Item || {});
  },
  inviteOutlet: (key, by) => signalInviteService().invite(key, by),
  async outletUnreadable(venueKey) {
    try { await db.send(new UpdateItemCommand(outletUnreadableUpdate(venueDirectoryTable, venueKey, new Date().toISOString()))); }
    catch (error) { if (error?.name !== "ConditionalCheckFailedException") throw error; }
  }
}; }
// The Signal's outlet invite (spec 53 part 2). The suppression list is the one booking mail uses (a hash of the
// address), so an address that said No, bounced or complained is never mailed by either again.
let signalInviteInstance = null;
function signalInviteService() {
  const outletKey = key => ({ venueKey: { S: key } });
  const suppressionKey = email => ({ userId: { S: "TOUR_MANAGER#GLOBAL_SUPPRESSION" }, tourId: { S: createHash("sha256").update(String(email || "").trim().toLowerCase()).digest("hex") } });
  return signalInviteInstance ||= createSignalInvite({
    store: {
      async getOutlet(key) {
        const item = (await db.send(new GetItemCommand({ TableName: venueDirectoryTable, Key: outletKey(key), ConsistentRead: true }))).Item;
        return item?.kind?.S === "outlet" ? outletView(item) : null;
      },
      async markInvited(key, at, by, tokenHash) {
        try {
          await db.send(new UpdateItemCommand({ TableName: venueDirectoryTable, Key: outletKey(key), UpdateExpression: "SET outletStatus = :invited, invitedAt = :at, invitedBy = :by, inviteToken = :hash", ConditionExpression: "#kind = :outlet AND attribute_not_exists(invitedAt) AND (attribute_not_exists(outletStatus) OR outletStatus = :candidate)", ExpressionAttributeNames: { "#kind": "kind" }, ExpressionAttributeValues: { ":invited": { S: "invited" }, ":at": { S: at }, ":by": { S: by }, ":hash": { S: tokenHash }, ":outlet": { S: "outlet" }, ":candidate": { S: "candidate" } } }));
          return true;
        } catch (error) { if (error?.name === "ConditionalCheckFailedException") return false; throw error; }
      },
      async unmarkInvited(key) {
        await db.send(new UpdateItemCommand({ TableName: venueDirectoryTable, Key: outletKey(key), UpdateExpression: "SET outletStatus = :candidate REMOVE invitedAt, invitedBy, inviteToken", ConditionExpression: "outletStatus = :invited", ExpressionAttributeValues: { ":candidate": { S: "candidate" }, ":invited": { S: "invited" } } }));
      },
      async getToken(hash) {
        const item = (await db.send(new GetItemCommand({ TableName: tableName, Key: { sessionId: { S: `signal-invite#${hash}` } }, ConsistentRead: true }))).Item;
        return item ? { outletKey: item.outletKey?.S || "", state: item.state?.S || "open", expiresAt: Number(item.expiresAt?.N || 0) } : null;
      },
      async putToken(row) {
        await db.send(new PutItemCommand({ TableName: tableName, Item: { sessionId: { S: `signal-invite#${row.hash}` }, type: { S: "signal_invite" }, outletKey: { S: row.outletKey }, state: { S: row.state }, expiresAt: { N: String(row.expiresAt) } } }));
      },
      async setToken(hash, state) {
        await db.send(new UpdateItemCommand({ TableName: tableName, Key: { sessionId: { S: `signal-invite#${hash}` } }, UpdateExpression: "SET #state = :state", ConditionExpression: "attribute_exists(sessionId)", ExpressionAttributeNames: { "#state": "state" }, ExpressionAttributeValues: { ":state": { S: state } } }));
      },
      async join(key, at) {
        await db.send(new UpdateItemCommand({ TableName: venueDirectoryTable, Key: outletKey(key), UpdateExpression: "SET outletStatus = :joined, joinedAt = :at, frequency = if_not_exists(frequency, :weekly), consentVersion = :consent", ConditionExpression: "#kind = :outlet AND outletStatus <> :left", ExpressionAttributeNames: { "#kind": "kind" }, ExpressionAttributeValues: { ":joined": { S: "joined" }, ":at": { S: at }, ":weekly": { S: "weekly" }, ":consent": { S: "signal-invite-2026-12-09" }, ":outlet": { S: "outlet" }, ":left": { S: "left" } } }));
      },
      async leave(key, at) {
        await db.send(new UpdateItemCommand({ TableName: venueDirectoryTable, Key: outletKey(key), UpdateExpression: "SET outletStatus = :left, leftAt = :at", ConditionExpression: "#kind = :outlet", ExpressionAttributeNames: { "#kind": "kind" }, ExpressionAttributeValues: { ":left": { S: "left" }, ":at": { S: at }, ":outlet": { S: "outlet" } } }));
      },
      async suppressed(email) {
        const item = (await db.send(new GetItemCommand({ TableName: toursTable, Key: suppressionKey(email), ConsistentRead: true }))).Item;
        return Boolean(item);
      },
      async suppress(email, at) {
        try { await db.send(new PutItemCommand({ TableName: toursTable, Item: { ...suppressionKey(email), reason: { S: "recipient_opt_out" }, source: { S: "signal_invite" }, optedOutAt: { S: at } }, ConditionExpression: "attribute_not_exists(userId) OR reason = :bounce", ExpressionAttributeValues: { ":bounce": { S: "permanent_bounce" } } })); }
        catch (error) { if (error?.name !== "ConditionalCheckFailedException") throw error; } // already on the list
      }
    },
    async send({ to, subject, html, text, unsubscribeLink, outletKey: key }) {
      const base64 = value => Buffer.from(value).toString("base64").replace(/.{76}/g, "$&\r\n");
      const boundary = `ds-${randomBytes(12).toString("hex")}`;
      const lines = [`From: ${mimeWord(INVITE_FROM_NAME)} <${INVITE_FROM}>`, `Reply-To: ${INVITE_REPLY_TO}`, `To: ${mimeSafe(to)}`, `Subject: ${mimeWord(mimeSafe(subject))}`, `List-Unsubscribe: <${unsubscribeLink}>`, "List-Unsubscribe-Post: List-Unsubscribe=One-Click", "MIME-Version: 1.0",
        `Content-Type: multipart/alternative; boundary="${boundary}"`, "", `--${boundary}`, "Content-Type: text/plain; charset=UTF-8", "Content-Transfer-Encoding: base64", "", base64(text), `--${boundary}`, "Content-Type: text/html; charset=UTF-8", "Content-Transfer-Encoding: base64", "", base64(html), `--${boundary}--`, ""];
      await ses.send(new SendEmailCommand({ ConfigurationSetName: "DanzStakTourManager", EmailTags: [{ Name: "DanzStakSignalInvite", Value: createHash("sha256").update(key).digest("hex").slice(0, 32) }], Content: { Raw: { Data: Buffer.from(lines.join("\r\n")) } } }));
    },
    log: (message, name) => console.error(message, { errorName: name })
  });
}
// The directory counted for what makes it loose (directory-health.mjs): read only, counts only.
function tightStore() {
  return createTightStore({ db, commands: { GetItemCommand, UpdateItemCommand, ScanCommand }, tables: { ops: tableName, directory: venueDirectoryTable },
    dayRecord: ms => { const day = opsDay(ms); return { id: opsDayId(day), expires: Math.floor(Date.parse(day) / 1000) + 120 * 86400 }; } });
}
// The country fill (spec 49 Part 6b): only on the owner's second tap on Admin, never from the schedule.
function countryFill() {
  return createCountryFill({ db, commands: { ScanCommand, UpdateItemCommand }, tables: { directory: venueDirectoryTable } });
}
// The doubles' marks (spec 49 Part 6c): only on the owner's second tap on Admin, never from the schedule.
function duplicateMarks() {
  return createDuplicateMarks({ db, commands: { ScanCommand, UpdateItemCommand }, tables: { directory: venueDirectoryTable } });
}
// The address move-out (spec 49 Part 6d): only on the owner's second tap on Admin, never from the schedule.
function addressMoveOut() {
  return createAddressMoveOut({ db, commands: { ScanCommand, UpdateItemCommand }, tables: { directory: venueDirectoryTable } });
}
// A function (hoisted), because createOps is wired near the top of the file.
function assetOps() { return {
  async readAssetTotals() {
    const item = (await db.send(new GetItemCommand({ TableName: tableName, Key: { sessionId: { S: ASSETS_ID } } }))).Item;
    if (!item) return null;
    const n = name => item[name]?.N === undefined ? null : Number(item[name].N);
    return {
      ...Object.fromEntries(ASSET_KINDS.map(kind => [totalField(kind), n(totalField(kind))]).filter(([, value]) => value !== null)),
      clubs: item.countedAt ? { verified: n("club_verified"), withEmail: n("club_withEmail"), websiteOnly: n("club_websiteOnly"), payToPlay: n("club_payToPlay") } : null,
      business: item.countedAt ? { shops: n("count_shops"), fans: n("count_fans"), tribes: n("count_tribes") } : null,
      countedAt: item.countedAt?.S || ""
    };
  },
  async business() {
    const count = async request => { let total = 0, start; do { const page = await db.send(new QueryCommand({ ...request, Select: "COUNT", ...(start ? { ExclusiveStartKey: start } : {}) })); total += page.Count || 0; start = page.LastEvaluatedKey; } while (start); return total; };
    const [epksVerified, shopItems] = await Promise.all([
      count({ TableName: toursTable, KeyConditionExpression: "userId = :p", FilterExpression: "attribute_exists(verifiedAt)", ExpressionAttributeValues: { ":p": { S: "epk-public" } } }).catch(() => null),
      count({ TableName: marketplaceTable, KeyConditionExpression: "pk = :p", FilterExpression: "#status = :live", ExpressionAttributeNames: { "#status": "status" }, ExpressionAttributeValues: { ":p": { S: "BAZAAR" }, ":live": { S: "published" } } }).catch(() => null)
    ]);
    return { epksVerified, shopItems };
  },
  // One kind of the directory, read when the owner opens its tile (rows with no kind are clubs saved before kinds).
  async listAssets(kind) {
    const items = await scanAll({ TableName: venueDirectoryTable, FilterExpression: (kind === "club" ? "(attribute_not_exists(#kind) OR #kind = :kind)" : "#kind = :kind") + " AND (attribute_not_exists(#status) OR #status <> :rejected) AND NOT begins_with(venueKey, :meta)", ExpressionAttributeNames: { "#kind": "kind", "#status": "status" }, ExpressionAttributeValues: { ":kind": { S: kind }, ":rejected": { S: "rejected" }, ":meta": { S: "meta-" } } }, DIRECTORY_MAX);
    return items.map(assetRow);
  },
  // What Sigmund saved for one Admin task (finder.md Part 4, "See what he found"): every kind, rows held or rejected left out.
  async listTaskAssets(taskId) {
    const items = await scanAll({ TableName: venueDirectoryTable, FilterExpression: "foundForTask = :task AND (attribute_not_exists(#status) OR #status <> :rejected) AND NOT begins_with(venueKey, :meta)", ExpressionAttributeNames: { "#status": "status" }, ExpressionAttributeValues: { ":task": { S: taskId }, ":rejected": { S: "rejected" }, ":meta": { S: "meta-" } } }, DIRECTORY_MAX);
    return items.map(assetRow);
  },
  // Count again (the one backfill, and the owner's check any time): read the directory once, set every running total
  // and the club splits, and count shops, fans on lists and Tribes, which have no running total yet.
  async recountAssets() {
    const items = await scanAll({ TableName: venueDirectoryTable, ProjectionExpression: "venueKey, #kind, #status, tier, email, website, payToPlayTickets, payToPlayFee", ExpressionAttributeNames: { "#kind": "kind", "#status": "status" } }, DIRECTORY_MAX);
    const { totals, clubs } = countDirectory(items);
    const [shops, fans, tribes] = await Promise.all([
      countScan({ TableName: marketplaceTable, FilterExpression: "entityType = :shop AND #status = :live", ExpressionAttributeNames: { "#status": "status" }, ExpressionAttributeValues: { ":shop": { S: "shop" }, ":live": { S: "published" } } }).catch(() => null),
      countScan({ TableName: toursTable, FilterExpression: "begins_with(userId, :fans) AND #status = :yes", ExpressionAttributeNames: { "#status": "status" }, ExpressionAttributeValues: { ":fans": { S: "fans#" }, ":yes": { S: "yes" } } }).catch(() => null),
      countScan({ TableName: groupsTable, FilterExpression: "begins_with(userEmail, :group) AND groupId = :meta AND attribute_not_exists(deletionState)", ExpressionAttributeValues: { ":group": { S: "GROUP#" }, ":meta": { S: "META" } } }).catch(() => null)
    ]);
    const at = new Date().toISOString(), fields = { ...Object.fromEntries(ASSET_KINDS.map(kind => [totalField(kind), totals[kind]])), club_verified: clubs.verified, club_withEmail: clubs.withEmail, club_websiteOnly: clubs.websiteOnly, club_payToPlay: clubs.payToPlay, ...(shops === null ? {} : { count_shops: shops }), ...(fans === null ? {} : { count_fans: fans }), ...(tribes === null ? {} : { count_tribes: tribes }) };
    const names = Object.keys(fields);
    const sets = names.map((name, index) => `#f${index} = :v${index}`);
    const attrNames = Object.fromEntries(names.map((name, index) => [`#f${index}`, name])), attrValues = Object.fromEntries(names.map((name, index) => [`:v${index}`, { N: String(fields[name]) }]));
    await db.send(new UpdateItemCommand({ TableName: tableName, Key: { sessionId: { S: ASSETS_ID } }, UpdateExpression: `SET #type = :type, countedAt = :at, ${sets.join(", ")}`, ExpressionAttributeNames: { "#type": "type", ...attrNames }, ExpressionAttributeValues: { ":type": { S: "ops_assets" }, ":at": { S: at }, ...attrValues } }));
    const day = opsDay(Date.now()), dayNames = ASSET_KINDS.map(totalField);
    await db.send(new UpdateItemCommand({ TableName: tableName, Key: { sessionId: { S: opsDayId(day) } }, UpdateExpression: `SET #type = :type, expiresAt = if_not_exists(expiresAt, :expires), ${dayNames.map((name, index) => `#d${index} = :d${index}`).join(", ")}`, ExpressionAttributeNames: { "#type": "type", ...Object.fromEntries(dayNames.map((name, index) => [`#d${index}`, name])) }, ExpressionAttributeValues: { ":type": { S: "ops_day" }, ":expires": { N: String(Math.floor(Date.parse(day) / 1000) + 120 * 86400) }, ...Object.fromEntries(ASSET_KINDS.map((kind, index) => [`:d${index}`, { N: String(totals[kind]) }])) } }));
    return { totals, clubs, business: { shops, fans, tribes }, countedAt: at };
  }
}; }
// Recount every club from the stored pitches and booking lists, at most every 30 minutes.
async function refreshClubStatsIfDue() {
  if (clubWritesBlocked || Date.now() - clubStatsRun < CLUB_STATS_EVERY_MS) return;
  clubStatsRun = Date.now();
  const at = new Date().toISOString(), cutoff = new Date(Date.now() - CLUB_STATS_EVERY_MS).toISOString();
  try {
    await db.send(new UpdateItemCommand({ TableName: venueDirectoryTable, Key: { venueKey: { S: CLUB_STATS_META } }, UpdateExpression: "SET statsAt = :at", ConditionExpression: "attribute_not_exists(statsAt) OR statsAt < :cutoff", ExpressionAttributeValues: { ":at": { S: at }, ":cutoff": { S: cutoff } } }));
  } catch (error) { if (error.name !== "ConditionalCheckFailedException" && !clubWriteDenied(error)) console.error("Club stats claim failed:", error.name); return; }
  try {
    const items = await scanAll({ TableName: toursTable, FilterExpression: "begins_with(tourId, :send) OR begins_with(tourId, :outreach) OR tourId = :workspace", ExpressionAttributeValues: { ":send": { S: "TOUR_MANAGER#EMAIL_SEND#" }, ":outreach": { S: epkOutreachPrefix }, ":workspace": { S: BOOKING_WORKSPACE_ID } } }, 100000);
    // Owner 2026-11-17: a pitch unopened after 30 days gives the band its credit back (DanzStak credits, not Stripe).
    // Each refund is its own conditional transaction, so a late open, reply or second run never doubles it.
    for (const entry of unopenedRefunds(items).slice(0, 200)) {
      try { await db.send(new TransactWriteItemsCommand({ TransactItems: unopenedRefundTransaction(toursTable, entry, new Date().toISOString()) })); }
      catch (error) { if (error.name !== "TransactionCanceledException") console.error("Unopened credit not returned:", error.name); }
    }
    const stats = clubStats(items);
    await mapLimit([...stats], 8, async ([venueKey, club]) => {
      try { await db.send(new UpdateItemCommand(clubStatsUpdate(venueDirectoryTable, venueKey, club, at))); }
      catch (error) { console.error("Club stats not saved:", error.name); }
    });
    clubRecordCache.expiresAt = 0;
  } catch (error) { console.error("Club stats refresh failed:", error.name); }
}

function approximateMilesBetween(left, right) {
  if (!Array.isArray(left) || !Array.isArray(right) || left.length !== 2 || right.length !== 2) return Number.POSITIVE_INFINITY;
  if (![...left, ...right].every(Number.isFinite)) return Number.POSITIVE_INFINITY;
  const radians = Math.PI / 180;
  const a = Math.sin((right[1] - left[1]) * radians / 2) ** 2
    + Math.cos(left[1] * radians) * Math.cos(right[1] * radians)
    * Math.sin((right[0] - left[0]) * radians / 2) ** 2;
  return 3958.7613 * 2 * Math.asin(Math.sqrt(Math.min(1, a)));
}

async function approvedMemberVenueLeads(point, searchBounds = null) {
  try {
    const records = await reviewedVenueDirectoryRecords();
    return records.map(item => {
      const position = [Number(item.longitude?.N ?? item.lon?.N), Number(item.latitude?.N ?? item.lat?.N)];
      const websites = item.website?.S ? [item.website.S] : [];
      const emails = item.email?.S ? [item.email.S] : [];
      const phones = item.phone?.S ? [item.phone.S] : [];
      return {
        venueKey: item.venueKey?.S || "", name: item.name?.S || "Public venue", address: item.address?.S || "",
        locality: item.locality?.S || "", position, websites, emails, phones,
        categories: (item.categories?.SS || (item.categories?.S ? item.categories.S.split(" · ") : ["Member-verified public live music venue"])).slice(0, 8),
        distanceMiles: Math.round(approximateMilesBetween(point.position, position) * 10) / 10,
        contactVerificationRequired: true, sourceName: "DanzStak reviewed venue directory",
        sourceUrl: websites[0] || "", sources: [{ name: "DanzStak reviewed venue directory", url: websites[0] || "" }],
        discoveredAt: item.approvedAt?.S || item.createdAt?.S || "",
        activityEvidence: item.status?.S === "approved" ? "A moderator reviewed this member-supplied public venue lead. Confirm its current calendar before pitching." : "DanzStak bands have heard back from this club. Confirm its current calendar before pitching."
      };
    }).filter(place => place.venueKey && place.position.every(Number.isFinite) && !place.venueKey.startsWith("promoter-"))
      .filter(place => !searchBounds || (place.position[1] <= searchBounds.north && place.position[1] >= searchBounds.south && place.position[0] <= searchBounds.east && place.position[0] >= searchBounds.west));
  } catch (error) {
    console.error("Reviewed venue directory unavailable:", error.name);
    return [];
  }
}

function distanceToSearchPathMiles(position, path) {
  if (!Array.isArray(position) || position.length !== 2 || !Array.isArray(path) || path.length < 2) return Number.POSITIVE_INFINITY;
  const longitudeScale = Math.max(0.2, Math.cos(Number(position[1]) * Math.PI / 180));
  const point = [Number(position[0]) * 69 * longitudeScale, Number(position[1]) * 69];
  let nearest = Number.POSITIVE_INFINITY;
  for (let index = 1; index < path.length; index += 1) {
    const start = [path[index - 1][0] * 69 * longitudeScale, path[index - 1][1] * 69];
    const end = [path[index][0] * 69 * longitudeScale, path[index][1] * 69];
    const dx = end[0] - start[0], dy = end[1] - start[1], lengthSquared = dx * dx + dy * dy;
    const ratio = lengthSquared ? Math.max(0, Math.min(1, ((point[0] - start[0]) * dx + (point[1] - start[1]) * dy) / lengthSquared)) : 0;
    nearest = Math.min(nearest, Math.hypot(point[0] - (start[0] + ratio * dx), point[1] - (start[1] + ratio * dy)));
  }
  return nearest;
}

const tourDirections = new Set(["north", "northeast", "east", "southeast", "south", "southwest", "west", "northwest"]);
const tourActTypes = new Set(["band", "dj", "solo", "duo", "electronic", "ensemble"]);
const tourGenres = new Set(["DIY Punk", "Metal", "Rock", "DJ / Electronic", "Hip-Hop", "Jazz", "Orchestra / Classical", "Other"]);

function directionalBias(origin, direction, distanceMiles) {
  const bearings = { north: 0, northeast: 45, east: 90, southeast: 135, south: 180, southwest: 225, west: 270, northwest: 315 };
  const radians = bearings[direction] * Math.PI / 180;
  const latitude = origin[1] + Math.cos(radians) * distanceMiles / 69;
  const longitudeScale = Math.max(0.2, Math.cos(origin[1] * Math.PI / 180));
  const longitude = origin[0] + Math.sin(radians) * distanceMiles / (69 * longitudeScale);
  return [Math.max(-179.9, Math.min(179.9, longitude)), Math.max(-84, Math.min(84, latitude))];
}

async function suggestDirectionalMarkets(home, direction, days, genre = "") {
  const outboundNights = Math.max(1, Math.min(5, Math.floor((days - 1) / 2)));
  const stepMiles = days <= 3 ? 70 : days <= 7 ? 100 : 125;
  const markets = [];
  for (let index = 1; index <= outboundNights; index += 1) {
    const bias = directionalBias(home.position, direction, stepMiles * index);
    const queries = [...new Set([genre ? `${genre} music club` : "DIY punk metal rock music club", "live music club", "live music venue"])];
    let places = [];
    for (const query of queries) {
      const result = await geoPlaces.send(new SearchTextCommand({ QueryText: query, Filter: { Circle: { Center: bias, Radius: 60000 } }, MaxResults: 10, AdditionalFeatures: ["Contact"] }));
      places = (result.ResultItems || []).map(publicPlace).filter(place => place.position.length === 2 && isBookableClub(place, genre));
      if (places.length) break;
    }
    const lead = places.sort((left, right) => (left.distanceMiles ?? Number.MAX_SAFE_INTEGER) - (right.distanceMiles ?? Number.MAX_SAFE_INTEGER))[0];
    if (!lead) continue;
    const label = lead.locality || lead.address || lead.name;
    if (!markets.some(market => market.label.toLowerCase() === label.toLowerCase())) markets.push({ label, position: lead.position, lead });
  }
  if (!markets.length) throw Object.assign(new Error("No practical music markets were found in that direction. Try a nearby city or another direction."), { statusCode: 422 });
  return markets;
}

async function geocodeTourPlace(query, { requireDisambiguation = false } = {}) {
  const aliases = new Map([
    ["la", "Los Angeles, California, United States"],
    ["l.a.", "Los Angeles, California, United States"],
    ["sf", "San Francisco, California, United States"],
    ["nyc", "New York City, New York, United States"]
  ]);
  const normalizedQuery = aliases.get(String(query || "").trim().toLowerCase()) || query;
  const result = await geoPlaces.send(new GeocodeCommand({ QueryText: normalizedQuery, MaxResults: 5 }));
  const candidates = (result.ResultItems || []).filter(item => Array.isArray(item.Position) && item.Position.length === 2);
  const place = candidates.find(item => item.Address?.Locality || item.PlaceType === "Locality") || candidates[0];
  if (!place || !Array.isArray(place.Position) || place.Position.length !== 2) throw Object.assign(new Error("Tour location not found"), { statusCode: 422 });
  const countryCode = String(place.Address?.Country?.Code2 || place.Address?.Country?.Code || "").toUpperCase();
  const languageByCountry = { IT: "it", NL: "nl", DE: "de", AT: "de", CH: "de", FR: "fr", BE: "nl", ES: "es", PT: "pt", PL: "pl", CZ: "cs", JP: "ja", KR: "ko", CN: "zh", TW: "zh", BR: "pt" };
  const alternatives = candidates.slice(1, 5).map(item => ({
    label: String(item.Title || item.Address?.Label || "").slice(0, 160),
    position: item.Position.slice(0, 2),
    countryCode: String(item.Address?.Country?.Code2 || item.Address?.Country?.Code || "").toUpperCase()
  })).filter(item => item.label && approximateMilesBetween(place.Position, item.position) > 10);
  const resolved = {
    label: String(place.Title || place.Address?.Label || query).slice(0, 160), position: place.Position.slice(0, 2),
    locality: String(place.Address?.Locality || place.Address?.District || "").slice(0, 120), countryCode,
    languageCode: languageByCountry[countryCode] || "en", alternatives
  };
  if (requireDisambiguation && alternatives.length && !/[,،，]/u.test(String(query || ""))) {
    throw Object.assign(new Error("Several places match that name. Add the region or country and search again."), {
      statusCode: 409, locationChoices: [{ label: resolved.label, position: resolved.position, countryCode }, ...alternatives]
    });
  }
  return resolved;
}

// Music cities a touring band actually plays (owner 2026-11-16: Salt Lake → Detroit picked Wauneta, NE and Urbandale, IA).
// A sampled road point snaps to the nearest one within ~75 miles before falling back to reverse geocoding.
const usMusicCities = [
  ["Seattle, WA", -122.33, 47.61], ["Tacoma, WA", -122.44, 47.25], ["Spokane, WA", -117.43, 47.66], ["Bellingham, WA", -122.48, 48.75], ["Olympia, WA", -122.90, 47.04],
  ["Portland, OR", -122.68, 45.52], ["Eugene, OR", -123.09, 44.05], ["Boise, ID", -116.20, 43.62], ["Missoula, MT", -114.00, 46.87], ["Bozeman, MT", -111.04, 45.68], ["Billings, MT", -108.50, 45.78],
  ["Sacramento, CA", -121.49, 38.58], ["Oakland, CA", -122.27, 37.80], ["San Francisco, CA", -122.42, 37.77], ["San Jose, CA", -121.89, 37.34], ["Fresno, CA", -119.79, 36.74], ["Bakersfield, CA", -119.02, 35.37],
  ["Los Angeles, CA", -118.24, 34.05], ["Santa Ana, CA", -117.87, 33.75], ["San Diego, CA", -117.16, 32.72], ["Reno, NV", -119.81, 39.53], ["Las Vegas, NV", -115.14, 36.17],
  ["Salt Lake City, UT", -111.89, 40.76], ["Provo, UT", -111.66, 40.23], ["Ogden, UT", -111.97, 41.22], ["Phoenix, AZ", -112.07, 33.45], ["Tucson, AZ", -110.97, 32.22], ["Flagstaff, AZ", -111.65, 35.20],
  ["Albuquerque, NM", -106.65, 35.08], ["Santa Fe, NM", -105.94, 35.69], ["El Paso, TX", -106.49, 31.76], ["Denver, CO", -104.99, 39.74], ["Fort Collins, CO", -105.08, 40.59], ["Colorado Springs, CO", -104.82, 38.83], ["Boulder, CO", -105.27, 40.01],
  ["Cheyenne, WY", -104.82, 41.14], ["Laramie, WY", -105.59, 41.31], ["Casper, WY", -106.31, 42.85], ["Rapid City, SD", -103.23, 44.08], ["Sioux Falls, SD", -96.73, 43.55], ["Fargo, ND", -96.79, 46.88],
  ["Lincoln, NE", -96.70, 40.81], ["Omaha, NE", -95.93, 41.26], ["North Platte, NE", -100.77, 41.12], ["Kearney, NE", -99.08, 40.70], ["Lawrence, KS", -95.24, 38.97], ["Wichita, KS", -97.34, 37.69], ["Kansas City, MO", -94.58, 39.10],
  ["Des Moines, IA", -93.61, 41.59], ["Iowa City, IA", -91.53, 41.66], ["Davenport, IA", -90.58, 41.52], ["Cedar Rapids, IA", -91.67, 41.98], ["Minneapolis, MN", -93.27, 44.98], ["Duluth, MN", -92.10, 46.79],
  ["Madison, WI", -89.40, 43.07], ["Milwaukee, WI", -87.91, 43.04], ["Chicago, IL", -87.63, 41.88], ["Champaign, IL", -88.24, 40.12], ["Peoria, IL", -89.59, 40.69], ["St. Louis, MO", -90.20, 38.63], ["Columbia, MO", -92.33, 38.95],
  ["Indianapolis, IN", -86.16, 39.77], ["Bloomington, IN", -86.53, 39.17], ["Fort Wayne, IN", -85.14, 41.08], ["South Bend, IN", -86.25, 41.68], ["Kalamazoo, MI", -85.59, 42.29], ["Grand Rapids, MI", -85.67, 42.96], ["Lansing, MI", -84.56, 42.73], ["Ann Arbor, MI", -83.74, 42.28], ["Detroit, MI", -83.05, 42.33],
  ["Toledo, OH", -83.56, 41.65], ["Cleveland, OH", -81.69, 41.50], ["Columbus, OH", -83.00, 39.96], ["Cincinnati, OH", -84.51, 39.10], ["Dayton, OH", -84.19, 39.76], ["Pittsburgh, PA", -79.99, 40.44], ["Philadelphia, PA", -75.17, 39.95], ["Harrisburg, PA", -76.88, 40.27],
  ["Buffalo, NY", -78.88, 42.89], ["Rochester, NY", -77.61, 43.16], ["Syracuse, NY", -76.15, 43.05], ["Albany, NY", -73.76, 42.65], ["New York, NY", -74.00, 40.71], ["Boston, MA", -71.06, 42.36], ["Providence, RI", -71.41, 41.82], ["New Haven, CT", -72.93, 41.31], ["Portland, ME", -70.26, 43.66], ["Burlington, VT", -73.21, 44.48],
  ["Baltimore, MD", -76.61, 39.29], ["Washington, DC", -77.04, 38.91], ["Richmond, VA", -77.44, 37.54], ["Norfolk, VA", -76.29, 36.85], ["Raleigh, NC", -78.64, 35.78], ["Durham, NC", -78.90, 35.99], ["Greensboro, NC", -79.79, 36.07], ["Asheville, NC", -82.55, 35.60], ["Charlotte, NC", -80.84, 35.23],
  ["Columbia, SC", -81.03, 34.00], ["Charleston, SC", -79.93, 32.78], ["Atlanta, GA", -84.39, 33.75], ["Athens, GA", -83.38, 33.96], ["Savannah, GA", -81.10, 32.08], ["Jacksonville, FL", -81.66, 30.33], ["Gainesville, FL", -82.32, 29.65], ["Orlando, FL", -81.38, 28.54], ["Tampa, FL", -82.46, 27.95], ["Miami, FL", -80.19, 25.76],
  ["Birmingham, AL", -86.80, 33.52], ["Nashville, TN", -86.78, 36.16], ["Memphis, TN", -90.05, 35.15], ["Knoxville, TN", -83.92, 35.96], ["Chattanooga, TN", -85.31, 35.05], ["Louisville, KY", -85.76, 38.25], ["Lexington, KY", -84.50, 38.04],
  ["New Orleans, LA", -90.07, 29.95], ["Baton Rouge, LA", -91.15, 30.45], ["Jackson, MS", -90.18, 32.30], ["Little Rock, AR", -92.29, 34.75], ["Fayetteville, AR", -94.16, 36.06], ["Tulsa, OK", -95.99, 36.15], ["Oklahoma City, OK", -97.52, 35.47],
  ["Dallas, TX", -96.80, 32.78], ["Denton, TX", -97.13, 33.21], ["Fort Worth, TX", -97.33, 32.76], ["Austin, TX", -97.74, 30.27], ["San Antonio, TX", -98.49, 29.42], ["Houston, TX", -95.37, 29.76], ["Amarillo, TX", -101.83, 35.22], ["Lubbock, TX", -101.86, 33.58]
];
function nearestMusicCity(position, maxMiles = 75) {
  if (!Array.isArray(position) || position.length < 2) return null;
  let best = null, bestMiles = Infinity;
  for (const [label, lng, lat] of usMusicCities) {
    const miles = approximateMilesBetween(position.slice(0, 2).map(Number), [lng, lat]);
    if (miles < bestMiles) { best = { label: `${label}, United States`, position: [lng, lat] }; bestMiles = miles; }
  }
  return bestMiles <= maxMiles ? best : null;
}
async function reverseGeocodeTourMarket(position) {
  const musicCity = nearestMusicCity(position, 100);
  if (musicCity) return musicCity;
  // Inside the continental US with no music city within 100 miles: that stretch is a drive day, not a
  // booking market (owner 2026-11-16: "Wauneta" was proposed on Salt Lake → Detroit).
  const [lng, lat] = position.map(Number);
  if (lng > -125 && lng < -66 && lat > 24 && lat < 49.5) return null;
  try {
    const result = await geoPlaces.send(new ReverseGeocodeCommand({
      QueryPosition: position,
      MaxResults: 1,
      Filter: { IncludePlaceTypes: ["Locality"] }
    }));
    const place = result.ResultItems?.[0];
    if (!place) return null;
    // A reverse-geocode result title can be a nearby business (for example a
    // real-estate office). A tour market must come from an address locality,
    // never from the result title.
    const locality = place.Address?.Locality || place.Address?.District || place.Address?.SubRegion?.Name || "";
    const region = place.Address?.Region?.Code || place.Address?.Region?.Name || "";
    const country = place.Address?.Country?.Name || "";
    const label = [locality, region, country].filter(Boolean).join(", ");
    if (!locality || /\b(real estate|realtor|property|office|hotel|restaurant|store)\b/i.test(locality)) return null;
    return label ? { label: label.slice(0, 160), position: position.slice(0, 2) } : null;
  } catch (error) {
    console.error("Route market reverse geocode unavailable:", error.name);
    return null;
  }
}

async function discoverRouteMarkets(route, allRoutePoints, requestedDays, requestedShows = 1) {
  const explicitMarkets = allRoutePoints.slice(1, -1);
  const legs = (route?.Routes?.[0]?.Legs || []).map(leg => leg.Geometry?.LineString || []).filter(line => line.length >= 3);
  const line = legs.flat();
  // Roughly one market every ~2 hours of driving (owner 2026-11-16), at least enough for the requested shows.
  const routeMiles = Number(route?.Routes?.[0]?.Summary?.Distance || 0) / 1609.344;
  const desired = Math.max(4, Math.min(16, Math.max(Math.ceil(routeMiles / 120), Math.ceil(Math.max(1, requestedDays) / 3), Math.ceil(Math.max(1, requestedShows) / 2))));
  const sampleDescriptors = line.length >= 3
    ? Array.from({ length: desired }, (_, index) => {
        const pointIndex = Math.round(((index + 1) * (line.length - 1)) / (desired + 1));
        return { position: line[pointIndex].slice(0, 2) };
      })
    : allRoutePoints.slice(0, -1).flatMap((start, index) => {
        const end = allRoutePoints[index + 1];
        return [{
          position: [(start.position[0] + end.position[0]) / 2, (start.position[1] + end.position[1]) / 2],
          fallbackLabel: ""
        }];
      }).slice(0, desired);
  const sampled = (await Promise.all(sampleDescriptors.map(item => reverseGeocodeTourMarket(item.position))))
    .filter(Boolean);
  const nearestLineIndex = position => line.reduce((best, point, index) => {
    const distance = approximateMilesBetween(position, point);
    return distance < best.distance ? { index, distance } : best;
  }, { index: 0, distance: Number.POSITIVE_INFINITY }).index;
  const combined = [...sampled, ...explicitMarkets]
    .sort((left, right) => nearestLineIndex(left.position) - nearestLineIndex(right.position));
  const unique = [];
  for (const market of combined) {
    const locality = market.label.split(",")[0].trim().toLowerCase();
    if (!locality) continue;
    if (unique.some(item => item.label.split(",")[0].trim().toLowerCase() === locality)) {
      continue;
    }
    unique.push(market);
  }
  // Spread the kept markets across the WHOLE route (owner 2026-11-16: Salt Lake → Detroit stopped at Iowa City
  // because the first 8 markets near the start were kept). Always keep the requested stops and the far end.
  const keep = Math.max(8, desired);
  if (unique.length <= keep) return unique;
  const explicitKeys = new Set(explicitMarkets.map(market => market.label.split(",")[0].trim().toLowerCase()));
  const picked = new Set([0, unique.length - 1]);
  unique.forEach((market, index) => { if (explicitKeys.has(market.label.split(",")[0].trim().toLowerCase())) picked.add(index); });
  for (let slot = 1; picked.size < keep && slot < keep; slot += 1) picked.add(Math.round((slot * (unique.length - 1)) / (keep - 1)));
  return [...picked].sort((left, right) => left - right).map(index => unique[index]);
}

// Any north–south West Coast run (e.g. Bellingham → San Diego, owner test 2026-11-16) uses the
// I-5 / coast circuit: a club market roughly every 1–2 hours of driving, sliced to the requested ends.
const westCoastCircuit = [
  ["Bellingham, Washington", 48.75], ["Mount Vernon, Washington", 48.42], ["Everett, Washington", 47.98],
  ["Seattle, Washington", 47.61], ["Tacoma, Washington", 47.25], ["Olympia, Washington", 47.04],
  ["Centralia, Washington", 46.72], ["Longview, Washington", 46.14], ["Vancouver, Washington", 45.64],
  ["Portland, Oregon", 45.52], ["Salem, Oregon", 44.94], ["Corvallis, Oregon", 44.56], ["Eugene, Oregon", 44.05],
  ["Roseburg, Oregon", 43.22], ["Grants Pass, Oregon", 42.44], ["Medford, Oregon", 42.33], ["Ashland, Oregon", 42.19],
  ["Weed, California", 41.42], ["Redding, California", 40.59], ["Chico, California", 39.73],
  ["Sacramento, California", 38.58], ["Oakland, California", 37.80], ["San Francisco, California", 37.77],
  ["San Jose, California", 37.34], ["Santa Cruz, California", 36.97], ["San Luis Obispo, California", 35.28],
  ["Santa Barbara, California", 34.42], ["Ventura, California", 34.27], ["Los Angeles, California", 34.05],
  ["Long Beach, California", 33.77], ["Santa Ana, California", 33.75], ["Oceanside, California", 33.20],
  ["San Diego, California", 32.72]
];
function genericWestCoastCorridor(points) {
  const positions = points.map(point => point?.position).filter(position => Array.isArray(position) && position.length === 2);
  if (positions.length < 2 || !positions.every(([lng, lat]) => lng >= -125 && lng <= -114 && lat >= 32 && lat <= 49.5)) return null;
  const startLat = positions[0][1];
  const far = positions.reduce((best, position) => Math.abs(position[1] - startLat) > Math.abs(best[1] - startLat) ? position : best, positions[0]);
  if (Math.abs(far[1] - startLat) < 3) return null;
  const nearest = lat => westCoastCircuit.reduce((best, [, marketLat], index) => Math.abs(marketLat - lat) < Math.abs(westCoastCircuit[best][1] - lat) ? index : best, 0);
  const from = nearest(startLat), to = nearest(far[1]);
  const slice = westCoastCircuit.slice(Math.min(from, to), Math.max(from, to) + 1).map(([name]) => name);
  return from <= to ? slice : slice.reverse();
}
function westCoastTourCorridor(points) {
  const labels = points.map(point => point.label.toLowerCase()).join(" | ");
  if (!labels.includes("san francisco") || !labels.includes("seattle")) return genericWestCoastCorridor(points);
  if (!labels.includes("los angeles")) {
    const i5Markets = [
      "Seattle, Washington", "Tacoma, Washington", "Olympia, Washington",
      "Centralia, Washington", "Kelso, Washington", "Longview, Washington", "Vancouver, Washington",
      "Portland, Oregon", "Salem, Oregon", "Albany, Oregon", "Corvallis, Oregon", "Eugene, Oregon",
      "Cottage Grove, Oregon", "Roseburg, Oregon", "Grants Pass, Oregon", "Medford, Oregon", "Ashland, Oregon",
      "Yreka, California", "Weed, California", "Mount Shasta, California",
      "Dunsmuir, California", "Redding, California", "Anderson, California", "Red Bluff, California",
      "Chico, California", "Sacramento, California", "San Francisco, California"
    ];
    return points[0].label.toLowerCase().includes("seattle") ? i5Markets : [...i5Markets].reverse();
  }
  return [
    "San Francisco, California", "San Jose, California", "Santa Cruz, California",
    "San Luis Obispo, California", "Los Angeles, California", "Bakersfield, California",
    "Fresno, California", "Sacramento, California", "Redding, California",
    "Medford, Oregon", "Eugene, Oregon", "Portland, Oregon",
    "Olympia, Washington", "Tacoma, Washington", "Seattle, Washington"
  ];
}

const reviewedCorridorCoordinates = new Map([
  ["seattle, washington", [-122.3321, 47.6062]],
  ["tacoma, washington", [-122.4443, 47.2529]],
  ["olympia, washington", [-122.9007, 47.0379]],
  ["portland, oregon", [-122.6765, 45.5231]],
  ["eugene, oregon", [-123.0868, 44.0521]],
  ["medford, oregon", [-122.8756, 42.3265]],
  ["redding, california", [-122.3917, 40.5865]],
  ["sacramento, california", [-121.4944, 38.5816]],
  ["san francisco, california", [-122.4194, 37.7749]],
]);

function reviewedCorridorPoint(market) {
  const label = String(market || "").trim(), position = reviewedCorridorCoordinates.get(label.toLowerCase());
  return position ? { label, position: [...position] } : null;
}

function sampleTourCorridorMarkets(corridor, requestedDays = 1, requestedShows = 1, variation = 0) {
  if (!Array.isArray(corridor) || !corridor.length) return [];
  // Do not fan one request out into hundreds of live place lookups. That made
  // AWS throttle the middle of a tour and left the user with only endpoints.
  // Search the strongest road markets plus a rotating sample of smaller towns;
  // the complete named corridor remains in route.itineraryMarkets.
  const limit = Math.min(corridor.length, Math.max(8, Math.min(12, requestedShows + 2, Math.ceil(requestedDays / 2) + 5)));
  if (corridor.length <= limit) return [...corridor];

  const anchorPattern = /^(seattle|tacoma|portland|eugene|medford|redding|sacramento|san francisco|oakland|los angeles|san diego),/i;
  const selectedIndexes = new Set([0, corridor.length - 1]);
  corridor.forEach((market, index) => {
    if (selectedIndexes.size < limit && anchorPattern.test(String(market))) selectedIndexes.add(index);
  });
  const optional = corridor.map((_, index) => index).filter(index => !selectedIndexes.has(index));
  const offset = optional.length ? Math.max(0, Math.trunc(variation)) % optional.length : 0;
  const rotated = [...optional.slice(offset), ...optional.slice(0, offset)];
  const remaining = limit - selectedIndexes.size;
  for (let slot = 0; slot < remaining && rotated.length; slot += 1) {
    selectedIndexes.add(rotated[Math.round(slot * (rotated.length - 1) / Math.max(1, remaining - 1))]);
  }
  return [...selectedIndexes]
    .sort((left, right) => left - right)
    .slice(0, limit)
    .map(index => corridor[index]);
}

async function addManualBookingVenue(event) {
  const headers = corsHeaders(event.headers?.origin);
  const reply = (statusCode, data) => ({ statusCode, headers, body: JSON.stringify(data) });
  if (!allowedOrigins.has(event.headers?.origin)) return reply(403, { error: "Forbidden origin" });
  const userId = await getAuthenticatedUser(event);
  if (!userId) return reply(401, { error: "Authentication required." });
  const data = parseJsonBody(event);
  if (!data || typeof data !== "object" || Array.isArray(data)) return reply(400, { error: "Invalid venue details." });
  const clean = (value, maximum) => String(value || "").trim().slice(0, maximum);
  const name = clean(data.name, 160), address = clean(data.address, 300);
  const genre = clean(data.genre, 80), venueType = clean(data.venueType, 20).toLowerCase();
  const submitForReview = data.submitForReview === true;
  const publicVenueCertified = data.publicVenueCertified === true;
  let website = clean(data.website, 600), email = clean(data.email, 254).toLowerCase(), phone = clean(data.phone, 30);
  if (!name || !address) return reply(400, { error: "Add the club name and public street address." });
  if (!tourGenres.has(genre) || !new Set(["live", "diy", "bar", "club", "hall"]).has(venueType)) return reply(400, { error: "Choose the club's music style and room type." });
  if (website) {
    try { const url = new URL(website); website = url.protocol === "https:" ? url.href : ""; } catch { website = ""; }
    if (!website) return reply(400, { error: "The club website must be a complete HTTPS link." });
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return reply(400, { error: "Add a valid public booking email or leave it blank." });
  if (phone && !/^\+?[0-9 ()-]{7,24}$/.test(phone)) return reply(400, { error: "Add a valid public phone number or leave it blank." });
  if (!website && !email && !phone) return reply(400, { error: "Add at least one public website, booking email, or phone number." });
  if (submitForReview && !publicVenueCertified) return reply(400, { error: "Confirm that this is a public business venue before submitting it for directory review." });
  const result = await geoPlaces.send(new GeocodeCommand({ QueryText: address, MaxResults: 3 }));
  const match = (result.ResultItems || []).find(place => Array.isArray(place.Position) && place.Position.length === 2);
  if (!match) return reply(422, { error: "That public address could not be placed on the map. Check it and try again." });
  const position = match.Position.slice(0, 2), locality = clean(match.Address?.Locality || match.Address?.District, 120);
  const discoveredAt = new Date(now() * 1000).toISOString();
  const venueKey = createHash("sha256").update(`${name.toLowerCase()}|${address.toLowerCase()}|${position.join(",")}`).digest("hex").slice(0, 20);
  if (submitForReview) {
    const ticketId = `venue-${venueKey}-${sha256(userId).slice(0, 8)}`;
    try {
      await db.send(new PutItemCommand({
        TableName: supportTicketsTable,
        Item: {
          ticketId: { S: ticketId }, userId: { S: userId },
          category: { S: "venue-directory" }, subject: { S: `Review public venue: ${name}` },
          message: { S: JSON.stringify({ venueKey, name, address, locality, position, website, email, phone, genre, venueType, categories: ["Live Music Venue", genre, venueType] }) },
          createdAt: { S: discoveredAt }, status: { S: "pending-review" },
          publicVenueCertified: { BOOL: true }, expiresAt: { N: String(now() + 31536000) }
        },
        ConditionExpression: "attribute_not_exists(ticketId)"
      }));
    } catch (error) {
      if (error.name !== "ConditionalCheckFailedException") throw error;
    }
  }
  const venue = {
    venueKey, name, address, locality, position,
    distanceMiles: null,
    websites: website ? [website] : [], emails: email ? [email] : [], phones: phone ? [phone] : [],
    categories: ["Member-added public live music venue", genre, venueType],
    contactVerificationRequired: true,
    sourceName: "Member-added public booking lead",
    sourceUrl: website,
    sources: [{ name: "Member-added public booking lead", url: website }],
    discoveredAt,
    activityEvidence: "A DanzStak member supplied this public club contact. Verify the official website, current calendar, and buyer before outreach."
  };
  if (email && isHouseAccount(userId)) await houseOpens(userId, [venue]);
  // Owner 2026-12-01: "save all the clubs to the dbase … and booking agent": a club a member adds in the Booking Agent
  // joins the club database too, but only when they confirm it is a public business venue (never a private address).
  if (publicVenueCertified) await saveFoundClubs([venue]).catch(() => {});
  return reply(200, { reviewSubmitted: submitForReview, venue });
}

const verifiedSanFranciscoRooms = [
  { name: "The Knockout", address: "3223 Mission St, San Francisco, CA 94110", position: [-122.4198, 37.7456], websites: ["https://theknockoutsf.com/events-2-1"], emails: ["knockoutsfbooking@gmail.com"], phones: [], categories: ["Live Music Venue", "Punk", "Rock", "Metal"] },
  { name: "Kilowatt", address: "3160 16th St, San Francisco, CA 94103", position: [-122.4235, 37.7643], websites: ["https://kilowattbar.com/"], emails: ["kilowatt@kilowattbar.com"], phones: ["415-861-2595"], categories: ["Live Music Venue", "Punk", "Rock"] },
  { name: "Bottom of the Hill", address: "1233 17th St, San Francisco, CA 94107", position: [-122.3951, 37.7651], websites: ["https://www.bottomofthehill.com/bookingAB.html"], emails: ["booking@bottomofthehill.com"], phones: [], categories: ["Live Music Venue", "Punk", "Rock", "Metal"] },
  { name: "Hotel Utah Saloon", address: "500 4th St, San Francisco, CA 94107", position: [-122.3976, 37.7795], websites: ["https://hotelutah.com/utah-booking-request/"], emails: [], phones: ["415-546-6300"], categories: ["Live Music Venue", "Punk", "Rock", "Hardcore"] },
  { name: "Brick & Mortar Music Hall", address: "1710 Mission St, San Francisco, CA 94103", position: [-122.4198, 37.7693], websites: ["https://www.brickandmortarmusic.com/contact/"], emails: ["booking@brickandmortarmusic.org"], phones: [], categories: ["Music Venue", "Rock", "Metal", "Hip-Hop"] },
  { name: "Neck of the Woods", address: "406 Clement St, San Francisco, CA 94118", position: [-122.4631, 37.7830], websites: ["https://www.neckofthewoodssf.com/faq/page/4/"], emails: ["booking@neckofthewoodssf.com"], phones: [], categories: ["Live Music Venue", "Punk", "Rock", "Metal", "Hip-Hop"] },
  { name: "Thee Parkside", address: "1600 17th St, San Francisco, CA 94107", position: [-122.4014, 37.7652], websites: ["https://www.theeparkside.com/"], emails: [], phones: ["415-252-1330"], categories: ["Live Music Venue", "Punk", "Rock"] },
  { name: "Rickshaw Stop", address: "155 Fell St, San Francisco, CA 94102", position: [-122.4200, 37.7756], websites: ["https://rickshawstop.com/contact/"], emails: ["info@rickshawstop.com"], phones: ["415-861-2011"], categories: ["Music Venue", "Rock", "Electronic"] },
  { name: "The Chapel", address: "777 Valencia St, San Francisco, CA 94110", position: [-122.4212, 37.7605], websites: ["https://thechapelsf.com/contact/"], emails: ["booking@thechapelsf.com"], phones: ["415-551-5157"], categories: ["Music Venue", "Rock"] },
  { name: "Lucky Horseshoe", address: "453 Cortland Ave, San Francisco, CA 94110", position: [-122.4160, 37.7390], websites: ["https://www.theluckyhorseshoebar.com/band-info"], emails: [], phones: [], categories: ["Live Music Venue", "Rock"] },
  { name: "Music City San Francisco", address: "1355 Bush St, San Francisco, CA 94109", position: [-122.4196, 37.7886], websites: ["https://musiccitysf.com/mcsf-venue/"], emails: ["info@musiccitysf.org"], phones: ["415-816-6207"], categories: ["DIY Music Venue", "Punk", "Rock", "Hip-Hop"] },
  { name: "Tupelo", address: "1337 Grant Ave, San Francisco, CA 94133", position: [-122.4071, 37.7994], websites: ["https://tupelosf.com/"], emails: ["tupelosf@gmail.com"], phones: ["415-981-9177"], categories: ["Live Music Venue", "Rock"] },
  { name: "Public Works", address: "161 Erie St, San Francisco, CA 94103", position: [-122.4192, 37.7682], websites: ["https://publicsf.com/booking/"], emails: [], phones: [], categories: ["Nightclub", "DJ", "Electronic"] },
  { name: "Monarch", address: "101 6th St, San Francisco, CA 94103", position: [-122.4091, 37.7804], websites: ["https://www.monarchsf.com/contact-us"], emails: ["info@monarchsf.com"], phones: [], categories: ["Nightclub", "DJ", "Electronic"] },
  { name: "1015 Folsom", address: "1015 Folsom St, San Francisco, CA 94103", position: [-122.4059, 37.7781], websites: ["https://1015.com/venue-rental/"], emails: ["josh@1015.com"], phones: [], categories: ["Nightclub", "DJ", "Electronic", "House", "Techno"] },
  { name: "The Midway", address: "900 Marin St, San Francisco, CA 94124", position: [-122.3866, 37.7491], websites: ["https://themidwaysf.com/connect/contact/"], emails: ["brendan@themidwaysf.com"], phones: ["831-239-2435"], categories: ["Music Venue", "DJ", "Electronic"] },
  { name: "Audio SF", address: "316 11th St, San Francisco, CA 94103", position: [-122.4137, 37.7717], websites: ["https://www.audiosf.com/contact/"], emails: ["info@audiosf.com"], phones: [], categories: ["Nightclub", "DJ", "Electronic", "House", "Techno"] },
  { name: "The Great Northern", address: "119 Utah St, San Francisco, CA 94103", position: [-122.4066, 37.7669], websites: ["https://www.thegreatnorthernsf.com/contact-us"], emails: [], phones: [], categories: ["Nightclub", "DJ", "Electronic"] },
  { name: "Halcyon", address: "314 11th St, San Francisco, CA 94103", position: [-122.4137, 37.7718], websites: ["https://halcyon-sf.com/main/contact/"], emails: [], phones: [], categories: ["Nightclub", "DJ", "Electronic", "House", "Techno"] },
  { name: "DNA Lounge", address: "375 11th St, San Francisco, CA 94103", position: [-122.4129, 37.7710], websites: ["https://www.dnalounge.com/contact/"], emails: [], phones: ["415-626-1409"], categories: ["Live Music Venue", "Nightclub", "Punk", "Rock", "Metal", "DJ", "Electronic"] },
  { name: "Bimbo's 365 Club", address: "1025 Columbus Ave, San Francisco, CA 94133", position: [-122.4130, 37.8037], websites: ["https://bimbos365club.com/contact/"], emails: ["info@bimbos365club.com"], phones: ["415-474-0365"], categories: ["Live Music Venue", "Rock"] },
  { name: "Great American Music Hall", address: "859 O'Farrell St, San Francisco, CA 94109", position: [-122.4187, 37.7850], websites: ["https://gamh.com/contact/"], emails: ["info@gamh.com"], phones: ["415-885-0750"], categories: ["Live Music Venue", "Rock", "Punk", "Metal"] },
  { name: "Savoy Tivoli", address: "1434 Grant Ave, San Francisco, CA 94133", position: [-122.4071, 37.8000], websites: ["https://www.savoytivoli.com/"], emails: ["thesavoytivoli@gmail.com"], phones: ["415-970-6901"], categories: ["Live Music Venue", "Bar", "Rock", "DJ", "Electronic"] },
  { name: "August Hall", address: "420 Mason St, San Francisco, CA 94102", position: [-122.4091, 37.7877], websites: ["https://www.augusthallsf.com/contact/"], emails: ["booking@augusthallsf.com"], phones: ["415-872-5745"], categories: ["Live Music Venue", "Rock", "Punk", "Metal", "Hip-Hop", "Electronic"] },
  { name: "Boom Boom Room", address: "1601 Fillmore St, San Francisco, CA 94115", position: [-122.4327, 37.7847], websites: ["https://boomboomroomsf.com/"], emails: [], phones: ["415-673-8000"], categories: ["Live Music Venue", "Rock", "Funk", "Blues"] },
  { name: "Make-Out Room", address: "3225 22nd St, San Francisco, CA 94110", position: [-122.4197, 37.7553], websites: ["https://www.makeoutroom.com/"], emails: [], phones: ["415-647-2888"], categories: ["Live Music Venue", "Rock", "Punk", "DJ", "Electronic", "Jazz"] }
];

const verifiedPortlandRooms = [
  { name: "Hawthorne Theatre", address: "1507 SE 39th Ave, Portland, OR 97214", position: [-122.6223, 45.5119], websites: ["https://hawthornetheatre.com/booking/"], emails: [], phones: [], categories: ["Live Music Venue", "Punk", "Rock", "Metal", "Hip-Hop"] },
  { name: "Kelly's Olympian", address: "426 SW Washington St, Portland, OR 97204", position: [-122.6748, 45.5202], websites: ["https://kellysolympian.com/"], emails: ["bookings@kellysolympian.com"], phones: ["503-228-3669"], categories: ["Live Music Venue", "Punk", "Rock", "Metal"] },
  { name: "Turn! Turn! Turn!", address: "8 NE Killingsworth St, Portland, OR 97211", position: [-122.6666, 45.5628], websites: ["https://turnturnturnpdx.com/booking/"], emails: ["turnturnturnpdx.booking@gmail.com"], phones: [], categories: ["DIY Music Venue", "Punk", "Rock"] },
  { name: "The Goodfoot", address: "2845 SE Stark St, Portland, OR 97214", position: [-122.6358, 45.5191], websites: ["https://thegoodfoot.com/contact/"], emails: ["neil@thegoodfoot.com"], phones: ["503-239-9292"], categories: ["Live Music Venue", "Rock", "DJ", "Electronic"] },
  { name: "The Get Down", address: "680 SE 6th Ave, Portland, OR 97214", position: [-122.6598, 45.5179], websites: ["https://thegetdownpdx.com/contact"], emails: ["booking@thegetdownpdx.com"], phones: [], categories: ["Live Music Venue", "Rock", "DJ", "Electronic", "Hip-Hop"] },
  { name: "Revival Patio", address: "6716 SE 16th Ave, Portland, OR 97202", position: [-122.6489, 45.4744], websites: ["https://bibleclubpdx.com/revival-patio"], emails: ["musicbooking@pdxrevival.com"], phones: [], categories: ["Live Music Venue", "Rock", "DJ", "Electronic"] },
  { name: "Polaris Hall", address: "635 N Killingsworth Ct, Portland, OR 97217", position: [-122.6745, 45.5625], websites: ["https://polarishall.com/contact"], emails: [], phones: [], categories: ["Independent Music Venue", "Punk", "Rock"] },
  { name: "Haymaker", address: "1233 N Killingsworth St, Portland, OR 97217", position: [-122.6839, 45.5625], websites: ["https://www.haymakerportland.com/"], emails: ["haymakermusicbooking@gmail.com"], phones: ["971-871-5429"], categories: ["Live Music Venue", "Punk", "Rock"] }
];

const verifiedOlympiaRooms = [
  { name: "The Crypt", address: "421 4th Ave E, Olympia, WA 98501", position: [-122.8970477, 47.0450635], websites: ["https://www.thecryptbar.com/contact"], emails: ["booking@thecryptbar.com"], phones: [], categories: ["Independent Music Venue", "Punk", "Rock", "Metal", "21+"] },
  { name: "Rhythms Coffee", address: "210 4th Ave W, Olympia, WA 98501", position: [-122.9034761, 47.0448992], websites: ["https://rhythms-coffee.com/"], emails: [], phones: [], categories: ["All Ages Venue", "Live Music", "Rock", "Folk"] }
];

const verifiedSeattleRooms = [
  { name: "The Vera Project", address: "161 Republican St, Seattle, WA 98109", position: [-122.35391, 47.62313], websites: ["https://theveraproject.org/booking-info/"], emails: ["booking@theveraproject.org"], phones: ["206-956-8372"], categories: ["Nonprofit All Ages Venue", "DIY", "Punk", "Hardcore", "Rock", "Electronic"] },
  { name: "Blue Moon Tavern", address: "712 NE 45th St, Seattle, WA 98105", position: [-122.32002, 47.66149], websites: ["https://www.thebluemoonseattle.com/specs-booking"], emails: ["bluemoonseattle@gmail.com"], phones: ["206-675-9116"], categories: ["Independent Live Music Venue", "Bar", "Punk", "Rock", "Metal"] },
  { name: "The Mountain Room", address: "3100 Airport Way S, Seattle, WA 98134", position: [-122.32044, 47.57655], websites: ["https://www.themountainroomseattle.com/booking"], emails: [], phones: [], categories: ["Independent Live Music Venue", "Bar", "Punk", "Rock", "Metal", "Emerging Artists"] },
  { name: "Substation", address: "645 NW 45th St, Seattle, WA 98107", position: [-122.36564, 47.66125], websites: ["https://substationseattle.com/"], emails: ["booking@substationseattle.com"], phones: ["206-782-1885"], categories: ["DIY Live Music Venue", "Punk", "Hardcore", "Rock", "Metal", "Electronic"] },
  { name: "Tractor Tavern", address: "5213 Ballard Ave NW, Seattle, WA 98107", position: [-122.3828, 47.66571], websites: ["https://tractortavern.com/booking/"], emails: ["booking@tractortavern.com"], phones: ["206-789-3599"], categories: ["Independent Live Music Venue", "Rock", "Punk", "Country", "Hip-Hop"] }
];

const verifiedTacomaRooms = [
  { name: "Real Art Tacoma", address: "5412 S Tacoma Way, Tacoma, WA 98409", position: [-122.4829, 47.2067], websites: ["https://www.realarttacoma.com/how-to-book"], emails: ["booking@realarttacoma.com"], phones: [], categories: ["Nonprofit All Ages Venue", "DIY", "Punk", "Hardcore", "Rock", "Metal"] },
  { name: "Airport Tavern", address: "5406 S Tacoma Way, Tacoma, WA 98409", position: [-122.4840, 47.2078], websites: ["https://www.airporttavern.com/"], emails: ["info@airporttavern.com"], phones: ["253-212-0709"], categories: ["Independent Live Music Venue", "Bar", "Punk", "Rock", "Metal"] },
  { name: "Jazzbones", address: "2803 6th Ave, Tacoma, WA 98406", position: [-122.4746, 47.2556], websites: ["https://jazzbones.com/"], emails: ["booking@jazzbones.com"], phones: [], categories: ["Live Music Venue", "Rock", "Punk", "Metal", "Hip-Hop"] },
  { name: "Spanish Ballroom", address: "565 Broadway, Tacoma, WA 98402", position: [-122.4401, 47.2583], websites: ["https://www.mcmenamins.com/spanish-ballroom"], emails: ["tacbox@mcmenamins.com"], phones: ["253-300-8744"], categories: ["Live Music Venue", "Rock", "Punk", "Metal"] }
];

const verifiedLongviewRooms = [
  { name: "The Roxy Theater", address: "1101 Commerce Ave, Longview, WA 98632", position: [-122.9358010, 46.1338320], websites: ["https://www.theroxylongview.com/contact"], emails: [], phones: ["360-703-3678"], categories: ["Independent Theater", "Live Music Venue", "Rock"] }
];

const verifiedKelsoRooms = [
  { name: "The Basement on Allen", address: "802 Allen St, Kelso, WA 98626", position: [-122.9038322, 46.1435688], websites: ["https://www.thebasementonallen.com/contact-us/"], emails: ["thebasementonallen@gmail.com"], phones: ["360-703-8202"], categories: ["Independent Event Space", "DIY Show Venue", "Live Music", "Rock"] }
];

const verifiedSalemRooms = [
  { name: "Victory Club", address: "155 Liberty St NE, Salem, OR 97301", position: [-123.0389917, 44.9407303], websites: ["https://vagabondbrewing.wixsite.com/mysite-2"], emails: ["info@victoryclubsalem.com"], phones: ["971-304-0004"], categories: ["Live Music Venue", "Bar", "Rock"] },
  { name: "The BAD Space at Santiam Brewing", address: "2572 19th St SE, Salem, OR 97302", position: [-123.0177, 44.9177], websites: ["https://www.santiambrewing.com/the-bad-space.html"], emails: ["ian@santiambrewing.com"], phones: ["503-507-5257"], categories: ["All Ages Venue", "Live Music Venue", "Rock", "Punk", "Metal"] }
];

const verifiedAlbanyOregonRooms = [
  { name: "The 520 Event Center", address: "520 Pacific Blvd SW, Albany, OR 97321", position: [-123.1080254, 44.6248871], websites: ["https://pnwdynamic.com/"], emails: [], phones: [], categories: ["All Ages Venue", "Live Music Venue", "Metal", "Hardcore", "Screamo", "Rock"] }
];

const verifiedCorvallisRooms = [
  { name: "Common Fields", address: "545 SW 3rd St, Corvallis, OR 97333", position: [-123.2629558, 44.5596305], websites: ["https://www.commonfieldscorvallis.com/live-music.html"], emails: [], phones: ["541-690-2940"], categories: ["Independent Outdoor Venue", "Original Live Music", "Rock", "Folk"] }
];

const verifiedCottageGroveRooms = [
  { name: "Axe & Fiddle", address: "657 E Main St, Cottage Grove, OR 97424", position: [-123.0611462, 43.7970789], websites: ["https://axeandfiddle.com/contact/"], emails: [], phones: ["541-942-5942"], categories: ["Independent Pub", "Live Music Venue", "Rock", "DJ"] }
];

const verifiedRoseburgRooms = [
  { name: "The Rosebud Theatre", address: "663 SE Jackson St, Roseburg, OR 97470", position: [-123.3445504, 43.2079745], websites: ["https://www.therosebudtheatre.com/faqs"], emails: ["booking@therosebudtheatre.com"], phones: [], categories: ["Independent Music Venue", "All Ages", "Rock", "Punk"] }
];

const verifiedSouthernOregonRooms = [
  { name: "Rockafairy", address: "1600 N Riverside Ave, Medford, OR 97501", position: [-122.8772680, 42.3442689], websites: ["https://www.rockafairy.org/"], emails: ["contactus@rockafairy.org"], phones: [], categories: ["All Ages Venue", "DIY", "Punk", "Rock", "Metal", "Hardcore"] },
  { name: "Grape Street Bar & Grill", address: "31 S Grape St, Medford, OR 97501", position: [-122.8747382, 42.3248195], websites: ["https://www.grapestreetmedford.com/"], emails: ["grapestreetbar@gmail.com"], phones: [], categories: ["Live Music Venue", "Bar", "Rock", "DJ", "Electronic"] },
  { name: "Medford Brewing Company", address: "1922 United Way, Medford, OR 97504", position: [-122.8309, 42.3077], websites: ["https://medfordbrew.com/contact-us/musician-booking/"], emails: [], phones: [], categories: ["Live Music Venue", "Brewery", "Rock"] },
  { name: "Dangerous Lee's Local 31", address: "31 Water St, Ashland, OR 97520", position: [-122.7154993, 42.1985182], websites: ["https://local31pub.ai/booking/"], emails: [], phones: ["541-708-6813"], categories: ["Live Music Venue", "Bar", "Rock", "Punk"] }
];

const verifiedReddingRooms = [
  { name: "The Dip", address: "1730 California St, Redding, CA 96001", position: [-122.3916333, 40.5817582], websites: ["https://www.thedipredding.com/venue"], emails: ["aaron@thedipredding.com"], phones: ["530-605-0827"], categories: ["Independent Music Venue", "Punk", "Rock", "Metal", "21+"] }
];

const verifiedAndersonRooms = [
  { name: "Firehouse Lounge", address: "2905 E Center St, Anderson, CA 96007", position: [-122.2988578, 40.4496041], websites: ["https://thefirehouselounge.com/"], emails: [], phones: ["530-365-7844"], categories: ["Independent Bar", "Live Music Venue", "Rock", "Dance Floor"] }
];

const verifiedWeedRooms = [
  { name: "Mount Shasta Brewing Company", address: "360 College Ave, Weed, CA 96094", position: [-122.3869185, 41.4161669], websites: ["https://mountshastabrewingcompany.com/"], emails: ["cheers@mountshastabrewingcompany.com"], phones: ["530-938-2394"], categories: ["All Ages Venue", "Brewery", "Live Music Venue", "Rock"] }
];

const verifiedDunsmuirRooms = [
  { name: "Dunsmuir Brewery Works", address: "5701 Dunsmuir Ave, Dunsmuir, CA 96025", position: [-122.2718891, 41.2119583], websites: ["https://www.dunsmuirbreweryworks.com/"], emails: ["info@dunsmuirbreweryworks.com"], phones: ["530-235-1900"], categories: ["Independent Brewpub", "Live Music Venue", "Open Mic", "All Ages"] },
  { name: "Jubilee Railroad Dining Car", address: "100 Railroad Park Rd, Dunsmuir, CA 96025", position: [-122.2931185, 41.1850309], websites: ["https://www.jubileerailroad.com/events-calendar"], emails: [], phones: ["530-235-4440"], categories: ["Independent Restaurant", "Live Music Venue", "Rock", "Folk", "Jazz"] }
];

const verifiedRedBluffRooms = [
  { name: "Enjoy Local", address: "615 Main St, Red Bluff, CA 96080", position: [-122.2347188, 40.1767524], websites: ["https://www.enjoylocalredbluff.com/events"], emails: [], phones: ["530-727-9016"], categories: ["Live Music Venue", "Bar", "Rock"] }
];

const verifiedChicoRooms = [
  { name: "Lost on Main", address: "319 Main St Ste F, Chico, CA 95928", position: [-121.8392528, 39.7295082], websites: ["https://www.ilovelost.com/"], emails: [], phones: ["530-892-2445"], categories: ["Live Music Venue", "Rock", "DJ", "Electronic"] },
  { name: "The Breakbeat", address: "112 W 2nd St, Chico, CA 95928", position: [-121.8406519, 39.7302849], websites: ["https://www.thebreakbeatchico.com/"], emails: ["contact@thebreakbeatchico.com"], phones: [], categories: ["Live Music Venue", "Rock", "DJ", "Electronic"] },
  { name: "Argus Bar & Patio", address: "212 W 2nd St, Chico, CA 95928", position: [-121.8415732, 39.7296666], websites: ["https://www.argusvenue.com/about"], emails: ["argusbarandpatio@gmail.com"], phones: ["530-520-8233"], categories: ["Live Music Venue", "Bar", "Rock", "Punk"] },
  { name: "The Tackle Box", address: "379 E Park Ave, Chico, CA 95928", position: [-121.8379, 39.7141], websites: ["https://www.tackleboxchico.com/bands/"], emails: ["tackleboxevents@gmail.com"], phones: [], categories: ["Live Music Venue", "Bar", "Rock"] }
];

const verifiedSacramentoRooms = [
  { name: "Cafe Colonial", address: "3520 Stockton Blvd, Sacramento, CA 95820", position: [-121.4516060, 38.5425680], websites: ["https://www.colonialpresents.com/booking-and-private-events"], emails: ["booking@colonialpresents.com"], phones: [], categories: ["All Ages Venue", "DIY", "Punk", "Rock", "Metal", "Hardcore", "Hip-Hop"] },
  { name: "Harlow's", address: "2708 J St, Sacramento, CA 95816", position: [-121.4701361, 38.5738508], websites: ["https://www.harlows.com/faq/"], emails: ["booking@harlows.com"], phones: ["916-441-4693"], categories: ["Independent Music Venue", "Rock", "Punk", "Metal", "Hip-Hop"] }
];

function verifiedVenueKey(place) {
  return createHash("sha256").update(`${place.name.toLowerCase()}|${place.address.toLowerCase()}`).digest("hex").slice(0, 20);
}

function curatedVenueLeads(point, genre = "", variation = 0) {
  const [longitude, latitude] = point.position || [];
  if (!Number.isFinite(longitude) || !Number.isFinite(latitude)) return [];
  const pointLabel = String(point.label || "").toLowerCase();
  let rooms = [], locality = "";
  if (pointLabel.includes("san francisco") || (latitude >= 37.68 && latitude <= 37.86 && longitude >= -122.55 && longitude <= -122.32)) {
    rooms = verifiedSanFranciscoRooms;
    locality = "San Francisco";
  } else if (pointLabel.includes("seattle") || (latitude >= 47.50 && latitude <= 47.73 && longitude >= -122.46 && longitude <= -122.22)) {
    rooms = verifiedSeattleRooms;
    locality = "Seattle";
  } else if (latitude >= 45.40 && latitude <= 45.65 && longitude >= -122.85 && longitude <= -122.45) {
    rooms = verifiedPortlandRooms;
    locality = "Portland";
  } else if (pointLabel.includes("tacoma") || (latitude >= 47.15 && latitude <= 47.32 && longitude >= -122.58 && longitude <= -122.34)) {
    rooms = verifiedTacomaRooms;
    locality = "Tacoma";
  } else if (latitude >= 46.95 && latitude <= 47.15 && longitude >= -123.05 && longitude <= -122.75) {
    rooms = verifiedOlympiaRooms;
    locality = "Olympia";
  } else if (pointLabel.includes("kelso")) {
    rooms = verifiedKelsoRooms;
    locality = "Kelso";
  } else if (latitude >= 46.02 && latitude <= 46.24 && longitude >= -123.10 && longitude <= -122.75) {
    rooms = verifiedLongviewRooms;
    locality = "Longview";
  } else if (latitude >= 44.85 && latitude <= 45.02 && longitude >= -123.18 && longitude <= -122.90) {
    rooms = verifiedSalemRooms;
    locality = "Salem";
  } else if (pointLabel.includes("corvallis")) {
    rooms = verifiedCorvallisRooms;
    locality = "Corvallis";
  } else if (latitude >= 44.52 && latitude <= 44.72 && longitude >= -123.25 && longitude <= -122.95) {
    rooms = verifiedAlbanyOregonRooms;
    locality = "Albany";
  } else if (pointLabel.includes("cottage grove")) {
    rooms = verifiedCottageGroveRooms;
    locality = "Cottage Grove";
  } else if (latitude >= 43.10 && latitude <= 43.32 && longitude >= -123.48 && longitude <= -123.18) {
    rooms = verifiedRoseburgRooms;
    locality = "Roseburg";
  } else if (latitude >= 42.12 && latitude <= 42.42 && longitude >= -123.05 && longitude <= -122.60) {
    rooms = verifiedSouthernOregonRooms;
    locality = pointLabel.includes("ashland") ? "Ashland" : "Medford";
  } else if (latitude >= 41.30 && latitude <= 41.52 && longitude >= -122.52 && longitude <= -122.22) {
    rooms = verifiedWeedRooms;
    locality = "Weed";
  } else if (latitude >= 41.10 && latitude <= 41.30 && longitude >= -122.42 && longitude <= -122.15) {
    rooms = verifiedDunsmuirRooms;
    locality = "Dunsmuir";
  } else if (pointLabel.includes("anderson")) {
    rooms = verifiedAndersonRooms;
    locality = "Anderson";
  } else if (latitude >= 40.45 && latitude <= 40.75 && longitude >= -122.55 && longitude <= -122.20) {
    rooms = verifiedReddingRooms;
    locality = "Redding";
  } else if (latitude >= 40.08 && latitude <= 40.28 && longitude >= -122.38 && longitude <= -122.08) {
    rooms = verifiedRedBluffRooms;
    locality = "Red Bluff";
  } else if (latitude >= 39.62 && latitude <= 39.86 && longitude >= -122.02 && longitude <= -121.68) {
    rooms = verifiedChicoRooms;
    locality = "Chico";
  } else if (latitude >= 38.42 && latitude <= 38.72 && longitude >= -121.65 && longitude <= -121.30) {
    rooms = verifiedSacramentoRooms;
    locality = "Sacramento";
  } else return [];
  const wanted = genre.toLowerCase();
  const genreTerms = wanted.includes("punk") ? ["punk", "diy"] : wanted.includes("metal") ? ["metal"] : wanted.includes("rock") ? ["rock"] : wanted.includes("dj") || wanted.includes("electronic") ? ["dj", "electronic"] : wanted.includes("hip-hop") ? ["hip-hop"] : [];
  const genreMatches = genreTerms.length ? rooms.filter(place => genreTerms.some(term => place.categories.some(category => category.toLowerCase().includes(term)))) : rooms;
  // In a small market, a legitimate current live room is a better lead than an
  // empty town. Prefer exact genre evidence, then retain the verified room with
  // the existing "confirm the calendar before pitching" warning.
  const matches = genreTerms.length && genreMatches.length ? genreMatches : rooms;
  const offset = matches.length ? variation % matches.length : 0;
  return [...matches.slice(offset), ...matches.slice(0, offset)].map(place => ({
    ...place,
    venueKey: verifiedVenueKey(place),
    locality,
    distanceMiles: null,
    contactVerificationRequired: true,
    verifiedRoom: true,
    sourceName: "DanzStak curated public venue directory",
    sourceUrl: place.websites?.[0] || "",
    sources: [{ name: "DanzStak curated public venue directory", url: place.websites?.[0] || "" }],
    discoveredAt: new Date(now() * 1000).toISOString(),
    activityEvidence: "A public venue or booking page is available; confirm the current calendar before pitching."
  }));
}

async function tourCandidates(point, genre = "", excludedVenueKeys = new Set(), variation = 0, searchBounds = null, venueType = "any") {
  const statsRefresh = refreshClubStatsIfDue().catch(() => {});
  const search = async query => {
    const locationConstraint = searchBounds
      ? { Filter: { BoundingBox: [searchBounds.west, searchBounds.south, searchBounds.east, searchBounds.north] } }
      : { BiasPosition: point.position };
    const result = await geoPlaces.send(new SearchTextCommand({ QueryText: query, ...locationConstraint, MaxResults: 50, AdditionalFeatures: ["Contact"] }));
    return (result.ResultItems || []).map(publicPlace);
  };
  const selectedGenre = String(genre || "").trim();
  const discoveryGenre = selectedGenre
    .replace(/DIY/gi, "")
    .replace(/\s*\/\s*/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const venueQueries = [...new Set([
    discoveryGenre ? `${discoveryGenre} live music venue` : "live music venue",
    discoveryGenre ? `${discoveryGenre} music club` : "independent music club",
    discoveryGenre ? `${discoveryGenre} bar live music` : "bar live music",
    discoveryGenre ? `${discoveryGenre} concert club` : "concert club",
    "independent live music venue",
    "live music bar",
    selectedGenre.includes("DJ") || selectedGenre.includes("Electronic")
      ? "nightclub DJ electronic music"
      : selectedGenre.includes("Orchestra") || selectedGenre.includes("Classical")
        ? "classical concert hall orchestra venue"
        : "rock punk metal music venue"
  ])];
  const localizedVenueQueries = venueDiscoveryQueries(point, selectedGenre);
  const discoveryQueries = [
    "budget hotel motel hostel",
    "truck stop rest area campground",
    ...new Set([...venueQueries, ...localizedVenueQueries])
  ];
  const promoterSearch = webPromoterResearch(point, genre).catch(() => ({ skipped: true, promoters: [] }));
  const [searchResults, reviewedDirectory, recordDiscovery, osmVenueDiscovery] = await Promise.all([
    mapLimit(discoveryQueries, 3, async query => {
      try {
        return { status: "fulfilled", value: await search(query) };
      } catch (reason) {
        return { status: "rejected", reason };
      }
    }),
    approvedMemberVenueLeads(point, searchBounds),
    recordStoreCandidates(point).catch(() => ({ stores: [], providers: [{ name: "Record-store discovery", ok: false, count: 0, error: "Provider temporarily unavailable" }] })),
    multiSourceDiscovery(point, "venue", { genre, radiusMiles: searchBounds ? 75 : 60 }).catch(() => ({ places: [], providers: [{ name: "Venue discovery", ok: false, count: 0, error: "Provider temporarily unavailable" }] }))
  ]);
  const [hotelSearch, vanRestSearch, ...venueSearches] = searchResults;
  const curatedPool = curatedVenueLeads(point, genre, variation);
  // Live discovery can be throttled when one tour fans out across several
  // road markets. A reviewed public lead is still useful in that case, so do
  // not erase Redding, Eugene, Olympia, or another real stop merely because
  // every Places query for that one market failed temporarily.
  if (venueSearches.every(result => result.status === "rejected") && !curatedPool.length && !osmVenueDiscovery.places.length) throw venueSearches[0].reason;
  const hotelResults = hotelSearch.status === "fulfilled" ? hotelSearch.value : [];
  const vanRestResults = vanRestSearch.status === "fulfilled" ? vanRestSearch.value : [];
  const venueBatches = [...venueSearches.filter(result => result.status === "fulfilled").map(result => result.value), osmVenueDiscovery.places];
  const nearby = (place, maximumMiles) => {
    const distance = Number.isFinite(place.distanceMiles)
      ? place.distanceMiles
      : approximateMilesBetween(point.position, place.position);
    return distance <= maximumMiles;
  };
  const annotate = place => {
    const assessment = venueDiscoveryAssessment(place, genre, venueType);
    const distanceMiles = Number.isFinite(place.distanceMiles) ? place.distanceMiles : Math.round(approximateMilesBetween(point.position, place.position) * 10) / 10;
    return { ...place, distanceMiles, bookingSuitability: assessment.suitability, suitabilityReasons: assessment.reasons, genreMatch: assessment.genreMatch, venueTypeMatch: assessment.typeMatch };
  };
  const curated = curatedPool.filter(place => isSupportedBookingLead(place, genre) && !excludedVenueKeys.has(place.venueKey)).map(annotate);
  const reviewed = reviewedDirectory.filter(place => nearby(place, 60) && isSupportedBookingLead(place, genre) && !excludedVenueKeys.has(place.venueKey)).map(annotate);
  const discovered = venueBatches.flat()
    .filter(place => nearby(place, 60) && isSupportedBookingLead(place, genre) && !excludedVenueKeys.has(place.venueKey))
    .map(annotate)
    .sort((left, right) => venueSuitability(right, genre) - venueSuitability(left, genre));
  const initialFallback = excludedVenueKeys.size || curated.length || discovered.length
    ? []
    : curatedPool.filter(place => isSupportedBookingLead(place, genre));
  // Live map discovery is the product. Curated records only fill genuine gaps and
  // must never crowd newly discovered rooms out of the first results.
  const venuePool = deduplicateVenues([...reviewed, ...discovered, ...curated, ...initialFallback])
    .sort((left, right) => venueSuitability(right, genre) - venueSuitability(left, genre)
      || (left.distanceMiles ?? 999) - (right.distanceMiles ?? 999));
  const offset = venuePool.length ? variation % venuePool.length : 0;
  const venues = withClubRecords(await withVenueFreshness([...venuePool.slice(offset), ...venuePool.slice(0, offset)].slice(0, 60)), await clubRecords());
  // Trusted contacts first (people the DanzStak team knows), then promoters found on the web.
  const trusted = trustedPromotersNear(await reviewedVenueDirectoryRecords().catch(() => []), point, genre, searchBounds ? 75 : 60);
  const mapPromoters = deduplicateVenues(venueBatches.flat().filter(place => nearby(place, 60) && isPromoterName(place.name) && place.businessStatus !== "CLOSED_PERMANENTLY")).map(mapPromoterLead).slice(0, 6);
  const webPromoters = [...mapPromoters, ...((await promoterSearch).promoters || [])].filter((lead, index, all) => !trusted.some(known => known.name.toLowerCase() === String(lead.name || "").toLowerCase()) && all.findIndex(other => String(other.name || "").toLowerCase() === String(lead.name || "").toLowerCase()) === index);
  const promoters = [...trusted.map(lead => ({ ...lead, club: { venueKey: lead.venueKey, tier: "found", trusted: true, label: "Known to DanzStak" } })), ...withClubRecords(webPromoters, await clubRecords())];
  const rooms = budgetRooms(hotelResults.filter(place => nearby(place, 35))); // hostels, motels and budget inns only, cheapest kind first
  // Every club, record shop and place to sleep found is saved, not only the ones shown (owner 2026-12-01, 2026-12-09).
  await Promise.all([saveFoundClubs([...venuePool, ...webPromoters]), saveFoundPlaces(recordDiscovery.stores || [], "record_shop"), statsRefresh]); // rooms are suggested for the night, kept nowhere (owner 2026-12-12)
  const hotels = rooms.slice(0, 2);
  const vanStops = vanRestResults.filter(place => nearby(place, 25)).sort((left, right) => (left.distanceMiles ?? 999) - (right.distanceMiles ?? 999)).slice(0, 2);
  return { stop: point.label, position: point.position, venues, promoters, hotels, vanStops, recordStores: recordDiscovery.stores || [], researchLeads: osmVenueDiscovery.researchLeads || [], providerStatus: [...(osmVenueDiscovery.providers || []), ...(recordDiscovery.providers || [])] };
}

function parseVenueDiscoveryRequest(data) {
  const raw = String(data?.query || "").trim().slice(0, 240);
  let location = String(data?.location || "").trim().slice(0, 160), genre = String(data?.genre || "").trim().slice(0, 80);
  if (!location && raw) {
    const match = raw.match(/\b(?:in|near|around)\s+(.+?)(?:\s+to\s+play)?$/i);
    location = String(match?.[1] || raw).replace(/[?.!]+$/, "").trim();
  }
  if (!genre && raw) {
    const match = raw.match(/\b(techno|house|electronic|edm|punk|hardcore|metal|rock|jazz|hip[- ]?hop|rap|classical|orchestra|folk|country|blues)\b/i);
    genre = match?.[1] || "";
  }
  return { raw, location, genre };
}

async function searchVenues(event) {
  const headers = corsHeaders(event.headers?.origin), reply = (statusCode, data) => ({ statusCode, headers, body: JSON.stringify(data) });
  if (!allowedOrigins.has(event.headers?.origin)) return reply(403, { error: "Forbidden origin" });
  if (!(await getAuthenticatedUser(event))) return reply(401, { error: "Authentication required." });
  const data = parseJsonBody(event), parsed = parseVenueDiscoveryRequest(data);
  if (parsed.location.length < 2) return reply(400, { error: "Enter a city or region to search." });
  const page = Math.max(0, Math.min(20, Math.trunc(Number(data?.page) || 0)));
  const requestedRadiusMiles = Math.max(5, Math.min(150, Number(data?.radiusMiles) || 25));
  try {
    const point = await geocodeTourPlace(parsed.location, { requireDisambiguation: true });
    let radiusMiles = requestedRadiusMiles;
    let discovery = await multiSourceDiscovery(point, "venue", { genre: parsed.genre, radiusMiles });
    let discovered = discovery.places.filter(place => approximateMilesBetween(point.position, place.position) <= radiusMiles).filter(place => isSupportedBookingLead(place, parsed.genre));
    // A handful of results is not useful tour research in a sparse market.
    // Expand once before presenting the locality as covered so nearby rooms in
    // distinct towns remain available with their real distance and address.
    const expandedFromMiles = discovered.length < 10 && radiusMiles < 75 ? radiusMiles : null;
    if (expandedFromMiles) {
      radiusMiles = Math.min(75, Math.max(40, radiusMiles * 2));
      discovery = await multiSourceDiscovery(point, "venue", { genre: parsed.genre, radiusMiles });
      discovered = discovery.places.filter(place => approximateMilesBetween(point.position, place.position) <= radiusMiles).filter(place => isSupportedBookingLead(place, parsed.genre));
    }
    const ranked = discovered.map(place => {
      const assessment = venueDiscoveryAssessment(place, parsed.genre, String(data?.venueType || "any"));
      return { ...place, distanceMiles: Math.round(approximateMilesBetween(point.position, place.position) * 10) / 10, bookingSuitability: assessment.suitability, suitabilityReasons: assessment.reasons, genreMatch: assessment.genreMatch, venueTypeMatch: assessment.typeMatch };
    }).sort((left, right) => venueSuitability(right, parsed.genre) - venueSuitability(left, parsed.genre) || (left.distanceMiles ?? 999) - (right.distanceMiles ?? 999));
    const offset = page * 20, venues = await withVenueFreshness(ranked.slice(offset, offset + 20));
    // Club database (owner 2026-11-17, city sweeps): every venue a search finds is kept, not only tour-planner finds.
    // Owner 2026-12-01: "save all the clubs to the dbase": every club the search found (not only the page of 20 shown)
    // and every promoter on the map.
    await saveFoundClubs([...ranked, ...discovery.places.filter(place => isPromoterName(place.name)).map(mapPromoterLead)]).catch(() => {});
    const providerFailures = discovery.providers.filter(provider => !provider.ok && !provider.skipped);
    return reply(200, { query: parsed.raw, location: point, genre: parsed.genre, venues, researchLeads: discovery.researchLeads || [], providers: discovery.providers, coverage: providerFailures.length ? "partial" : "provider-complete", coverageNotice: providerFailures.length ? "Some discovery providers were unavailable; these results are incomplete." : ranked.length ? "Results are current public leads, not guaranteed booking availability." : "No relevant public venue leads were found in the searched radius. This does not prove that no venues exist.", page, hasMore: ranked.length > offset + venues.length, canExpand: radiusMiles < 150, radiusMiles, expandedFromMiles });
  } catch (error) {
    if (error.statusCode === 422) return reply(422, { error: "That location could not be found." });
    if (error.statusCode === 409) return reply(409, { error: error.message, locationChoices: error.locationChoices || [] });
    console.error("Venue discovery failed", { name: error.name, provider: error.provider });
    return reply(502, { error: "Venue discovery is temporarily unavailable.", providers: error.providerStatuses || [] });
  }
}

// Booking contacts (email, phone) reach artists only (owner 2026-11-17: "none of these should be public").
// A member without an EPK still sees who books a town, but not how to reach them.
async function memberHasEpk(userId) {
  if (!userId) return false;
  try {
    if ((await db.send(new GetItemCommand({ TableName: toursTable, Key: { userId: { S: userId }, tourId: { S: epkWorkspaceId } }, ProjectionExpression: "userId" }))).Item) return true;
    // Spec 47 Train B: an account whose only EPKs are the newer epk#<id> ones has an EPK too.
    return Boolean((await db.send(new QueryCommand({ TableName: toursTable, KeyConditionExpression: "userId = :user AND begins_with(tourId, :prefix)", ExpressionAttributeValues: { ":user": { S: userId }, ":prefix": { S: "epk#" } }, ProjectionExpression: "userId", Limit: 1 }))).Items?.length);
  }
  catch (error) { console.error("EPK check failed:", error.name); return false; }
}
function stripBookingContacts(value) {
  if (Array.isArray(value)) return value.map(stripBookingContacts);
  if (!value || typeof value !== "object") return value;
  const out = {};
  for (const [key, item] of Object.entries(value)) {
    if ((key === "venues" || key === "promoters") && Array.isArray(item)) out[key] = item.map(place => place && typeof place === "object" ? { ...stripBookingContacts(place), emails: [], phones: [], contactsHidden: Boolean(place.emails?.length || place.phones?.length) } : place);
    else out[key] = stripBookingContacts(item);
  }
  return out;
}
async function withArtistContacts(event, response) {
  if (response?.statusCode !== 200 || typeof response.body !== "string") return response;
  if (await memberHasEpk(await getAuthenticatedUser(event))) return response;
  try { return { ...response, body: JSON.stringify(stripBookingContacts(JSON.parse(response.body))) }; } catch { return response; }
}

// Trusted contacts: only directory editors (DIRECTORY_EDITOR_EMAILS env) add them; each one agreed to hear from artists.
async function trustedContacts(event, method) {
  const headers = corsHeaders(event.headers?.origin), reply = (statusCode, data) => ({ statusCode, headers, body: JSON.stringify(data) });
  if (!allowedOrigins.has(event.headers?.origin)) return reply(403, { error: "Forbidden origin" });
  const userId = await getAuthenticatedUser(event);
  if (!userId) return reply(401, { error: "Authentication required." });
  const email = await accountForSub(userId).catch(() => "");
  if (!isDirectoryEditor(email, globalThis.process?.env?.DIRECTORY_EDITOR_EMAILS)) return reply(403, { error: "Only the DanzStak team can add trusted contacts." });
  if (method === "GET") {
    const items = await scanAll({ TableName: venueDirectoryTable, FilterExpression: "trusted = :yes", ExpressionAttributeValues: { ":yes": { BOOL: true } } }, 5000);
    const people = new Map();
    for (const item of items) {
      const id = item.contactId?.S || item.venueKey.S;
      if (!people.has(id)) people.set(id, { contactId: id, kind: item.kind?.S || "promoter", name: item.name?.S || "", towns: String(item.towns?.S || "").split(" · ").filter(Boolean), venues: String(item.venuesBooked?.S || "").split(" · ").filter(Boolean), categories: item.categories?.S || "", phone: item.phone?.S || "", email: item.email?.S || "", website: item.website?.S || "", notes: item.notes?.S || "", addedAt: item.approvedAt?.S || "" });
    }
    return reply(200, { contacts: [...people.values()].sort((a, b) => a.name.localeCompare(b.name)) });
  }
  const parsed = parseTrustedContact(parseJsonBody(event) || {});
  if (parsed.error) return reply(400, { error: parsed.error });
  const placed = [], missing = [];
  for (const town of parsed.contact.towns) {
    try { const point = await geocodeTourPlace(town); if (point?.position) { placed.push({ label: point.label || town, position: point.position }); continue; } } catch {}
    missing.push(town);
  }
  if (!placed.length) return reply(422, { error: "None of those towns could be placed on the map. Add the state or country, e.g. \"Tacoma, WA\"." });
  const at = new Date().toISOString(), items = trustedContactItems(parsed.contact, placed, sha256(email).slice(0, 16), at);
  await mapLimit(items, 4, item => db.send(new UpdateItemCommand(trustedContactUpdate(venueDirectoryTable, item))));
  reviewedVenueCache.expiresAt = 0;
  return reply(201, { contactId: trustedContactId(parsed.contact), towns: placed.map(item => item.label), unplaced: missing });
}

async function planTourRoute(event) {
  const headers = corsHeaders(event.headers?.origin);
  if (!allowedOrigins.has(event.headers?.origin)) return { statusCode: 403, headers, body: JSON.stringify({ error: "Forbidden origin" }) };
  const userId = await getAuthenticatedUser(event);
  if (!userId) return { statusCode: 401, headers, body: JSON.stringify({ error: "Authentication required." }) };
  const data = parseJsonBody(event);
  if (!data || typeof data !== "object" || Array.isArray(data)) return { statusCode: 400, headers, body: JSON.stringify({ error: "Invalid JSON request." }) };
  const cleanPlace = value => String(value || "").trim();
  const excludedVenueKeys = new Set((Array.isArray(data.excludeVenueKeys) ? data.excludeVenueKeys : []).slice(0, 120).map(value => String(value || "").trim()).filter(value => /^[a-f0-9]{20}$/.test(value)));
  const variation = Math.max(0, Math.min(1000, Math.trunc(Number(data.variation) || 0)));
  const local = data.mode === "local", directional = data.mode === "direction", direction = cleanPlace(data.direction).toLowerCase(), genre = cleanPlace(data.genre).slice(0, 80), venueType = cleanPlace(data.venueType || "any").toLowerCase(), requestedDays = Math.max(1, Math.min(180, Math.trunc(Number(data.days) || 0))), requestedShows = Math.max(1, Math.min(requestedDays, Math.trunc(Number(data.shows) || 1))), requestedDepartOn = cleanPlace(data.departOn), returnBy = cleanPlace(data.returnBy), start = cleanPlace(data.start), suppliedStops = local || directional ? [] : Array.isArray(data.stops) ? data.stops.map(cleanPlace).filter(Boolean) : [], suppliedEnd = local || directional ? start : cleanPlace(data.end), end = suppliedEnd || suppliedStops.at(-1) || "", stops = suppliedEnd ? suppliedStops : suppliedStops.slice(0, -1);
  const rawBounds = data.searchBounds && typeof data.searchBounds === "object" ? data.searchBounds : null;
  const searchBounds = rawBounds ? { north: Number(rawBounds.north), south: Number(rawBounds.south), east: Number(rawBounds.east), west: Number(rawBounds.west) } : null;
  const searchPath = Array.isArray(data.searchPath) ? data.searchPath.slice(0, 40).map(point => Array.isArray(point) ? [Number(point[0]), Number(point[1])] : []) : [];
  if (searchBounds && (!Object.values(searchBounds).every(Number.isFinite) || searchBounds.north <= searchBounds.south || searchBounds.east <= searchBounds.west || (searchPath.length < 2 && (searchBounds.north - searchBounds.south > 8 || searchBounds.east - searchBounds.west > 8)))) return { statusCode: 400, headers, body: JSON.stringify({ error: "Draw a smaller valid map search area." }) };
  if (searchPath.length && (searchPath.length < 2 || searchPath.some(point => point.length !== 2 || !Number.isFinite(point[0]) || !Number.isFinite(point[1]) || Math.abs(point[0]) > 180 || Math.abs(point[1]) > 90))) return { statusCode: 400, headers, body: JSON.stringify({ error: "Draw a valid route on the map." }) };
  if (!new Set(["any", "diy", "bar", "club", "hall"]).has(venueType)) return { statusCode: 400, headers, body: JSON.stringify({ error: "Choose a valid venue type." }) };
  if (directional && (!tourDirections.has(direction) || !requestedDays)) return { statusCode: 400, headers, body: JSON.stringify({ error: "Choose a travel direction and provide 1–180 tour days." }) };
  if ((requestedDepartOn && !/^\d{4}-\d{2}-\d{2}$/.test(requestedDepartOn)) || (returnBy && !/^\d{4}-\d{2}-\d{2}$/.test(returnBy))) return { statusCode: 400, headers, body: JSON.stringify({ error: "Tour dates must use YYYY-MM-DD." }) };
  if (requestedDepartOn && returnBy && requestedDepartOn > returnBy) return { statusCode: 400, headers, body: JSON.stringify({ error: "The home date must be on or after the first show date." }) };
  if (start.length < 2 || start.length > 120 || end.length < 2 || end.length > 120 || stops.length > 8 || stops.some(stop => stop.length > 120)) return { statusCode: 400, headers, body: JSON.stringify({ error: "Provide a home or starting city, a destination for tours, and no more than eight valid stops." }) };
  try {
    if (local) {
      const homePoint = await geocodeTourPlace(start);
      if (searchPath.length >= 2) {
        const sampleCount = Math.min(5, searchPath.length);
        const samplePoints = Array.from({ length: sampleCount }, (_, index) => searchPath[Math.round(index * (searchPath.length - 1) / Math.max(1, sampleCount - 1))]);
        const batches = await Promise.all(samplePoints.map((position, index) => tourCandidates({ label: `Drawn route area ${index + 1}`, position }, genre, excludedVenueKeys, variation + index, null, venueType)));
        const venues = deduplicateVenues(batches.flatMap(batch => batch.venues || []))
          .filter(place => distanceToSearchPathMiles(place.position, searchPath) <= 25)
          .sort((left, right) => venueSuitability(right, genre) - venueSuitability(left, genre))
          .slice(0, 30);
        const hotels = budgetRooms(deduplicateVenues(batches.flatMap(batch => batch.hotels || []))).slice(0, 2);
        const vanStops = deduplicateVenues(batches.flatMap(batch => batch.vanStops || [])).slice(0, 2);
        if (requestedDepartOn) batches.forEach(batch => { batch.proposedDate = requestedDepartOn; });
        return { statusCode: 200, headers, body: JSON.stringify({ route: { start: homePoint, end: homePoint, stops: samplePoints.map((position, index) => ({ label: `Drawn route area ${index + 1}`, position })), distanceMiles: 0, durationHours: 0, minimumDrivingDays: 0, requestedDays, departOn: requestedDepartOn, returnBy, provider: "Amazon Location Service", planningOnly: true, local: true, drawn: true }, candidates: [{ stop: "Clubs along your drawn route", position: samplePoints[0], venues, hotels, vanStops, ...(requestedDepartOn ? { proposedDate: requestedDepartOn } : {}) }] }) };
      }
      const point = searchBounds ? {
        label: `${homePoint.label} map area`,
        position: [(searchBounds.east + searchBounds.west) / 2, (searchBounds.north + searchBounds.south) / 2]
      } : homePoint;
      const candidates = await tourCandidates(point, genre, excludedVenueKeys, variation, searchBounds, venueType);
      if (searchBounds) candidates.venues = candidates.venues.filter(place => Array.isArray(place.position) && place.position.length === 2 && place.position[1] <= searchBounds.north && place.position[1] >= searchBounds.south && place.position[0] <= searchBounds.east && place.position[0] >= searchBounds.west);
      if (searchPath.length >= 2) candidates.venues = candidates.venues.filter(place => distanceToSearchPathMiles(place.position, searchPath) <= 25);
      if (requestedDepartOn) candidates.proposedDate = requestedDepartOn;
      return { statusCode: 200, headers, body: JSON.stringify({ route: { start: homePoint, end: homePoint, stops: [], distanceMiles: 0, durationHours: 0, minimumDrivingDays: 0, requestedDays, departOn: requestedDepartOn, returnBy, provider: "Amazon Location Service", planningOnly: true, local: true }, candidates: [candidates] }) };
    }
    const home = await geocodeTourPlace(start);
    const suggestedMarkets = directional ? await suggestDirectionalMarkets(home, direction, requestedDays, genre) : [];
    // One-way tours (owner 2026-11-16) end at the destination instead of looping home.
    const oneWay = data.oneWay === true && !directional;
    let points = directional ? [home, ...suggestedMarkets, home] : await Promise.all((oneWay ? [start, ...stops, end] : [start, ...stops, end, start]).map(value => geocodeTourPlace(value)));
    let route;
    // A one-way tour with no stops has only two points; route it directly (the loop below shortens generated loops).
    if (points.length === 2) route = await geoRoutes.send(new CalculateRoutesCommand({ Origin: points[0].position, Destination: points[1].position, TravelMode: "Car", LegGeometryFormat: "Simple" }));
    while (points.length >= 3) {
      try {
        route = await geoRoutes.send(new CalculateRoutesCommand({ Origin: points[0].position, Destination: points.at(-1).position, Waypoints: points.slice(1, -1).map(point => ({ Position: point.position })), TravelMode: "Car", LegGeometryFormat: "Simple" }));
      } catch (error) {
        if (!directional) throw error;
        route = undefined;
      }
      if (route?.Routes?.[0]?.Summary || !directional || points.length === 3) break;
      points = [...points.slice(0, -2), points.at(-1)];
    }
    const summary = route?.Routes?.[0]?.Summary;
    if (!summary) return { statusCode: 422, headers, body: JSON.stringify({ error: "A drivable route could not be calculated." }) };
    const markets = points.slice(1, -1), corridor = directional ? null : westCoastTourCorridor(points),
      itineraryMarkets = corridor || null,
      corridorSearchMarkets = corridor ? sampleTourCorridorMarkets(corridor, requestedDays, requestedShows, variation) : null,
      selected = directional
      ? (markets.length <= 6 ? markets : Array.from({ length: 6 }, (_, index) => markets[Math.round(index * (markets.length - 1) / 5)]))
      : corridor
        ? (await mapLimit([...new Set(corridorSearchMarkets)], 4, async market => {
            try {
              return reviewedCorridorPoint(market) || await geocodeTourPlace(market);
            } catch (error) {
              // Keep the itinerary usable even if one road town cannot be
              // geocoded during this request. The client still renders the
              // named market and a later search can retry its venue lookup.
              console.warn("Tour corridor geocode unavailable", { market, name: error.name });
              return null;
            }
          })).filter(Boolean)
        : await discoverRouteMarkets(route, oneWay ? [...points, points.at(-1)] : points, requestedDays, requestedShows),
      candidates = await mapLimit(selected, 4, async point => {
        try {
          return await tourCandidates(point, genre, excludedVenueKeys, variation, null, venueType);
        } catch (error) {
          // A temporary lookup failure in one road town must not throw away the
          // rest of a multi-city tour. Keep the market visible so the band can
          // retry or add a verified lead without rebuilding the whole route.
          console.warn("Tour market discovery unavailable", { market: point.label, name: error.name });
          return { stop: point.label, position: point.position, venues: [], hotels: [], vanStops: [], discoveryUnavailable: true };
        }
      });
    candidates.forEach(candidate => {
      const localities = (candidate.venues || []).map(venue => String(venue.locality || "").trim()).filter(Boolean);
      if (!localities.length) return;
      const counts = localities.reduce((all, locality) => all.set(locality, (all.get(locality) || 0) + 1), new Map());
      const [dominantLocality, dominantCount] = [...counts].sort((left, right) => right[1] - left[1])[0];
      const currentLocality = String(candidate.stop || "").split(",")[0].trim().toLowerCase();
      if (dominantCount < Math.ceil(localities.length * 0.6) || dominantLocality.toLowerCase() === currentLocality) return;
      const lead = candidate.venues.find(venue => venue.locality === dominantLocality);
      candidate.stop = dominantLocality;
      if (Array.isArray(lead?.position) && lead.position.length === 2) candidate.position = lead.position;
    });
    const distanceMiles = Math.round(Number(summary.Distance || 0) / 1609.344), durationHours = Math.round(Number(summary.Duration || 0) / 360) / 10;
    const minimumDrivingDays = Math.max(1, Math.ceil(durationHours / 8));
    if (directional && minimumDrivingDays >= requestedDays) return { statusCode: 422, headers, body: JSON.stringify({ error: `That ${direction} loop needs at least ${minimumDrivingDays} full driving days. Add days or choose a shorter direction-based plan.` }) };
    let departOn = requestedDepartOn;
    if (directional && returnBy && !departOn) {
      const returnDate = new Date(`${returnBy}T12:00:00Z`);
      if (!Number.isFinite(returnDate.getTime()) || returnDate < new Date()) return { statusCode: 400, headers, body: JSON.stringify({ error: "Choose a future home-by date." }) };
      const departureDate = new Date(returnDate); departureDate.setUTCDate(departureDate.getUTCDate() - requestedDays + 1); departOn = departureDate.toISOString().slice(0, 10);
    }
    if (departOn) candidates.forEach((market, index) => { const date = new Date(`${departOn}T12:00:00Z`); date.setUTCDate(date.getUTCDate() + Math.min(Math.max(0, requestedDays - 1), index + (local ? 0 : 1))); market.proposedDate = date.toISOString().slice(0, 10); market.bookingStatus = "proposed"; });
    return { statusCode: 200, headers, body: JSON.stringify({ route: { start: points[0], end: points.at(-1), oneWay, turnaround: oneWay ? points.at(-1) : points.at(-2), stops: points.slice(1, -1), itineraryMarkets: itineraryMarkets || candidates.map(candidate => candidate.stop), distanceMiles, durationHours, minimumDrivingDays, requestedDays, requestedShows, direction: directional ? direction : undefined, departOn, returnBy, bookingStatus: "proposed", roundTrip: !oneWay, provider: "Amazon Location Service", planningOnly: true }, candidates }) };
  } catch (error) {
    if (error.statusCode === 422) return { statusCode: 422, headers, body: JSON.stringify({ error: error.message }) };
    console.error("Tour route planning failed", { name: error.name });
    return { statusCode: 502, headers, body: JSON.stringify({ error: "Route and venue information is temporarily unavailable." }) };
  }
}

function cleanTourMarket(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const stop = String(value.stop || "").trim().slice(0, 160), proposedDate = String(value.proposedDate || "").trim();
  if (!stop || (proposedDate && !/^\d{4}-\d{2}-\d{2}$/.test(proposedDate))) return null;
  const venue = value.venue && typeof value.venue === "object" && !Array.isArray(value.venue) ? {
    name: String(value.venue.name || "").trim().slice(0, 160),
    address: String(value.venue.address || "").trim().slice(0, 300),
    website: /^https:\/\//i.test(String(value.venue.website || "")) ? String(value.venue.website).slice(0, 500) : "",
    email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value.venue.email || "")) ? String(value.venue.email).slice(0, 254).toLowerCase() : "",
    phone: /^\+?[0-9 ()-]{7,24}$/.test(String(value.venue.phone || "")) ? String(value.venue.phone).slice(0, 24) : ""
  } : null;
  return { stop, proposedDate, confirmed: value.confirmed === true, venue };
}

const bookingWorkspaceId = "booking-workspace-v1";
const epkWorkspaceId = "epk-workspace-v1";
const epkPublicPartition = "epk-public";
const epkSharePartition = "epk-private-share";
// Spec 47 (owner 2026-11-24: "need a way to see my previous published epk"): every publish keeps a copy of what venues
// saw, the newest 20. They live in their own partition (epkv#<member>), not the member's: the Tour list (GET /tours) and
// the account export read the member's whole partition and must not pick up 20 copies of the EPK. Train B swaps "main"
// for an EPK id when an artist has several EPKs.
const epkVersionPartition = userId => `epkv#${userId}`;
const epkVersionPrefix = "main#";
const epkVersionsKept = 20;
// Spec 47, Train B (owner 2026-11-24: "users may have a bunch of epk", "a limit of 5 epk per artist"): one account holds
// several EPKs. The original record (epk-workspace-v1) is EPK "main"; every other one is epk#<10 hex> in the member's
// partition. Versions use "<epkId>#<publishedAt>" in epkv#<member>. Nothing is migrated.
const epkRecordPrefix = "epk#";
const epkIdPattern = /^[a-f0-9]{10}$/;
const epkMaxPerArtist = 5;
const epkMaxPerAccount = 50;
const epkVersionIdPattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
const epkOutreachPartition = "epk-outreach-share";
const epkOutreachPrefix = "EPK#OUTREACH#";
// Task 20: verify the artist before an EPK is public or pitched (routes under /epk/verify, gates below).
// Built on first use, so code that only loads part of this file (tests, cold paths) never needs it.
let artistVerificationInstance = null;
const artistVerificationService = () => artistVerificationInstance ||= createArtistVerification({
  db,
  commands: { GetItemCommand, PutItemCommand, QueryCommand, TransactWriteItemsCommand, UpdateItemCommand, DeleteItemCommand },
  tableName: toursTable,
  authenticate: getAuthenticatedUser,
  accountEmail: userId => accountForSub(userId),
  corsHeaders,
  originAllowed: origin => allowedOrigins.has(origin),
  isEditor: email => isDirectoryEditor(email, globalThis.process?.env?.DIRECTORY_EDITOR_EMAILS),
  epkWorkspaceKey: epkWorkspaceId,
  epkPublicPartition
});
// Queue 5a2: photo and video albums on the profile (own partition in the tours table). Built on first use.
let albumsInstance = null;
const albumsService = () => albumsInstance ||= createAlbums({
  db,
  commands: { GetItemCommand, PutItemCommand, QueryCommand, UpdateItemCommand, DeleteItemCommand, TransactWriteItemsCommand },
  tableName: toursTable,
  authenticate: getAuthenticatedUser,
  accountEmail: userId => accountForSub(userId),
  mediaPrefix: userId => mediaOwnerPrefixForUser(userId),
  signedUrl: (key, expires) => signedMediaUrl(key, expires),
  deleteMedia: async keys => (await runCleanup(keys.map(key => () => s3.send(new DeleteObjectCommand({ Bucket: mediaBucket, Key: key }))))) === 0,
  relationship: async (viewerEmail, ownerEmail) => (await db.send(new GetItemCommand({ TableName: friendsTable, Key: { userEmail: { S: viewerEmail }, friendEmail: { S: ownerEmail } }, ConsistentRead: true, ProjectionExpression: "#status", ExpressionAttributeNames: { "#status": "status" } }))).Item?.status?.S || "",
  corsHeaders,
  originAllowed: origin => allowedOrigins.has(origin)
});

// EPK search (owner 2026-11-30: "should say search EPK not people"): published EPKs by act, genre or town. Built on first use.
let epkSearchInstance = null;
const epkSearchService = () => epkSearchInstance ||= createEpkSearch({
  db, QueryCommand, tableName: toursTable, partition: epkPublicPartition, cardPartition: EPK_CARD_PARTITION,
  sign: key => signedMediaUrl(key, 3600), shareLink: id => epkShareLink(id),
  log: (message, details) => console.warn(message, details)
});
// Record covers from the artist's own release links (owner 2026-12-01: "Need to pull those album covers"). Built on first use.
let epkCoversInstance = null;
const epkCoversService = () => epkCoversInstance ||= createEpkCovers({ fetchPage: safeFetchPage(), fetchPicture: safeFetchPicture(), authenticate: getAuthenticatedUser, corsHeaders, log: (message, details) => console.warn(message, details) });
// Mix (owner 2026-12-01): newly published EPKs and newly verified artists for the one-in-five slots. Public data only.
async function mixSlots(event) {
  const headers = { ...corsHeaders(event.headers?.origin), "cache-control": "public, max-age=60" };
  if (!allowedOrigins.has(event.headers?.origin)) return { statusCode: 403, headers, body: JSON.stringify({ error: "Forbidden origin" }) };
  const [{ status, body }, news, videos] = await Promise.all([epkSearchService().recent(), mixNewsletters().catch(error => { console.warn("Mix newsletters unavailable", { errorName: error?.name || "Error" }); return []; }), newsVideos().catch(error => { console.warn("News videos unavailable", { errorName: error?.name || "Error" }); return []; })]);
  return { statusCode: status, headers, body: JSON.stringify(status === 200 ? { ...body, news, videos: videos.slice(0, 120) } : body) };
}
// Music news videos (news-videos.mjs; owner 9 and 11 Dec 2026): the checked channels' own YouTube feeds, read at most every
// 30 minutes by one request. GET /signal/videos is public (no member data); The Signal's Watch and Mix's slots use it.
let newsVideosInstance = null;
const newsVideos = () => (newsVideosInstance ||= createNewsVideos({
  readFeed: createVideoFeedReader(),
  store: {
    async load() {
      const item = (await db.send(new GetItemCommand({ TableName: toursTable, Key: { userId: { S: NEWS_VIDEO_PARTITION }, tourId: { S: "rows" } } }))).Item;
      if (!item) return null;
      let rows = []; try { rows = JSON.parse(item.rows?.S || "[]"); } catch { rows = []; }
      return { fetchedAt: Number(item.fetchedAt?.N || 0), rows };
    },
    async lease(previous, now) {
      try {
        await db.send(new UpdateItemCommand({ TableName: toursTable, Key: { userId: { S: NEWS_VIDEO_PARTITION }, tourId: { S: "rows" } }, UpdateExpression: "SET fetchedAt = :now", ConditionExpression: "attribute_not_exists(fetchedAt) OR fetchedAt = :previous", ExpressionAttributeValues: { ":now": { N: String(now) }, ":previous": { N: String(previous) } } }));
        return true;
      } catch (error) { if (error?.name === "ConditionalCheckFailedException") return false; throw error; }
    },
    async save({ fetchedAt, rows }) {
      await db.send(new PutItemCommand({ TableName: toursTable, Item: { userId: { S: NEWS_VIDEO_PARTITION }, tourId: { S: "rows" }, fetchedAt: { N: String(fetchedAt) }, rows: { S: JSON.stringify(rows) } } }));
    }
  },
  log: (message, name) => console.warn(message, { errorName: name })
}))();
async function signalVideos(event) {
  const headers = { ...corsHeaders(event.headers?.origin), "cache-control": "public, max-age=300" };
  try { return { statusCode: 200, headers, body: JSON.stringify({ videos: (await newsVideos()).slice(0, 120) }) }; }
  catch (error) { console.warn("News videos unavailable", { errorName: error?.name || "Error" }); return { statusCode: 200, headers, body: JSON.stringify({ videos: [] }) }; }
}
// NEWS-MIX (owner 9 Dec 2026): newsletters their writers put in Mix, newest first, the last 30 days, one per act.
async function mixNewsletters() {
  const page = await db.send(new QueryCommand({ TableName: toursTable, KeyConditionExpression: "userId = :p", ExpressionAttributeValues: { ":p": { S: NEWS_MIX_PARTITION } }, ScanIndexForward: false, Limit: 60 }));
  const since = Date.now() - MIX_DAYS * 86400000, acts = new Set(), out = [];
  for (const item of page.Items || []) {
    const artistId = item.ownerId?.S || "", id = item.id?.S || "", createdAt = item.createdAt?.S || "";
    if (!/^[a-f0-9-]{36}$/.test(artistId) || !/^[a-z0-9-]{8,40}$/.test(id) || !(Date.parse(createdAt) >= since) || acts.has(artistId)) continue;
    acts.add(artistId);
    out.push({ artistId, id, act: item.act?.S || "", subject: item.subject?.S || "", preheader: item.preheader?.S || "", picture: /^https:\/\/api\.danzstak\.com\/fans\/img\//.test(item.picture?.S || "") ? item.picture.S : "", createdAt, url: `https://danzstak.com/news.html?a=${artistId}&n=${id}` });
    if (out.length >= 20) break;
  }
  return out;
}
// The Signal by DanzStak (spec 53, Part 4; owner 9 Dec 2026: "the Signal new outlet"): members' news stories as public
// articles at danzstak.com/signal/<id>, a front page and an RSS feed, next to the newsletters made public. Built on first use.
let signalInstance = null;
const signalService = () => signalInstance ||= createSignal({
  db, commands: { GetItemCommand, PutItemCommand, QueryCommand, DeleteItemCommand, UpdateItemCommand, TransactWriteItemsCommand }, tableName: toursTable,
  // Stories translated for readers in another language (Amazon Translate, the same permission as call captions).
  translate: translateText,
  mediaPrefix: async userId => mediaOwnerPrefixForUser(userId),
  authenticate: event => getAuthenticatedSession(event, { touch: false }),
  corsHeaders: event => corsHeaders(event.headers?.origin), allowedOrigins,
  // The member's published EPK: the act, genres and town, and its photo and logo (never a draft).
  epkOf: userId => signalEpkOf(userId),
  paused: async userId => Boolean(await accountRestriction(userId)),
  readMedia: async key => {
    const object = await s3.send(new GetObjectCommand({ Bucket: mediaBucket, Key: key }));
    if (Number(object.ContentLength || 0) > 4 * 1024 * 1024) return null;
    return { type: String(object.ContentType || ""), bytes: await object.Body.transformToByteArray() };
  },
  mediaUrl: key => signedMediaUrl(key),
  nameOf: newsActName,
  avatarOf: async userId => {
    const email = await accountForSub(userId);
    if (!email) return "";
    const profile = (await db.send(new GetItemCommand({ TableName: settingsTable, Key: { userEmail: { S: email } }, ProjectionExpression: "profileAvatarKey" }))).Item;
    return String(profile?.profileAvatarKey?.S || "");
  },
  newsletters: () => mixNewsletters(),
  // The Signal's editors are the owner accounts (spec 58: the owner picks the cover).
  isOwner: userId => ops.isOwner(userId),
  // Around the scene: the curated music outlets first, then the owner's outlets (signal-outlet-feeds.mjs).
  scene: async () => [...await signalScene(), ...await signalOutletRows()],
  log: (message, name) => console.warn(message, { errorName: name })
});
// "Around the scene" (spec 58 v2): outlets' own public feeds from data/signal-feeds.json (copied into the bundle by the
// deploy script), read at most once an hour. An outlet with no feed address is skipped, so the strip stays hidden.
function signalFeedList() {
  for (const candidate of [`${process.env.LAMBDA_TASK_ROOT || "."}/signal-feeds.json`, "data/signal-feeds.json"]) {
    try { return feedOutlets(JSON.parse(readFileSync(candidate, "utf8"))); } catch { /* try the next place */ }
  }
  return [];
}
let signalSceneInstance = null;
const signalScene = () => (signalSceneInstance ||= createScene({
  outlets: (() => { const list = signalFeedList(); return () => list; })(),
  readFeed: createFeedFetcher(),
  store: {
    async load() {
      const item = (await db.send(new GetItemCommand({ TableName: toursTable, Key: { userId: { S: SCENE_PARTITION }, tourId: { S: "rows" } } }))).Item;
      if (!item) return null;
      let rows = []; try { rows = JSON.parse(item.rows?.S || "[]"); } catch { rows = []; }
      return { fetchedAt: Number(item.fetchedAt?.N || 0), rows };
    },
    async lease(previous, now) {
      try {
        await db.send(new UpdateItemCommand({ TableName: toursTable, Key: { userId: { S: SCENE_PARTITION }, tourId: { S: "rows" } }, UpdateExpression: "SET fetchedAt = :now", ConditionExpression: "attribute_not_exists(fetchedAt) OR fetchedAt = :previous", ExpressionAttributeValues: { ":now": { N: String(now) }, ":previous": { N: String(previous) } } }));
        return true;
      } catch (error) { if (error?.name === "ConditionalCheckFailedException") return false; throw error; }
    },
    async save({ fetchedAt, rows }) {
      await db.send(new PutItemCommand({ TableName: toursTable, Item: { userId: { S: SCENE_PARTITION }, tourId: { S: "rows" }, fetchedAt: { N: String(fetchedAt) }, rows: { S: JSON.stringify(rows) } } }));
    }
  },
  log: (message, name) => console.warn(message, { errorName: name })
}))();
// The owner's outlets on The Signal (owner 1 Jan 2027: "use the outlets i gave you before"): the outlet sites are kept
// private in the Tours table (signal-outlets / hosts#0..n, hosts only); their feeds are found and read by the hourly run,
// never on a reader's request.
const outletItem = tourId => ({ userId: { S: OUTLETS_PARTITION }, tourId: { S: tourId } });
const outletJson = (item, fallback) => { try { return JSON.parse(item?.data?.S || ""); } catch { return fallback; } };
async function putOutletItem(tourId, value) {
  await db.send(new PutItemCommand({ TableName: toursTable, Item: { ...outletItem(tourId), data: { S: JSON.stringify(value) } } }));
}
let signalOutletFeedsInstance = null;
const signalOutletFeeds = () => signalOutletFeedsInstance ||= createOutletFeeds({
  hosts: async () => {
    const out = [];
    let ExclusiveStartKey;
    do {
      const page = await db.send(new QueryCommand({ TableName: toursTable, KeyConditionExpression: "userId = :p AND begins_with(tourId, :h)", ExpressionAttributeValues: { ":p": { S: OUTLETS_PARTITION }, ":h": { S: "hosts#" } }, ExclusiveStartKey }));
      for (const item of page.Items || []) out.push(...outletJson(item, []));
      ExclusiveStartKey = page.LastEvaluatedKey;
    } while (ExclusiveStartKey);
    return out;
  },
  readFeed: createFeedFetcher(),
  store: {
    async loadAll() {
      const ids = ["state", "rows", ...Array.from({ length: SHARDS }, (_, i) => `feeds#${i}`)];
      const got = new Map();
      let keys = ids.map(outletItem);
      for (let attempt = 0; keys.length && attempt < 4; attempt += 1) {
        const result = await db.send(new BatchGetItemCommand({ RequestItems: { [toursTable]: { Keys: keys } } }));
        for (const item of result.Responses?.[toursTable] || []) got.set(item.tourId.S, item);
        keys = result.UnprocessedKeys?.[toursTable]?.Keys || [];
      }
      return { state: outletJson(got.get("state"), {}), rows: outletJson(got.get("rows"), []), shards: Array.from({ length: SHARDS }, (_, i) => outletJson(got.get(`feeds#${i}`), {})) };
    },
    saveShard: (i, map) => putOutletItem(`feeds#${i}`, map),
    saveState: state => putOutletItem("state", state),
    saveRows: rows => putOutletItem("rows", rows)
  },
  log: (message, name) => console.warn(message, { errorName: name })
});
let signalOutletRowsInstance = null;
const signalOutletRows = () => (signalOutletRowsInstance ||= createOutletRows({
  load: async () => outletJson((await db.send(new GetItemCommand({ TableName: toursTable, Key: outletItem("rows") }))).Item, []),
  log: (message, name) => console.warn(message, { errorName: name })
}))();
let epkMixesInstance;
// Read the artist's own uploaded EPK PDF and fill the builder from it (epk-import.mjs): their own file only, 4.5 MB, 3 a day.
async function ownEpkPdf(userId, key) {
  const accountEmail = await accountForSub(userId);
  if (!accountEmail) return { error: "Account email could not be verified.", status: 409 };
  if (!epkMediaPattern(sha256(accountEmail).slice(0, 24)).test(key) || !key.endsWith(".pdf")) return { error: "Choose a PDF you uploaded to this EPK.", status: 400 };
  let head;
  try { head = await s3.send(new HeadObjectCommand({ Bucket: mediaBucket, Key: key })); } catch { return { error: "That PDF isn't there anymore. Upload it again.", status: 404 }; }
  if (!/pdf/i.test(String(head.ContentType || ""))) return { error: "Choose a PDF you uploaded to this EPK.", status: 400 };
  if (Number(head.ContentLength || 0) > IMPORT_MAX_BYTES) return { error: "That PDF is too big to read. Under 4.5 MB works.", status: 413 };
  const object = await s3.send(new GetObjectCommand({ Bucket: mediaBucket, Key: key }));
  return { bytes: await object.Body.transformToByteArray() };
}
// One rolling limit for the AI features (owner 2026-12-07: 3 uses, each opens again 24 hours later; ai-limits.mjs).
let aiLimitShared = null;
const aiLimit = () => aiLimitShared ||= createAiLimit({ db, commands: { GetItemCommand, UpdateItemCommand }, tableName: toursTable });
const epkImportService = () => async event => {
  await aiEpkHandler().catch(() => null); // loads the AI provider (the same one the AI EPK uses)
  return createEpkImport({ authenticate: getAuthenticatedUser, corsHeaders, ownPdf: ownEpkPdf, limit: aiLimit(), llm: aiLlmClient, log: (message, details) => console.warn(message, details) })(event);
};
const epkFacebookService = () => async event => {
  await aiEpkHandler().catch(() => null); // loads the AI provider (the same one the AI EPK uses)
  return createEpkFacebook({ authenticate: getAuthenticatedUser, corsHeaders, limit: aiLimit(), llm: aiLlmClient, log: (message, details) => console.warn(message, details) })(event);
};
const epkBestPhotoService = () => async event => {
  await aiEpkHandler().catch(() => null); // loads the AI provider (the same one the AI EPK uses)
  return createEpkBestPhoto({ authenticate: getAuthenticatedUser, corsHeaders, limit: aiLimit(), llm: aiLlmClient, log: (message, details) => console.warn(message, details) })(event);
};
const epkMixesService = () => epkMixesInstance ||= createEpkMixes({ fetchJson: safeFetchMixcloud(), findReleases: (() => { const fetchJson = safeFetchJson(), fetchPage = safeFetchPage(); return options => findReleases({ fetchJson, fetchPage }, options); })(), authenticate: getAuthenticatedUser, corsHeaders, log: (message, details) => console.warn(message, details) });
let epkPlayerInstance;
const epkPlayerService = () => epkPlayerInstance ||= createEpkPlayer({ corsHeaders });
let epkPreviewInstance;
const epkPreviewService = () => epkPreviewInstance ||= createEpkPreview({ fetchJson: safeFetchJson(), corsHeaders, preview: linkPreview, log: (message, details) => console.warn(message, details) });
async function searchEpks(event) {
  const headers = { ...corsHeaders(event.headers?.origin), "cache-control": "public, max-age=60" };
  if (!allowedOrigins.has(event.headers?.origin)) return { statusCode: 403, headers, body: JSON.stringify({ error: "Forbidden origin" }) };
  const { status, body } = await epkSearchService()(event.queryStringParameters?.q || "");
  return { statusCode: status, headers, body: JSON.stringify(body) };
}

// Follow (owner 2026-11-29): one-way follows between members (own partitions in the tours table). Built on first use.
let followsInstance = null;
const followsService = () => followsInstance ||= createFollows({
  db,
  commands: { GetItemCommand, QueryCommand, TransactWriteItemsCommand },
  tableName: toursTable,
  authenticate: getAuthenticatedUser,
  accountEmail: userId => accountForSub(userId),
  blocked: (viewerEmail, memberEmail) => isBlockedPair(viewerEmail, memberEmail),
  profilesFor: emails => loadFeedAuthorProfiles(emails.map(email => ({ userEmail: { S: email } }))),
  corsHeaders,
  originAllowed: origin => allowedOrigins.has(origin),
  onFollowed: memberId => memberDash.bump(memberId, { followers: 1 })
});

// "live-video": a video file of the act playing (owner 2026-12-03: videos from the Facebook download of a set in the East
// Cut park and other gigs), mp4 or webm, played in the EPK's Video section.
const epkMediaRoles = new Set(["press-photo", "logo", "artwork", "press-clipping", "biography", "technical-rider", "hospitality-rider", "stage-plot", "epk-pdf", "live-video", "other"]);
const epkMediaPattern = ownerPrefix => new RegExp(`^epk/${ownerPrefix}/[a-f0-9-]{36}\\.(jpg|png|webp|pdf|mp4|webm)$`);

const reviewTargetTypes = new Set(["show", "release"]);
const reviewIdPattern = /^[a-f0-9]{32}$/;

function reviewTargetId(targetType, artistUserId, naturalKey) {
  if (!reviewTargetTypes.has(targetType) || !artistUserId || !naturalKey) return "";
  return sha256(`review-target:${targetType}:${artistUserId}:${String(naturalKey).trim().toLowerCase()}`).slice(0, 32);
}

function cleanReviewDraft(data) {
  if (!data || typeof data !== "object" || Array.isArray(data)) return null;
  if ((Array.isArray(data.media) && data.media.length) || data.video || data.images) return null;
  const targetType = String(data.targetType || "").trim().toLowerCase();
  const targetId = String(data.targetId || "").trim().toLowerCase();
  const artistPublicId = String(data.artistPublicId || "").trim().toLowerCase();
  const body = typeof data.body === "string" ? data.body.trim() : "";
  if (!reviewTargetTypes.has(targetType) || !reviewIdPattern.test(targetId) || !/^[a-z0-9-]{3,64}$/.test(artistPublicId)) return null;
  if (body.length < 10 || body.length > 5000 || Buffer.byteLength(body, "utf8") > 12000) return null;
  return { targetType, targetId, artistPublicId, body };
}

function reviewEntityToView(item) {
  if (!item?.reviewId?.S || !item?.authorUserId?.S || !item?.targetId?.S) return null;
  return {
    reviewId: item.reviewId.S,
    authorUserId: item.authorUserId.S,
    artistUserId: item.artistUserId?.S || "",
    artistPublicId: item.artistPublicId?.S || "",
    targetType: item.targetType?.S || "",
    targetId: item.targetId.S,
    targetTitle: item.targetTitle?.S || "",
    targetDetail: item.targetDetail?.S || "",
    body: item.body?.S || "",
    createdAt: item.createdAt?.S || "",
    updatedAt: item.updatedAt?.S || ""
  };
}

const EPK_MEDIA_MAX = 150;
function cleanEpk(data, ownerPrefix = "") {
  if (!data || typeof data !== "object" || Array.isArray(data)) return null;
  const text = (value, max = 1000) => typeof value === "string" ? value.trim().slice(0, max) : "";
  const https = value => /^https:\/\//i.test(text(value, 600)) ? text(value, 600) : "";
  const email = value => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text(value, 254)) ? text(value, 254).toLowerCase() : "";
  const list = (value, max, cleaner) => Array.isArray(value) ? value.slice(0, max).map(cleaner).filter(Boolean) : [];
  const links = (value, max = 12) => list(value, max, item => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return null;
    const label = text(item.label, 100), url = https(item.url);
    // embed:false = the builder found the video won't play inside other sites (removed, private or embedding off):
    // the public EPK shows it as a link, never a broken player (owner 2026-11-23).
    return label && url ? { label, url, ...(item.embed === false ? { embed: false } : {}) } : null;
  });
  const quotes = list(data.pressQuotes, 8, item => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return null;
    const quote = text(item.quote, 500), source = text(item.source, 160), url = https(item.url);
    return quote && source ? { quote, source, url } : null;
  });
  // In the press: articles about the act (67, B6). Headline, outlet, day and link only.
  const mentions = list(data.pressMentions, 20, item => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return null;
    const headline = text(item.headline, 300), outlet = text(item.outlet, 120), url = https(item.url), date = /^(19|20)\d{2}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(item.date) ? item.date : "";
    return headline && outlet && url ? { headline, outlet, date, url } : null;
  });
  // Owner 2026-12-02 ("lost images"): the server used to keep the first 40 files and drop the rest without a word, and an
  // AI build alone adds up to 60 pictures plus covers. An EPK now holds up to EPK_MEDIA_MAX files; more is refused, never cut.
  if (Array.isArray(data.media) && data.media.length > EPK_MEDIA_MAX) return null;
  const rawMedia = Array.isArray(data.media) ? data.media : [];
  const media = list(rawMedia, EPK_MEDIA_MAX, item => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return null;
    const key = text(item.key, 300), role = text(item.role, 40), name = text(item.name, 160);
    if (!ownerPrefix || !epkMediaPattern(ownerPrefix).test(key) || !epkMediaRoles.has(role) || !name) return null;
    const clean = { id: text(item.id, 36) || key.split("/").at(-1).split(".")[0], key, role, name, public: item.public === true, featured: item.featured === true };
    // A smaller copy for the page (owner 2026-12-08: "the 8x10 should load a copy of the orig at a lesser res to load fast",
    // "so its not loading this fat image"): a JPEG of the same owner, shown on the page; the original stays for Download
    // and the 8x10 print. The original's size in pixels says how sharp it prints without loading it.
    const displayKey = text(item.displayKey, 300);
    if (displayKey && displayKey !== key && epkMediaPattern(ownerPrefix).test(displayKey) && displayKey.endsWith(".jpg") && /\.(jpg|png|webp)$/.test(key)) clean.displayKey = displayKey;
    const pixels = value => Number.isInteger(value) && value > 0 && value <= 20000 ? value : 0;
    if (pixels(item.width) && pixels(item.height)) { clean.width = item.width; clean.height = item.height; }
    return clean;
  });
  if (media.length !== rawMedia.length) return null;
  const look = new Set(["techno", "punk", "metal", "house", "holiday", "christmas", "newyear", "carnival", "valentine", "winter", "spring", "summer", "halloween", "autumn"]).has(data.look) ? data.look : "techno";
  const actType = new Set(["band", "dj", "electronic", "solo", "hybrid"]).has(data.actType) ? data.actType : "band";
  // Task 15-B: hometown skin. "auto" follows the hometown field (old kits without it behave as auto), "city" another town,
  // "off" shows the genre look alone. Owner 2026-12-01 ("the hometown theme should come from the users home town"): the look
  // made from that town (POST /hometown-look) is kept with the kit so the public EPK wears it without asking again. An old
  // "city" kit keeps its scene-city id. Nothing else is stored.
  const hometownSkinMode = new Set(["auto", "city", "off"]).has(data.hometownSkin?.mode) ? data.hometownSkin.mode : "auto";
  const hometownSkinCity = hometownSkinMode === "city" && /^[a-z][a-z-]{1,29}$/.test(String(data.hometownSkin?.city || "")) ? String(data.hometownSkin.city) : "";
  const hometownSkinTown = hometownSkinMode === "city" ? text(data.hometownSkin?.town, 80) : "";
  const hometownSkinLook = hometownSkinMode === "off" ? null : cleanTownLook(data.hometownSkin?.look);
  const hometownSkin = hometownSkinMode === "city"
    ? (hometownSkinTown ? { mode:"city", town:hometownSkinTown, ...(hometownSkinLook ? { look:hometownSkinLook } : {}) } : hometownSkinCity ? { mode:"city", city:hometownSkinCity } : { mode:"auto" })
    : hometownSkinMode === "auto" && hometownSkinLook ? { mode:"auto", look:hometownSkinLook } : { mode:hometownSkinMode };
  const plotKinds = new Set(["vocal-mic", "instrument-mic", "di", "monitor", "amplifier", "drum-kit", "keyboard", "dj-mixer", "playback", "power", "other"]), plotPositions = new Set(["rear-left", "rear-center", "rear-right", "front-left", "front-center", "front-right"]), inputConnections = new Set(["mic", "di", "stereo-di", "line", "power"]), inputStands = new Set(["none", "straight", "boom", "short"]);
  const plotItems = list(data.production?.plotItems, 24, item => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return null;
    const label = text(item.label, 100), kind = plotKinds.has(item.kind) ? item.kind : "", position = plotPositions.has(item.position) ? item.position : "";
    return label && kind && position ? { id:text(item.id,64), kind, label, position } : null;
  });
  const inputs = list(data.production?.inputs, 48, item => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return null;
    const source = text(item.source, 100), connection = inputConnections.has(item.connection) ? item.connection : "", stand = inputStands.has(item.stand) ? item.stand : "";
    return source && connection && stand ? { id:text(item.id,64), source, connection, stand, phantom:item.phantom === true, notes:text(item.notes,240) } : null;
  });
  const kit = {
    artistName: text(data.artistName, 120), hometown: text(data.hometown, 160), hometownSkin, actType, look,
    ownEpkUrl: https(data.ownEpkUrl), // owner 2026-12-02: "upload their own epk to use in the booking agent" (or link it)
    genres: list(data.genres, 8, item => text(item, 60)), shortPitch: text(data.shortPitch, 300),
    shortBio: text(data.shortBio, 1000), bio: text(data.bio, 5000), lineup: list(data.lineup, 16, item => text(item, 160)),
    releases: list(data.releases, 20, item => text(item, 300)), achievements: list(data.achievements, 20, item => text(item, 300)),
    notableShows: list(data.notableShows, 20, item => text(item, 240)), pressQuotes: quotes, pressMentions: mentions,
    musicLinks: links(data.musicLinks, 60), videoLinks: links(data.videoLinks), socialLinks: links(data.socialLinks),
    heroImage: https(data.heroImage), logoImage: https(data.logoImage), media,
    stageRequirements: text(data.stageRequirements, 3000), production: { plotItems, inputs }, techRequirements: text(data.techRequirements, 5000), hospitalityRequirements: text(data.hospitalityRequirements, 3000),
    // What a booker reads first (owner 2026-12-02, assets/epk-booker.js): numbers, For fans of, what you're booking,
    // formats, top cities, upcoming dates, who answers. The team is shown publicly only when the artist ticks it.
    stats: list(data.stats, 8, item => item && typeof item === "object" && text(item.value, 24) && text(item.label, 120) ? { value: text(item.value, 24), label: text(item.label, 120) } : null).slice(0, 3),
    fansOf: list(data.fansOf, 8, item => text(item, 60)), topCities: list(data.topCities, 8, item => text(item, 60)),
    liveFacts: list(data.liveFacts, 8, item => item && typeof item === "object" && text(item.text, 200) ? { label: text(item.label, 40), text: text(item.text, 200) } : null),
    formats: list(data.formats, 4, item => item && typeof item === "object" && text(item.name, 60) ? { name: text(item.name, 60), detail: text(item.detail, 240) } : null),
    upcomingShows: list(data.upcomingShows, 20, item => {
      if (!item || typeof item !== "object" || !/^\d{4}-\d{2}-\d{2}$/.test(item.date || "")) return null;
      const day = new Date(`${item.date}T12:00:00Z`); if (Number.isNaN(day.getTime()) || day.toISOString().slice(0, 10) !== item.date) return null;
      const real = (value, max) => { const clean = text(value, max); return /^(<[^<>]{0,40}>|unknown|n\/a|none|null|undefined)$/i.test(clean) ? "" : clean; }; // never "<UNKNOWN>" on a show (owner 2026-12-06)
      const show = { date: item.date, event: real(item.event, 120), venue: real(item.venue, 120), city: real(item.city, 120), time: real(item.time, 20), tickets: https(item.tickets) };
      return show.event || show.venue ? show : null;
    }),
    openDates: text(data.openDates, 240), replyTime: text(data.replyTime, 60), availableFor: list(data.availableFor, 8, item => text(item, 120)),
    teamContacts: list(data.teamContacts, 6, item => { if (!item || typeof item !== "object") return null; const role = text(item.role, 60), name = text(item.name, 160), mail = email(item.email); return role && (name || mail) ? { role, name, email: mail } : null; }),
    bookingName: text(data.bookingName, 120), bookingEmail: email(data.bookingEmail),
    bookingPhone: text(data.bookingPhone, 40), website: https(data.website),
    publicDetails: {
      bookingEmail: data.publicDetails?.bookingEmail === true,
      bookingPhone: data.publicDetails?.bookingPhone === true,
      technical: data.publicDetails?.technical === true,
      hospitality: data.publicDetails?.hospitality === true,
      contacts: data.publicDetails?.contacts === true,
      // Owner 2026-12-07: "users should be able to turn on or off privacy from google search". On unless turned off.
      search: data.publicDetails?.search !== false
    }
  };
  return kit.artistName ? kit : null;
}

const EPK_DISPLAY_MAX_BYTES = 2 * 1024 * 1024, EPK_VIDEO_MAX_BYTES = 100 * 1024 * 1024, EPK_MEDIA_QUOTA_BYTES = 1024 * 1024 * 1024;
async function validatedEpkMedia(media) {
  let total = 0;
  for (const item of media || []) {
    let head;
    try { head = await s3.send(new HeadObjectCommand({ Bucket: mediaBucket, Key: item.key })); }
    catch { throw Object.assign(new Error(`Uploaded file not found: ${item.name}`), { statusCode: 422 }); }
    const size = Number(head.ContentLength || 0), contentType = String(head.ContentType || "").toLowerCase();
    const image = /\.(jpg|png|webp)$/.test(item.key), video = /\.(mp4|webm)$/.test(item.key);
    const allowedType = image ? /^image\/(jpeg|png|webp)$/.test(contentType) : video ? item.role === "live-video" && /^video\/(mp4|webm)$/.test(contentType) : contentType === "application/pdf";
    // Owner 2026-11-16: some riders and press kits are huge; PDFs up to 50 MB. Live videos up to 100 MB each.
    const maximum = image ? 12 * 1024 * 1024 : video ? EPK_VIDEO_MAX_BYTES : 50 * 1024 * 1024;
    if (!allowedType || size <= 0 || size > maximum) throw Object.assign(new Error(`${item.name} has an unsupported type or size.`), { statusCode: 422 });
    total += size;
    item.contentType = contentType; item.size = size;
    if (item.displayKey) {
      // The display copy is a nicety: a missing or odd one is dropped and the page shows the original.
      const shown = await s3.send(new HeadObjectCommand({ Bucket: mediaBucket, Key: item.displayKey })).catch(() => null);
      const shownSize = Number(shown?.ContentLength || 0);
      if (String(shown?.ContentType || "").toLowerCase() === "image/jpeg" && shownSize > 0 && shownSize <= EPK_DISPLAY_MAX_BYTES) total += shownSize;
      else delete item.displayKey;
    }
  }
  if (total > EPK_MEDIA_QUOTA_BYTES) throw Object.assign(new Error("An EPK's files can add up to 1 GB. Remove some in Press files, then save."), { statusCode: 413 });
  return media;
}

function epkForViewer(kit, publicView = false, ownerView = true, allowDownloads = true) {
  const copy = structuredClone(kit || {});
  copy.media = (copy.media || []).filter(item => !publicView || item.public).map(item => {
    const expires = publicView ? 3600 : 900, downloadName = epkDownloadName(item.name, item.key);
    const view = {
      ...item,
      url: signedMediaUrl(item.key, expires)
    };
    if (item.displayKey) view.displayUrl = signedMediaUrl(item.displayKey, expires);
    if (allowDownloads) view.downloadUrl = signedMediaUrl(item.key, expires, { "response-content-disposition": `attachment; filename="${downloadName}"` });
    return view;
  });
  if (publicView && copy.publicDetails && typeof copy.publicDetails === "object") {
    if (copy.publicDetails.bookingEmail !== true) copy.bookingEmail = "";
    if (copy.publicDetails.bookingPhone !== true) copy.bookingPhone = "";
    if (copy.publicDetails.technical !== true) { copy.techRequirements = ""; copy.production = { plotItems:[], inputs:[] }; }
    if (copy.publicDetails.hospitality !== true) copy.hospitalityRequirements = "";
    if (copy.publicDetails.search === false) copy.hiddenFromSearch = true;
    delete copy.publicDetails;
  }
  if (publicView && kit?.publicDetails?.contacts !== true) copy.teamContacts = []; // the team stays private unless the artist shows it
  if (!ownerView) delete copy.publicDetails;
  return copy;
}

function epkOutreachTokenMatches(token, storedHash) {
  return /^[a-f0-9]{64}$/.test(token || "")
    && /^[a-f0-9]{64}$/.test(storedHash || "")
    && safeEqual(sha256(`epk-outreach:${token}`), storedHash);
}

function epkOutreachLinkParts(value) {
  try {
    const url = new URL(String(value || ""));
    const shareId = url.searchParams.get("outreach") || "", token = new URLSearchParams(url.hash.slice(1)).get("token") || "";
    if (url.origin !== "https://danzstak.com" || url.pathname !== "/epk.html" || !/^[a-f0-9]{32}$/.test(shareId) || !/^[a-f0-9]{64}$/.test(token)) return null;
    return { shareId, token, href: url.href };
  } catch { return null; }
}

async function validateBookingOutreachEpkLink({ userId, venueKey, outreachId, message }) {
  const match = String(message || "").match(/https:\/\/danzstak\.com\/epk\.html\?outreach=[a-f0-9]{32}#token=[a-f0-9]{64}/i);
  const parts = epkOutreachLinkParts(match?.[0] || "");
  if (!parts) return false;
  const result = await db.send(new GetItemCommand({ TableName: toursTable, Key: { userId: { S: epkOutreachPartition }, tourId: { S: parts.shareId } }, ConsistentRead: true }));
  const item = result.Item;
  return item?.ownerId?.S === userId
    && item?.venueKey?.S === venueKey
    && item?.outreachId?.S === outreachId
    && Number(item?.expiresAt?.N || 0) > now()
    && epkOutreachTokenMatches(parts.token, item?.shareHash?.S || "");
}

function epkMediaKeysOf(kit) { return [...new Set((kit?.media || []).flatMap(epkItemKeys).filter(Boolean))]; }
// Every stored object of an EPK's files: the file itself and its display copy.
function epkItemKeys(item) { return [item?.key || "", item?.displayKey || ""]; }
// "main" or a 10-hex id; "" when the value is neither (the caller answers 400).
function epkIdOf(value) {
  const id = String(value ?? "").trim();
  if (!id || id === "main") return "main";
  return epkIdPattern.test(id) ? id : "";
}
function epkRecordId(epkId) { return epkId === "main" ? epkWorkspaceId : `${epkRecordPrefix}${epkId}`; }
// Same-artist EPKs are counted by name, ignoring case, accents, spacing and punctuation ("Eroticon" = "EROTICON!").
function epkArtistKey(name) { return String(name || "").normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ""); }
function epkLabelOf(value) { return String(value || "").replace(/\s+/g, " ").trim().slice(0, 40); }
function epkVersionRecords(userId, epkId = "main") {
  return queryAll({ TableName: toursTable, KeyConditionExpression: "userId = :user AND begins_with(tourId, :prefix)", ExpressionAttributeValues: { ":user": { S: epkVersionPartition(userId) }, ":prefix": { S: epkId === "main" ? epkVersionPrefix : `${epkId}#` } }, ProjectionExpression: "tourId, publishedAt, artistName, mediaKeys", ConsistentRead: true }, 500);
}
function epkKitOf(item) { try { return JSON.parse(item?.plan?.S || "null"); } catch { return null; } }
// Every EPK of the account, newest first. Records written since Train B carry artistName, mediaKeys and
// publishedMediaKeys, so the list never reads plans; the original "main" record may predate them and is read whole.
async function epkSummaries(userId) {
  const [main, others] = await Promise.all([
    db.send(new GetItemCommand({ TableName: toursTable, Key: { userId: { S: userId }, tourId: { S: epkWorkspaceId } }, ConsistentRead: true })).then(result => result.Item || null),
    queryAll({ TableName: toursTable, KeyConditionExpression: "userId = :user AND begins_with(tourId, :prefix)", ExpressionAttributeValues: { ":user": { S: userId }, ":prefix": { S: epkRecordPrefix } }, ProjectionExpression: "tourId, label, artistName, publicId, published, publishedAt, updatedAt, createdAt, mediaKeys, publishedMediaKeys, impersonationHold", ConsistentRead: true }, 500)
  ]);
  const summary = (item, epkId) => {
    const kit = item.artistName?.S && item.mediaKeys ? null : epkKitOf(item);
    return {
      epkId, tourId: item.tourId.S, label: item.label?.S || "", artistName: item.artistName?.S || kit?.artistName || "",
      publicId: validEpkId(item.publicId?.S) ? item.publicId.S : "", published: item.published?.BOOL === true,
      publishedAt: item.published?.BOOL === true ? item.publishedAt?.S || "" : "", updatedAt: item.updatedAt?.S || "", createdAt: item.createdAt?.S || "",
      mediaKeys: item.mediaKeys ? item.mediaKeys.SS || [] : epkMediaKeysOf(kit), publishedMediaKeys: item.publishedMediaKeys?.SS || null
    };
  };
  const list = [...(main ? [summary(main, "main")] : []), ...others.filter(item => epkIdPattern.test(item.tourId.S.slice(epkRecordPrefix.length))).map(item => summary(item, item.tourId.S.slice(epkRecordPrefix.length)))];
  return list.sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""));
}
// Files the account's OTHER EPKs still use (their drafts, public copies and kept versions): never deleted for this one.
async function epkFilesUsedElsewhere(userId, epkId, summaries) {
  const others = (summaries || await epkSummaries(userId)).filter(item => item.epkId !== epkId);
  const keys = new Set(others.flatMap(item => item.mediaKeys || []));
  for (const item of others) {
    if (item.publishedMediaKeys) item.publishedMediaKeys.forEach(key => keys.add(key));
    else if (item.published && item.publicId) {
      const copy = (await db.send(new GetItemCommand({ TableName: toursTable, Key: { userId: { S: epkPublicPartition }, tourId: { S: item.publicId } }, ConsistentRead: true }))).Item;
      epkMediaKeysOf(epkKitOf(copy)).forEach(key => keys.add(key));
    }
  }
  if (others.length) {
    const prefixes = others.map(item => item.epkId === "main" ? epkVersionPrefix : `${item.epkId}#`);
    const versions = await queryAll({ TableName: toursTable, KeyConditionExpression: "userId = :user", ExpressionAttributeValues: { ":user": { S: epkVersionPartition(userId) } }, ProjectionExpression: "tourId, mediaKeys", ConsistentRead: true }, 2000);
    for (const version of versions) if (prefixes.some(prefix => version.tourId.S.startsWith(prefix))) (version.mediaKeys?.SS || []).forEach(key => keys.add(key));
  }
  return keys;
}
function epkSlug(value) { return String(value || "").toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); }
function epkListView(item) {
  return { epkId: item.epkId, label: item.label, artistName: item.artistName, published: item.published, publishedAt: item.publishedAt, updatedAt: item.updatedAt, shareUrl: item.publicId ? epkShareLink(item.publicId) : "" };
}
function epkDeletionPlan(existingItem, ownerPrefix, ownerKey, versions = [], publishedKit = null) {
  const publicId = /^[a-z0-9-]{3,64}$/.test(existingItem?.publicId?.S || "") ? existingItem.publicId.S : "";
  const transaction = [{ Delete: { TableName: toursTable, Key: ownerKey } }];
  for (const version of versions) transaction.push({ Delete: { TableName: toursTable, Key: { userId: { S: epkVersionPartition(ownerKey.userId.S) }, tourId: { S: version.tourId.S } } } });
  if (publicId) transaction.push({ Delete: { TableName: toursTable, Key: { userId: { S: epkPublicPartition }, tourId: { S: publicId } } } });
  if (publicId) transaction.push({ Delete: { TableName: toursTable, Key: { userId: { S: epkSharePartition }, tourId: { S: publicId } } } });
  let previousKit = {};
  try { previousKit = JSON.parse(existingItem?.plan?.S || "{}"); } catch { previousKit = {}; }
  const mediaKeys = [...new Set([
    ...(previousKit.media || []).flatMap(epkItemKeys),
    ...(existingItem?.mediaCleanup?.SS || []),
    ...versions.flatMap(version => version.mediaKeys?.SS || []),
    ...epkMediaKeysOf(publishedKit)
  ].filter(key => epkMediaPattern(ownerPrefix).test(key)))];
  return { transaction, mediaKeys };
}

async function cleanupEpkMediaObjects(ownerKey, ownerPrefix, keys, retainedKeys = []) {
  const candidates = [...new Set((keys || []).filter(Boolean))];
  const retained = new Set((retainedKeys || []).filter(key => epkMediaPattern(ownerPrefix).test(key)));
  const owned = candidates.filter(key => epkMediaPattern(ownerPrefix).test(key) && !retained.has(key));
  const resolved = candidates.filter(key => !epkMediaPattern(ownerPrefix).test(key) || retained.has(key));
  const pending = [];
  for (const key of owned) {
    let removed = false;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        await s3.send(new DeleteObjectCommand({ Bucket: mediaBucket, Key: key }));
        removed = true;
        break;
      } catch (error) {
        if (attempt === 2) console.error("EPK media cleanup remains pending", { userId: ownerKey.userId.S, key, error });
      }
    }
    if (removed) resolved.push(key);
    else pending.push(key);
  }
  if (resolved.length) {
    try {
      await db.send(new UpdateItemCommand({
        TableName: toursTable,
        Key: ownerKey,
        UpdateExpression: "DELETE mediaCleanup :resolved",
        ExpressionAttributeValues: { ":resolved": { SS: resolved } },
        ConditionExpression: "attribute_exists(userId)"
      }));
    } catch (error) {
      console.error("EPK media cleanup queue remains pending", { userId: ownerKey.userId.S, error });
    }
  }
  return { cleaned: candidates.length - pending.length, pending: pending.length };
}

// Venue links of one EPK (spec 47 part 2: each link names its EPK; links made before that carry the original, "main").
async function deleteEpkOutreachShares(userId, epkId = "main") {
  const mappings = (await queryAll({ TableName: toursTable, KeyConditionExpression: "userId = :user AND begins_with(tourId, :prefix)", ExpressionAttributeValues: { ":user": { S: userId }, ":prefix": { S: epkOutreachPrefix } }, ConsistentRead: true }, 500)).filter(item => (item.epkId?.S || "main") === epkId);
  for (let offset = 0; offset < mappings.length; offset += 50) {
    const batch = mappings.slice(offset, offset + 50), transaction = [];
    for (const item of batch) {
      transaction.push({ Delete: { TableName: toursTable, Key: { userId: { S: userId }, tourId: { S: item.tourId.S } } } });
      if (/^[a-f0-9]{32}$/.test(item.shareId?.S || "")) transaction.push({ Delete: { TableName: toursTable, Key: { userId: { S: epkOutreachPartition }, tourId: { S: item.shareId.S } } } });
    }
    if (transaction.length) await db.send(new TransactWriteItemsCommand({ TransactItems: transaction }));
  }
  return mappings.length;
}

function epkShareTokenMatches(token, storedHash) {
  return /^[a-f0-9]{64}$/.test(token || "")
    && /^[a-f0-9]{64}$/.test(storedHash || "")
    && safeEqual(sha256(`epk-share:${token}`), storedHash);
}

function epkCapError(summaries, artistName, exceptEpkId = "") {
  const others = summaries.filter(item => item.epkId !== exceptEpkId);
  if (!exceptEpkId && others.length >= epkMaxPerAccount) return { error: `One account can keep ${epkMaxPerAccount} EPKs. Delete one to make another.`, code: "epk_account_limit" };
  const key = epkArtistKey(artistName);
  if (key && others.filter(item => epkArtistKey(item.artistName) === key).length >= epkMaxPerArtist) return { error: `${artistName} already has ${epkMaxPerArtist} EPKs. Delete one to make another.`, code: "epk_artist_limit", max: epkMaxPerArtist };
  return null;
}

async function epkWorkspace(event, method) {
  const headers = corsHeaders(event.headers?.origin);
  const reply = (statusCode, data) => ({ statusCode, headers, body: JSON.stringify(data) });
  if (!allowedOrigins.has(event.headers?.origin)) return reply(403, { error: "Forbidden origin" });
  const userId = await getAuthenticatedUser(event);
  if (!userId) return reply(401, { error: "Authentication required." });
  const accountEmail = await accountForSub(userId);
  if (!accountEmail) return reply(409, { error: "Account email could not be verified." });
  const params = event.queryStringParameters || {}, data = method === "POST" ? parseJsonBody(event) : null;
  // Spec 47 Train B: ?epk=<id> (GET, DELETE) or { epkId } (POST) picks the EPK; none means "main", as old pages send.
  const epkId = epkIdOf(method === "POST" ? data?.epkId : params.epk);
  if (!epkId) return reply(400, { error: "Choose one of your EPKs." });
  const ownerPrefix = sha256(accountEmail).slice(0, 24), ownerKey = { userId: { S: userId }, tourId: { S: epkRecordId(epkId) } };
  const versionPrefix = epkId === "main" ? epkVersionPrefix : `${epkId}#`;
  const ownMedia = key => epkMediaPattern(ownerPrefix).test(key);
  if (method === "DELETE") {
    const existing = await db.send(new GetItemCommand({ TableName: toursTable, Key: ownerKey, ConsistentRead: true }));
    if (!existing.Item) return reply(200, { deleted: false, cleanupPending: false, epkId });
    const versions = await epkVersionRecords(userId, epkId), existingPublicId = validEpkId(existing.Item.publicId?.S) ? existing.Item.publicId.S : "";
    let publishedKit = null;
    if (existingPublicId) publishedKit = epkKitOf((await db.send(new GetItemCommand({ TableName: toursTable, Key: { userId: { S: epkPublicPartition }, tourId: { S: existingPublicId } }, ConsistentRead: true }))).Item);
    const { transaction, mediaKeys } = epkDeletionPlan(existing.Item, ownerPrefix, ownerKey, versions, publishedKit);
    // The link-preview card goes with the EPK (epk-share-preview.mjs).
    if (existingPublicId) {
      const card = (await db.send(new GetItemCommand({ TableName: toursTable, Key: { userId: { S: EPK_CARD_PARTITION }, tourId: { S: existingPublicId } }, ConsistentRead: true }))).Item;
      if (card?.ownerId?.S === userId) {
        transaction.push({ Delete: { TableName: toursTable, Key: { userId: { S: EPK_CARD_PARTITION }, tourId: { S: existingPublicId } } } });
        if (validCardKey(card.cardKey?.S, ownerPrefix)) mediaKeys.push(card.cardKey.S);
      }
    }
    // Files another EPK of the account still uses (a copy shares them) stay.
    const usedElsewhere = await epkFilesUsedElsewhere(userId, epkId);
    const removable = mediaKeys.filter(key => !usedElsewhere.has(key));
    const cleanupPending = removable.length
      ? await runCleanup(removable.map(key => () => s3.send(new DeleteObjectCommand({ Bucket: mediaBucket, Key: key }))))
      : 0;
    if (cleanupPending) {
      console.error("EPK media deletion remains pending", { userId, cleanupPending });
      return reply(503, { error: "EPK files could not be removed yet. Try again.", deleted: false });
    }
    // Deleting an EPK stops the venue links that carry it; links of the other EPKs keep working.
    await deleteEpkOutreachShares(userId, epkId);
    await (await epkLanguages()).forget(userId, epkId);
    await db.send(new TransactWriteItemsCommand({ TransactItems: transaction }));
    return reply(200, { deleted: true, cleanupPending: false, epkId });
  }
  if (method === "GET") {
    if (params.list === "1") {
      // My EPKs: every EPK, plus each artist name's verification state (a name is verified once for all its EPKs).
      const summaries = await epkSummaries(userId), names = [], seen = new Map();
      for (const item of summaries) {
        const key = epkArtistKey(item.artistName);
        if (!key) continue;
        if (seen.has(key)) { seen.get(key).count += 1; continue; }
        const entry = { artistName: item.artistName, count: 1, status: "not_verified" };
        try { entry.status = (await artistVerificationService().gate({ userId, artistName: item.artistName, epkItem: null })).status || "not_verified"; } catch { entry.status = "unknown"; }
        seen.set(key, entry); names.push(entry);
      }
      return reply(200, { epks: summaries.map(epkListView), names, maxPerArtist: epkMaxPerArtist, maxPerAccount: epkMaxPerAccount });
    }
    if (params.versions === "1") {
      const versions = (await epkVersionRecords(userId, epkId))
        .map(item => ({ id: item.tourId.S.slice(versionPrefix.length), publishedAt: item.publishedAt?.S || item.tourId.S.slice(versionPrefix.length), artistName: item.artistName?.S || "" }))
        .filter(item => epkVersionIdPattern.test(item.id))
        .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
      return reply(200, { versions, epkId });
    }
    if (params.version !== undefined) {
      const id = String(params.version || "");
      if (!epkVersionIdPattern.test(id)) return reply(400, { error: "Choose a published version." });
      const found = (await db.send(new GetItemCommand({ TableName: toursTable, Key: { userId: { S: epkVersionPartition(userId) }, tourId: { S: versionPrefix + id } }, ConsistentRead: true }))).Item;
      const kit = epkKitOf(found);
      if (!kit) return reply(404, { error: "That version is no longer kept." });
      return reply(200, { kit: epkForViewer(kit), publishedAt: found.publishedAt?.S || id, epkId });
    }
    const result = await db.send(new GetItemCommand({ TableName: toursTable, Key: ownerKey, ConsistentRead: true }));
    if (!result.Item) return reply(epkId === "main" ? 200 : 404, epkId === "main" ? { kit: null, epkId, label: "", publicId: "", published: false, publishedAt: "", draftChanged: false, updatedAt: "" } : { error: "That EPK was deleted. Open another one from My EPKs.", epkId });
    const sharedId = validEpkId(result.Item.publicId?.S) ? result.Item.publicId.S : "";
    const card = sharedId ? (await db.send(new GetItemCommand({ TableName: toursTable, Key: { userId: { S: EPK_CARD_PARTITION }, tourId: { S: sharedId } }, ConsistentRead: true }))).Item : null;
    const cardOn = card?.ownerId?.S === userId && Boolean(card?.cardKey?.S), cardOff = card?.ownerId?.S === userId && card?.off?.BOOL === true;
    const isPublished = result.Item.published?.BOOL === true, publishedHash = result.Item.publishedPlanHash?.S || "";
    const draftChanged = isPublished && Boolean(publishedHash) && sha256(result.Item.plan?.S || "") !== publishedHash;
    return reply(200, { kit: epkForViewer(JSON.parse(result.Item.plan?.S || "{}")), epkId, label: result.Item.label?.S || "", publicId: result.Item.publicId?.S || "", published: isPublished, publishedAt: isPublished ? result.Item.publishedAt?.S || "" : "", draftChanged, privateShared: Boolean(result.Item.shareHash?.S), updatedAt: result.Item.updatedAt?.S || "", shareUrl: sharedId ? epkShareLink(sharedId) : "", shareCard: cardOn, shareCardOff: cardOff, shareCardSig: cardOn ? card.sig?.S || "" : "" });
  }
  const action = ["draft", "publish", "unpublish", "create", "rename"].includes(data?.action) ? data.action : (data?.publish === true ? "publish" : "draft");
  if (action === "rename") {
    const label = epkLabelOf(data?.label);
    if (!label) return reply(400, { error: "Give the EPK a short name, like Live set or Festival." });
    try {
      await db.send(new UpdateItemCommand({ TableName: toursTable, Key: ownerKey, UpdateExpression: "SET label = :label", ConditionExpression: "attribute_exists(userId)", ExpressionAttributeValues: { ":label": { S: label } } }));
    } catch (error) {
      if (error.name === "ConditionalCheckFailedException") return reply(404, { error: "That EPK was deleted. Open another one from My EPKs." });
      throw error;
    }
    return reply(200, { epkId, label });
  }
  if (action === "create") {
    // + New EPK: blank (only the artist name) or a copy of one of the account's EPKs ({ from }), always a private draft.
    const summaries = await epkSummaries(userId), fromId = data?.from ? epkIdOf(data.from) : "";
    if (data?.from && !fromId) return reply(400, { error: "Choose one of your EPKs." });
    let kit = null;
    if (fromId) {
      const source = (await db.send(new GetItemCommand({ TableName: toursTable, Key: { userId: { S: userId }, tourId: { S: epkRecordId(fromId) } }, ConsistentRead: true }))).Item;
      if (!source) return reply(404, { error: "That EPK was deleted. Open another one from My EPKs." });
      kit = epkKitOf(source);
    } else kit = cleanEpk({ artistName: data?.artistName }, ownerPrefix);
    if (!kit?.artistName) return reply(400, { error: "Add the artist name for the new EPK." });
    const label = epkLabelOf(data?.label);
    if (!label) return reply(400, { error: "Give the EPK a short name, like Live set or Festival." });
    const capError = epkCapError(summaries, kit.artistName);
    if (capError) return reply(409, capError);
    const newId = randomBytes(5).toString("hex"), nowIso = new Date().toISOString(), plan = JSON.stringify(kit), mediaKeys = epkMediaKeysOf(kit).filter(ownMedia);
    await db.send(new PutItemCommand({ TableName: toursTable, Item: { userId: { S: userId }, tourId: { S: epkRecordId(newId) }, name: { S: `${kit.artistName} EPK` }, plan: { S: plan }, label: { S: label }, artistName: { S: kit.artistName }, published: { BOOL: false }, createdAt: { S: nowIso }, updatedAt: { S: nowIso }, ...(mediaKeys.length ? { mediaKeys: { SS: mediaKeys } } : {}) }, ConditionExpression: "attribute_not_exists(tourId)" }));
    return reply(200, { epkId: newId, label, artistName: kit.artistName, published: false, updatedAt: nowIso });
  }
  const kit = cleanEpk(data?.kit, ownerPrefix);
  // Spec 47: saving a draft never takes the published EPK offline; only Unpublish does. Older pages send { publish }.
  const publish = action === "publish";
  if (!kit && Array.isArray(data?.kit?.media) && data.kit.media.length > EPK_MEDIA_MAX) return reply(400, { error: `An EPK holds up to ${EPK_MEDIA_MAX} files. Remove some in Press files, then save.` });
  if (!kit) return reply(400, { error: "Add an artist name and valid EPK details." });
  // The bumper intro (owner 2026-12-03: "a stinger intro to the ai assisted epks") plays on EPKs of accounts that bought
  // an AI EPK. The server marks it from the purchase record; cleanEpk never takes it from the page.
  const aiCredits = await db.send(new GetItemCommand({ TableName: toursTable, Key: { userId: { S: userId }, tourId: { S: "AI_EPK#CREDITS" } } })).catch(() => null);
  if (Number(aiCredits?.Item?.purchasedBuilds?.N || 0) + Number(aiCredits?.Item?.giftedBuilds?.N || 0) > 0) kit.aiBuilt = true;
  // Do his words stand in it (ai-label.mjs)? Read from the log of what he wrote, never from the page. A kit from before the log keeps the mark it has.
  const prose = AI_PROSE.map(field => kit[field]).filter(Boolean);
  kit.aiWritten = await aiLog.anyOf(userId, prose);
  if (!kit.aiWritten && kit.aiBuilt) { // a draft from before the log is still kept with its build
    const row = async key => (await db.send(new GetItemCommand({ TableName: toursTable, Key: { userId: { S: userId }, tourId: { S: key } } }))).Item, jobId = (await row(AI_EPK_KEYS.active))?.jobId?.S;
    let drafts = []; try { drafts = jobId ? draftTexts(JSON.parse((await row(AI_EPK_KEYS.job(jobId)))?.data?.S || "null")?.draft) : []; } catch { drafts = []; }
    kit.aiWritten = prose.some(words => drafts.some(draft => stillHis(words, draft)));
  }
  if (publish) {
    // Nothing AI-written is published unseen (task 08): every AI draft section must be reviewed first.
    const aiBlock = await (await aiEpkHandler()).publishBlock(userId);
    if (aiBlock) return reply(409, aiBlock);
  }
  const existing = await db.send(new GetItemCommand({ TableName: toursTable, Key: ownerKey, ConsistentRead: true }));
  if (epkId !== "main" && !existing.Item) return reply(404, { error: "That EPK was deleted. Open another one from My EPKs." });
  // At most 5 EPKs per artist name: renaming the act inside an EPK counts it under the new name.
  const previousArtist = existing.Item?.artistName?.S || epkKitOf(existing.Item)?.artistName || "";
  let summaries = null;
  if (epkArtistKey(previousArtist) !== epkArtistKey(kit.artistName)) {
    summaries = await epkSummaries(userId);
    const capError = epkCapError(summaries, kit.artistName, epkId);
    if (capError) return reply(409, capError);
  }
  // Task 20 (owner 2026-11-24: required): private drafts always save; the public EPK needs a verified act and no impersonation hold.
  let verified = null;
  if (publish) {
    verified = await artistVerificationService().gate({ userId, artistName: kit.artistName, epkItem: existing.Item });
    if (!verified.ok) return reply(403, { error: verified.message, verification: verified.status, hold: verified.hold === true });
  }
  try { await validatedEpkMedia(kit.media); } catch (error) { return reply(error.statusCode || 422, { error: error.message }); }
  const label = existing.Item?.label?.S || "";
  let publicId = /^[a-z0-9-]{3,64}$/.test(existing.Item?.publicId?.S || "") ? existing.Item.publicId.S : epkSlug(epkId === "main" ? kit.artistName : `${kit.artistName} ${label}`).slice(0, 48).replace(/-$/, "");
  if (publicId.length < 3) publicId = randomUUID();
  if (!existing.Item?.publicId?.S) {
    const collision = await db.send(new GetItemCommand({ TableName: toursTable, Key: { userId: { S: epkPublicPartition }, tourId: { S: publicId } }, ConsistentRead: true }));
    if (collision.Item) publicId = `${publicId.slice(0, 39)}-${sha256(`${userId}:${epkId}`).slice(0, 8)}`;
  }
  const nowIso = new Date().toISOString(), plan = JSON.stringify(kit), shareHash = /^[a-f0-9]{64}$/.test(existing.Item?.shareHash?.S || "") ? existing.Item.shareHash.S : "";
  if (Buffer.byteLength(plan, "utf8") > 200000) return reply(400, { error: "This EPK is too large." });
  const publicKey = { userId: { S: epkPublicPartition }, tourId: { S: publicId } };
  const wasPublished = existing.Item?.published?.BOOL === true, publishedNow = publish ? true : action === "unpublish" ? false : wasPublished;
  const previousKit = epkKitOf(existing.Item) || {};
  // What venues keep seeing after a draft save: the public copy, unchanged. Its files and every kept version's files stay.
  let publishedPlan = publish ? plan : "";
  if (action === "draft" && wasPublished) publishedPlan = (await db.send(new GetItemCommand({ TableName: toursTable, Key: publicKey, ConsistentRead: true }))).Item?.plan?.S || "";
  let publishedKit = null;
  try { publishedKit = JSON.parse(publishedPlan || "null"); } catch { publishedKit = null; }
  const priorVersions = await epkVersionRecords(userId, epkId);
  const versionKeys = item => (item.mediaKeys?.SS || []).filter(ownMedia);
  const newVersion = publish ? { tourId: { S: versionPrefix + nowIso }, mediaKeys: { SS: epkMediaKeysOf(kit).filter(ownMedia) } } : null;
  const byNewest = [...(newVersion ? [newVersion] : []), ...priorVersions].sort((a, b) => b.tourId.S.localeCompare(a.tourId.S));
  const keptVersions = byNewest.slice(0, epkVersionsKept), prunedVersions = byNewest.slice(epkVersionsKept);
  const retained = new Set([...epkMediaKeysOf(kit), ...epkMediaKeysOf(publishedKit), ...keptVersions.flatMap(versionKeys)]);
  const candidates = [...new Set([...(previousKit.media || []).flatMap(epkItemKeys), ...prunedVersions.flatMap(versionKeys)])].filter(key => ownMedia(key) && !retained.has(key));
  // Spec 47 Train B: a file another EPK of the account uses (a copy shares its files) is never deleted for this one.
  const usedElsewhere = candidates.length || existing.Item?.mediaCleanup?.SS?.length ? await epkFilesUsedElsewhere(userId, epkId, summaries) : new Set();
  const removedKeys = candidates.filter(key => !usedElsewhere.has(key));
  const pendingMediaCleanup = [...new Set([...(existing.Item?.mediaCleanup?.SS || []), ...removedKeys])];
  const draftKeys = epkMediaKeysOf(kit).filter(ownMedia), liveKeys = epkMediaKeysOf(publishedKit).filter(ownMedia);
  const ownerValues = {
    ":name": { S: `${kit.artistName} EPK` },
    ":plan": { S: plan },
    ":publicId": { S: publicId },
    ":published": { BOOL: publishedNow },
    ":updated": { S: nowIso },
    ":artist": { S: kit.artistName }
  };
  const setParts = ["#name = :name", "#plan = :plan", "publicId = :publicId", "published = :published", "updatedAt = :updated", "artistName = :artist"], removeParts = [];
  if (draftKeys.length) { setParts.push("mediaKeys = :mediaKeys"); ownerValues[":mediaKeys"] = { SS: draftKeys }; } else removeParts.push("mediaKeys");
  if (publishedNow && liveKeys.length) { setParts.push("publishedMediaKeys = :liveKeys"); ownerValues[":liveKeys"] = { SS: liveKeys }; } else removeParts.push("publishedMediaKeys");
  if (shareHash) { setParts.push("shareHash = :shareHash"); ownerValues[":shareHash"] = { S: shareHash }; }
  else removeParts.push("shareHash");
  if (publish) { setParts.push("publishedAt = :publishedAt", "publishedPlanHash = :publishedHash"); ownerValues[":publishedAt"] = { S: nowIso }; ownerValues[":publishedHash"] = { S: sha256(plan) }; }
  if (action === "unpublish") removeParts.push("publishedAt", "publishedPlanHash");
  let ownerUpdate = `SET ${setParts.join(", ")}${removeParts.length ? ` REMOVE ${removeParts.join(", ")}` : ""}`;
  if (removedKeys.length) { ownerUpdate += " ADD mediaCleanup :mediaCleanup"; ownerValues[":mediaCleanup"] = { SS: removedKeys }; }
  const versionItem = newVersion ? { userId: { S: epkVersionPartition(userId) }, tourId: newVersion.tourId, plan: { S: plan }, artistName: { S: kit.artistName }, publishedAt: { S: nowIso }, ...(newVersion.mediaKeys.SS.length ? { mediaKeys: newVersion.mediaKeys } : {}) } : null;
  await db.send(new TransactWriteItemsCommand({ TransactItems: [
    { Update: { TableName: toursTable, Key: ownerKey, UpdateExpression: ownerUpdate, ExpressionAttributeNames: { "#name": "name", "#plan": "plan" }, ExpressionAttributeValues: ownerValues } },
    ...(publish ? [{ Put: { TableName: toursTable, Item: { ...publicKey, name: { S: `${kit.artistName} EPK` }, plan: { S: plan }, ownerId: { S: userId }, epkTourId: ownerKey.tourId, updatedAt: { S: nowIso }, ...(verified?.verifiedAt ? { verifiedAt: { S: verified.verifiedAt }, verifiedMethod: { S: verified.method || "" }, ...(/^https:\/\//.test(verified.checkedUrl || "") ? { verifiedUrl: { S: String(verified.checkedUrl).slice(0, 600) } } : {}) } : {}) } } }] : []),
    ...(action === "unpublish" ? [{ Delete: { TableName: toursTable, Key: publicKey } }] : []),
    ...(versionItem ? [{ Put: { TableName: toursTable, Item: versionItem } }] : []),
    ...prunedVersions.map(version => ({ Delete: { TableName: toursTable, Key: { userId: { S: epkVersionPartition(userId) }, tourId: version.tourId } } })),
    ...(shareHash ? [{ Put: { TableName: toursTable, Item: { userId: { S: epkSharePartition }, tourId: { S: publicId }, name: { S: `${kit.artistName} private EPK` }, plan: { S: plan }, shareHash: { S: shareHash }, ownerId: { S: userId }, epkTourId: ownerKey.tourId, updatedAt: { S: nowIso } } } }] : [])
  ] }));
  const cleanup = await cleanupEpkMediaObjects(ownerKey, ownerPrefix, pendingMediaCleanup, [...retained, ...usedElsewhere]);
  if (publish && !wasPublished) await ops.bump({ epks: 1 });
  const publishedAt = publish ? nowIso : publishedNow ? existing.Item?.publishedAt?.S || "" : "";
  const draftChanged = action === "draft" && wasPublished && Boolean(publishedPlan) && publishedPlan !== plan;
  return reply(200, { epkId, label, publicId, published: publishedNow, publishedAt, draftChanged, updatedAt: nowIso, cleanupPending: cleanup.pending, shareUrl: epkShareLink(publicId) });
}

// EPK link previews (epk-share-preview.mjs). POST /epk/share-card: the artist's browser uploads the card it drew from the
// laminate (a users/<own prefix>/<uuid>.jpg upload, at most 300 KB) and turns the card on, or sends { off: true }.
async function epkShareCard(event) {
  const headers = corsHeaders(event.headers?.origin);
  const reply = (statusCode, data) => ({ statusCode, headers, body: JSON.stringify(data) });
  if (!allowedOrigins.has(event.headers?.origin)) return reply(403, { error: "Forbidden origin" });
  const userId = await getAuthenticatedUser(event);
  if (!userId) return reply(401, { error: "Authentication required." });
  const ownerPrefix = await mediaOwnerPrefixForUser(userId);
  if (!ownerPrefix) return reply(409, { error: "Account email could not be verified." });
  const data = parseJsonBody(event) || {}, epkId = epkIdOf(data.epkId);
  if (!epkId) return reply(400, { error: "Choose one of your EPKs." });
  const workspace = (await db.send(new GetItemCommand({ TableName: toursTable, Key: { userId: { S: userId }, tourId: { S: epkRecordId(epkId) } }, ConsistentRead: true }))).Item;
  const publicId = validEpkId(workspace?.publicId?.S) ? workspace.publicId.S : "";
  if (!publicId) return reply(409, { error: "Save the EPK before sharing it." });
  const cardRecordKey = { userId: { S: EPK_CARD_PARTITION }, tourId: { S: publicId } };
  const current = (await db.send(new GetItemCommand({ TableName: toursTable, Key: cardRecordKey, ConsistentRead: true }))).Item;
  if (current && current.ownerId?.S !== userId) return reply(409, { error: "This EPK link belongs to another account." });
  const previousKey = validCardKey(current?.cardKey?.S, ownerPrefix) ? current.cardKey.S : "";
  if (data.off === true) {
    // Kept as "off" (not deleted), so the builder remembers the artist's choice and doesn't draw a new card.
    await db.send(new PutItemCommand({ TableName: toursTable, Item: { ...cardRecordKey, ownerId: { S: userId }, off: { BOOL: true }, updatedAt: { S: new Date().toISOString() } } }));
    if (previousKey) await s3.send(new DeleteObjectCommand({ Bucket: mediaBucket, Key: previousKey })).catch(() => {});
    return reply(200, { shareCard: false, shareCardOff: true, shareCardSig: "", shareUrl: epkShareLink(publicId) });
  }
  const mediaKey = String(data.mediaKey || ""), sig = String(data.sig || "").toLowerCase();
  if (!validCardKey(mediaKey, ownerPrefix) || !/^[a-f0-9]{16,64}$/.test(sig)) return reply(400, { error: "The link preview couldn't be saved." });
  let head;
  try { head = await s3.send(new HeadObjectCommand({ Bucket: mediaBucket, Key: mediaKey })); }
  catch { return reply(400, { error: "The link preview couldn't be saved." }); }
  const size = Number(head.ContentLength || 0);
  if (size < 1000 || size > CARD_MAX_BYTES || (head.ContentType && !/^image\/jpeg$/i.test(head.ContentType))) return reply(400, { error: "The link preview couldn't be saved." });
  await db.send(new PutItemCommand({ TableName: toursTable, Item: { ...cardRecordKey, ownerId: { S: userId }, cardKey: { S: mediaKey }, sig: { S: sig }, updatedAt: { S: new Date().toISOString() } } }));
  if (previousKey && previousKey !== mediaKey) await s3.send(new DeleteObjectCommand({ Bucket: mediaBucket, Key: previousKey })).catch(() => {});
  return reply(200, { shareCard: true, shareCardSig: sig, shareUrl: epkShareLink(publicId) });
}

// The EPK preview a booking pitch shows (pitch-email.mjs bookingEpkPreview): the pitch's EPK and its link-preview card.
async function bookingEpkCard({ userId, epkItem, artistName }) {
  const publicId = epkItem?.publicId?.S || "";
  const card = validEpkId(publicId) ? (await db.send(new GetItemCommand({ TableName: toursTable, Key: { userId: { S: EPK_CARD_PARTITION }, tourId: { S: publicId } } }))).Item || null : null;
  return bookingEpkPreview({ epkItem, card, userId, artistName });
}

// GET /share/epk/<id> (the page link crawlers read) and GET /share/epk/<id>/card (the card picture). No Origin: crawlers
// send none.
async function epkSharePreview(event, publicId, wantsCard) {
  const notFound = { statusCode: 404, headers: { ...securityHeaders, "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" }, body: "Not found" };
  if (!validEpkId(publicId)) return notFound;
  const get = partition => db.send(new GetItemCommand({ TableName: toursTable, Key: { userId: { S: partition }, tourId: { S: publicId } } })).then(result => result.Item || null);
  const [card, published, shared] = await Promise.all([get(EPK_CARD_PARTITION), get(epkPublicPartition), get(epkSharePartition)]);
  const owner = published?.ownerId?.S || shared?.ownerId?.S || "";
  const cardOn = Boolean(owner) && card?.ownerId?.S === owner && Boolean(card?.cardKey?.S);
  if (wantsCard) {
    if (!cardOn) return notFound;
    const object = await s3.send(new GetObjectCommand({ Bucket: mediaBucket, Key: card.cardKey.S }));
    const bytes = Buffer.from(await object.Body.transformToByteArray());
    return { statusCode: 200, isBase64Encoded: true, headers: { ...securityHeaders, "content-type": "image/jpeg", "cache-control": "public, max-age=86400" }, body: bytes.toString("base64") };
  }
  const plan = published?.plan?.S || (cardOn ? shared?.plan?.S : "") || "";
  let kit = null;
  try { kit = plan ? JSON.parse(plan) : null; } catch { kit = null; }
  return epkSharePage({ id: publicId, kit, cardSig: cardOn ? card.sig?.S || "" : "" });
}

// The mailer's pages (mail-preferences.mjs): /mail/u/<token> unsubscribes, /mail/yes/<token> records a yes. No Origin
// and no session: mail apps and people outside DanzStak call these. Only a contact the sending script registered is
// changed; an unknown token gets the same page.
async function mailPreference(event, method, kind, token) {
  const language = mailLanguage(event.headers?.["accept-language"]);
  const now = new Date().toISOString();
  const { view, change } = mailAction(kind, method, now);
  if (change) {
    try {
      await db.send(new UpdateItemCommand({
        TableName: toursTable, Key: { userId: { S: MAIL_CONTACT_PARTITION }, tourId: { S: token } },
        UpdateExpression: change.status === "yes" ? "SET mailStatus = :status, yesAt = :at, updatedAt = :at" : "SET mailStatus = :status, unsubscribedAt = :at, updatedAt = :at",
        ConditionExpression: "attribute_exists(tourId)",
        ExpressionAttributeValues: { ":status": { S: change.status }, ":at": { S: now } }
      }));
    } catch (error) {
      if (error.name !== "ConditionalCheckFailedException") { console.error("Mail preference not saved", error.name || "UnknownError"); return { statusCode: 503, headers: { ...securityHeaders, "content-type": "text/plain; charset=utf-8", "cache-control": "no-store", "retry-after": "60" }, body: "Try again in a minute." }; }
    }
  }
  return mailPage({ token, view, language });
}

// GET /share/post/<id> (the page link crawlers read for danzstak.com/p/<id>) and GET /share/post/<id>/card (a Public
// post's own photo). No Origin: crawlers send none. post-share-preview.mjs decides what may show.
async function postSharePreview(postId, wantsCard) {
  const notFound = { statusCode: 404, headers: { ...securityHeaders, "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" }, body: "Not found" };
  if (!validPostId(postId)) return notFound;
  const item = (await db.send(new GetItemCommand({ TableName: postsTable, Key: { postId: { S: postId } } }))).Item || null;
  if (wantsCard) {
    const post = publicPostPreview(item);
    if (!post?.photoKey) return notFound;
    try {
      const object = await s3.send(new GetObjectCommand({ Bucket: mediaBucket, Key: post.photoKey }));
      const type = String(object.ContentType || "");
      if (Number(object.ContentLength || 0) > POST_CARD_MAX_BYTES || !/^image\/(jpeg|png|webp|gif)$/i.test(type)) return notFound;
      const bytes = Buffer.from(await object.Body.transformToByteArray());
      return { statusCode: 200, isBase64Encoded: true, headers: { ...securityHeaders, "content-type": type.toLowerCase(), "cache-control": "public, max-age=300" }, body: bytes.toString("base64") };
    } catch (error) { console.warn("Post card unavailable", error.name || "UnknownError"); return notFound; }
  }
  let authorName = "";
  if (publicPostPreview(item) && item.userEmail?.S) {
    try { authorName = (await loadFeedAuthorNames([item])).get(String(item.userEmail.S).trim().toLowerCase()) || ""; } catch (error) { console.warn("Post preview author lookup failed", error.name || "UnknownError"); }
  }
  return postSharePage({ id: postId, post: publicPostPreview(item, authorName) });
}

// GET /share/post/<id>/data (GROWTH part 1): a Public post for post.html, read by a visitor who isn't signed in. The same
// rule as the preview (publicPostPreview): anything not Public, in a Tribe, removed or unknown answers 404 alike.
async function postShareData(event, postId) {
  const headers = { ...corsHeaders(event.headers?.origin), "cache-control": "public, max-age=60" };
  const missing = { statusCode: 404, headers: { ...headers, "cache-control": "no-store" }, body: JSON.stringify({ error: "This post isn't public." }) };
  if (!validPostId(postId)) return missing;
  let item = null;
  try { item = (await db.send(new GetItemCommand({ TableName: postsTable, Key: { postId: { S: postId } } }))).Item || null; }
  catch (error) { console.warn("Public post read failed", error.name || "UnknownError"); return { statusCode: 503, headers: { ...headers, "cache-control": "no-store" }, body: JSON.stringify({ error: "Try again in a minute." }) }; }
  if (!publicPostPreview(item)) return missing;
  let authorName = "";
  if (item.userEmail?.S) {
    try { authorName = (await loadFeedAuthorNames([item])).get(String(item.userEmail.S).trim().toLowerCase()) || ""; } catch (error) { console.warn("Public post author lookup failed", error.name || "UnknownError"); }
  }
  return { statusCode: 200, headers, body: JSON.stringify({ post: publicPostData(postId, publicPostPreview(item, authorName)) }) };
}

// Task 20: the small "Verified artist on DanzStak" mark, dated, with how the act showed control of its page.
function verifiedMark(item) {
  return item?.verifiedAt?.S ? { at: item.verifiedAt.S, method: item.verifiedMethod?.S || "" } : null;
}

// The published kit as a visitor sees it, or null (Sigmund reads DanzStak's own EPKs here: epk-words.mjs).
async function publishedKit(publicId) {
  const { Item } = await db.send(new GetItemCommand({ TableName: toursTable, Key: { userId: { S: epkPublicPartition }, tourId: { S: publicId } } }));
  return Item ? epkForViewer(JSON.parse(Item.plan?.S || "{}"), true) : null;
}

async function publicEpk(event, publicId) {
  const headers = corsHeaders(event.headers?.origin);
  const reply = (statusCode, data) => ({ statusCode, headers, body: JSON.stringify(data) });
  if (!allowedOrigins.has(event.headers?.origin) || !/^[a-z0-9-]{3,64}$/i.test(publicId)) return reply(404, { error: "EPK not found." });
  const result = await db.send(new GetItemCommand({ TableName: toursTable, Key: { userId: { S: epkPublicPartition }, tourId: { S: publicId } } }));
  if (!result.Item) return reply(404, { error: "EPK not found." });
  const { kit, words } = await (await epkLanguages()).forReader(JSON.parse(result.Item.plan?.S || "{}"), { ownerId: result.Item.ownerId?.S, epk: epkOfTour(result.Item.epkTourId?.S), language: event.queryStringParameters?.lang });
  return reply(200, { kit: epkForViewer(kit, true), ...(words ? { words } : {}), updatedAt: result.Item.updatedAt?.S || "", shareUrl: epkShareLink(publicId), verified: verifiedMark(result.Item), publicId });
}

async function privateEpkShare(event, method, publicId = "") {
  const headers = corsHeaders(event.headers?.origin);
  const reply = (statusCode, data) => ({ statusCode, headers, body: JSON.stringify(data) });
  if (!allowedOrigins.has(event.headers?.origin)) return reply(404, { error: "EPK not found." });
  if (publicId) {
    const token = String(parseJsonBody(event)?.token || "");
    if (!/^[a-f0-9]{64}$/.test(token) || !/^[a-z0-9-]{3,64}$/i.test(publicId)) return reply(404, { error: "Private EPK link is invalid or has been revoked." });
    const result = await db.send(new GetItemCommand({ TableName: toursTable, Key: { userId: { S: epkSharePartition }, tourId: { S: publicId } }, ConsistentRead: true }));
    const storedHash = result.Item?.shareHash?.S || "";
    if (!epkShareTokenMatches(token, storedHash)) return reply(404, { error: "Private EPK link is invalid or has been revoked." });
    return reply(200, { kit: epkForViewer(JSON.parse(result.Item.plan?.S || "{}"), false, false), private: true, updatedAt: result.Item.updatedAt?.S || "", shareUrl: epkShareLink(publicId) });
  }
  const userId = await getAuthenticatedUser(event);
  if (!userId) return reply(401, { error: "Authentication required." });
  const data = parseJsonBody(event), action = String(data?.action || ""), epkId = epkIdOf(data?.epkId);
  if (!epkId) return reply(400, { error: "Choose one of your EPKs." });
  const ownerKey = { userId: { S: userId }, tourId: { S: epkRecordId(epkId) } };
  const existing = await db.send(new GetItemCommand({ TableName: toursTable, Key: ownerKey, ConsistentRead: true }));
  if (!existing.Item) return reply(404, { error: "Save the EPK before creating a private review link." });
  const id = /^[a-z0-9-]{3,64}$/.test(existing.Item.publicId?.S || "") ? existing.Item.publicId.S : "";
  if (!id) return reply(409, { error: "Save the EPK before creating a private review link." });
  const shareKey = { userId: { S: epkSharePartition }, tourId: { S: id } };
  if (action === "revoke") {
    await db.send(new TransactWriteItemsCommand({ TransactItems: [
      { Update: { TableName: toursTable, Key: ownerKey, UpdateExpression: "REMOVE shareHash", ConditionExpression: "attribute_exists(userId)" } },
      { Delete: { TableName: toursTable, Key: shareKey } }
    ] }));
    return reply(200, { privateShared: false });
  }
  if (action !== "create") return reply(400, { error: "Choose create or revoke." });
  const token = randomValue(), shareHash = sha256(`epk-share:${token}`), nowIso = new Date().toISOString();
  await db.send(new TransactWriteItemsCommand({ TransactItems: [
    { Update: { TableName: toursTable, Key: ownerKey, UpdateExpression: "SET shareHash = :hash, updatedAt = :updated", ConditionExpression: "attribute_exists(userId)", ExpressionAttributeValues: { ":hash": { S: shareHash }, ":updated": { S: nowIso } } } },
    { Put: { TableName: toursTable, Item: { ...shareKey, name: { S: `${existing.Item.name?.S || "Private EPK"} review` }, plan: { S: existing.Item.plan?.S || "{}" }, shareHash: { S: shareHash }, ownerId: { S: userId }, epkTourId: ownerKey.tourId, updatedAt: { S: nowIso } } } }
  ] }));
  return reply(200, { privateShared: true, publicId: id, token, shareUrl: epkShareLink(id) });
}

async function outreachEpkShare(event, method, shareId = "") {
  const headers = { ...corsHeaders(event.headers?.origin), "cache-control": "no-store, private", pragma: "no-cache" };
  const reply = (statusCode, data) => ({ statusCode, headers, body: JSON.stringify(data) });
  if (!allowedOrigins.has(event.headers?.origin)) return reply(404, { error: "EPK not found." });
  if (shareId) {
    const data = parseJsonBody(event), token = String(data?.token || ""), openId = String(data?.openId || "");
    if (!/^[a-f0-9]{32}$/.test(shareId) || !/^[a-f0-9]{64}$/.test(token) || !/^[a-f0-9-]{16,100}$/i.test(openId)) return reply(404, { error: "This booking EPK link is invalid or has expired." });
    let result = await db.send(new GetItemCommand({ TableName: toursTable, Key: { userId: { S: epkOutreachPartition }, tourId: { S: shareId } }, ConsistentRead: true }));
    let item = result.Item;
    if (!item || Number(item.expiresAt?.N || 0) <= now() || !epkOutreachTokenMatches(token, item.shareHash?.S || "")) return reply(404, { error: "This booking EPK link is invalid or has expired." });
    const openedAt = new Date().toISOString(), openHash = sha256(`epk-open:${shareId}:${openId}`), ownerId = item.ownerId?.S || "", outreachId = item.outreachId?.S || "";
    if (!ownerId || !/^[a-zA-Z0-9_-]{16,100}$/.test(outreachId)) return reply(404, { error: "This booking EPK link is invalid or has expired." });
    const values = { ":zero": { N: "0" }, ":one": { N: "1" }, ":opened": { S: openedAt }, ":hash": { S: openHash } };
    try {
      await db.send(new TransactWriteItemsCommand({ TransactItems: [
        { Update: { TableName: toursTable, Key: { userId: { S: epkOutreachPartition }, tourId: { S: shareId } }, UpdateExpression: "SET openCount = if_not_exists(openCount, :zero) + :one, firstOpenedAt = if_not_exists(firstOpenedAt, :opened), lastOpenedAt = :opened, lastOpenHash = :hash", ConditionExpression: "attribute_not_exists(lastOpenHash) OR lastOpenHash <> :hash", ExpressionAttributeValues: values } },
        { Update: { TableName: toursTable, Key: { userId: { S: ownerId }, tourId: { S: `${epkOutreachPrefix}${outreachId}` } }, UpdateExpression: "SET openCount = if_not_exists(openCount, :zero) + :one, firstOpenedAt = if_not_exists(firstOpenedAt, :opened), lastOpenedAt = :opened", ConditionExpression: "shareId = :shareId", ExpressionAttributeValues: { ":zero": values[":zero"], ":one": values[":one"], ":opened": values[":opened"], ":shareId": { S: shareId } } } }
      ] }));
    } catch (error) {
      if (error.name !== "TransactionCanceledException" && error.name !== "ConditionalCheckFailedException") throw error;
    }
    // Bell notice (owner 2026-11-17): "Club X opened your EPK", at most once per venue link per day, never for the artist's own opens.
    try {
      if (await getAuthenticatedUser(event).catch(() => "") !== ownerId) {
        const notice = bookingReplyNotice({ tableName: engagementNotificationsTable, artistEmail: await accountForSub(ownerId), outreachId, dedupe: `open-${openedAt.slice(0, 10).replace(/-/g, "")}`, venueName: item.venueName?.S, action: "opened", at: openedAt });
        if (notice) await db.send(new TransactWriteItemsCommand({ TransactItems: bookingNoticeWrites(notice, activityPushOutboxTable) })).catch(error => { if (error.name !== "ConditionalCheckFailedException" && error.name !== "TransactionCanceledException") throw error; }); // 16-F: bell + lock-screen push
      }
    } catch (error) { console.error("EPK open notice not saved:", error.name); }
    result = await db.send(new GetItemCommand({ TableName: toursTable, Key: { userId: { S: epkOutreachPartition }, tourId: { S: shareId } }, ConsistentRead: true }));
    item = result.Item;
    if (!item || Number(item.expiresAt?.N || 0) <= now() || !epkOutreachTokenMatches(token, item.shareHash?.S || "")) return reply(404, { error: "This booking EPK link is invalid or has expired." });
    // Task 20: venue links stop working while the artist's EPK is on an impersonation hold.
    // Spec 47 part 2: the hold is read from the EPK this link carries (older links carry the original EPK).
    const linkEpk = /^epk#[a-f0-9]{10}$/.test(item.epkTourId?.S || "") ? item.epkTourId.S : epkWorkspaceId;
    const ownerEpk = await db.send(new GetItemCommand({ TableName: toursTable, Key: { userId: { S: item.ownerId?.S || "-" }, tourId: { S: linkEpk } }, ConsistentRead: true }));
    if (ownerEpk.Item?.impersonationHold?.BOOL === true) return reply(404, { error: "This EPK is under review and not available right now." });
    const { kit, words } = await (await epkLanguages()).forReader(JSON.parse(item.plan?.S || "{}"), { ownerId, epk: epkOfTour(item.epkTourId?.S), language: event.queryStringParameters?.lang });
    return reply(200, {
      verified: verifiedMark(item),
      kit: epkForViewer(kit, true, false, item.allowPdf?.BOOL === true), ...(words ? { words } : {}),
      private: true,
      bookingShare: true,
      permissions: { allowPdf: item.allowPdf?.BOOL === true },
      disclosure: "The artist can see that this venue link was opened and when. DanzStak does not store who viewed it.",
      expiresAt: new Date(Number(item.expiresAt.N) * 1000).toISOString(),
      updatedAt: item.epkUpdatedAt?.S || ""
    });
  }

  const userId = await getAuthenticatedUser(event);
  if (!userId) return reply(401, { error: "Authentication required." });
  if (method === "GET") {
    const items = await queryAll({ TableName: toursTable, KeyConditionExpression: "userId = :user AND begins_with(tourId, :prefix)", ExpressionAttributeValues: { ":user": { S: userId }, ":prefix": { S: epkOutreachPrefix } }, ConsistentRead: true }, 500);
    return reply(200, { shares: items.map(item => ({ outreachId: String(item.outreachId?.S || item.tourId?.S?.slice(epkOutreachPrefix.length) || ""), venueKey: item.venueKey?.S || "", venueName: item.venueName?.S || "Venue", shareId: item.shareId?.S || "", openCount: Number(item.openCount?.N || 0), firstOpenedAt: item.firstOpenedAt?.S || "", lastOpenedAt: item.lastOpenedAt?.S || "", expiresAt: item.expiresAt?.N ? new Date(Number(item.expiresAt.N) * 1000).toISOString() : "", revoked: item.revoked?.BOOL === true, creditReturnedAt: item.creditReturnedAt?.S || "", epkId: item.epkId?.S || "main" })) });
  }
  const data = parseJsonBody(event), action = String(data?.action || "create"), venueKey = String(data?.venueKey || "").trim(), outreachId = String(data?.outreachId || "").trim();
  if (!/^[a-zA-Z0-9_-]{16,100}$/.test(outreachId) || !venueKey || venueKey.length > 240) return reply(400, { error: "Choose a saved venue and a valid outreach draft." });
  // Spec 47 part 2 ("Send with"): the pitch carries the EPK the artist picked; none means the original EPK (older pages).
  const epkId = epkIdOf(data?.epkId);
  if (!epkId) return reply(400, { error: "Choose one of your EPKs." });
  const ownerKey = { userId: { S: userId }, tourId: { S: epkRecordId(epkId) } }, mapKey = { userId: { S: userId }, tourId: { S: `${epkOutreachPrefix}${outreachId}` } };
  const [epkResult, workspaceResult, priorResult] = await Promise.all([
    db.send(new GetItemCommand({ TableName: toursTable, Key: ownerKey, ConsistentRead: true })),
    db.send(new GetItemCommand({ TableName: toursTable, Key: { userId: { S: userId }, tourId: { S: bookingWorkspaceId } }, ConsistentRead: true })),
    db.send(new GetItemCommand({ TableName: toursTable, Key: mapKey, ConsistentRead: true }))
  ]);
  if (!epkResult.Item || epkResult.Item.published?.BOOL !== true) return reply(409, { error: "Publish the EPK before creating a venue link." });
  // Spec 47: a venue gets the published EPK, never the draft the artist is still working on. Task 20: the act on that
  // published copy must be verified (the impersonation hold lives on the EPK record); revoking a link always works.
  const publishedCopy = validEpkId(epkResult.Item.publicId?.S) ? (await db.send(new GetItemCommand({ TableName: toursTable, Key: { userId: { S: epkPublicPartition }, tourId: { S: epkResult.Item.publicId.S } }, ConsistentRead: true }))).Item : null;
  if (!publishedCopy?.plan?.S) return reply(409, { error: "Publish the EPK before creating a venue link." });
  const verified = await artistVerificationService().gate({ userId, artistName: kitArtistName(publishedCopy), epkItem: epkResult.Item });
  if (!verified.ok && action !== "revoke") return reply(403, { error: verified.message, verification: verified.status, hold: verified.hold === true });
  let workspace = {}; try { workspace = JSON.parse(workspaceResult.Item?.plan?.S || "{}"); } catch { workspace = {}; }
  const venue = (workspace.venues || []).find(item => item?.venueKey === venueKey);
  if (!venue) return reply(404, { error: "Save this venue in the booking workspace first." });
  const oldShareId = priorResult.Item?.shareId?.S || "";
  if (action === "revoke") {
    if (!/^[a-f0-9]{32}$/.test(oldShareId)) return reply(200, { revoked: false });
    await db.send(new TransactWriteItemsCommand({ TransactItems: [
      { Delete: { TableName: toursTable, Key: mapKey } },
      { Delete: { TableName: toursTable, Key: { userId: { S: epkOutreachPartition }, tourId: { S: oldShareId } } } }
    ] }));
    return reply(200, { revoked: true });
  }
  if (action !== "create") return reply(400, { error: "Choose create or revoke." });
  const token = randomValue(), newShareId = randomBytes(16).toString("hex"), shareHash = sha256(`epk-outreach:${token}`), createdAt = new Date().toISOString(), expiresAt = now() + 45 * 86400, allowPdf = data?.allowPdf === true;
  const publicItem = { userId: { S: epkOutreachPartition }, tourId: { S: newShareId }, ownerId: { S: userId }, outreachId: { S: outreachId }, venueKey: { S: venueKey }, venueName: { S: String(venue.name || "Venue").slice(0, 160) }, plan: { S: publishedCopy.plan.S }, shareHash: { S: shareHash }, epkUpdatedAt: { S: publishedCopy.updatedAt?.S || epkResult.Item.updatedAt?.S || createdAt }, allowPdf: { BOOL: allowPdf }, openCount: { N: "0" }, createdAt: { S: createdAt }, expiresAt: { N: String(expiresAt) }, epkId: { S: epkId }, epkTourId: { S: epkRecordId(epkId) }, ...(verified.verifiedAt ? { verifiedAt: { S: verified.verifiedAt }, verifiedMethod: { S: verified.method || "" } } : {}) };
  const ownerItem = { ...mapKey, outreachId: { S: outreachId }, shareId: { S: newShareId }, venueKey: { S: venueKey }, venueName: publicItem.venueName, allowPdf: { BOOL: allowPdf }, openCount: { N: "0" }, createdAt: { S: createdAt }, expiresAt: { N: String(expiresAt) }, epkId: { S: epkId } };
  const transaction = [
    { Put: { TableName: toursTable, Item: publicItem } },
    { Put: { TableName: toursTable, Item: ownerItem } }
  ];
  if (/^[a-f0-9]{32}$/.test(oldShareId) && oldShareId !== newShareId) transaction.push({ Delete: { TableName: toursTable, Key: { userId: { S: epkOutreachPartition }, tourId: { S: oldShareId } } } });
  await db.send(new TransactWriteItemsCommand({ TransactItems: transaction }));
  return reply(200, { outreachId, venueKey, epkId, shareId: newShareId, shareUrl: `https://danzstak.com/epk.html?outreach=${newShareId}#token=${token}`, expiresAt: new Date(expiresAt * 1000).toISOString(), permissions: { allowPdf } });
}

function reviewTargetsFromPublishedEpk(item) {
  if (!item?.ownerId?.S || !item?.plan?.S) return [];
  let kit;
  try { kit = JSON.parse(item.plan.S); } catch { return []; }
  const artistUserId = item.ownerId.S, artistName = String(kit.artistName || "Artist").trim().slice(0, 120);
  const makeTargets = (targetType, values) => {
    const seen = new Set();
    return (Array.isArray(values) ? values : []).slice(0, 20).map(value => {
      const label = typeof value === "string" ? value.trim().slice(0, 300) : "";
      const normalized = label.toLowerCase();
      if (!label || seen.has(normalized)) return null;
      seen.add(normalized);
      const targetId = reviewTargetId(targetType, artistUserId, label);
      return targetId ? { targetType, targetId, artistUserId, artistName, title: label, detail: targetType === "show" ? "Show" : "Release" } : null;
    }).filter(Boolean);
  };
  return [
    ...makeTargets("show", kit.notableShows),
    ...makeTargets("release", kit.releases)
  ];
}

async function publishedReviewTargets(publicId) {
  if (!/^[a-z0-9-]{3,64}$/.test(publicId)) return [];
  const result = await db.send(new GetItemCommand({
    TableName: toursTable,
    Key: { userId: { S: epkPublicPartition }, tourId: { S: publicId } },
    ConsistentRead: true
  }));
  return reviewTargetsFromPublishedEpk(result.Item);
}

async function reviewableTargets(event) {
  const headers = corsHeaders(event.headers?.origin), reply = (statusCode, data) => ({ statusCode, headers, body: JSON.stringify(data) });
  if (!allowedOrigins.has(event.headers?.origin)) return reply(403, { error: "Forbidden origin" });
  const userId = await getAuthenticatedUser(event);
  const publicId = String(event.queryStringParameters?.artist || "").trim().toLowerCase();
  const targets = await publishedReviewTargets(publicId);
  if (!targets.length) return reply(404, { error: "This artist has no published shows or releases available for review." });
  if (userId) {
    const viewerEmail = await accountForSub(userId), artistEmail = await accountForSub(targets[0].artistUserId);
    if (!viewerEmail || !artistEmail || await isBlockedPair(viewerEmail, artistEmail)) return reply(404, { error: "Review targets are not available." });
  }
  return reply(200, { artistPublicId: publicId, artistName: targets[0].artistName, canReview: Boolean(userId && userId !== targets[0].artistUserId), targets: targets.map(({ artistUserId: _artistUserId, ...target }) => target) });
}

function reviewRecordKeys(review) {
  const suffix = `${review.createdAt}#${review.reviewId}`;
  return [
    { pk: { S: `REVIEW#${review.reviewId}` }, sk: { S: "META" } },
    { pk: { S: `UNIQUE#${review.authorUserId}#${review.targetType}#${review.targetId}` }, sk: { S: "LOCK" } },
    { pk: { S: "REVIEWS" }, sk: { S: suffix } },
    { pk: { S: `TARGET#${review.targetType}#${review.targetId}` }, sk: { S: suffix } },
    { pk: { S: `ARTIST#${review.artistUserId}` }, sk: { S: suffix } },
    { pk: { S: `AUTHOR#${review.authorUserId}` }, sk: { S: suffix } }
  ];
}

async function reviewItemsByKeys(keys) {
  const ordered = [], lookup = new Map();
  for (let offset = 0; offset < keys.length; offset += 100) {
    let pending = keys.slice(offset, offset + 100).map(reviewId => ({ pk: { S: `REVIEW#${reviewId}` }, sk: { S: "META" } }));
    for (let attempt = 0; pending.length && attempt < 4; attempt += 1) {
      const result = await db.send(new BatchGetItemCommand({ RequestItems: { [reviewsTable]: { Keys: pending, ConsistentRead: true } } }));
      for (const item of result.Responses?.[reviewsTable] || []) lookup.set(item.reviewId?.S || "", item);
      pending = result.UnprocessedKeys?.[reviewsTable]?.Keys || [];
    }
  }
  for (const id of keys) if (lookup.has(id)) ordered.push(lookup.get(id));
  return ordered;
}

async function visibleReviewViews(items, viewerId, surface = "") {
  const viewerEmail = viewerId ? await accountForSub(viewerId) : "";
  if (viewerId && !viewerEmail) return [];
  const views = [], emailByUser = new Map(viewerId ? [[viewerId, viewerEmail]] : []), targetsByArtist = new Map();
  const emailFor = async userId => {
    if (!emailByUser.has(userId)) emailByUser.set(userId, await accountForSub(userId));
    return emailByUser.get(userId);
  };
  for (const item of items) {
    if (surface && item.hiddenPlacements?.SS?.includes(surface)) continue;
    const view = reviewEntityToView(item);
    if (!view) continue;
    if (!targetsByArtist.has(view.artistPublicId)) targetsByArtist.set(view.artistPublicId, await publishedReviewTargets(view.artistPublicId));
    if (!targetsByArtist.get(view.artistPublicId).some(target => target.targetType === view.targetType && target.targetId === view.targetId)) continue;
    const authorEmail = await emailFor(view.authorUserId), artistEmail = await emailFor(view.artistUserId);
    if (!authorEmail || !artistEmail) continue;
    if (viewerEmail && (await isBlockedPair(viewerEmail, authorEmail) || await isBlockedPair(viewerEmail, artistEmail))) continue;
    const profile = await db.send(new GetItemCommand({ TableName: settingsTable, Key: { userEmail: { S: authorEmail } }, ProjectionExpression: "profileName, profileAvatarKey", ConsistentRead: true }));
    views.push({ ...view, authorName: String(profile.Item?.profileName?.S || "DanzStak member").slice(0, 80), authorAvatar: profile.Item?.profileAvatarKey?.S ? signedMediaUrl(profile.Item.profileAvatarKey.S, 3600) : "", ownedByViewer: view.authorUserId === viewerId });
  }
  return views;
}

async function listReviews(event) {
  const headers = corsHeaders(event.headers?.origin), reply = (statusCode, data) => ({ statusCode, headers, body: JSON.stringify(data) });
  if (!allowedOrigins.has(event.headers?.origin)) return reply(403, { error: "Forbidden origin" });
  const userId = await getAuthenticatedUser(event);
  const targetType = String(event.queryStringParameters?.targetType || "").trim().toLowerCase();
  const targetId = String(event.queryStringParameters?.targetId || "").trim().toLowerCase();
  const artistPublicId = String(event.queryStringParameters?.artist || "").trim().toLowerCase();
  const surface = new Set(["epk", "news", "mix", "target"]).has(String(event.queryStringParameters?.surface || "").trim().toLowerCase()) ? String(event.queryStringParameters.surface).trim().toLowerCase() : "";
  let partition = "REVIEWS";
  if (targetType || targetId) {
    if (!reviewTargetTypes.has(targetType) || !reviewIdPattern.test(targetId)) return reply(400, { error: "Choose a valid show or release." });
    partition = `TARGET#${targetType}#${targetId}`;
  } else if (artistPublicId) {
    const targets = await publishedReviewTargets(artistPublicId);
    if (!targets.length) return reply(404, { error: "Artist not found." });
    partition = `ARTIST#${targets[0].artistUserId}`;
  }
  const result = await db.send(new QueryCommand({ TableName: reviewsTable, KeyConditionExpression: "pk = :pk", ExpressionAttributeValues: { ":pk": { S: partition } }, ProjectionExpression: "reviewId", ScanIndexForward: false, Limit: 50, ConsistentRead: true }));
  const reviewIds = (result.Items || []).map(item => item.reviewId?.S || "").filter(reviewId => reviewIdPattern.test(reviewId));
  return reply(200, { reviews: await visibleReviewViews(await reviewItemsByKeys(reviewIds), userId, surface) });
}

async function createReview(event) {
  const headers = corsHeaders(event.headers?.origin), reply = (statusCode, data) => ({ statusCode, headers, body: JSON.stringify(data) });
  if (!allowedOrigins.has(event.headers?.origin)) return reply(403, { error: "Forbidden origin" });
  const authorUserId = await getAuthenticatedUser(event);
  if (!authorUserId) return reply(401, { error: "Authentication required." });
  const draft = cleanReviewDraft(parseJsonBody(event));
  if (!draft) return reply(400, { error: "Choose a published show or release and write a review between 10 and 5,000 characters. Review media is not available yet." });
  const targets = await publishedReviewTargets(draft.artistPublicId), target = targets.find(item => item.targetType === draft.targetType && item.targetId === draft.targetId);
  if (!target) return reply(404, { error: "That show or release is no longer available for review." });
  if (target.artistUserId === authorUserId) return reply(403, { error: "Artists cannot review their own show or release." });
  const [authorEmail, artistEmail] = await Promise.all([accountForSub(authorUserId), accountForSub(target.artistUserId)]);
  if (!authorEmail || !artistEmail) return reply(409, { error: "The member accounts could not be verified." });
  if (await isBlockedPair(authorEmail, artistEmail)) return reply(403, { error: "You cannot review this artist." });
  const reviewId = sha256(`review:${authorUserId}:${target.targetType}:${target.targetId}`).slice(0, 32), createdAt = new Date().toISOString();
  const review = { reviewId, authorUserId, artistUserId: target.artistUserId, artistPublicId: draft.artistPublicId, targetType: target.targetType, targetId: target.targetId, targetTitle: target.title, targetDetail: target.detail, body: draft.body, createdAt, updatedAt: createdAt };
  const [entityKey, uniqueKey, ...indexKeys] = reviewRecordKeys(review);
  const entity = { ...entityKey, entityType: { S: "review" }, reviewId: { S: reviewId }, authorUserId: { S: authorUserId }, artistUserId: { S: target.artistUserId }, artistPublicId: { S: draft.artistPublicId }, targetType: { S: target.targetType }, targetId: { S: target.targetId }, targetTitle: { S: target.title }, targetDetail: { S: target.detail }, body: { S: draft.body }, createdAt: { S: createdAt }, updatedAt: { S: createdAt } };
  const indexItem = key => ({ ...key, entityType: { S: "review-index" }, reviewId: { S: reviewId }, createdAt: { S: createdAt } });
  try {
    await db.send(new TransactWriteItemsCommand({ TransactItems: [
      { Put: { TableName: reviewsTable, Item: entity, ConditionExpression: "attribute_not_exists(pk)" } },
      { Put: { TableName: reviewsTable, Item: { ...uniqueKey, entityType: { S: "review-unique" }, reviewId: { S: reviewId } }, ConditionExpression: "attribute_not_exists(pk)" } },
      ...indexKeys.map(key => ({ Put: { TableName: reviewsTable, Item: indexItem(key), ConditionExpression: "attribute_not_exists(pk)" } }))
    ] }));
  } catch (error) {
    if (error.name === "TransactionCanceledException" || error.name === "ConditionalCheckFailedException") return reply(409, { error: "You already reviewed this show or release. Edit your existing review instead." });
    throw error;
  }
  return reply(201, { review: { ...review, authorName: "You", authorAvatar: "", ownedByViewer: true } });
}

async function updateReview(event, reviewId) {
  const headers = corsHeaders(event.headers?.origin), reply = (statusCode, data) => ({ statusCode, headers, body: JSON.stringify(data) });
  if (!allowedOrigins.has(event.headers?.origin)) return reply(403, { error: "Forbidden origin" });
  const userId = await getAuthenticatedUser(event);
  if (!userId) return reply(401, { error: "Authentication required." });
  const data = parseJsonBody(event), body = data?.body;
  if (data?.action === "remove_from_here") {
    const surface = String(data.surface || "").trim().toLowerCase();
    if (!new Set(["epk", "news", "mix", "target"]).has(surface)) return reply(400, { error: "Choose where to remove this review." });
    try {
      await db.send(new UpdateItemCommand({ TableName: reviewsTable, Key: { pk: { S: `REVIEW#${reviewId}` }, sk: { S: "META" } }, UpdateExpression: "SET updatedAt = :updated ADD hiddenPlacements :surface", ConditionExpression: "authorUserId = :author", ExpressionAttributeValues: { ":surface": { SS: [surface] }, ":updated": { S: new Date().toISOString() }, ":author": { S: userId } } }));
      return reply(200, { removedFrom: surface, reviewId });
    } catch (error) {
      if (error.name === "ConditionalCheckFailedException") return reply(404, { error: "Review not found." });
      throw error;
    }
  }
  if (typeof body !== "string" || body.trim().length < 10 || body.trim().length > 5000 || Buffer.byteLength(body.trim(), "utf8") > 12000) return reply(400, { error: "Write a review between 10 and 5,000 characters." });
  try {
    const result = await db.send(new UpdateItemCommand({ TableName: reviewsTable, Key: { pk: { S: `REVIEW#${reviewId}` }, sk: { S: "META" } }, UpdateExpression: "SET body = :body, updatedAt = :updated", ConditionExpression: "authorUserId = :author", ExpressionAttributeValues: { ":body": { S: body.trim() }, ":updated": { S: new Date().toISOString() }, ":author": { S: userId } }, ReturnValues: "ALL_NEW" }));
    return reply(200, { review: { ...reviewEntityToView(result.Attributes), ownedByViewer: true } });
  } catch (error) {
    if (error.name === "ConditionalCheckFailedException") return reply(404, { error: "Review not found." });
    throw error;
  }
}

async function deleteReview(event, reviewId) {
  const headers = corsHeaders(event.headers?.origin), reply = (statusCode, data) => ({ statusCode, headers, body: JSON.stringify(data) });
  if (!allowedOrigins.has(event.headers?.origin)) return reply(403, { error: "Forbidden origin" });
  const userId = await getAuthenticatedUser(event);
  if (!userId) return reply(401, { error: "Authentication required." });
  const result = await db.send(new GetItemCommand({ TableName: reviewsTable, Key: { pk: { S: `REVIEW#${reviewId}` }, sk: { S: "META" } }, ConsistentRead: true }));
  const review = reviewEntityToView(result.Item);
  if (!review || review.authorUserId !== userId) return reply(404, { error: "Review not found." });
  const keys = reviewRecordKeys(review);
  await db.send(new TransactWriteItemsCommand({ TransactItems: keys.map(key => ({ Delete: { TableName: reviewsTable, Key: key } })) }));
  return reply(200, { deleted: true, reviewId });
}

// Same list as BOOKING_STATUSES in booking-pipeline.mjs (test-booking-pipeline-stages.cjs keeps them equal).
const bookingPipelineStatuses = new Set(["Not contacted", "Email prepared", "Email sent", "Reply received", "Interested", "Negotiating", "Date proposed", "Confirmed", "Played", "Declined", "No response"]);
const legacyBookingStatuses = new Map([["Research", "Not contacted"], ["Ready to pitch", "Email prepared"], ["Contacted", "Email sent"], ["In conversation", "Reply received"], ["Hold", "Interested"]]);

function cleanTourBudget(value) {
  const source = value && typeof value === "object" && !Array.isArray(value) ? value : {};
  const number = (input, maximum = 1000000) => Math.max(0, Math.min(maximum, Number.isFinite(Number(input)) ? Number(input) : 0));
  const integer = (input, maximum = 10000) => Math.round(number(input, maximum));
  const text = (input, maximum = 120) => typeof input === "string" ? input.trim().slice(0, maximum) : "";
  const date = input => typeof input === "string" && /^\d{4}-\d{2}-\d{2}$/.test(input) && !Number.isNaN(Date.parse(`${input}T12:00:00Z`)) ? input : "";
  const currency = /^[A-Z]{3}$/.test(String(source.currency || "").toUpperCase()) ? String(source.currency).toUpperCase() : "USD";
  const departOn = date(source.departOn), returnBy = date(source.returnBy);
  const durationDays = departOn && returnBy ? Math.max(1, Math.min(365, Math.floor((Date.parse(`${returnBy}T12:00:00Z`) - Date.parse(`${departOn}T12:00:00Z`)) / 86400000) + 1)) : Math.max(1, integer(source.durationDays, 365));
  return {
    name: text(source.name, 100), departOn, returnBy, durationDays,
    distanceKm: number(source.distanceKm, 200000), vehicleType: text(source.vehicleType, 80),
    fuelLitersPer100Km: number(source.fuelLitersPer100Km, 100), fuelPricePerLiter: number(source.fuelPricePerLiter, 100),
    tolls: number(source.tolls), parking: number(source.parking), vehicleRental: number(source.vehicleRental),
    nights: integer(source.nights, 365), rooms: integer(source.rooms, 100), roomRate: number(source.roomRate, 10000),
    people: Math.max(1, integer(source.people, 200)), mealPerPersonDay: number(source.mealPerPersonDay, 1000),
    equipment: number(source.equipment), crew: number(source.crew), miscellaneous: number(source.miscellaneous),
    contingencyPercent: Math.min(100, number(source.contingencyPercent, 100)),
    confirmedRevenue: number(source.confirmedRevenue, 10000000), potentialRevenue: number(source.potentialRevenue, 10000000), currency
  };
}

function tourBudgetEstimate(tour, bookingEmailCount = 0, venues = []) {
  const fuel = tour.distanceKm / 100 * tour.fuelLitersPer100Km * tour.fuelPricePerLiter;
  const accommodation = tour.nights * tour.rooms * tour.roomRate;
  const meals = tour.people * tour.durationDays * tour.mealPerPersonDay;
  const transportation = fuel + tour.tolls + tour.parking + tour.vehicleRental;
  const base = transportation + accommodation + meals + tour.equipment + tour.crew + tour.miscellaneous;
  const contingency = base * tour.contingencyPercent / 100;
  const bookingEmailsUsd = Math.max(0, Math.trunc(bookingEmailCount)) * 3.65; // one booking email, all-in (owner 2026-11-30)
  const bookingEmails = tour.currency === "USD" ? bookingEmailsUsd : 0;
  const fees = venues.filter(venue => venue.booking?.feeCurrency === tour.currency).map(venue => ({ status: legacyBookingStatuses.get(venue.booking?.stage) || venue.booking?.status || venue.booking?.stage || "Not contacted", amount: Math.max(0, Number(venue.booking?.performanceFee) || 0) }));
  const confirmedRevenue = Math.max(tour.confirmedRevenue, fees.filter(item => item.status === "Confirmed").reduce((sum, item) => sum + item.amount, 0));
  const potentialRevenue = Math.max(tour.potentialRevenue, fees.filter(item => !["Declined", "No response"].includes(item.status)).reduce((sum, item) => sum + item.amount, 0));
  const total = base + contingency + bookingEmails;
  return { fuel, transportation, accommodation, meals, contingency, bookingEmails, bookingEmailsUsd, total, confirmedRevenue, potentialRevenue, confirmedProfit: confirmedRevenue - total, potentialProfit: potentialRevenue - total, breakEvenRevenue: total, currency: tour.currency };
}

// Venue freshness (task 07): shared, privacy-safe signals per venue. A read failure never blocks discovery.
async function venueSignals(venueKeys) {
  const keys = [...new Set(venueKeys.filter(validSignalVenueKey))], found = new Map();
  try {
    for (let offset = 0; offset < keys.length; offset += 100) {
      let request = keys.slice(offset, offset + 100).map(venueSignalKey);
      for (let attempt = 0; request.length && attempt < 3; attempt += 1) {
        const result = await db.send(new BatchGetItemCommand({ RequestItems: { [toursTable]: { Keys: request } } }));
        for (const item of result.Responses?.[toursTable] || []) found.set(item.tourId.S, signalFromItem(item));
        request = result.UnprocessedKeys?.[toursTable]?.Keys || [];
      }
    }
  } catch (error) { console.error("Venue signals unavailable:", error.name); }
  return found;
}
async function withVenueFreshness(venues, { sort = true } = {}) {
  const signals = await venueSignals(venues.map(venue => venue?.venueKey || "")), now = Date.now();
  const annotated = venues.map(venue => ({ ...venue, freshness: freshness(signals.get(venue?.venueKey) || {}, now) }));
  return sort ? sortByFreshness(annotated) : annotated;
}
async function recordVenueSignal(venueKey, kind, at = new Date().toISOString()) {
  const update = signalUpdate(toursTable, venueKey, kind, at);
  if (!update) return;
  try { await db.send(new UpdateItemCommand(update)); }
  catch (error) { if (error.name !== "ConditionalCheckFailedException") console.error("Venue signal not recorded:", error.name); }
}

// "This club closed" / "Changed booker": one report per member, venue and kind; owner-reviewable (review-venue-reports.ps1).
async function bookingVenueReport(userId, data, reply) {
  const report = cleanReport(data);
  if (report.error) return reply(400, { error: report.error });
  const workspace = await db.send(new GetItemCommand({ TableName: toursTable, Key: { userId: { S: userId }, tourId: { S: bookingWorkspaceId } }, ConsistentRead: true }));
  let saved = {}; try { saved = JSON.parse(workspace.Item?.plan?.S || "{}"); } catch { saved = {}; }
  const venue = (Array.isArray(saved.venues) ? saved.venues : []).find(item => item?.venueKey === report.venueKey);
  if (!venue) return reply(409, { error: "Save this venue to your booking list before reporting a change." });
  const at = new Date().toISOString(), reportKey = { userId: { S: VENUE_REPORT_OWNER }, tourId: { S: `${report.venueKey}#${report.kind}#${createHash("sha256").update(userId).digest("hex").slice(0, 16)}` } };
  const item = { ...reportKey, venueKey: { S: report.venueKey }, venueName: { S: String(venue.name || "Venue").slice(0, 160) }, kind: { S: report.kind }, reporterId: { S: userId }, status: { S: "pending" }, createdAt: { S: at }, ...(report.email ? { contactEmail: { S: report.email } } : {}), ...(report.url ? { contactUrl: { S: report.url } } : {}), ...(report.note ? { note: { S: report.note } } : {}) };
  const items = [{ Put: { TableName: toursTable, Item: item, ConditionExpression: "attribute_not_exists(userId)" } }];
  if (report.kind === "closed") items.push({ Update: { TableName: toursTable, Key: venueSignalKey(report.venueKey), UpdateExpression: "ADD closedReports :one SET closedReportedAt = :at", ExpressionAttributeValues: { ":one": { N: "1" }, ":at": { S: at } } } });
  try { await db.send(new TransactWriteItemsCommand({ TransactItems: items })); }
  catch (error) {
    const existing = await db.send(new GetItemCommand({ TableName: toursTable, Key: reportKey, ConsistentRead: true }));
    if (existing.Item) return reply(200, { reported: true, alreadyReported: true });
    throw error;
  }
  const signal = (await venueSignals([report.venueKey])).get(report.venueKey) || {};
  return reply(201, { reported: true, alreadyReported: false, freshness: freshness(signal, Date.now()) });
}

// Route-aware date picker (task 07-D): suggests dates only; nothing is saved or sent here.
// Ordering uses estimated drive times; the chosen order is then checked against real road
// legs from Amazon Location (CalculateRoutes). If routing fails, the estimate is returned.
async function roadLegs(points) {
  const legs = [];
  for (let start = 0; start < points.length - 1; start += 20) {
    const chunk = points.slice(start, Math.min(points.length, start + 21));
    const route = await geoRoutes.send(new CalculateRoutesCommand({ Origin: chunk[0], Destination: chunk.at(-1), Waypoints: chunk.slice(1, -1).map(Position => ({ Position })), TravelMode: "Car", LegAdditionalFeatures: ["Summary"] }));
    const found = route?.Routes?.[0]?.Legs || [];
    if (found.length !== chunk.length - 1) return null;
    for (const leg of found) {
      const overview = leg.VehicleLegDetails?.Summary?.Overview, meters = Number(overview?.Distance), seconds = Number(overview?.Duration);
      if (!Number.isFinite(meters) || !Number.isFinite(seconds)) return null;
      legs.push({ miles: meters / 1609.344, hours: seconds / 3600 });
    }
  }
  return legs;
}

// OWN-SHOWS: add, edit or delete a show booked outside DanzStak (Music HQ calendar). Read-modify-write on the
// same booking workspace record, guarded by its revision; nothing is sent to anyone.
async function bookingOwnShow(userId, data, reply) {
  const Key = { userId: { S: userId }, tourId: { S: bookingWorkspaceId } };
  const workspace = await db.send(new GetItemCommand({ TableName: toursTable, Key, ConsistentRead: true }));
  const currentRevision = workspace.Item?.revision?.S || "";
  if (typeof data.revision === "string" && data.revision && data.revision !== currentRevision) return reply(409, { error: "Your calendar changed on another device. Reload it, then try again." });
  let saved = {}; try { saved = workspace.Item?.plan?.S ? JSON.parse(workspace.Item.plan.S) : {}; } catch { return reply(409, { error: "Your saved booking workspace needs to be reloaded before editing." }); }
  if (!saved || typeof saved !== "object" || Array.isArray(saved)) saved = {};
  const result = applyOwnShowOp(saved.ownShows, data, () => `own_${randomUUID().replace(/-/g, "").slice(0, 12)}`);
  if (result.error) return reply(result.status || 400, { error: result.error });
  const at = new Date().toISOString(), revision = randomUUID();
  const plan = JSON.stringify({ venues: [], artist: {}, tour: cleanTourBudget({}), ...saved, ownShows: result.shows });
  if (Buffer.byteLength(plan, "utf8") > 250000) return reply(400, { error: "Workspace is too large. Export a copy and reduce the list." });
  try {
    await db.send(new PutItemCommand({ TableName: toursTable, Item: { ...(workspace.Item || {}), ...Key, name: { S: "Booking workspace" }, plan: { S: plan }, revision: { S: revision }, updatedAt: { S: at } }, ConditionExpression: currentRevision ? "revision = :revision" : "attribute_not_exists(userId)", ...(currentRevision ? { ExpressionAttributeValues: { ":revision": { S: currentRevision } } } : {}) }));
  } catch (error) {
    if (error.name === "ConditionalCheckFailedException") return reply(409, { error: "Your calendar changed on another device. Reload it, then try again." });
    throw error;
  }
  return reply(200, { ownShows: result.shows, ...(result.show ? { show: result.show } : {}), revision });
}

// The member's own shows, pitches and follow-ups, for "what should I do this week" (sigmund-manager.mjs). Read only.
async function sigmundDesk(userId, today) {
  const [workspace, sends, replies] = await Promise.all([db.send(new GetItemCommand({ TableName: toursTable, Key: { userId: { S: userId }, tourId: { S: bookingWorkspaceId } }, ConsistentRead: true })), bookingSendItems(userId),
    queryAll({ TableName: toursTable, KeyConditionExpression: "userId = :userId AND begins_with(tourId, :prefix)", ExpressionAttributeValues: { ":userId": { S: userId }, ":prefix": { S: "TOUR_MANAGER#BOOKING_REPLY#" } } }).catch(() => null)]);
  let saved = {}; try { saved = JSON.parse(workspace.Item?.plan?.S || "{}"); } catch { saved = {}; }
  const tests = testVenues(sends), venues = withPipeline(Array.isArray(saved.venues) ? saved.venues : [], venueEvents(sends)).filter(venue => !tests.has(venue.venueKey));
  return deskItem(deskFacts({ venues, ownShows: storedOwnShows(saved.ownShows), followedUp: new Set(sends.filter(item => item.followUpTo?.S).map(item => item.venueKey?.S)), answers: replies && clubAnswers(sends, replies), today }));
}

// The clubs picked in his chat (sigmund-run.mjs). The chat only hears which ones have a booking address; The Stage gets the clubs as a search there would give them.
async function pickedRows(keys, fields = null) {
  if (!keys.length) return [];
  const got = await Promise.all(keys.map(key => db.send(new GetItemCommand({ TableName: venueDirectoryTable, Key: { venueKey: { S: key } }, ...(fields ? { ProjectionExpression: fields } : {}) }))));
  return got.filter(one => one.Item).map(one => Object.fromEntries(Object.entries(one.Item).map(([field, value]) => [field, sv(value)])));
}
const clubsWithMail = async keys => new Set((await pickedRows(keys, "venueKey, email")).filter(row => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(row.email || "")).map(row => row.venueKey));
async function pickedClubs(userId, keys) {
  const venues = stageVenues(await pickedRows(keys));
  if (!await memberHasEpk(userId)) return stripBookingContacts({ venues }).venues;
  if (isHouseAccount(userId)) await houseOpens(userId, venues.filter(venue => venue.emails.length));
  return venues;
}
// "not chrges ever on the eroticon and danzstak account for any product" (owner): on their own two accounts a picked club's contact is open and there are emails enough for it.
async function houseOpens(userId, venues) {
  const at = new Date().toISOString();
  await Promise.all(venues.map(({ venueKey }) => db.send(new PutItemCommand({ TableName: toursTable, Item: { userId: { S: userId }, tourId: { S: `TOUR_MANAGER#CONTACT_UNLOCK#${venueKey}` }, venueKey: { S: venueKey }, status: { S: "active" }, paymentMethod: { S: "house" }, createdAt: { S: at } }, ConditionExpression: "attribute_not_exists(userId)" })).catch(error => { if (error?.name !== "ConditionalCheckFailedException") throw error; })));
  if (venues.length) await db.send(new UpdateItemCommand({ TableName: toursTable, Key: { userId: { S: userId }, tourId: { S: "TOUR_MANAGER#BOOKING_EMAIL_CREDITS" } }, UpdateExpression: "ADD credits :more, includedCredits :more SET updatedAt = :at", ConditionExpression: "attribute_not_exists(credits) OR credits < :need", ExpressionAttributeValues: { ":more": { N: "20" }, ":need": { N: String(venues.length) }, ":at": { S: at } } })).catch(error => { if (error?.name !== "ConditionalCheckFailedException") throw error; });
}

// Sigmund lines up the clubs the member ticked (sigmund-booking.mjs): their own saved clubs, their own published EPK, their own dates taken.
async function sigmundRun(userId, ask) {
  const workspace = await db.send(new GetItemCommand({ TableName: toursTable, Key: { userId: { S: userId }, tourId: { S: bookingWorkspaceId } }, ConsistentRead: true }));
  let saved = {}; try { saved = JSON.parse(workspace.Item?.plan?.S || "{}"); } catch { saved = {}; }
  const venues = withPipeline(Array.isArray(saved.venues) ? saved.venues : [], venueEvents(await bookingSendItems(userId))), picked = pickClubs(venues, ask, new Date().toISOString().slice(0, 10));
  if (picked.error) return picked;
  const link = String(saved.artist?.epk || ""), epkId = epkIdOf(ask.epk || "main"), { Item } = epkId ? await db.send(new GetItemCommand({ TableName: toursTable, Key: { userId: { S: userId }, tourId: { S: epkRecordId(epkId) } }, ConsistentRead: true })) : {}, kit = epkKitOf(Item);
  if (!kit || !/^https:\/\//.test(link) || !epkGate(Item).ready) return { status: 409, error: "Finish and publish your EPK first. Sigmund writes from it." };
  const homeText = String(ask.home || saved.artist?.hometown || "").trim().slice(0, 160); let home;
  if (!homeText) return { status: 400, error: "Add your home town so the route can start there." };
  try { const place = await geocodeTourPlace(homeText); home = { name: place.label, position: place.position }; } catch { return { status: 422, error: "Sigmund couldn't find your home town on the map. Try \"City, Country\"." }; }
  // A club saved without its place on the map is looked up by its address, a few at a time.
  const lost = picked.clubs.filter(venue => !Array.isArray(venue.position) && venue.address);
  await Promise.all(lost.map(async venue => { try { venue.position = (await geocodeTourPlace(venue.address)).position; } catch { /* listed as not placed */ } }));
  const run = planRun({ home, from: ask.from, to: ask.to, clubs: picked.clubs, venues, ownShows: storedOwnShows(saved.ownShows) });
  return run.error ? { status: 400, ...run } : { ...run, act: String(kit.artistName || saved.artist?.name || "").trim(), link, words: epkWords(epkForViewer(kit, true)).slice(0, 12000) };
}

async function bookingRouteDates(userId, data, reply) {
  const workspace = await db.send(new GetItemCommand({ TableName: toursTable, Key: { userId: { S: userId }, tourId: { S: bookingWorkspaceId } }, ConsistentRead: true }));
  let saved = {}; try { saved = JSON.parse(workspace.Item?.plan?.S || "{}"); } catch { saved = {}; }
  const venues = withPipeline(Array.isArray(saved.venues) ? saved.venues : [], venueEvents(await bookingSendItems(userId)));
  const tour = cleanTourBudget(saved.tour), homeText = String(data.home || saved.artist?.hometown || "").trim().slice(0, 160);
  if (!tour.departOn || !tour.returnBy) return reply(400, { error: "Add your tour's departure and return dates, then save, before picking dates." });
  if (!homeText) return reply(400, { error: "Add your home base (home town) so the route can start and end there." });
  let home;
  try { const place = await geocodeTourPlace(homeText); home = { name: place.label, position: place.position }; }
  catch { return reply(422, { error: `We couldn't find "${homeText}" on the map. Try "City, State" or "City, Country".` }); }
  let result = planRouteDates({ home, window: { start: tour.departOn, end: tour.returnBy }, venues, settings: data.settings || {} });
  if (result.error) return reply(400, { error: result.error });
  if (result.plan.length && result.plan.length <= MAX_ROUTE_STOPS) {
    try {
      const legs = await roadLegs([home.position, ...result.plan.map(stop => stop.position), home.position]);
      if (legs) result = withRoadLegs(result, legs);
    } catch (error) { console.error("Road legs unavailable:", error.name); }
  }
  return reply(200, { routeDates: result });
}

// Accept a date (task 07-E). The artist has just sent (or will send) their confirmation; the
// venue moves to "Date proposed" with that date and waits for the club's written OK. It only
// becomes Confirmed through the existing paths (venue confirm_date reply or written evidence).
async function bookingAcceptDate(userId, data, reply) {
  const venueKey = String(data.venueKey || "").trim(), acceptDate = String(data.date || "").trim(), sentReplyId = String(data.sentReplyId || "").trim();
  if (!venueKey || venueKey.length > 240 || cleanDateOptions([acceptDate]).length !== 1 || (sentReplyId && !/^[a-zA-Z0-9_-]{16,100}$/.test(sentReplyId))) return reply(400, { error: "Choose a saved venue and one of the dates it offered." });
  const Key = { userId: { S: userId }, tourId: { S: bookingWorkspaceId } };
  const [workspace, sends] = await Promise.all([db.send(new GetItemCommand({ TableName: toursTable, Key, ConsistentRead: true })), bookingSendItems(userId)]);
  let saved = {}; try { saved = JSON.parse(workspace.Item?.plan?.S || "{}"); } catch { saved = {}; }
  const venues = withPipeline(Array.isArray(saved.venues) ? saved.venues : [], venueEvents(sends)), venue = venues.find(item => item?.venueKey === venueKey);
  if (!venue || !workspace.Item?.revision?.S) return reply(409, { error: "Save this venue to your booking list first." });
  const booking = venue.booking, offered = cleanDateOptions([...(booking.dateOptions || []), ...(booking.status === "Date proposed" && booking.showDate ? [booking.showDate] : [])]);
  if (!offered.includes(acceptDate)) return reply(409, { error: `${venue.name} didn't offer ${acceptDate}. Add it to the dates they offered first.` });
  if (booking.status === "Date proposed" && booking.acceptedDate === acceptDate) return reply(200, { accepted: true, duplicate: true, venueKey, date: acceptDate, status: booking.status, revision: workspace.Item.revision.S });
  if (!["replied", "offer"].includes(stageOf(booking.status)) || !canMove(booking.status, "Date proposed")) return reply(409, { error: `${venue.name} is ${booking.status}. Only a club that replied or offered a date can get a date accepted.` });
  const at = new Date().toISOString();
  Object.assign(booking, { status: "Date proposed", showDate: acceptDate, acceptedDate: acceptDate, acceptedAt: at, ...(sentReplyId ? { acceptedReplyId: sentReplyId } : {}) });
  const revision = randomUUID(), plan = JSON.stringify({ ...saved, venues: storedVenues(venues) });
  if (Buffer.byteLength(plan, "utf8") > 250000) return reply(400, { error: "Workspace is too large. Export a copy and reduce the list." });
  try {
    await db.send(new PutItemCommand({ TableName: toursTable, Item: { ...workspace.Item, plan: { S: plan }, revision: { S: revision }, updatedAt: { S: at } }, ConditionExpression: "revision = :revision", ExpressionAttributeValues: { ":revision": { S: workspace.Item.revision.S } } }));
  } catch (error) {
    if (error.name === "ConditionalCheckFailedException") return reply(409, { error: "Your booking list changed on another device. Reload it, then accept this date again." });
    throw error;
  }
  return reply(200, { accepted: true, venueKey, date: acceptDate, status: "Date proposed", revision });
}

// Booking sends are the real events behind pipeline stages (pitched, replied) and the email-credit count.
// Spec 47 part 2 ("Send with"): the published EPKs a pitch can carry, each with its own booking gate (task 02). `epk`
// stays one gate for older pages: the original EPK's, or the first EPK that is ready when the original isn't.
async function bookingEpkChoices(userId) {
  const [main, others] = await Promise.all([
    db.send(new GetItemCommand({ TableName: toursTable, Key: { userId: { S: userId }, tourId: { S: EPK_WORKSPACE_KEY } }, ConsistentRead: true })).then(result => result.Item || null),
    (async () => {
      const items = [];
      let start;
      do {
        const page = await db.send(new QueryCommand({ TableName: toursTable, KeyConditionExpression: "userId = :userId AND begins_with(tourId, :prefix)", ExpressionAttributeValues: { ":userId": { S: userId }, ":prefix": { S: epkRecordPrefix } }, ConsistentRead: true, ...(start ? { ExclusiveStartKey: start } : {}) }));
        items.push(...(page.Items || [])); start = page.LastEvaluatedKey;
      } while (start && items.length < 200);
      return items;
    })()
  ]);
  const rows = [...(main ? [["main", main]] : []), ...others.map(item => [item.tourId.S.slice(epkRecordPrefix.length), item]).filter(([id]) => epkIdPattern.test(id))];
  const epks = rows.filter(([, item]) => item.published?.BOOL === true).map(([epkId, item]) => {
    const gate = epkGate(item);
    return { epkId, label: item.label?.S || "", artistName: item.artistName?.S || epkKitOf(item)?.artistName || "", publishedAt: item.publishedAt?.S || "", ready: gate.ready, gate };
  });
  const mainGate = epkGate(main || undefined), firstReady = epks.find(item => item.ready);
  return { epk: mainGate.ready || !firstReady ? mainGate : firstReady.gate, epks: epks.map(({ gate: _gate, ...item }) => item) };
}

async function bookingSendItems(userId) {
  const result = await db.send(new QueryCommand({ TableName: toursTable, KeyConditionExpression: "userId = :userId AND begins_with(tourId, :prefix)", ExpressionAttributeValues: { ":userId": { S: userId }, ":prefix": { S: "TOUR_MANAGER#EMAIL_SEND#" } }, ProjectionExpression: "tourId, venueKey, venueName, #status, sentAt, providerAcceptedAt, createdAt, followUpTo, repliedAt, template, artistEmail, recipient", ExpressionAttributeNames: { "#status": "status" }, ConsistentRead: true, Limit: 500 }));
  return result.Items || [];
}
const sentEmailCount = items => items.filter(item => item.status?.S === "sent").length;
// Pitches whose private EPK link was opened at least once (artist stats, task 07-C). A read failure only hides the number.
async function openedOutreachIds(userId) {
  try {
    const result = await db.send(new QueryCommand({ TableName: toursTable, KeyConditionExpression: "userId = :userId AND begins_with(tourId, :prefix)", ExpressionAttributeValues: { ":userId": { S: userId }, ":prefix": { S: epkOutreachPrefix } }, ProjectionExpression: "tourId, openCount", ConsistentRead: true, Limit: 500 }));
    return new Set((result.Items || []).filter(item => Number(item.openCount?.N || 0) > 0).map(item => item.tourId.S.slice(epkOutreachPrefix.length)));
  } catch (error) { console.error("EPK opens unavailable:", error.name); return null; }
}
const withOpens = (stats, opened) => opened ? stats : { ...stats, opened: null };
const pipelineVenueId = venue => String(venue?.venueKey || `${venue?.name || ""}|${venue?.address || ""}`);
// The saved copy is the source of truth for transitions; drop the derived pipeline view before storing.
const storedVenues = venues => venues.map(({ booking: { pipeline, ...booking } = {}, ...venue }) => ({ ...venue, booking }));

async function bookingWorkspace(event, method) {
  const headers = corsHeaders(event.headers?.origin);
  const reply = (statusCode, data) => ({ statusCode, headers, body: JSON.stringify(data) });
  if (!allowedOrigins.has(event.headers?.origin)) return reply(403, { error: "Forbidden origin" });
  const userId = await getAuthenticatedUser(event);
  if (!userId) return reply(401, { error: "Authentication required." });
  const Key = { userId: { S: userId }, tourId: { S: bookingWorkspaceId } };
  if (method === "GET") {
    const [result, { epk, epks }, gigs] = await Promise.all([
      db.send(new GetItemCommand({ TableName: toursTable, Key, ConsistentRead: true })),
      bookingEpkChoices(userId), savedGigs.list(userId)
    ]);
    const [sends, opened] = await Promise.all([bookingSendItems(userId), openedOutreachIds(userId)]), bookingEmailCount = sentEmailCount(sends);
    if (!result.Item) return reply(200, { venues: [], artist: {}, tour: cleanTourBudget({}), estimate: tourBudgetEstimate(cleanTourBudget({}), bookingEmailCount), revision: "", epk, epks, savedGigs: gigs, stats: withOpens(pitchStats(sends, opened || new Set(), []), opened) });
    const saved = JSON.parse(result.Item.plan.S), tour = cleanTourBudget(saved.tour), ownShows = storedOwnShows(saved.ownShows), venues = await withVenueFreshness(withPipeline(Array.isArray(saved.venues) ? saved.venues : [], venueEvents(sends)), { sort: false }), clubs = await clubRecords();
    for (const venue of venues) { const club = clubs.get(venue.venueKey); if (club) venue.club = { ...club, label: clubLabel(club) }; }
    return reply(200, { ...saved, venues, ownShows, savedGigs: gigs, tour, estimate: tourBudgetEstimate(tour, bookingEmailCount, [...venues, ...ownShowFees(ownShows)]), revision: result.Item.revision?.S || "", epk, epks, stats: withOpens(pitchStats(sends, opened || new Set(), venues), opened) });
  }
  const data = parseJsonBody(event);
  if (data?.action === "venue_report") return await bookingVenueReport(userId, data, reply);
  if (data?.action === "route_dates") return await bookingRouteDates(userId, data, reply);
  if (data?.action === "accept_date") return await bookingAcceptDate(userId, data, reply);
  if (data?.action === "own_show") return await bookingOwnShow(userId, data, reply);
  if (data?.action === "saved_gig") { const { status = 200, ...answer } = await savedGigs.change(userId, data); return reply(status, answer); }
  if (!data || !Array.isArray(data.venues) || data.venues.length > 100 || typeof data.revision !== "string") return reply(400, { error: "Provide up to 100 venues and the loaded revision." });
  const text = (value, max = 300) => typeof value === "string" ? value.trim().slice(0, max) : "";
  const https = value => /^https:\/\//i.test(text(value, 600)) ? text(value, 600) : "";
  const list = (value, clean) => Array.isArray(value) ? value.slice(0, 8).map(clean).filter(Boolean) : [];
  const date = value => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value ? value : "";
  const timestamp = value => typeof value === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(value) && !Number.isNaN(Date.parse(value)) ? new Date(value).toISOString() : "";
  let invalidConfirmation = false;
  const venues = data.venues.map(v => {
    if (!v || typeof v !== "object" || !text(v.name)) return null;
    const b = v.booking || {};
    const sources = Array.isArray(v.sources) ? v.sources.slice(0, 6).map(source => source && typeof source === "object" ? { name: text(source.name, 120), url: https(source.url) } : null).filter(source => source?.name) : [];
    const requestedStatus = legacyBookingStatuses.get(b.stage) || b.status || b.stage;
    const status = bookingPipelineStatuses.has(requestedStatus) ? requestedStatus : "Not contacted";
    const showDate = date(b.showDate), confirmationEvidence = text(b.confirmationEvidence, 3000);
    if (status === "Confirmed" && (!showDate || !confirmationEvidence)) invalidConfirmation = true;
    return { name: text(v.name, 160), address: text(v.address), venueKey: text(v.venueKey), categories: list(v.categories, x => text(x, 80)), websites: list(v.websites, https), emails: list(v.emails, x => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x) ? text(x, 254) : ""), phones: list(v.phones, x => text(x, 30)), sourceUrl: https(v.sourceUrl), sourceName: text(v.sourceName), sources, activityEvidence: text(v.activityEvidence, 1000), discoveredAt: timestamp(v.discoveredAt), imageUrl: https(v.imageUrl), ...(Array.isArray(v.position) && v.position.length === 2 && v.position.every(Number.isFinite) && Math.abs(v.position[0]) <= 180 && Math.abs(v.position[1]) <= 90 ? { position: v.position } : {}), booking: { status, showDate, dateOptions: cleanDateOptions(b.dateOptions), ...(date(b.acceptedDate) ? { acceptedDate: date(b.acceptedDate), acceptedAt: typeof b.acceptedAt === "string" && !Number.isNaN(Date.parse(b.acceptedAt)) ? new Date(b.acceptedAt).toISOString() : "" } : {}), ...(/^[a-zA-Z0-9_-]{16,100}$/.test(String(b.acceptedReplyId || "")) ? { acceptedReplyId: String(b.acceptedReplyId) } : {}), ...(date(b.confirmFollowUpAt) ? { confirmFollowUpAt: date(b.confirmFollowUpAt) } : {}), dateEnd: date(b.dateEnd), followUp: date(b.followUp), performanceFee: Math.max(0, Math.min(10000000, Number(b.performanceFee) || 0)), feeCurrency: /^[A-Z]{3}$/.test(String(b.feeCurrency || "").toUpperCase()) ? String(b.feeCurrency).toUpperCase() : "USD", deal: text(b.deal, 2000), replySummary: text(b.replySummary, 3000), confirmationEvidence, notes: text(b.notes, 2000), pitchTemplate: ["band", "dj", "festival"].includes(String(b.pitchTemplate)) ? String(b.pitchTemplate) : "band", expectedDraw: Math.max(0, Math.min(100000, Number(b.expectedDraw) || 0)), setDetails: text(b.setDetails, 300), allowEpkPdfDownload: b.allowEpkPdfDownload === true, outreachSubject: text(b.outreachSubject, 180), outreachDraft: text(b.outreachDraft, 5000), payToPlay: ["tickets", "fee"].includes(String(b.payToPlay)) ? String(b.payToPlay) : "", ...(/^(?:main|[a-f0-9]{10})$/.test(String(b.sendWithEpk || "")) ? { sendWithEpk: String(b.sendWithEpk) } : {}) } };
  });
  if (venues.some(v => !v)) return reply(400, { error: "Each venue needs a name." });
  if (invalidConfirmation) return reply(400, { error: "A confirmed performance requires a show date and written confirmation evidence." });
  const [savedResult, sends] = await Promise.all([db.send(new GetItemCommand({ TableName: toursTable, Key, ConsistentRead: true })), bookingSendItems(userId)]);
  let savedVenues = [], savedOwnShows = []; try { const savedPlan = savedResult?.Item?.plan?.S ? JSON.parse(savedResult.Item.plan.S) : {}; savedVenues = savedPlan.venues || []; savedOwnShows = storedOwnShows(savedPlan.ownShows); } catch { savedVenues = []; savedOwnShows = []; }
  savedVenues = savedVenues.filter(venue => venue && typeof venue === "object").map(venue => { const b = venue.booking || {}, status = legacyBookingStatuses.get(b.stage) || b.status || b.stage; return { ...venue, booking: { ...b, status: bookingPipelineStatuses.has(status) ? status : "Not contacted" } }; });
  const events = venueEvents(sends), savedStatus = new Map(withPipeline(savedVenues, events).map(venue => [pipelineVenueId(venue), venue.booking.status]));
  withPipeline(venues, events);
  const today = new Date().toISOString().slice(0, 10);
  const blocked = venues.find(venue => !canMove(savedStatus.get(pipelineVenueId(venue)) || "", venue.booking.status, { showDate: venue.booking.showDate, today }));
  if (blocked) return reply(409, { error: blocked.booking.status === "Played" && (!blocked.booking.showDate || blocked.booking.showDate > today) ? `${blocked.name} can be marked played after its show date.` : `${blocked.name} can't move from ${savedStatus.get(pipelineVenueId(blocked)) || "Not contacted"} to ${blocked.booking.status}. Move it one step at a time.` });
  const statuses = Object.fromEntries(venues.map(venue => [pipelineVenueId(venue), { status: venue.booking.status, followUp: venue.booking.followUp, pipeline: venue.booking.pipeline }]));
  const a = data.artist || {};
  const tour = cleanTourBudget(data.tour), bookingEmailCount = sentEmailCount(sends);
  const estimate = tourBudgetEstimate(tour, bookingEmailCount, [...venues, ...ownShowFees(savedOwnShows)]);
  const plan = JSON.stringify({ venues: storedVenues(venues), artist: { name: text(a.name, 100), genre: text(a.genre, 100), hometown: text(a.hometown, 160), epk: https(a.epk), pitch: text(a.pitch, 1000) }, tour, ...(savedOwnShows.length ? { ownShows: savedOwnShows } : {}) });
  if (Buffer.byteLength(plan, "utf8") > 250000) return reply(400, { error: "Workspace is too large. Export a copy and reduce the list." });
  const revision = randomUUID();
  try {
    await db.send(new PutItemCommand({ TableName: toursTable, Item: { ...Key, name: { S: "Booking workspace" }, plan: { S: plan }, revision: { S: revision }, updatedAt: { S: new Date().toISOString() } }, ConditionExpression: data.revision ? "revision = :revision" : "attribute_not_exists(userId)", ...(data.revision ? { ExpressionAttributeValues: { ":revision": { S: data.revision } } } : {}) }));
  } catch (error) {
    if (error.name === "ConditionalCheckFailedException") return reply(409, { error: "Another device saved changes. Export your work, then reload the account workspace before saving." });
    throw error;
  }
  // A newly confirmed or played show is the strongest sign the club is alive (shared, no member identity).
  const booked = venues.filter(venue => ["confirmed", "played"].includes(stageOf(venue.booking.status)) && !["confirmed", "played"].includes(stageOf(savedStatus.get(pipelineVenueId(venue)) || "")));
  await Promise.all(booked.map(venue => recordVenueSignal(venue.venueKey, "booked")));
  // LAUNCH-KIT: a booking that reached Confirmed with this save; the page then asks "Tell DanzStak you're booked?" once.
  const newlyConfirmed = booked.filter(venue => venue.booking.status === "Confirmed").map(venue => pipelineVenueId(venue));
  return reply(200, { revision, estimate, statuses, newlyConfirmed });
}

async function bookingIdentity(event) {
  const headers = corsHeaders(event.headers?.origin);
  const reply = (statusCode, data) => ({ statusCode, headers, body: JSON.stringify(data) });
  if (!allowedOrigins.has(event.headers?.origin)) return reply(403, { error: "Forbidden origin" });
  const userId = await getAuthenticatedUser(event);
  if (!userId) return reply(401, { error: "Authentication required." });
  const data = parseJsonBody(event);
  if (!data || typeof data !== "object" || Array.isArray(data) || typeof data.revision !== "string") return reply(400, { error: "Provide the loaded booking revision." });
  const name = typeof data.name === "string" ? data.name.trim().slice(0, 100) : null;
  const hometown = typeof data.hometown === "string" ? data.hometown.trim().slice(0, 160) : null;
  if (name === null || hometown === null || !hometown) return reply(400, { error: "Add a valid home city before saving." });
  const Key = { userId: { S: userId }, tourId: { S: bookingWorkspaceId } };
  const current = await db.send(new GetItemCommand({ TableName: toursTable, Key, ConsistentRead: true }));
  const currentRevision = current.Item?.revision?.S || "";
  if (currentRevision !== data.revision) return reply(409, { error: "Your booking details changed on another device. Reload them before saving." });
  let saved = {};
  try { saved = current.Item?.plan?.S ? JSON.parse(current.Item.plan.S) : {}; } catch { return reply(409, { error: "Your saved booking workspace needs to be reloaded before editing." }); }
  const plan = JSON.stringify({
    venues: Array.isArray(saved.venues) ? saved.venues : [],
    artist: { ...(saved.artist && typeof saved.artist === "object" && !Array.isArray(saved.artist) ? saved.artist : {}), name, hometown },
    tour: saved.tour && typeof saved.tour === "object" && !Array.isArray(saved.tour) ? saved.tour : cleanTourBudget({}),
    ...(Array.isArray(saved.ownShows) && saved.ownShows.length ? { ownShows: storedOwnShows(saved.ownShows) } : {})
  });
  if (Buffer.byteLength(plan, "utf8") > 250000) return reply(400, { error: "Workspace is too large. Export a copy and reduce the list." });
  const revision = randomUUID(), timestamp = new Date().toISOString();
  try {
    await db.send(new PutItemCommand({
      TableName: toursTable,
      Item: { ...(current.Item || {}), ...Key, name: { S: "Booking workspace" }, plan: { S: plan }, revision: { S: revision }, updatedAt: { S: timestamp } },
      ConditionExpression: currentRevision ? "revision = :revision" : "attribute_not_exists(userId)",
      ...(currentRevision ? { ExpressionAttributeValues: { ":revision": { S: currentRevision } } } : {})
    }));
  } catch (error) {
    if (error.name === "ConditionalCheckFailedException") return reply(409, { error: "Your booking details changed on another device. Reload them before saving." });
    throw error;
  }
  return reply(200, { artist: { name, hometown }, revision, updatedAt: timestamp });
}

async function saveTourPlan(event) {
  const headers = corsHeaders(event.headers?.origin);
  if (!allowedOrigins.has(event.headers?.origin)) return { statusCode: 403, headers, body: JSON.stringify({ error: "Forbidden origin" }) };
  const userId = await getAuthenticatedUser(event);
  if (!userId) return { statusCode: 401, headers, body: JSON.stringify({ error: "Authentication required." }) };
  const data = parseJsonBody(event);
  if (!data || typeof data !== "object" || Array.isArray(data)) return { statusCode: 400, headers, body: JSON.stringify({ error: "Invalid JSON request." }) };
  const name = String(data.name || "").trim().slice(0, 100), artist = String(data.artist || "").trim().slice(0, 100), tourId = /^[0-9a-f-]{36}$/i.test(String(data.tourId || "")) ? String(data.tourId) : randomUUID();
  const requestedActType = String(data.actType || "").trim().toLowerCase(), requestedGenre = String(data.genre || "").trim(), requestedVenueType = String(data.venueType || "any").trim().toLowerCase();
  const actType = tourActTypes.has(requestedActType) ? requestedActType : "band", genre = tourGenres.has(requestedGenre) ? requestedGenre : "DIY Punk", venueType = new Set(["any", "diy", "bar", "club", "hall"]).has(requestedVenueType) ? requestedVenueType : "any";
  const start = String(data.start || "").trim().slice(0, 160), direction = String(data.direction || "").trim().toLowerCase(), departOn = String(data.departOn || "").trim(), returnBy = String(data.returnBy || "").trim();
  const days = Math.max(1, Math.min(180, Math.trunc(Number(data.days) || 0))), distanceMiles = Math.max(0, Math.min(100000, Math.round(Number(data.distanceMiles) || 0)));
  const markets = Array.isArray(data.markets) ? data.markets.slice(0, 24).map(cleanTourMarket) : [];
  if (!name || !start || !days || markets.some(market => !market) || (departOn && !/^\d{4}-\d{2}-\d{2}$/.test(departOn)) || (returnBy && !/^\d{4}-\d{2}-\d{2}$/.test(returnBy))) return { statusCode: 400, headers, body: JSON.stringify({ error: "Tour name, starting city, dates, and stops must be valid." }) };
  const nowIso = new Date().toISOString(), plan = { name, artist, actType, genre, venueType, start, direction: tourDirections.has(direction) ? direction : "custom", departOn, returnBy, days, distanceMiles, markets };
  await db.send(new PutItemCommand({ TableName: toursTable, Item: { userId: { S: userId }, tourId: { S: tourId }, name: { S: name }, plan: { S: JSON.stringify(plan) }, createdAt: { S: nowIso }, updatedAt: { S: nowIso } } }));
  return { statusCode: 200, headers, body: JSON.stringify({ tourId, updatedAt: nowIso }) };
}

async function listTourPlans(event) {
  const headers = corsHeaders(event.headers?.origin);
  if (!allowedOrigins.has(event.headers?.origin)) return { statusCode: 403, headers, body: JSON.stringify({ error: "Forbidden origin" }) };
  const userId = await getAuthenticatedUser(event);
  if (!userId) return { statusCode: 401, headers, body: JSON.stringify({ error: "Authentication required." }) };
  // A saved tour's id is a UUID. EPKs, track lists, My Numbers, pitches and Sigmund's notes share this partition and are not
  // tours; with a plain "newest 50 rows" they were listed as tours and pushed real ones out.
  const saved = (await Promise.all([["0", ":"], ["a", "g"]].map(([from, to]) => queryAll({ TableName: toursTable, KeyConditionExpression: "userId = :userId AND tourId BETWEEN :from AND :to", ExpressionAttributeValues: { ":userId": { S: userId }, ":from": { S: from }, ":to": { S: to } }, ProjectionExpression: "tourId, #name, #plan, updatedAt", ExpressionAttributeNames: { "#name": "name", "#plan": "plan" } })))).flat();
  const tours = saved.filter(item => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(item.tourId?.S || "")).sort((a, b) => (b.updatedAt?.S || "").localeCompare(a.updatedAt?.S || "")).slice(0, 50).map(item => { let plan = {}; try { plan = JSON.parse(item.plan?.S || "{}"); } catch { /* Ignore malformed legacy data. */ } return { tourId: item.tourId?.S || "", name: item.name?.S || "Tour", updatedAt: item.updatedAt?.S || "", plan }; });
  return { statusCode: 200, headers, body: JSON.stringify({ tours }) };
}

async function deleteTourPlan(event, tourId) {
  const headers = corsHeaders(event.headers?.origin);
  if (!allowedOrigins.has(event.headers?.origin)) return { statusCode: 403, headers, body: JSON.stringify({ error: "Forbidden origin" }) };
  const userId = await getAuthenticatedUser(event);
  if (!userId) return { statusCode: 401, headers, body: JSON.stringify({ error: "Authentication required." }) };
  if (!/^[0-9a-f-]{36}$/i.test(tourId)) return { statusCode: 400, headers, body: JSON.stringify({ error: "Invalid tour identifier." }) };
  await db.send(new DeleteItemCommand({ TableName: toursTable, Key: { userId: { S: userId }, tourId: { S: tourId } } }));
  return { statusCode: 200, headers, body: JSON.stringify({ deleted: true }) };
}

function accountSecurityOriginAllowed(event) {
  const origin = event.headers?.origin || event.headers?.Origin || "";
  const authorization = event.headers?.authorization || event.headers?.Authorization || "";
  return allowedOrigins.has(origin) || /^Bearer\s+[a-f0-9]{64}$/i.test(authorization);
}

function publicSessionDevice(item, currentDeviceId) {
  const deviceId = item?.deviceId?.S || "";
  return {
    deviceId,
    label: String(item?.deviceLabel?.S || "DanzStak session").slice(0, 80),
    current: Boolean(deviceId && deviceId === currentDeviceId),
    createdAt: Number(item?.createdAt?.N || 0),
    lastUsedAt: Number(item?.lastUsedAt?.N || 0),
    expiresAt: Number(item?.expiresAt?.N || 0)
  };
}

async function listAccountSessions(event) {
  const origin = event.headers?.origin || event.headers?.Origin;
  const headers = corsHeaders(origin);
  if (!accountSecurityOriginAllowed(event)) return { statusCode: 403, headers, body: JSON.stringify({ error: "Forbidden origin" }) };
  const authenticated = await getAuthenticatedSession(event, { touch: false });
  if (!authenticated) return { statusCode: 401, headers, body: JSON.stringify({ error: "Authentication required." }) };
  const result = await db.send(new QueryCommand({
    TableName: sessionDevicesTable,
    KeyConditionExpression: "userId = :userId",
    ExpressionAttributeValues: { ":userId": { S: authenticated.userId } },
    Limit: 50,
    ConsistentRead: true
  }));
  const devices = (result.Items || [])
    .filter(item => Number(item.expiresAt?.N || 0) > now())
    .map(item => publicSessionDevice(item, authenticated.deviceId));
  if (authenticated.deviceId && !devices.some(device => device.current)) {
    devices.push({
      deviceId: authenticated.deviceId, label: authenticated.deviceLabel || "This device", current: true,
      createdAt: authenticated.createdAt, lastUsedAt: authenticated.lastUsedAt, expiresAt: authenticated.expiresAt
    });
  }
  devices.sort((first, second) => Number(second.current) - Number(first.current) || second.lastUsedAt - first.lastUsedAt);
  return {
    statusCode: 200,
    headers,
    body: JSON.stringify({ devices, sessionLifetimeSeconds, recentAuthenticationSeconds })
  };
}

function recentAuthenticationRequired(authenticated, headers) {
  if (authenticated.authenticatedAt > now() - recentAuthenticationSeconds) return null;
  return {
    statusCode: 403,
    headers,
    body: JSON.stringify({
      error: "Sign in again before signing out another device.",
      reauthenticationRequired: true,
      reauthenticationUrl: "https://api.danzstak.com/auth/reauth"
    })
  };
}

async function revokeAccountSession(event, deviceId) {
  const origin = event.headers?.origin || event.headers?.Origin;
  const headers = corsHeaders(origin);
  if (!accountSecurityOriginAllowed(event)) return { statusCode: 403, headers, body: JSON.stringify({ error: "Forbidden origin" }) };
  if (!/^[0-9a-f-]{36}$/i.test(deviceId)) return { statusCode: 400, headers, body: JSON.stringify({ error: "Invalid device identifier." }) };
  const authenticated = await getAuthenticatedSession(event, { touch: false });
  if (!authenticated) return { statusCode: 401, headers, body: JSON.stringify({ error: "Authentication required." }) };
  if (deviceId === authenticated.deviceId) return { statusCode: 400, headers, body: JSON.stringify({ error: "Use Logout to sign out this device." }) };
  const reauthentication = recentAuthenticationRequired(authenticated, headers);
  if (reauthentication) return reauthentication;
  const key = { userId: { S: authenticated.userId }, deviceId: { S: deviceId } };
  const found = await db.send(new GetItemCommand({ TableName: sessionDevicesTable, Key: key, ConsistentRead: true }));
  const sessionHash = found.Item?.sessionHash?.S || "";
  if (!/^[a-f0-9]{64}$/.test(sessionHash)) {
    await db.send(new DeleteItemCommand({ TableName: sessionDevicesTable, Key: key }));
    return { statusCode: 200, headers, body: JSON.stringify({ revoked: true, alreadyInactive: true }) };
  }
  try {
    await db.send(new DeleteItemCommand({
      TableName: tableName,
      Key: { sessionId: { S: sessionHash } },
      ConditionExpression: "#type = :sessionType AND userId = :userId",
      ExpressionAttributeNames: { "#type": "type" },
      ExpressionAttributeValues: { ":sessionType": { S: "user_session" }, ":userId": { S: authenticated.userId } }
    }));
  } catch (error) {
    if (error?.name !== "ConditionalCheckFailedException") throw error;
  }
  await db.send(new DeleteItemCommand({ TableName: sessionDevicesTable, Key: key }));
  return { statusCode: 200, headers, body: JSON.stringify({ revoked: true }) };
}

async function revokeOtherAccountSessions(event) {
  const origin = event.headers?.origin || event.headers?.Origin;
  const headers = corsHeaders(origin);
  if (!accountSecurityOriginAllowed(event)) return { statusCode: 403, headers, body: JSON.stringify({ error: "Forbidden origin" }) };
  const contentType = event.headers?.["content-type"] || event.headers?.["Content-Type"] || "";
  if (!/^application\/json(?:\s*;|$)/i.test(contentType)) return { statusCode: 415, headers, body: JSON.stringify({ error: "JSON content type required" }) };
  const authenticated = await getAuthenticatedSession(event, { touch: false });
  if (!authenticated) return { statusCode: 401, headers, body: JSON.stringify({ error: "Authentication required." }) };
  const reauthentication = recentAuthenticationRequired(authenticated, headers);
  if (reauthentication) return reauthentication;
  await sigmundOauth.disconnectAll(authenticated.userId); // "Sign out other devices" ends connected AI apps too
  const result = await db.send(new QueryCommand({
    TableName: sessionDevicesTable,
    KeyConditionExpression: "userId = :userId",
    ExpressionAttributeValues: { ":userId": { S: authenticated.userId } },
    Limit: 50,
    ConsistentRead: true
  }));
  let revoked = 0;
  for (const item of result.Items || []) {
    const deviceId = item.deviceId?.S || "";
    if (!deviceId || deviceId === authenticated.deviceId) continue;
    const sessionHash = item.sessionHash?.S || "";
    if (/^[a-f0-9]{64}$/.test(sessionHash)) {
      try {
        await db.send(new DeleteItemCommand({
          TableName: tableName, Key: { sessionId: { S: sessionHash } },
          ConditionExpression: "#type = :sessionType AND userId = :userId",
          ExpressionAttributeNames: { "#type": "type" },
          ExpressionAttributeValues: { ":sessionType": { S: "user_session" }, ":userId": { S: authenticated.userId } }
        }));
      } catch (error) {
        if (error?.name !== "ConditionalCheckFailedException") throw error;
      }
    }
    await db.send(new DeleteItemCommand({ TableName: sessionDevicesTable, Key: { userId: { S: authenticated.userId }, deviceId: { S: deviceId } } }));
    revoked += 1;
  }
  return { statusCode: 200, headers, body: JSON.stringify({ revoked }) };
}

// LOG OUT
async function logout(event) {
  const origin = event.headers?.origin;
  const headers = corsHeaders(origin);
  const authorization = event.headers?.authorization || event.headers?.Authorization || "";

  if (!allowedOrigins.has(origin) && !/^Bearer\s+[a-f0-9]{64}$/i.test(authorization)) {
    return {
      statusCode: 403,
      headers,
      body: JSON.stringify({
        error: "Forbidden origin"
      })
    };
  }

  const contentType =
    event.headers?.["content-type"] || "";

  if (!/^application\/json(?:\s*;|$)/i.test(contentType)) {
    return {
      statusCode: 415,
      headers,
      body: JSON.stringify({
        error: "JSON content type required"
      })
    };
  }

  const sessionId = getSessionId(event);
  const authenticated = await getAuthenticatedSession(event, { touch: false });
  const userId = authenticated?.userId || null;
  const userEmail = userId ? await accountForSub(userId) : "";

  if (sessionId) {
    try {
      await db.send(new DeleteItemCommand({
        TableName: tableName,
        Key: {
          sessionId: { S: sha256(sessionId) }
        },
        ConditionExpression: "#t = :userSession",
        ExpressionAttributeNames: {
          "#t": "type"
        },
        ExpressionAttributeValues: {
          ":userSession": { S: "user_session" }
        }
      }));
    } catch (error) {
      if (
        error.name !== "ConditionalCheckFailedException"
      ) {
        throw error;
      }
    }
  }

  if (authenticated?.deviceId) {
    try {
      await db.send(new DeleteItemCommand({
        TableName: sessionDevicesTable,
        Key: { userId: { S: authenticated.userId }, deviceId: { S: authenticated.deviceId } }
      }));
    } catch (error) {
      console.error("Session device cleanup failed during logout", { errorName: error?.name || "Error" });
    }
  }

  if (userEmail) {
    try {
      await db.send(new DeleteItemCommand({
        TableName: presenceTable,
        Key: { email: { S: userEmail } }
      }));
    } catch (error) {
      console.error("Presence cleanup failed during logout:", error.name);
    }
  }

  return {
    statusCode: 200,
    headers,
    cookies: [clearCookie(sessionCookieName)],
    body: JSON.stringify({
      loggedOut: true
    })
  };
}

async function getPersonalPhoneStatus(event) {
  const headers = corsHeaders(event.headers?.origin), userId = await getAuthenticatedUser(event);
  if (!userId) return { statusCode: 401, headers, body: JSON.stringify({ error: "Authentication required." }) };
  const record = await personalPhoneAdapter.getByUser(userId);
  return { statusCode: 200, headers, body: JSON.stringify({ ...publicPhoneStatus(record), providerAvailable: await phoneTextsAvailable(), deviceOtpRequired: phoneDeviceOtpRequired }) };
}

async function sendPersonalPhoneCode(event) {
  const headers = corsHeaders(event.headers?.origin), userId = await getAuthenticatedUser(event);
  if (!allowedOrigins.has(event.headers?.origin)) return { statusCode: 403, headers, body: JSON.stringify({ error: "Forbidden origin." }) };
  if (!userId) return { statusCode: 401, headers, body: JSON.stringify({ error: "Authentication required." }) };
  const body = parseJsonBody(event);
  if (!body || typeof body !== "object" || Array.isArray(body)) return { statusCode: 400, headers, body: JSON.stringify({ error: "Invalid request." }) };
  try {
    const secret = await phoneVerificationSecret();
    const requestKey = createHmac("sha256", secret).update(`request:${String(event.requestContext?.http?.sourceIp || "unknown")}`).digest("hex");
    const service = await personalPhoneService();
    const purpose = body.purpose === "sync_device" ? "sync_device" : "account_trust";
    const locale = verifyLocale(Array.isArray(body.languages) ? body.languages.slice(0, 8).map(value => String(value).slice(0, 35)) : String(body.locale || "").slice(0, 35));
    const result = await service.send({ userId, countryCode: String(body.countryCode || "").slice(0, 8), localNumber: String(body.localNumber || "").slice(0, 40), requestKey, purpose, locale, deviceChallengeId:String(body.deviceChallengeId || "").slice(0,80), deviceChallenge:String(body.deviceChallenge || "").slice(0,100) });
    await ops.bump({ smsSent: 1 });
    return { statusCode: 202, headers, body: JSON.stringify(result) };
  } catch (error) {
    if (Number(error?.statusCode || 0) >= 500 || !error?.statusCode) await ops.bump({ smsFailed: 1 });
    if (Number(error?.statusCode || 0) >= 500 || !error?.statusCode) console.error("Phone send failed", { errorName: error?.name || "Error", errorMessage: error?.message || "" });
    const mapped = publicError(error, { fallback: "Couldn't send the code right now. Try again in a minute.", code: "send_try_again" });
    return { statusCode: mapped.statusCode, headers, body: JSON.stringify({ error: mapped.error, code: mapped.code }) };
  }
}

async function confirmPersonalPhoneCode(event) {
  const headers = corsHeaders(event.headers?.origin), userId = await getAuthenticatedUser(event);
  if (!allowedOrigins.has(event.headers?.origin)) return { statusCode: 403, headers, body: JSON.stringify({ error: "Forbidden origin." }) };
  if (!userId) return { statusCode: 401, headers, body: JSON.stringify({ error: "Authentication required." }) };
  const body = parseJsonBody(event);
  if (!body || typeof body !== "object" || Array.isArray(body)) return { statusCode: 400, headers, body: JSON.stringify({ error: "Invalid request." }) };
  try {
    const service = await personalPhoneService();
    const purpose = body.purpose === "sync_device" ? "sync_device" : "account_trust";
    const requestKey = createHmac("sha256", await phoneVerificationSecret()).update(`request:${String(event.requestContext?.http?.sourceIp || "unknown")}`).digest("hex");
    const result = await service.confirm({ userId, code: String(body.code || "").slice(0, 12), purpose, requestKey, deviceChallengeId:String(body.deviceChallengeId || "").slice(0,80), deviceChallenge:String(body.deviceChallenge || "").slice(0,100) });
    return { statusCode: 200, headers, body: JSON.stringify(result) };
  } catch (error) {
    if (Number(error?.statusCode || 0) >= 500 || !error?.statusCode) console.error("Phone confirm failed", { errorName: error?.name || "Error", errorMessage: error?.message || "" });
    const mapped = publicError(error, { fallback: "Couldn't check the code right now. Try again in a minute.", code: "confirm_try_again" });
    return { statusCode: mapped.statusCode, headers, body: JSON.stringify({ error: mapped.error, code: mapped.code }) };
  }
}

async function removePersonalPhone(event) {
  const headers = corsHeaders(event.headers?.origin), userId = await getAuthenticatedUser(event);
  if (!allowedOrigins.has(event.headers?.origin)) return { statusCode: 403, headers, body: JSON.stringify({ error: "Forbidden origin." }) };
  if (!userId) return { statusCode: 401, headers, body: JSON.stringify({ error: "Authentication required." }) };
  try {
    await personalPhoneAdapter.remove(userId);
    return { statusCode: 200, headers, body: JSON.stringify({ ...publicPhoneStatus(null), providerAvailable: await phoneTextsAvailable() }) };
  } catch {
    return { statusCode: 503, headers, body: JSON.stringify({ error: "Phone verification is unavailable." }) };
  }
}

// API GATEWAY ROUTES
// Every reply passes the error mapper: no AWS, Stripe or stack details ever reach a member (directive L1).
// The hourly schedule (EventBridge rule DANZSTAK-Account-Eraser, set up once in CloudShell) erases the accounts whose
// seven days are over. It reaches the function directly, never through the HTTP API, so no web request can start it.
const isEraserSchedule = event => event?.source === "aws.events" && event?.["detail-type"] === "Scheduled Event" && !event?.requestContext;
// SIGNAL-OFFICIAL (official-publicity.mjs): Sigmund publishes DanzStak's weekly update and sends DanzStak News as the
// official account. Two IAM-only invokes; Admin → Sigmund → Publicity reads and stops through /ops/sigmund.
const publicityKey = kind => ({ userId: { S: PUBLICITY_PARTITION }, tourId: { S: kind } });
const officialPublicity = createPublicity({
  officialAccount: danzstakNewsAccount,
  paused: async userId => Boolean(await accountRestriction(userId)),
  signal: { publishOfficial: (...given) => signalService().publishOfficial(...given), officialState: () => signalService().officialState(), removeOfficial: id => signalService().removeOfficial(id) },
  newsletter,
  store: {
    async readAttempt(kind) {
      const item = (await db.send(new GetItemCommand({ TableName: toursTable, Key: publicityKey(kind), ConsistentRead: true }))).Item;
      return item ? { state: item.state?.S || "", title: item.title?.S || "", why: item.why?.S || "", at: item.createdAt?.S || "" } : null;
    },
    async saveAttempt(kind, { state, title, why, at }) { await db.send(new PutItemCommand({ TableName: toursTable, Item: { ...publicityKey(kind), state: { S: state }, title: { S: title }, why: { S: why }, createdAt: { S: at } } })); },
    async clearAttempt(kind) { await db.send(new DeleteItemCommand({ TableName: toursTable, Key: publicityKey(kind) })); },
    async log({ action, note, by, at }) { await db.send(new PutItemCommand({ TableName: toursTable, Item: { userId: { S: "ops-log" }, tourId: { S: `publicity#${randomUUID()}` }, action: { S: action }, accountId: { S: "" }, reason: { S: "" }, note: { S: String(note || "").slice(0, 200) }, by: { S: by }, createdAt: { S: at } } })); }
  },
  authenticate: event => getAuthenticatedSession(event, { touch: false }), isOwner: userId => ops.isOwner(userId),
  corsHeaders, allowedOrigins, log: (message, name) => console.error(message, { errorName: name })
});
const publicity = { ...officialPublicity, invoke: whenOpen(OUT_CLOSED, officialPublicity.invoke) };
// SIGMUND-OWN-PROFILE (sigmund-profile.mjs): his own account's posts and friend requests, from the hourly run. Admin →
// Sigmund → Sigmund's profile says which account is his, through /ops/sigmund.
const sigmundProfileKey = { userId: { S: PROFILE_PARTITION }, tourId: { S: "state" } };
const refusedByACheck = error => error?.name === "TransactionCanceledException" && (error.CancellationReasons || []).some(reason => reason?.Code === "ConditionalCheckFailed");
const friendRow = (mine, theirs, status, at, extra = {}) => ({ userEmail: { S: mine }, friendEmail: { S: theirs }, status: { S: status }, createdAt: { S: at }, ...extra });
const sigmundProfile = createSigmundProfile({
  store: {
    async read() {
      const item = (await db.send(new GetItemCommand({ TableName: toursTable, Key: sigmundProfileKey, ConsistentRead: true }))).Item;
      return item ? { accountId: item.accountId?.S || "", on: item.on?.BOOL === true, connectedAt: item.connectedAt?.S || "", lastPostAt: item.lastPostAt?.S || "", posted: JSON.parse(item.posted?.S || "[]") } : null;
    },
    async connect({ accountId, on, connectedAt }) { await db.send(new PutItemCommand({ TableName: toursTable, ConditionExpression: "attribute_not_exists(tourId)", Item: { ...sigmundProfileKey, accountId: { S: accountId }, on: { BOOL: on }, connectedAt: { S: connectedAt }, posted: { S: "[]" } } })); },
    async setOn(on) { await db.send(new UpdateItemCommand({ TableName: toursTable, Key: sigmundProfileKey, UpdateExpression: "SET #on = :on", ConditionExpression: "attribute_exists(tourId)", ExpressionAttributeNames: { "#on": "on" }, ExpressionAttributeValues: { ":on": { BOOL: on } } })); },
    async forget(posted) { await db.send(new UpdateItemCommand({ TableName: toursTable, Key: sigmundProfileKey, UpdateExpression: "SET posted = :posted", ConditionExpression: "attribute_exists(tourId)", ExpressionAttributeValues: { ":posted": { S: JSON.stringify(posted) } } })); },
    // The post and its place in the list are one write, so two runs at once can't post twice, nor post after he is switched off.
    async post({ account, text, postId, at, was, posted }) {
      try {
        await db.send(new TransactWriteItemsCommand({ TransactItems: [
          { Put: { TableName: postsTable, ConditionExpression: "attribute_not_exists(postId)", Item: { postId: { S: postId }, userId: { S: account.id }, userEmail: { S: account.email }, content: { S: text }, createdAt: { S: at }, audience: { S: "public" } } } },
          { Update: { TableName: toursTable, Key: sigmundProfileKey, UpdateExpression: "SET lastPostAt = :at, posted = :posted", ConditionExpression: `#on = :yes AND accountId = :account AND ${was ? "lastPostAt = :was" : "attribute_not_exists(lastPostAt)"}`, ExpressionAttributeNames: { "#on": "on" }, ExpressionAttributeValues: { ":at": { S: at }, ":posted": { S: JSON.stringify(posted) }, ":yes": { BOOL: true }, ":account": { S: account.id }, ...(was ? { ":was": { S: was } } : {}) } } }
        ] }));
        return true;
      } catch (error) { if (refusedByACheck(error)) return false; throw error; }
    },
    async asked() {
      const ids = new Set(); let start;
      do {
        const page = await db.send(new QueryCommand({ TableName: toursTable, KeyConditionExpression: "userId = :p", ExpressionAttributeValues: { ":p": { S: ASKED_PARTITION } }, ProjectionExpression: "tourId", ConsistentRead: true, ...(start ? { ExclusiveStartKey: start } : {}) }));
        for (const item of page.Items || []) ids.add(item.tourId.S);
        start = page.LastEvaluatedKey;
      } while (start);
      return ids;
    },
    async forgetAsked(id) { await db.send(new DeleteItemCommand({ TableName: toursTable, Key: { userId: { S: ASKED_PARTITION }, tourId: { S: id } } })); },
    // His bio and picture, only where the account has none yet.
    async fill(account, { bio }) {
      const key = { userEmail: { S: account.email } }, now = new Date().toISOString();
      const unset = async (field, value, extra = "", values = {}) => db.send(new UpdateItemCommand({ TableName: settingsTable, Key: key, UpdateExpression: `SET ${field} = :value, updatedAt = :now${extra}`, ConditionExpression: `attribute_not_exists(${field}) OR ${field} = :empty`, ExpressionAttributeValues: { ":value": { S: value }, ":now": { S: now }, ":empty": { S: "" }, ...values } })).catch(error => { if (error?.name !== "ConditionalCheckFailedException") throw error; });
      await unset("profileBio", bio);
      const face = await fetch("https://danzstak.com/assets/sigmund-face.jpg", { signal: AbortSignal.timeout(4000) });
      if (!face.ok) throw new Error("face");
      const Key = `users/${sha256(account.email).slice(0, 24)}/sigmund/${randomUUID()}.jpg`;
      await s3.send(new PutObjectCommand({ Bucket: mediaBucket, Key, Body: Buffer.from(await face.arrayBuffer()), ContentType: "image/jpeg", CacheControl: "private, max-age=31536000, immutable" }));
      await unset("profileAvatarKey", Key, ", profileAvatarSetAt = :now");
    }
  },
  friends: {
    async members() {
      const list = [], everyId = new Set(), held = await opsMemberActions.pausedIds(); let token;
      do {
        const page = await cognito.send(new ListUsersCommand({ UserPoolId: userPoolId, Limit: 60, ...(token ? { PaginationToken: token } : {}) }));
        for (const user of page.Users || []) {
          const id = opsAttr(user, "sub"), email = opsAttr(user, "email").trim().toLowerCase();
          everyId.add(id);
          if (id && email && user.Enabled !== false && ["CONFIRMED", "EXTERNAL_PROVIDER"].includes(user.UserStatus) && !held.has(id)) list.push({ id, email });
        }
        token = page.PaginationToken;
      } while (token && everyId.size < 5000);
      return { list, everyId, whole: !token };
    },
    // Both sides and the note that this member was asked are one write. Any link already there (friends, a request, a block) stays as it is.
    async ask(from, member, at) {
      const note = { TableName: toursTable, ConditionExpression: "attribute_not_exists(tourId)", Item: { userId: { S: ASKED_PARTITION }, tourId: { S: member.id }, createdAt: { S: at } } }, free = "attribute_not_exists(userEmail)";
      try {
        await db.send(new TransactWriteItemsCommand({ TransactItems: [
          { Put: note },
          { Put: { TableName: friendsTable, ConditionExpression: free, Item: friendRow(from, member.email, "outgoing", at) } },
          { Put: { TableName: friendsTable, ConditionExpression: free, Item: friendRow(member.email, from, "incoming", at) } }
        ] }));
        return true;
      } catch (error) {
        if (!refusedByACheck(error)) throw error;
        await db.send(new PutItemCommand(note)).catch(failed => { if (failed?.name !== "ConditionalCheckFailedException") throw failed; });
        return false;
      }
    },
    async waiting(email) {
      const found = []; let start;
      do {
        const page = await db.send(new QueryCommand({ TableName: friendsTable, KeyConditionExpression: "userEmail = :u", FilterExpression: "#status = :incoming", ExpressionAttributeNames: { "#status": "status" }, ExpressionAttributeValues: { ":u": { S: email }, ":incoming": { S: "incoming" } }, ConsistentRead: true, ...(start ? { ExclusiveStartKey: start } : {}) }));
        found.push(...(page.Items || []).map(item => item.friendEmail.S)); start = page.LastEvaluatedKey;
      } while (start);
      return found;
    },
    async accept(mine, theirs, at) {
      const only = status => ({ ConditionExpression: "#status = :was", ExpressionAttributeNames: { "#status": "status" }, ExpressionAttributeValues: { ":was": { S: status } } });
      try {
        await db.send(new TransactWriteItemsCommand({ TransactItems: [
          { Put: { TableName: friendsTable, Item: friendRow(mine, theirs, "friends", at), ...only("incoming") } },
          { Put: { TableName: friendsTable, Item: friendRow(theirs, mine, "friends", at, { acceptedAt: { S: at } }), ...only("outgoing") } }
        ] }));
        return true;
      } catch (error) { if (refusedByACheck(error)) return false; throw error; }
    }
  },
  async candidate() {
    const claim = (await db.send(new GetItemCommand({ TableName: "DanzStak-ProfileNames", Key: { claim: { S: "handle#" + SIGMUND_HANDLE } }, ConsistentRead: true }))).Item, email = claim?.userEmail?.S;
    const user = email ? await opsUserBy(`email = "${email.replace(/["\\]/g, "")}"`) : null;
    if (!user || user.Enabled === false || !["CONFIRMED", "EXTERNAL_PROVIDER"].includes(user.UserStatus)) return null;
    return { id: opsAttr(user, "sub"), email, joined: user.UserCreateDate ? new Date(user.UserCreateDate).toISOString() : "" };
  },
  accountOf: async id => { const found = await referralAccount(id); return found?.active && found.email ? { id, email: found.email } : null; },
  paused: async userId => Boolean(await accountRestriction(userId)),
  openCalls: async () => { const found = await stageOpenCalls(); return { ...found, calls: found.calls.filter(call => !call.posted) }; }, story: () => signalService().officialState(),
  removePost: async (authorId, postId) => { const result = await deleteSecurePost({ headers: {} }, { authorId, postId }); return result.statusCode === 404 || JSON.parse(result.body || "{}").deleted === true; },
  newId: () => randomUUID(),
  authenticate: event => getAuthenticatedSession(event, { touch: false }), isOwner: userId => ops.isOwner(userId),
  corsHeaders, allowedOrigins,
  audit: async ({ action, by, at }) => { await db.send(new PutItemCommand({ TableName: toursTable, Item: { userId: { S: "ops-log" }, tourId: { S: `sigmund#${randomUUID()}` }, action: { S: action }, accountId: { S: "" }, reason: { S: "" }, note: { S: "" }, by: { S: by }, createdAt: { S: at } } })); },
  log: (message, name) => console.error(message, { errorName: name })
});
// The hourly schedule: the account eraser first (it carries on next hour), then Bazaar and ticket payouts, then stuck sign-ups
// over 24 hours old (signup-timeout.mjs), then once a day the tight
// database count (read only; from 11:00 UTC), then press pickup in the time left. The function's 30 s timeout leaves a
// margin.
// Sigmund's hourly look at himself (sigmund-surroundings.mjs): what changed goes to the owners' bells and devices, and his answers use it.
async function morningSecurity() { const row = (await db.send(new GetItemCommand({ TableName: tableName, Key: { sessionId: { S: SIGMUND_SETTINGS_ID } }, ProjectionExpression: "securityLast, securityAnswers" }))).Item; return securitySummary(row?.securityLast?.S, securityAnswers(row?.securityAnswers?.S)); }
let surroundingsInstance = null, serverCodeMark = "";
const surroundings = () => surroundingsInstance ||= createSurroundings({
  db, commands: { GetItemCommand, PutItemCommand }, tableName, noticesTable: engagementNotificationsTable, ownerSubs: listOwnerSubs, emailForUser: accountForSub,
  languageOf: async email => await savedLanguage(String(email || "").trim().toLowerCase()) || "en",
  store: async () => { const answer = await fetch(STORE_CHECK, { signal: AbortSignal.timeout(6000) }); return answer.ok ? answer.text() : null; },
  // A mark of the code that is really running here: it changes only when a server update is live.
  serverCode: () => { if (!serverCodeMark) { const here = new URL(".", import.meta.url), hash = createHash("sha256"); for (const name of readdirSync(here).filter(file => file.endsWith(".mjs")).sort()) hash.update(name).update(readFileSync(new URL(name, here))); serverCodeMark = hash.digest("hex").slice(0, 16); } return serverCodeMark; },
  deploy: () => opsGithubRun("deploy.yml"), liveCheck: () => opsGithubRun("live-check.yml"), alarms: opsAlarms, lockLevel: () => lockdown.lockdownLevel(),
  security: morningSecurity,
  reports: async () => (await opsReports.listReports()).filter(row => row.status === "open").length, safety: async () => (await safetyDesk.list([])).filter(row => row.status === "waiting").length,
  tickets: async () => (await scanAll({ TableName: supportTicketsTable, FilterExpression: "#status = :new", ExpressionAttributeNames: { "#status": "status" }, ExpressionAttributeValues: { ":new": { S: "new" } }, ProjectionExpression: "ticketId" })).length,
  log: (message, details) => console.warn(message, details)
});
async function hourly() {
  const start = Date.now();
  // Beside the rest, and in a lockdown too: that is when the owner most needs to hear.
  const looked = surroundings().run().then(found => console.log("Sigmund's surroundings", found)).catch(error => console.error("Sigmund's surroundings failed", { errorName: error?.name || "Error" }));
  // Bands' answers to Sigmund's setup note, heeded even when nobody opens a page (sigmund-machine.mjs).
  const heeded = sigmundMachine.look().catch(error => console.error("Sigmund's laptops failed", { errorName: error?.name || "Error" }));
  // DanzStak's Facebook Page (house-page.mjs): the day's post or the comments, beside the rest. It reads the lockdown switch itself.
  const ownPage = facebook.ownPage({ deadline: start + 26500 }).then(done => { if (done) console.log("DanzStak's Page", done); }).catch(error => console.error("DanzStak's Page failed", { errorName: error?.name || "Error" }));
  // Tomorrow's post in a member's week (post-week.mjs): one reminder each, none in a lockdown.
  const reminded = facebook.reminders({ deadline: start + 20000 }).then(told => { if (told) console.log("Post reminders", { told }); }).catch(error => console.error("Post reminders failed", { errorName: error?.name || "Error" }));
  // Read only on the owner's lockdown switch (owner 27 Dec 2026, "yes pause both"): paying sellers and deleting accounts
  // wait until the site is opened again, then carry on where they left off. Nothing is lost; each run picks up what is due.
  let lockLevel = 0;
  try { lockLevel = await lockdown.lockdownLevel(); } catch { lockLevel = 0; }
  if (lockLevel >= OUT_CLOSED) await facebook.holdAll({ deadline: Date.now() + 8000 }).then(({ failed }) => { if (failed) console.error("Posts still to hold", { failed }); }).catch(error => console.error("Posts not held", { errorName: error?.name || "Error" }));
  const paused = lockLevel >= 3 ? { paused: "lockdown" } : null;
  // The Signal's outside headlines from the owner's outlets (signal-outlet-feeds.mjs): beside the rest, reads only.
  const outletsRun = paused ? Promise.resolve(paused) : signalOutletFeeds().tick({ deadline: start + 24000 })
    .then(done => { console.log("Signal outlets", done); return done; })
    .catch(error => { console.error("Signal outlets failed", { errorName: error?.name || "Error" }); return null; });
  const erase = paused || await accountEraser.eraseDue({ deadline: start + 12000 });
  let payouts = paused;
  if (!paused) {
    try { payouts = await shopRelease.releaseDue({ deadline: start + 18000 }); }
    catch (error) { console.error("Shop payouts failed", { errorName: error?.name || "Error" }); }
  }
  let ticketPayouts = paused;
  if (!paused) {
    try { ticketPayouts = await ticketRelease.releaseDue({ deadline: start + 19000 }); }
    catch (error) { console.error("Ticket payouts failed", { errorName: error?.name || "Error" }); }
  }
  let signups = null;
  if (Date.now() < start + 20000) {
    try { signups = await signupTimeout.run({ deadline: start + 23000 }); }
    catch (error) { console.error("Sign-up timeout failed", { errorName: error?.name || "Error" }); }
  }
  // Read only (sigmund-lockdown.mjs): what Sigmund writes by himself each hour waits until the owner opens the site again.
  const held = await lockdown.lockdownLevel() >= WORK_CLOSED;
  // Sigmund's own profile: his next post, then friend requests (sigmund-profile.mjs).
  let sigmund = null;
  if (!held && Date.now() < start + 21000) {
    try { sigmund = await sigmundProfile.run({ deadline: Math.min(start + 23000, Date.now() + 8000) }); }
    catch (error) { console.error("Sigmund's profile failed", { errorName: error?.name || "Error" }); }
  }
  let tight = null;
  if (Date.now() < start + 24000) {
    try { tight = await tightStore().daily({ deadline: start + 25000 }); }
    catch (error) { console.error("Tight database count failed", { errorName: error?.name || "Error" }); }
  }
  // Track list reminders the day after a gig (set-lists.mjs).
  let trackLists = null;
  if (!held && Date.now() < start + 25000) {
    try { trackLists = await setLists.remind({ deadline: start + 26000 }); }
    catch (error) { console.error("Track list reminders failed", { errorName: error?.name || "Error" }); }
  }
  // One bell notice when a release clearly sells more than usual (my-watch.mjs), once a day from 17:00 UTC.
  let salesWatch = null;
  if (!held && Date.now() < start + 25500) {
    try { salesWatch = await myWatch.daily({ deadline: start + 26500 }); }
    catch (error) { console.error("Sales watch failed", { errorName: error?.name || "Error" }); }
  }
  // The week's chart, on Fridays from 17:00 UTC (signal-chart.mjs).
  let chart = null;
  if (!held && Date.now() < start + 26000) {
    try { chart = await signalChart.publish({ deadline: start + 26500 }); }
    catch (error) { console.error("Weekly chart failed", { errorName: error?.name || "Error" }); }
  }
  // A member's new release (release-watch.mjs): a few members each hour, everyone once a day.
  let releases = null;
  if (!held && Date.now() < start + 24000) {
    try { releases = await releaseWatch.run({ deadline: Math.min(start + 25000, Date.now() + 3000) }); }
    catch (error) { console.error("Release watch failed", { errorName: error?.name || "Error" }); }
  }
  let pickup = null;
  if (!held) try { pickup = await pressPickup().run({ deadline: start + 27000 }); }
  catch (error) { console.error("Press pickup failed", { errorName: error?.name || "Error" }); }
  await looked; await ownPage; await reminded; await heeded;
  const signalOutlets = await outletsRun;
  return { erase, payouts, ticketPayouts, signups, sigmund, tight, trackLists, salesWatch, chart, releases, pickup, signalOutlets };
}
// The managing session makes press reply tokens by invoking the function directly (IAM only, never the web).
// Code runs the founding gift pass once after its deploy by invoking the function directly (founding-gift.mjs).
// Sigmund publishes DanzStak's own update and newsletter the same way (official-publicity.mjs).
// OpenAI reads this address to check that mcp.danzstak.com is ours, for Sigmund in ChatGPT's directory (owner 24 Dec 2026).
// The code is public by design: the page gives it to anyone, as plain text and nothing else.
const OPENAI_APPS_CHALLENGE_PATH = "/.well-known/openai-apps-challenge";
const OPENAI_APPS_CHALLENGE_TOKEN = "duXdasngdOvf2JpbBa_shUV3b7v-75LiYVhhSE8Nee4";
const openaiAppsChallenge = () => ({ statusCode: 200, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" }, body: OPENAI_APPS_CHALLENGE_TOKEN });

const gigTest = () => createGigTest({ db, commands: { TransactWriteItemsCommand, UpdateItemCommand }, tableName: toursTable, house: isHouseAccount, emailOf: accountForSub, nameOf: memberProfileName, sendBookingEmail: tourManagerBilling.sendBookingEmail });
// The five-minute timer: Instagram posts that are due, then messages to people who asked under a post. One failing never stops the other.
const fiveMinutes = whenOpen(OUT_CLOSED, async () => { const deadline = Date.now() + 24000, instagram = await facebook.instagram({ deadline }).catch(error => { console.error("instagram run failed", { reason: error?.name || "Error" }); return null; }); return { instagram, comments: await facebook.comments({ deadline }) }; });
export const handler = async event => isPublicityInvoke(event) ? await publicity.invoke(event) : isFoundingInvoke(event) ? await foundingGift.backfill({ by: "code", deadline: Date.now() + 25000 }) : pressReplies().isInvoke(event) ? await pressReplies().invoke(event) : isInstagramInvoke(event) ? await fiveMinutes() : isJobsInvoke(event) ? await sigmundJobs.run(event) : isSelfTestInvoke(event) ? await selfTest()() : isModelTestInvoke(event) ? await modelTest()(event) : isGigTestInvoke(event) ? await gigTest()(event) : isEraserSchedule(event) ? await hourly() : sanitizeErrorResponse(await routeRequest(event), { route: `${event?.requestContext?.http?.method || ""} ${event?.requestContext?.routeKey || event?.rawPath || ""}`.trim() });

async function routeRequest(event) {
  const method = event?.requestContext?.http?.method;
  const path = event?.rawPath;
  await mediaCdn.ready().catch(() => false);

  try {
    if (Array.isArray(event?.Records) && event.Records.some(record => record?.EventSource === "aws:sns")) {
      // Campaign mail events (the DanzStakCampaigns set) go to campaign results; newsletter mail events to the newsletter
      // (bounces, complaints, the next batch); the rest are booking mail.
      const campaign = event.Records.filter(isCampaignRecord), others = event.Records.filter(record => !isCampaignRecord(record));
      if (campaign.length) await campaignResults.events(campaign).catch(error => console.error("Campaign events not handled", { errorName: error?.name || "Error" }));
      const outreach = others.filter(sigmundOutreach.isOutreachRecord), notOutreach = others.filter(record => !sigmundOutreach.isOutreachRecord(record));
      if (outreach.length) await sigmundOutreach.events(outreach).catch(error => console.error("Outreach events not handled", { errorName: error?.name || "Error" }));
      const news = notOutreach.filter(isNewsletterRecord), rest = notOutreach.filter(record => !isNewsletterRecord(record));
      if (news.length) await newsletter.events(news).catch(error => console.error("Newsletter events not handled", { errorName: error?.name || "Error" }));
      return rest.length ? await tourManagerBilling({ ...event, Records: rest }) : { processed: campaign.length + outreach.length + news.length };
    }
    // The owner's lockdown switch closes sign-ups, uploads and mail (level 2) or every change (level 3); owners pass.
    const locked = await lockdown.gate(event, method, path);
    if (locked) return locked;
    // A paused account can't post, message or sell (spec 49 part 2). Only those writes read the pause record.
    if (blockedWhenPaused(method, path, method === "PATCH" ? parseJsonBody(event) : null)) {
      const held = await getAuthenticatedSession(event, { touch: false });
      if (held && await accountRestriction(held.userId)) return { statusCode: 403, headers: corsHeaders(event.headers?.origin), body: JSON.stringify({ error: pausedWords(requestLanguage(event)), code: "ACCOUNT_PAUSED" }) };
    }
    if (path?.startsWith("/tour-manager/") || path?.startsWith("/phone-number/") || path?.startsWith("/sync-network-number/")) {
      if (method === "GET" && path === "/sync-network-number/entitlement") await ensureStripeSecrets();
      if (method === "POST" && ["/tour-manager/stripe/webhook", "/sync-network-number/stripe/webhook", "/tour-manager/checkout", "/tour-manager/contact-unlock/checkout", "/phone-number/checkout", "/sync-network-number/checkout", "/tour-manager/ai-epk/checkout", "/tour-manager/refunds/quote", "/tour-manager/refunds/accept"].includes(path)) await ensureStripeSecrets();
      if (method === "POST" && path === "/tour-manager/outreach/read") return await clubAnswer(event); // Sigmund reads what the club wrote (sigmund-reply.mjs)
      const billingResponse = await tourManagerBilling(event);
      if (billingResponse) return billingResponse;
    }
    // Sigmund, the connector: no cookies, no origin check (AI apps call it from their own servers); see sigmund-mcp.mjs.
    if (path === MCP_PATH) return await sigmundMcp().handle(event);
    if (method === "GET" && path === OPENAI_APPS_CHALLENGE_PATH) return openaiAppsChallenge();
    if (path?.startsWith("/.well-known/oauth-") || path?.startsWith("/oauth/") || path?.startsWith("/auth/connected-apps")) { const oauthResponse = await sigmundOauth.handle(event, method, path); if (oauthResponse) return oauthResponse; }
    if (path === "/shop/ai" || path?.startsWith("/shop/ai/")) {
      const aiShopResponse = await (await aiShopHandler())(event);
      if (aiShopResponse) return sigmundBuilds.decorate(path, aiShopResponse);
    }
    // Saved media and Pictures (SIGMUND-ART) before Ask Sigmund's /sigmund/*, which answers 405 to any other path
    // (owner 18 Dec: Saved media "Couldn't load": a signed-in GET /sigmund/art never reached its handler).
    if (path === EVENT_ART_PATH) { const eventArtResponse = await eventArt.handle(event, method, path); if (eventArtResponse) return eventArtResponse; }
    if (path === "/sigmund/chat" || path?.startsWith("/facebook/")) { const facebookResponse = await facebook.handle(event, method, path); if (facebookResponse) return facebookResponse; }
    if (path === "/sigmund/chat") { const guestResponse = await sigmundGuest().handle(event, method, path); if (guestResponse) return guestResponse; }
    if (path === "/sigmund/chat") { const buildsResponse = await sigmundBuilds.handle(event, method, path); if (buildsResponse) return buildsResponse; }
    if (path === "/sigmund/art") { const artResponse = await sigmundArt.handle(event, method, path); if (artResponse) return artResponse; }
    // Before the Ask Sigmund handler too (it answers 405 for any other /sigmund/* path).
    if (path === OUTREACH_PATH || path?.startsWith(UNSUBSCRIBE_PREFIX)) { const outreachResponse = await sigmundOutreach.handle(event, method, path); if (outreachResponse) return outreachResponse; }
    if (path === "/machine" || path?.startsWith("/machine/")) return await sigmundMachine.handle(event, method, path);
    if (path === "/sigmund" || path?.startsWith("/sigmund/")) {
      const sigmundResponse = await sigmundHandler()(event);
      if (sigmundResponse) return sigmundResponse;
    }
    if (path === "/hometown-look") {
      const hometownResponse = await hometownLookHandler()(event);
      if (hometownResponse) return hometownResponse;
    }
    if (path === "/profile/ai" || path?.startsWith("/profile/ai/")) {
      const aiProfileResponse = await (await aiProfileHandler())(event);
      if (aiProfileResponse) return sigmundBuilds.decorate(path, aiProfileResponse);
    }
    if (path === "/epk/ai" || path?.startsWith("/epk/ai/")) {
      const aiEpkResponse = await (await aiEpkHandler())(event);
      if (aiEpkResponse) return sigmundBuilds.decorate(path, aiEpkResponse);
    }
    if (path?.startsWith("/marketplace/")) {
      const shopOrderResponse = await shopOrders(event);
      if (shopOrderResponse) return shopOrderResponse;
      const gigMessageResponse = await gigMessages(event);
      if (gigMessageResponse) return gigMessageResponse;
      const ticketOrderResponse = await ticketOrders(event);
      if (ticketOrderResponse) return ticketOrderResponse;
      const payoutResponse = await payouts(event);
      if (payoutResponse) return payoutResponse;
      const ticketingResponse = await ticketing(event);
      if (ticketingResponse) return ticketingResponse;
      const marketplaceResponse = await marketplace(event);
      if (marketplaceResponse) return marketplaceResponse;
    }

    if (method === "GET" && path === "/auth/login") {
      return await startLogin("login", "", event.queryStringParameters?.next, requestLanguage(event));
    }

    if (method === "GET" && path === "/auth/signup") {
      return await startSignup(event);
    }

    if (method === "GET" && path === "/auth/reset-password") {
      return await startLogin("reset", "", "", requestLanguage(event));
    }

    if (method === "POST" && path === "/auth/legal-acceptance") {
      return await acceptLegalTerms(event);
    }

    if (method === "GET" && path === "/auth/callback") {
      return await completeLogin(event);
    }

    if (path === "/ops/signal-issue") { const signalResponse = await signalService().handle(event, method, path); if (signalResponse) return signalResponse; }
    if (path === "/ads" || path?.startsWith("/ads/") || path === "/ops/ads") { const adsResponse = await ads.handle(event, method, path); if (adsResponse) return adsResponse; }
    if (path === EVAL_PATH) { const evalResponse = await sigmundEval()(event, method, path); if (evalResponse) return evalResponse; }
    if (path === "/ops/sigmund") { const machineResponse = await sigmundMachine.desk(event, method, path); if (machineResponse) return machineResponse; }
    if (path === "/ops/sigmund") { const pageResponse = await facebook.ownPageDesk(event, method, path); if (pageResponse) return pageResponse; const ownResponse = await sigmundProfile.handle(event, method, path); if (ownResponse) return ownResponse; }
    if (path === "/ops/sigmund") { const daysResponse = await securityDays.handle(event, method, path); if (daysResponse) return daysResponse; }
    if (path === "/ops/sigmund") { const publicityResponse = await publicity.handle(event, method, path); if (publicityResponse) return publicityResponse; }
    if (path === "/ops/sigmund") { const sigmundResponse = await sigmundTasks.handle(event, method, path); if (sigmundResponse) return sigmundResponse; }
    if (path === "/ops/press/reply-tokens" || path === "/ops/press/replies") { const pressReplyResponse = await pressReplies().handle(event, method, path); if (pressReplyResponse) return pressReplyResponse; }
    if (path === "/founding") { const foundingResponse = await foundingGift.handle(event, method, path); if (foundingResponse) return foundingResponse; }
    if (path === "/booked-news" || path === "/booked-news/draft") { const bookedResponse = await bookedNews.handle(event, method, path); if (bookedResponse) return bookedResponse; }
    if (path === "/referral" || path === "/referral/check" || path === "/referral/welcome") { const referralResponse = await referral.handle(event, method, path); if (referralResponse) return referralResponse; }
    if (path === "/ops/lockdown") { const lockdownResponse = await lockdown.handle(event, method, path); if (lockdownResponse) return lockdownResponse; }
    if (path?.startsWith("/ops/")) { const opsResponse = await ops.handle(event, method, path); if (opsResponse) return opsResponse; }
    if (path === "/gift/redeem") return await giftRedeem(event, method, path);
    if (path === "/card-credit" || path === "/card-credit/claim") return await cardCreditRoute(event, method, path);
    if (path?.startsWith("/fans/")) { const fanResponse = await newsSenders.handle(event, method, path) || await newsletter.handle(event, method, path) || await fanList(event, method, path); if (fanResponse) return path === "/fans/newsletter" || path === "/fans/newsletter/ai" ? sigmundBuilds.decorate(path, fanResponse) : fanResponse; }
    if (path?.startsWith("/signal-invite/")) { const inviteResponse = await signalInviteService().handle(event, method, path); if (inviteResponse) return inviteResponse; }
    if (method === "GET" && path === "/signal/videos") return await signalVideos(event);
    if (method === "GET" && path === "/signal/chart") return await signalChart.handle(event);
    if (path?.startsWith("/signal/") || path?.startsWith("/share/signal/")) { const signalResponse = await signalService().handle(event, method, path); if (signalResponse) return signalResponse; }
    if (method === "GET" && path === "/signup/status") return await signupStatus(event);
    if (method === "POST" && path === "/waitlist") return await joinWaitlist(event);
    if (method === "GET" && path === "/account/deletion") return await accountDeletionStatus(event);
    if (method === "POST" && path === "/account/deletion") return await requestAccountDeletion(event);
    if (method === "POST" && path === "/account/deletion/keep") return await keepAccount(event);
    if (method === "GET" && path === "/auth/session") {
      return await checkSession(event);
    }

    if (method === "GET" && path === "/auth/reauth") {
      const authenticated = await getAuthenticatedSession(event, { touch: false });
      if (!authenticated) return redirect(siteUrl + "/?signin=required");
      // The admin page asks for a fresh sign-in before an action and comes back to itself afterwards.
      // Sigmund sign-in sends a member back to the connect screen after a fresh sign-in (safeReturnPath checks the shape).
      const next = event.queryStringParameters?.next;
      return await startLogin("reauth", "", next === "ops" ? "/ops.html" : next === "signal" ? "/signal.html" : /^\/connect\.html\?req=/.test(String(next || "")) ? next : "", requestLanguage(event));
    }

    if (method === "GET" && path === "/auth/sessions") {
      return await listAccountSessions(event);
    }

    if (method === "GET" && path === "/link-preview") {
      const headers = corsHeaders(event.headers?.origin), userId = await getAuthenticatedUser(event);
      if (!userId) return { statusCode: 401, headers, body: JSON.stringify({ error: "Authentication required." }) };
      const preview = await linkPreview(event.queryStringParameters?.url || "");
      return { statusCode: preview ? 200 : 422, headers: { ...headers, "cache-control": "private, max-age=3600" }, body: JSON.stringify(preview ? { preview } : { error: "No preview for that link." }) };
    }
    if (path === "/call-translate" || path.startsWith("/call-translate/")) return await callTranslateService().handle(event, method, path);
    if (method === "GET" && path === "/phone-verification") return await getPersonalPhoneStatus(event);
    if (method === "POST" && path === "/phone-verification/send") return await sendPersonalPhoneCode(event);
    if (method === "POST" && path === "/phone-verification/confirm") return await confirmPersonalPhoneCode(event);
    if (method === "DELETE" && path === "/phone-verification") return await removePersonalPhone(event);

    const accountSessionMatch = path?.match(/^\/auth\/sessions\/([0-9a-f-]{36})$/i);
    if (method === "DELETE" && accountSessionMatch) {
      return await revokeAccountSession(event, accountSessionMatch[1]);
    }

    if (method === "POST" && path === "/auth/sessions/revoke-others") {
      return await revokeOtherAccountSessions(event);
    }

    if (method === "GET" && path === "/secure-posts") {
      return await getSecurePosts(event);
    }

    if (method === "POST" && path === "/secure-posts") {
      return await createSecurePost(event);
    }

    if (method === "DELETE" && path.startsWith("/secure-posts/")) {
      return await deleteSecurePost(event);
    }

    if (method === "PATCH" && path.startsWith("/secure-posts/")) {
      return await updateSecurePost(event);
    }

    if (method === "GET" && path === "/engagement") {
      return await getEngagement(event);
    }

    if (method === "POST" && path === "/post-views") return await recordPostView(event);

    if (method === "POST" && path === "/reactions") {
      return await setReaction(event);
    }

    if (method === "POST" && path === "/comments") {
      return await addComment(event);
    }

    if (method === "POST" && path === "/reports") {
      return await reportPost(event);
    }

    if (method === "DELETE" && path.startsWith("/comments/")) {
      return await deleteComment(event);
    }

    if (method === "PATCH" && path.startsWith("/comments/")) return await editComment(event);

    if (method === "GET" && path === "/engagement-notifications") {
      return await getEngagementNotifications(event);
    }

    if (method === "POST" && path === "/engagement-notifications/read") {
      return await clearEngagementNotifications(event);
    }

    if (method === "GET" && path === "/groups") {
      return await listGroups(event);
    }

    if (method === "POST" && path === "/groups") {
      return await createGroup(event);
    }

    if (method === "DELETE" && path.startsWith("/groups/")) {
      return await deleteGroup(event);
    }

    if (method === "POST" && path.startsWith("/groups/") && path.endsWith("/everyone")) {
      return await broadcastGroup(event);
    }

    if (method === "GET" && path.startsWith("/groups/") && path.endsWith("/members")) {
      return await listGroupMembers(event);
    }

    if (method === "POST" && path.startsWith("/groups/") && path.endsWith("/elders")) {
      return await manageGroupElder(event);
    }

    if (method === "POST" && path.startsWith("/groups/") && path.endsWith("/cover")) {
      return await updateGroupCover(event);
    }

    if (method === "GET" && path === "/profile-video") {
      return await getProfileVideo(event);
    }

    if (method === "POST" && path === "/profile-video") {
      return await setProfileVideo(event);
    }

    if (method === "POST" && path === "/support-tickets") {
      return await createSupportTicket(event);
    }

    if (method === "POST" && path === "/tour/route") {
      return await withArtistContacts(event, await planTourRoute(event));
    }

    if (method === "POST" && path === "/venues/search") return await withArtistContacts(event, await searchVenues(event));
    if ((method === "GET" || method === "POST") && path === "/club-directory/contacts") return await trustedContacts(event, method);

    if (method === "POST" && path === "/record-stores/search") return await searchRecordStores(event);
    if ((method === "GET" || method === "POST") && path === "/record-store-workspace") return await recordStoreWorkspace(event, method);

    if (method === "POST" && path === "/tour/manual-venue") return await addManualBookingVenue(event);

    if (path === "/set-lists") {
      if (!allowedOrigins.has(event.headers?.origin)) return { statusCode: 403, headers: corsHeaders(event.headers?.origin), body: JSON.stringify({ error: "Forbidden origin" }) };
      return await setLists.handle(event, method);
    }
    if ((method === "GET" || method === "POST") && path === "/booking-pipeline") return await bookingWorkspace(event, method);
    if (method === "PATCH" && path === "/booking-pipeline/identity") return await bookingIdentity(event);
    if ((method === "GET" || method === "POST" || method === "DELETE") && path === "/epk") return await epkWorkspace(event, method);
    if (method === "POST" && path === "/epk/qr") return await epkQr(event);
    if (method === "POST" && path === "/epk/share") return await privateEpkShare(event, method);
    if (method === "POST" && path === "/epk/share-card") return await epkShareCard(event);
    const mailMatch = path.match(/^\/mail\/(u|yes)\/([a-f0-9]{32})\/?$/);
    if (mailMatch && (method === "GET" || method === "POST")) return await mailPreference(event, method, mailMatch[1], mailMatch[2]);
    const epkPreviewMatch = path.match(/^\/share\/epk\/([a-z0-9-]{3,64})(\/card)?\/?$/);
    if (method === "GET" && epkPreviewMatch) return await epkSharePreview(event, epkPreviewMatch[1], Boolean(epkPreviewMatch[2]));
    const postDataMatch = path.match(/^\/share\/post\/([a-f0-9-]{36})\/data\/?$/);
    if (method === "GET" && postDataMatch) return await postShareData(event, postDataMatch[1]);
    const postPreviewMatch = path.match(/^\/share\/post\/([a-f0-9-]{36})(\/card)?\/?$/);
    if (method === "GET" && postPreviewMatch) return await postSharePreview(postPreviewMatch[1], Boolean(postPreviewMatch[2]));
    if ((method === "GET" || method === "POST") && path === "/epk/outreach-share") return await outreachEpkShare(event, method);
    if (path.startsWith("/epk/verify")) { const verification = await artistVerificationService().handle(event, method, path); if (verification) return verification; }
    const epkOutreachMatch = path.match(/^\/epk\/outreach\/([a-f0-9]{32})$/i);
    if (method === "POST" && epkOutreachMatch) return await outreachEpkShare(event, method, epkOutreachMatch[1].toLowerCase());
    // The public gig list, gigs.html (owner 2026-12-26: "Build gig list & ads"): the same open calls, for anyone. No links out and no member data.
    if (method === "GET" && path === "/gigs/open") {
      const found = await stageOpenCalls().catch(() => null), headers = corsHeaders(event.headers?.origin);
      return found ? { statusCode: 200, headers: { ...headers, "cache-control": "public, max-age=300" }, body: JSON.stringify(gigsForAnyone(found)) } : { statusCode: 503, headers, body: JSON.stringify({ error: "Open calls can't be read right now. Try again in a minute." }) };
    }
    if (method === "GET" && path === "/epk/search") return await searchEpks(event);
    if (method === "GET" && path === "/mix/slots") return await mixSlots(event);
    if ((method === "GET" || method === "POST") && path === "/epk/words") return await epkWordsRoute(event, method);
    if (path === "/epk/mixes") { const mixes = await epkMixesService()(event); if (mixes) return mixes; }
    if (path === "/epk/import") { const imported = await epkImportService()(event); if (imported) return imported; }
    if (path === "/epk/facebook") { const read = await epkFacebookService()(event); if (read) return read; }
    if (path === "/epk/best-photo") { const picked = await epkBestPhotoService()(event); if (picked) return picked; }
    if (path === "/epk/player") { const player = await epkPlayerService()(event); if (player) return player; }
    if (path === "/epk/preview") { const preview = await epkPreviewService()(event); if (preview) return preview; }
    if (path === "/epk/covers" || path === "/epk/covers/picture") { const covers = await epkCoversService()(event); if (covers) return covers; }
    const epkPublicMatch = path.match(/^\/epk\/public\/([a-z0-9-]{3,64})$/i);
    if (method === "GET" && epkPublicMatch) return await publicEpk(event, epkPublicMatch[1]);
    const epkPrivateMatch = path.match(/^\/epk\/shared\/([a-z0-9-]{3,64})$/i);
    if (method === "POST" && epkPrivateMatch) return await privateEpkShare(event, method, epkPrivateMatch[1]);
    if (method === "GET" && path === "/review-targets") return await reviewableTargets(event);
    if (method === "GET" && path === "/reviews") return await listReviews(event);
    if (method === "POST" && path === "/reviews") return await createReview(event);
    const reviewMatch = path.match(/^\/reviews\/([a-f0-9]{32})$/i);
    if (method === "PATCH" && reviewMatch) return await updateReview(event, reviewMatch[1].toLowerCase());
    if (method === "DELETE" && reviewMatch) return await deleteReview(event, reviewMatch[1].toLowerCase());
    if (path === "/me/numbers") {
      if (!allowedOrigins.has(event.headers?.origin)) return { statusCode: 403, headers: corsHeaders(event.headers?.origin), body: JSON.stringify({ error: "Forbidden origin" }) };
      return await myNumbers.handle(event, method);
    }
    // Your dashboard (spec 60): only the signed-in member's own numbers.
    if (path === "/me/dashboard" || path === "/me/campaigns") {
      const headers = { ...corsHeaders(event.headers?.origin), "cache-control": "no-store, private" };
      if (!allowedOrigins.has(event.headers?.origin)) return { statusCode: 403, headers, body: JSON.stringify({ error: "Forbidden origin" }) };
      let body = null;
      if (method === "POST") {
        const raw = event.isBase64Encoded ? Buffer.from(event.body || "", "base64").toString("utf8") : String(event.body || "");
        if (raw.length > 4000) return { statusCode: 413, headers, body: JSON.stringify({ error: "Too much to save." }) };
        try { body = JSON.parse(raw || "{}"); } catch { return { statusCode: 400, headers, body: JSON.stringify({ error: "Invalid JSON." }) }; }
      }
      const [statusCode, data] = await memberDash.handle({ method, path, member: await getAuthenticatedUser(event), query: event.queryStringParameters || {}, body });
      return { statusCode, headers, body: JSON.stringify(data) };
    }
    if (path === "/follows" || path.startsWith("/follows/")) { const follows = await followsService().handle(event, method, path); if (follows) return follows; }
    if (path === "/albums" || path.startsWith("/albums/")) { const albums = await albumsService().handle(event, method, path); if (albums) return albums; }
    if (method === "GET" && path === "/tours") return await listTourPlans(event);
    if (method === "POST" && path === "/tours") return await saveTourPlan(event);
    if (method === "DELETE" && path.startsWith("/tours/")) return await deleteTourPlan(event, decodeURIComponent(path.slice(7)));

    if (method === "POST" && path === "/auth/logout") {
      return await logout(event);
    }

    return errorResponse(404, "Not found");

  } catch (error) {
    console.error("Authentication request failed", {
      method: method || "UNKNOWN",
      path: path || "UNKNOWN",
      errorName: error?.name || "Error",
      errorMessage: error?.message || "Unknown error"
    });

    if (method === "GET" && path === "/auth/callback") {
      return redirect(siteUrl + "/?signin=unavailable", [clearCookie(oauthCookieName)]);
    }

    if (method === "DELETE" && path?.startsWith("/secure-posts/")) {
      return errorResponse(500, "The post could not be deleted from the server. Try again.");
    }

    return errorResponse(500, "Authentication service error");
  }
}

// Named exports keep provider and classifier integration tests on the same
// implementation that Lambda runs. They do not expose an HTTP route.
export { activePinUntil, orderMixPosts, geocodeTourPlace, multiSourceDiscovery, recordStoreCandidates, isRecordStore, isBookableClub, deduplicateVenues, cleanEpk, epkForViewer, epkDeletionPlan, epkShareTokenMatches, epkOutreachTokenMatches, epkOutreachLinkParts, epkDownloadName, validEpkQrUrl, reviewTargetId, cleanReviewDraft, reviewEntityToView, reviewTargetsFromPublishedEpk, reviewRecordKeys };
