"use strict";
// D0 smoke checks after a deploy (.github/workflows/deploy.yml). Signed out and read-only: no member data is read, no
// charge, no email. It prints status codes and timings only.
//   - the Auth API Lambda answers GET /auth/session with 401 {"authenticated":false} (a 5xx or HTML means it broke);
//   - call-signaling answers GET /calls/directory with 401 {"error":"Authentication required"};
// The public site pages are checked by scripts/production-health-check.cjs, which the workflow runs next to this.
// Each check is retried a few times so a cold start or a Lambda still finishing its update doesn't fail the run.

const apiBase = String(process.env.DANZSTAK_API_BASE_URL || "https://api.danzstak.com").replace(/\/$/, "");
const timeoutMs = Number(process.env.DANZSTAK_SMOKE_TIMEOUT_MS || 15000);
const attempts = Number(process.env.DANZSTAK_SMOKE_ATTEMPTS || 4);
const pauseMs = Number(process.env.DANZSTAK_SMOKE_PAUSE_MS || 5000);

const checks = [
  {
    name: "Auth API (signed-out session check)",
    path: "/auth/session",
    status: 401,
    body: json => json && json.authenticated === false,
  },
  // One signed-out route per route family that only the deploy script creates: API Gateway answers 500 (never 401)
  // when it has no permission to invoke the function for that path. Owner 2026-11-26: live translation said
  // "isn't available right now" on two phones for exactly that reason.
  // Newsletter pictures (owner 9 Dec): public for mail apps; an unknown newsletter answers our own JSON 404, never
  // API Gateway's "Not Found".
  { name: "Auth API (Newsletter pictures route reaches the function)", path: "/fans/img/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/smoke0000/0", status: code => code === 404, expected: "our own 404", body: json => json?.error === "That picture isn't here." },
  { name: "Auth API (Newsletter web page route reaches the function)", path: "/fans/view/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/smoke0000", status: code => code === 404, expected: "our own 404", body: json => json?.error === "This newsletter isn't public." },
  // News videos (news-videos.mjs): public, always a list (empty while no feed has been read yet).
  { name: "Auth API (News videos route reaches the function)", path: "/signal/videos", status: code => code === 200, expected: "200 with a list", body: json => Array.isArray(json?.videos) },
  // The Signal (spec 53): an unknown story answers our own JSON 404.
  { name: "Auth API (The weekly chart route reaches the function)", path: "/signal/chart", status: code => code === 200, expected: "200 with the chart, or none yet", body: json => json && "chart" in json && Array.isArray(json.weeks) },
  { name: "Auth API (The Signal issue route reaches the function)", path: "/signal/issue/9999", status: code => code === 404, expected: "our own 404", body: json => json?.error === "That issue of The Signal isn't out." },
  { name: "Auth API (The Signal story route reaches the function)", path: "/signal/story/000000000-00000000", status: code => code === 404, expected: "our own 404", body: json => json?.error === "This story isn't on The Signal." },
  // Ad spaces (spec 59): a tap on an ad that doesn't exist answers our own JSON 404, never API Gateway's "Not Found".
  { name: "Auth API (Ad tap route reaches the function)", path: "/ads/go/ad-00000000000f", status: code => code === 404, expected: "our own 404", body: json => json?.error === "That ad isn't running." },
  { name: "Auth API (Newsletter tap route reaches the function)", path: "/fans/go/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/smoke0000/track/0", status: code => code === 404, expected: "our own 404", body: json => json?.error === "That link isn't here." },
  // SIGMUND-BACKLINKS: an unknown unsubscribe link answers our own page, never API Gateway's "Not Found".
  { name: "Auth API (outreach unsubscribe route reaches the function)", path: `/outreach/unsubscribe/${"0".repeat(96)}`, status: code => code === 404, expected: "our own 404 page", body: (json, text) => /This link has expired\./.test(text) },
  // Instagram fetches a post's picture here (instagram-posts.mjs): a made-up name gets our own 404, never API Gateway's.
  { name: "Auth API (Instagram picture route reaches the function)", path: "/facebook/picture/none.jpg", status: 404, expected: "our own 404", body: json => Boolean(json && json.error) },
  ...[["Live translation", "/call-translate"], ["AI profile", "/profile/ai"], ["AI shop", "/shop/ai"], ["Albums", "/albums"], ["Follow", "/follows"], ["Delete my account", "/account/deletion"], ["Sigmund pictures", "/sigmund/art"], ["Sigmund's laptop link", "/machine"], ["Event flyers and logos", "/sigmund/event-art"], ["Sigmund outreach", "/sigmund/outreach"], ["EPK covers", "/epk/covers/picture"], ["EPK mixes", "/epk/mixes"], ["EPK in other languages", "/epk/words"], ["EPK import", "/epk/import"], ["EPK from Facebook", "/epk/facebook"], ["EPK best photo", "/epk/best-photo"], ["EPK song previews", "/epk/player"], ["EPK SoundCloud pictures", "/epk/preview"], ["Hometown look", "/hometown-look"], ["Owner dashboard", "/ops/summary"], ["Our assets", "/ops/assets"], ["Signal outlets", "/ops/outlets"], ["Press results", "/ops/press"], ["Press replies", "/ops/press/replies"], ["Campaign results", "/ops/campaigns"], ["Your dashboard", "/me/dashboard"], ["My Numbers", "/me/numbers"], ["Gift codes", "/gift/redeem"], ["Card credit", "/card-credit"], ["Ask Sigmund", "/sigmund"], ["Sigmund first job", "/sigmund?first=1"], ["Fan email lists", "/fans/count"], ["Fan newsletters", "/fans/newsletter"], ["Newsletter senders", "/fans/senders"], ["The Signal writer", "/signal/mine"], ["Ad spaces", "/ads"], ["Admin ads", "/ops/ads"], ["Admin Sigmund", "/ops/sigmund"], ["Bazaar orders", "/marketplace/purchases"], ["Founding gift", "/founding"], ["Invite friends", "/referral"], ["Booked news draft", "/booked-news/draft"], ["Track lists", "/set-lists"], ["Sigmund connector", "/mcp"]].map(([label, path]) => ({
    name: `Auth API (${label} route reaches the function)`,
    path,
    // Our own code answers a signed-out visitor (401, or 403/400 from a guard) with {"error": …}; API Gateway's own
    // answers ({"message": "Internal Server Error"} / "Not Found") mean the route or its permission is missing.
    status: code => code >= 400 && code < 500 && code !== 404,
    expected: "our own 4xx",
    body: json => Boolean(json && json.error),
  })),
  // Post link previews (danzstak.com/p/<id>): a post that doesn't exist still gets the general card, never a 404 or 500.
  {
    name: "Auth API (post link preview page)",
    path: "/share/post/00000000-0000-4000-8000-00000000000a",
    status: 200,
    body: (json, text) => /<meta property="og:image" content="https:\/\/danzstak\.com\/assets\/danzstak-share-card\.jpg">/.test(text),
  },
  // A shared post for a visitor who isn't signed in (GROWTH part 1): a post that doesn't exist answers our own 404.
  {
    name: "Auth API (public post for shared links)",
    path: "/share/post/00000000-0000-4000-8000-00000000000a/data",
    status: 404,
    body: json => Boolean(json && json.error),
  },
  // The public gig list (owner 2026-12-26): open to everyone, and no address of an organiser's page in it.
  {
    name: "Auth API (public gig list)",
    path: "/gigs/open",
    status: 200,
    body: json => Array.isArray(json?.calls) && json.calls.every(call => call.title && !("page" in call) && !("apply" in call)),
  },
  // EPK search (owner 2026-11-30): anyone can look up a published EPK; one letter is too short, so it answers 400 itself.
  {
    name: "Auth API (EPK search)",
    path: "/epk/search?q=a",
    status: 400,
    body: json => Boolean(json && json.error) && Array.isArray(json.results),
  },
  // Mix slots (owner 2026-12-01): newly published EPKs and newly verified artists, public data only.
  {
    name: "Auth API (Mix slots)",
    path: "/mix/slots",
    status: 200,
    body: json => Boolean(json) && Array.isArray(json.epks) && Array.isArray(json.verified),
  },
  // The landing page asks this before it offers Sign Up.
  {
    name: "Auth API (sign-up places)",
    path: "/signup/status",
    status: 200,
    body: json => Boolean(json) && typeof json.open === "boolean",
  },
  // The mailer's unsubscribe page: every card links to it, so it must answer for any token.
  {
    name: "Auth API (mailer unsubscribe page)",
    path: "/mail/u/0000000000000000000000000000000a",
    status: 200,
    body: (json, text) => /<form method="post" action="\/mail\/u\/0000000000000000000000000000000a">/.test(text),
  },
  // The Signal's outlet invite links: an unknown token answers our own "expired" page and changes nothing.
  {
    name: "Auth API (Signal invite link page)",
    path: "/signal-invite/no/00000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000a",
    status: 200,
    body: (json, text) => /<h1>THE SIGNAL<\/h1>/.test(text) && !/<form/.test(text),
  },
  // Google News' list of Signal stories; danzstak.com/signal/sitemap.xml shows this.
  {
    name: "Auth API (The Signal's news sitemap)",
    path: "/share/signal/sitemap.xml",
    status: 200,
    body: (json, text) => text.startsWith("<?xml") && text.includes("<loc>https://danzstak.com/signal</loc>"),
  },
  // The Sigmund connector at its own address (spec 64, section 11, step 1): mcp.danzstak.com reaches the same function,
  // and a plain visit gets our own 405 telling apps where to connect.
  {
    name: "Sigmund connector (its own address, mcp.danzstak.com)",
    url: "https://mcp.danzstak.com/mcp",
    status: 405,
    expected: "our own 405",
    body: json => /https:\/\/mcp\.danzstak\.com\/mcp/.test(json?.error || ""),
  },
  // OpenAI's check that mcp.danzstak.com is ours (Sigmund in ChatGPT's directory): the public code and nothing else,
  // straight from this address, never through a redirect.
  {
    name: "Sigmund connector (OpenAI's domain check)",
    url: "https://mcp.danzstak.com/.well-known/openai-apps-challenge",
    redirect: "manual",
    status: 200,
    expected: "200 with the exact code",
    body: (json, text) => text === "duXdasngdOvf2JpbBa_shUV3b7v-75LiYVhhSE8Nee4",
  },
  {
    name: "Call-signaling (signed-out directory)",
    path: "/calls/directory",
    status: 401,
    body: json => json && json.error === "Authentication required",
  },
];

async function once(check) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const started = Date.now();
  try {
    const response = await fetch(check.url || `${apiBase}${check.path}`, {
      headers: { origin: "https://danzstak.com", "user-agent": "DANZSTAK-deploy-smoke/1.0" },
      signal: controller.signal,
      redirect: check.redirect || "follow",
    });
    const text = await response.text().catch(() => "");
    let json = null;
    try { json = JSON.parse(text); } catch { json = null; }
    const statusOk = typeof check.status === "function" ? check.status(response.status) : response.status === check.status;
    const ok = statusOk && check.body(json, text);
    return { ok, status: response.status, ms: Date.now() - started };
  } catch (error) {
    return { ok: false, status: error.name === "AbortError" ? "timeout" : "network error", ms: Date.now() - started };
  } finally {
    clearTimeout(timer);
  }
}

// A practice run changes nothing, so a path the update is about to add answers 404 until the real run (28 Dec 2026, run 304 turned red for /machine). There a 404
// on a "route reaches the function" check is only named; the real run still fails on it.
const practice = process.env.DRY_RUN === "true", waits = (check, result) => practice && result.status === 404 && /route reaches the function/.test(check.name) && !/404/.test(check.expected || "");

async function main() {
  const lines = [];
  let failed = 0;
  for (const check of checks) {
    let result;
    for (let attempt = 1; attempt <= attempts; attempt++) {
      result = await once(check);
      if (result.ok) break;
      if (attempt < attempts) await new Promise(resolve => setTimeout(resolve, pauseMs));
    }
    const wait = !result.ok && waits(check, result); if (!result.ok && !wait) failed++;
    const line = `${result.ok ? "PASS" : wait ? "WAIT" : "FAIL"}  ${check.name}: GET ${check.url || check.path} -> ${result.status} (${wait ? "not live yet: the real run must pass this" : `expected ${check.expected || check.status}`}), ${result.ms} ms`;
    console.log(line);
    lines.push(`| ${result.ok ? "pass" : wait ? "not live yet" : "**FAIL**"} | ${check.name} | \`GET ${check.url || check.path}\` | ${result.status} | ${result.ms} ms |`);
  }
  if (process.env.GITHUB_STEP_SUMMARY) {
    require("node:fs").appendFileSync(process.env.GITHUB_STEP_SUMMARY,
      ["### Smoke checks", "", "| Result | Check | Request | Status | Time |", "|---|---|---|---|---|", ...lines, "", ""].join("\n"));
  }
  if (failed) {
    console.error(`${failed} smoke check(s) failed.`);
    process.exitCode = 1;
  }
}

main();
