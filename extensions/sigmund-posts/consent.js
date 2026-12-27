"use strict";
// What Sigmund Posts handles, said before it handles any of it, and the member's yes (Chrome Web Store User Data Policy: inside the
// product, seen first, agreed by a tap). Shown after install and in the side panel until they agree. A change here needs a new
// VERSION in agreed.js, so everyone is asked again.
const postsConsent = (() => {
  const { el, button, t } = postsWords, POLICY = "https://danzstak.com/privacy.html#sigmund-posts-extension";
  const policy = () => { const link = el("a", "text", t("Privacy Policy")); link.href = POLICY; link.target = "_blank"; link.rel = "noopener noreferrer"; return link; };
  function handles() {
    const list = el("dl", "handles");
    for (const [name, text] of [
      ["What it reads", "What you type here, the pictures you pick, your language and your time zone. From your DanzStak account: the names of your connected Page and Instagram, the posts scheduled there, what Sigmund wrote and his note on how you sound. It never reads the websites you visit, Facebook's own pages included."],
      ["What goes to DanzStak", "All of that, through your own signed-in DanzStak tab, which opens in the background while you work. The extension never sees your password or your sign-in."],
      ["What goes to DanzStak's AI service", "Only when you tap Write the posts or Clean up my Page: what you typed, your pictures, your Page's own words, its newest and scheduled posts, your EPK without your booking name, email and phone, and the note on how you sound. The AI service is Anthropic."],
      ["What goes to Facebook and Instagram", "Only after your yes: the posts, pictures and times you approved, a post you move or delete, and the changes you ticked for your Page. Shortly before an Instagram post goes up, its picture is open at a secret address so Instagram can fetch it."],
      ["What is kept, and how long", "Here: only your yes, until you take it back or remove the extension. Your words and pictures are gone from here when you close this panel. On DanzStak: your pictures, until you choose Forget my chats and notes in Ask Sigmund; the note on how you sound, until you empty it; a post for Instagram, until it is up or you delete it; the key to your Page and what is needed to take back changes, until you choose Disconnect. Deleting your DanzStak account removes all of it. Facebook and Instagram keep what you put there."]
    ]) list.append(el("dt", "", t(name)), el("dd", "", t(text)));
    return list;
  }
  function ask(box, agreed) {
    const acts = el("div", "acts");
    acts.append(
      button("go", t("I agree"), async () => { await postsAgreed.yes(); agreed(); }),
      button("quiet", t("No thanks"), async () => {
        await postsAgreed.no();
        const said = el("p", "", t("OK. Sigmund Posts does nothing and keeps nothing. Open it again if you change your mind, or remove it on Chrome's extensions page."));
        said.setAttribute("role", "status"); box.replaceChildren(said);
      }));
    box.replaceChildren(el("h1", "", t("Before you start")), el("p", "", t("Sigmund Posts helps you write, check and schedule posts for your own connected Facebook Page and linked Instagram. To do that, it handles:")), handles(), policy(), acts);
  }
  // At the foot once they agreed: the same words again, and the way back out.
  function more() {
    const box = el("details", "piece");
    box.append(el("summary", "", t("What Sigmund Posts handles")), handles(), policy(),
      el("p", "small", t("Taking back your yes stops it here at once. Posts you already scheduled still go up: delete them in Coming up first. To remove what DanzStak keeps, choose Disconnect on Your Facebook Page.")),
      button("quiet", t("Take back my yes"), async () => { await postsAgreed.no(); location.reload(); }));
    return box;
  }
  return { ask, more };
})();
