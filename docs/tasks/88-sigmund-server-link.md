# 88. Sigmund Server, step 2: the link and Stop

Owner, 28 Dec 2026: "Start the Windows app". The plan he approved the day before has eight steps; this is the second. "$50 a month, Sigmund on the band's own machine controlled from the band members own phone"; "phone controls the machine".

**What it does now:** pairs one laptop with a band once, shows on both ends whether he is on, stops and starts from both ends, comes back by himself after a restart, and keeps the list of everything he did. **He has no jobs yet.** They come in steps 3 to 7.

## The parts
| Part | Where |
|---|---|
| Server | `infrastructure/auth-api/sigmund-machine.mjs`; the phone uses `/machine`, the laptop `/machine/pair` and `/machine/beat`, Admin `/ops/sigmund` |
| Phone | `sigmund-server.html`, `assets/sigmund-server.js`; the laptop button in Sigmund's chat opens it |
| Admin | `assets/ops-sigmund-acts.js`: Admin → Sigmund → Sigmund Server |
| Windows app | `apps/sigmund-server`: `link` (the rules, no Windows in it), `app` (Tauri), `ui` (the window) |
| Words and look for both ends | `assets/sigmund-server-words.js`, `assets/sigmund-server.css`; the app copies them when it is built |

## Rules in the software, not only in his lessons
- **The laptop calls out every 10 seconds and opens no door.** It gets a yes to work that is good for 60 seconds. No answer means no work.
- **Stop always wins.** On the laptop it holds at once, with no internet, and outlives a crash. On the phone it holds on DanzStak's side at once; the page says "Stopping" until the laptop has heard it. An old Start can't undo a newer Stop. Stop works in a lockdown too.
- **Stop reaches what waits at Facebook and Instagram** (28 Dec 2026, spec 90 "Stop holds the posts"). Until that is done no page says that nothing goes out.
- **"This isn't the band"** stops all work for that act everywhere. DanzStak's own Page goes on: it stops only with the account that runs it (28 Dec 2026). Only an owner in Admin lifts it. Taking the laptop off or pairing another doesn't get round it. Neither end says who said it. Lifted, he goes on where he was, unless the band pressed Stop meanwhile.
- **Pairing:** the phone shows a code, the laptop types it. Eight letters, ten minutes, once, one laptop per band. DanzStak keeps only a print of the code and of the key; the key itself is in Windows' credential store, never in a file and never in the window.
- **The list** only grows. Nobody can change a line or take one out.
- **He starts with Windows.** Installing him sets it; every start puts a lost line right; the window opens so he can be seen. Windows' own switch for him (Settings, Startup apps) is never turned back without a press on "Start me with Windows". He starts for the Windows person who installed him, after they sign in; on a laptop with several Windows accounts the phone's "somebody has to sign in" means that one. A laptop that restarted at night waits at the sign-in screen, and the phone says so. Signing in by itself is not switched on; that is the owner's choice to make.
- **The installer is one go** (owner, 28 Dec 2026: "make it an all in one installer", "with the icon"): a double-click closes an older Sigmund, installs or updates him, brings the web part Windows may lack, puts his icon on the desktop, sets him to start with Windows and opens him. No page asks anything. An update keeps the link.
- **Sigmund's own laptop** is an HP EliteBook 2560p with Windows 10 Pro (build 19045), read on 28 Dec 2026; the plan says Windows 11 first, so every version is tried on both.
- **A quiet laptop:** after 25 seconds the phone says he is checking, after 60 "No signal". On and quiet for ten minutes: one notice, looked for once an hour. It goes to the owners, which is right while only the two house accounts have him; **before a band outside gets him it must go to that band**.
- **The list** says "Back after a restart" when Windows started him and "Opened by hand" when a person did.
- **An update keeps the link,** also when every page of the installer is clicked through.
- **Lockdown:** step 2 stops all work; step 3 also stops pairing and starting.
- **Off again:** taking the app off tells DanzStak he stopped, and removes the key, the start-up line and the app's folder.
- **Who has it:** DanzStak's and Eroticon's accounts only, until the plan is sold.

## Tests
`test-sigmund-machine.cjs` (server), `cargo test` in `apps/sigmund-server` (the laptop's rules), `browser-checks/sigmund-server.cjs` (phone page and window), `browser-checks/ops-sigmund-acts.cjs` (Admin). `.github/workflows/sigmund-server.yml` builds the installer on Windows, installs it, and goes through all of the above in the real app: `apps/sigmund-server/test/on-windows.cjs`. `after-sign-in.cjs` makes a new Windows person there, who signs in twice; Windows has to start him by itself both times. Those machines run Windows Server and can't be restarted mid-run, so **a true restart is tried once by hand on the laptop before each yes to go live**.

## Before anyone outside gets it
- **Signing** ($9.99 a month, not bought): until then Windows shows a blue warning before it installs.
- **Updating himself:** only with signing, when he is idle, with a way back to the version before. Stop keeps working.
- "This isn't the band" from a reply by email: built with step 3 ([89](89-sigmund-server-setup.md)). A person can still press it in Admin.

## On the phone's home screen (28 Dec 2026)
The owner, through the teacher: "how do i install server.html on my decive or a one button go". On an Android phone that has DanzStak, a link to the remote opens inside DanzStak (no ⋮ menu), and Chrome takes no second app from a site whose app is already there. So Sigmund is a shortcut in `manifest.webmanifest`: hold the DanzStak icon, drag him out. An installed app can take a day or so to pick up a new shortcut. Every member sees him in that list, so without a laptop to run he opens his chat. An iPhone, or a phone without DanzStak, gets the remote as its own app from `sigmund-server.webmanifest`.
