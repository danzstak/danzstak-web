"use strict";
// What "Download my data" gives you and what it can't (owner 2026-12-02, with Facebook's export screen: "Did you include
// some text similar to Facebook here about exporting their data what they get and what can't be exported", then "yes").
// One short block above both Download buttons (Edit profile → Your data, Menu → Settings).
(() => {
  const say = words => window.danzstakTranslate?.(words) || words;
  // Its few rules travel with it (a constructed sheet: no inline style, so every page's CSP allows it).
  let styled = false;
  function style() {
    if (styled || typeof CSSStyleSheet !== "function" || !("adoptedStyleSheets" in document)) return;
    styled = true;
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(`.data-download-info{display:grid;gap:6px;margin:4px 0 10px;font-size:14px;line-height:1.45;color:inherit}
.data-download-info p{margin:0}
.data-download-info details summary{display:flex;align-items:center;min-height:44px;font-weight:700;cursor:pointer;-webkit-tap-highlight-color:transparent;background:none}
.data-download-info details summary:focus-visible{outline:2px solid #FF5A1F;outline-offset:2px}
.data-download-info ul{margin:0 0 4px;padding-left:20px;display:grid;gap:4px}
.data-download-info .data-download-note{opacity:.75;font-size:13px}`);
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
  }
  function dataDownloadInfo() {
    style();
    const box = document.createElement("div"); box.className = "data-download-info";
    const lead = document.createElement("p");
    lead.textContent = say("Download a copy of everything you've put on DanzStak: one .zip file with your profile, posts, comments, reactions, SYNC messages, friends, Tribes, Dailies, albums, EPKs, tours and booking work, plus your own photos and videos as files.");
    const more = document.createElement("details");
    const summary = document.createElement("summary"); summary.textContent = say("What isn't included");
    const list = document.createElement("ul");
    for (const line of ["Things other people shared: their posts and photos you're tagged in, their comments and reactions on your posts.", "Your password and card details. DanzStak never sees your card; Stripe keeps it.", "Your full phone number. DanzStak keeps only a scrambled copy, so it can't give it back.", "Support emails, which stay in the support mailbox."]) {
      const item = document.createElement("li"); item.textContent = say(line); list.append(item);
    }
    const note = document.createElement("p"); note.className = "data-download-note";
    note.textContent = say("It's put together on this phone. With many videos it can take a few minutes; keep DanzStak open until it's saved.");
    more.append(summary, list);
    box.append(lead, more, note);
    return box;
  }
  window.danzstakDataDownloadInfo = dataDownloadInfo;
})();
