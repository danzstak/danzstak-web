# Sigmund, the browser extension

Keeps a DanzStak track list beside a royalty society's own page. Spec: `docs/tasks/65-setlist-royalties.md`. Not listed in any store yet.

- **Now:** on danzstak.com/setlists.html the member taps "Send to the Sigmund extension"; the popup shows the list, and a tap copies a title, artist or writer. The list lives in the browser's session memory and goes when the browser closes.
- **Filling the form is off.** `fill.js` works on a test form, but `adapters.js` has BumaStemra and BMI switched off, and the manifest asks for no access to their sites. To switch it on: read the portal's terms on automated filling, see the real form, write both dates and the real selectors in `adapters.js`, and add `activeTab` and `scripting` to the manifest.
- **BMI:** its Online Services terms (read 22 Dec 2026) bar "robots, scrapers, framing mechanisms or similar devices". Filling stays off there until BMI agrees in writing; the owner is asking bmilive@bmi.com.
- **Never:** asks for, reads or keeps a society password; presses submit; writes over what the member typed.

Try it: Chrome or Edge on a computer → Extensions → Developer mode → Load unpacked → this folder. Chrome on Android has no extensions; phones use the page itself.
