const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = __dirname;
const read = relative => fs.readFileSync(path.join(root, relative), "utf8");

const readTree = relative => {
  const target = path.join(root, relative);
  if (!fs.existsSync(target)) return "";
  const entries = fs.statSync(target).isDirectory()
    ? fs.readdirSync(target, { withFileTypes: true }).flatMap(entry => {
        if (entry.name === "node_modules") return [];
        const child = path.join(relative, entry.name);
        return entry.isDirectory() ? [readTree(child)] : [read(child)];
      })
    : [read(relative)];
  return entries.join("\n");
};

const runtime = [
  ...fs.readdirSync(root).filter(name => /\.html$/i.test(name)).map(read),
  readTree("assets"),
  readTree("infrastructure")
].join("\n");

// One exception, by the owner's own request (2026-11-30: "add SFScoop to the shares with the rest of them. use the sfs
// token logo", "link to app.sfscoop.com"): the Share sheet has an SFScoop button beside Facebook, WhatsApp and the rest.
// It is a plain outbound link. Everything else stays as it was: no SFScoop login, API, token or billing anywhere, nothing
// on the server, nothing in any page's own markup.
// i18n-words.<code>.js are made from i18n.js (scripts/make-i18n-split.cjs): the same words, split by language.
const sfscoopAllowed = new Set(["assets/post-sharing.js", "assets/i18n.js", "assets/i18n-words.it.js", "assets/i18n-words.fr.js", "assets/i18n-words.es.js", "assets/help-content.en.js", "assets/help-content.it.js", "assets/help-content.fr.js", "assets/help-content.es.js", "infrastructure/auth-api/sigmund-help.mjs", "infrastructure/auth-api/sigmund.mjs", "infrastructure/auth-api/sigmund-eval-questions.mjs"]);
// sigmund-eval-questions.mjs: the owner's private listing test asks Sigmund "is sfscoop part of danzstak" (set 2, #107), words only.
// sigmund.mjs: one rule in words only (owner 2026-12-20: "If some questions about playlists or streaming direct them to
// SFScoop", corrected 20 Dec: "a proof of Engagement platform", "Artist send pitches to playlist curators. Users engage with artists to earn"). No SFScoop address or call in it (checked below).
// sigmund-help.mjs is Help's own answers copied as plain text for Ask Sigmund (scripts/make-sigmund-help.cjs); it holds
// no code that talks to SFScoop (test-sigmund-help.cjs keeps it equal to the Help files).
const mentions = [];
const walk = relative => { for (const entry of fs.readdirSync(path.join(root, relative), { withFileTypes: true })) { if (entry.name === "node_modules") continue; const child = `${relative}/${entry.name}`; if (entry.isDirectory()) walk(child); else if (/sfscoop/i.test(fs.readFileSync(path.join(root, child), "latin1"))) mentions.push(child); } };
walk("assets"); walk("infrastructure");
for (const name of fs.readdirSync(root).filter(file => /\.html$/i.test(file))) if (/sfscoop/i.test(read(name))) mentions.push(name);
assert.deepEqual(mentions.filter(file => !sfscoopAllowed.has(file)), [], "SFScoop appears only as the Share sheet's outbound button (and its words and Help line)");
const sharing = read("assets/post-sharing.js");
assert.deepEqual([...sharing.matchAll(/https?:\/\/[^'"\s]*sfscoop[^'"\s]*/gi)].map(match => match[0]), ["https://app.sfscoop.com/"], "one SFScoop address: the page the button opens");
{ const sig = read("infrastructure/auth-api/sigmund.mjs"); assert.doesNotMatch(sig, /https?:\/\/[^'"\s]*sfscoop|sfscoop\.com/i, "Sigmund names SFScoop in words only, no address"); assert.equal((sig.match(/sfscoop/gi) || []).length, 3, "SFScoop only in the one playlists rule"); }
assert.doesNotMatch(sharing, /(?:fetch|sendBeacon|XMLHttpRequest|WebSocket|EventSource)\([^)]*SFSCOOP_URL|(?:fetch|sendBeacon)\([^)]*sfscoop/i, "the button is a link: nothing is sent to SFScoop by the page");
assert.match(sharing, /sfs\.href = SFSCOOP_URL; sfs\.target = '_blank'; sfs\.rel = 'noopener noreferrer'/, "it opens SFScoop in a new tab, with no link back to the page that opened it");
// Ask Sigmund's copy of Help (plain text, one Help answer about the Share sheet's SFScoop button) is the one exception.
const { SIGMUND_HELP_FILE = "infrastructure/auth-api/sigmund-help.mjs" } = {};
// And Sigmund's one playlists rule, in words (owner 2026-12-20, quoted in it). Nothing else on the server names SFScoop.
const playlistRule = read("infrastructure/auth-api/sigmund.mjs").split("\n").find(line => line.includes("Playlists and streaming (owner 20 Dec")) || "";
assert.ok(playlistRule, "Sigmund's playlists rule is there");
assert.doesNotMatch(playlistRule, /https?:|sfscoop\.com|fetch\(/i, "the playlists rule is words only");
const evalQuestions = read("infrastructure/auth-api/sigmund-eval-questions.mjs");
assert.doesNotMatch(evalQuestions, /https?:\/\/[^"\s]*sfscoop|sfscoop\.com|fetch\(/i, "the test's SFScoop question is words only");
assert.doesNotMatch(readTree("infrastructure").split(read(SIGMUND_HELP_FILE)).join("").split(playlistRule).join("").split(evalQuestions).join(""), /sfscoop/i, "the server never talks to SFScoop");
assert.doesNotMatch(read(SIGMUND_HELP_FILE), /https?:\/\/[^"\s]*sfscoop|fetch\(/i, "Sigmund's Help copy holds words only, no SFScoop address or request");

const readme = read("README.md");
assert.match(readme, /only permitted token feature is an optional checkout method/i);
assert.match(readme, /pay DanzStak with SFS Token through Phantom/i);
assert.match(readme, /does not award, earn,\s*hold, custody or exchange SFS Token/i);

const directives = `${read("CLAUDE.md")}\n${read("docs/OWNER-DIRECTIVES.md")}`;
assert.match(directives, /Payments are Stripe or verified SFS Token through Phantom only/i);
assert.match(directives, /Payments are limited to Stripe or SFS Token through Phantom/i);
assert.match(directives, /does not award[^\n]+earn[^\n]+hold[^\n]+custody[^\n]+exchange/i);

const architecture = read("docs/DUAL-PAYMENT-ARCHITECTURE.md");
assert.match(architecture, /Stripe and SFS Token via Phantom are the only approved payment methods/i);
assert.match(architecture, /SFS is payment only/i);
assert.match(architecture, /does not require or integrate another platform account/i);
// Owner 2026-11-30: "it can mention sfscoop and share to sfscoop but does not use the sfscoop stripe account danzstak has
// it own account". Naming it and sharing to it are fine; the money rule is what must hold, and the plan must say so.
assert.match(read("CLAUDE.md"), /may mention SFScoop and share to SFScoop[^\n]*never uses SFScoop's Stripe account/i, "the plan states the SFScoop rule in the owner's terms");
assert.doesNotMatch(`${readme}\n${architecture}`, /sfscoop[^\n]*(?:stripe|billing|checkout)[^\n]*(?:shared|same account|uses)/i, "no document describes shared billing with another platform");
assert.match(architecture, /No Phantom dependency, wallet button, token quote endpoint, receiving address or SFS transaction verifier is present/i);

console.log("DanzStak payment boundary checks passed.");
