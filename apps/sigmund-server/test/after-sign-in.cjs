"use strict";
// Does he come back by himself after a restart? The machines GitHub lends can't be restarted in the middle of a run, so this is the nearest thing: a person who
// has never been on this Windows gets him installed, and signs in for real (a remote desktop to this same machine). Windows itself has to start him; nothing
// here does. He is linked, the person signs out, which ends him, and signs in again: he must be back, on, seen, and on the list. A true restart is still tried
// by hand on a laptop (docs/tasks/88-sigmund-server-link.md). It changes this machine's settings, so it runs only in .github/workflows/sigmund-server.yml:
//   node apps/sigmund-server/test/after-sign-in.cjs <the installer>
const assert = require("node:assert/strict"), fs = require("node:fs"), http = require("node:http"), path = require("node:path"), { randomBytes } = require("node:crypto"), { execFileSync, spawn } = require("node:child_process"), { chromium } = require("playwright");
if (!process.env.GITHUB_ACTIONS) { console.error("Only on GitHub's own machines: it makes a Windows account and opens remote desktop."); process.exit(1); }
const BAND = "11111111-1111-4111-8111-111111111111", site = "https://danzstak.com", shots = path.resolve("sigmund-server-screens"), WHO = "wreckinghymn", password = `Aa1!${randomBytes(12).toString("hex")}`, setup = "C:\\Users\\Public\\sigmund-setup.exe", pause = ms => new Promise(done => setTimeout(done, ms)), step = text => console.log(`ok ${text}`);
// Started from PowerShell 7: its list of modules would keep Windows' own PowerShell from finding its own.
const old = Object.fromEntries(Object.entries(process.env).filter(([name]) => !/^psmodulepath$/i.test(name)));
const shell = text => execFileSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", `$ErrorActionPreference = 'Stop'; ${text}`], { encoding: "utf8", env: { ...old, BAND_WORD: password } }).trim();
const until = async (test, what, ms = 60000) => { const end = Date.now() + ms; while (Date.now() < end) { try { const got = await test(); if (got) return got; } catch { /* not yet */ } await pause(1000); } assert.fail(`waited for: ${what}`); };
const his = name => shell(`@(Get-Process ${name} -IncludeUserName -ErrorAction SilentlyContinue | Where-Object UserName -like '*\\${WHO}').Count`) !== "0";
const screen = name => { try { shell(`Add-Type -AssemblyName System.Windows.Forms,System.Drawing; $s=[System.Windows.Forms.SystemInformation]::VirtualScreen; $b=New-Object System.Drawing.Bitmap $s.Width,$s.Height; [System.Drawing.Graphics]::FromImage($b).CopyFromScreen($s.Location,[System.Drawing.Point]::Empty,$s.Size); $b.Save('${path.join(shots, `${name}.png`)}')`); } catch { /* no screen to take */ } };

(async () => {
  fs.mkdirSync(shots, { recursive: true }); fs.copyFileSync(path.resolve(process.argv[2]), setup);
  const M = await import("../../../infrastructure/auth-api/sigmund-machine.mjs"), table = require("./stand-in.cjs")();
  const service = M.createSigmundMachine({ store: M.createMachineStore({ db: table.db, commands: table.commands, tableName: "T" }), authenticate: async event => event.who || null, isOwner: async () => false, isOpen: who => who === BAND, bandName: async () => "Wrecking Hymn", lockdownLevel: async () => 0, corsHeaders: () => ({}), allowedOrigin: origin => origin === site });
  const server = http.createServer(async (request, response) => { let body = ""; for await (const part of request) body += part; const answer = await service.handle({ headers: request.headers, body }, request.method, request.url); response.writeHead(answer?.statusCode || 404, { "content-type": "application/json" }); response.end(answer?.body || "{}"); }); await new Promise(done => server.listen(8899, "127.0.0.1", done));
  const phone = async body => JSON.parse((await service.handle({ who: BAND, headers: { origin: site }, body: body && JSON.stringify(body) }, body ? "POST" : "GET", "/machine")).body);
  const window = async () => { const browser = await until(() => chromium.connectOverCDP("http://127.0.0.1:9333"), "his window", 120000), page = await until(() => browser.contexts()[0].pages()[0], "its page"); return { browser, page, says: text => until(async () => (await page.textContent("#main")).includes(text), `the window says "${text}"`) }; };
  let desktop = null; const signIn = async () => { desktop = spawn("mstsc.exe", ["/v:127.0.0.2", "/w:1280", "/h:800"], { stdio: "ignore" }); await until(() => his("explorer"), "the person is signed in", 240000); }, signOut = async () => { shell(`Get-Process explorer -IncludeUserName | Where-Object UserName -like '*\\${WHO}' | Select-Object -First 1 | ForEach-Object { logoff $_.SessionId }`); await until(() => !his("explorer") && !his("sigmund-server"), "signed out, and he is closed", 90000); desktop.kill(); };
  try {
    shell(`$w = ConvertTo-SecureString $env:BAND_WORD -AsPlainText -Force; New-LocalUser ${WHO} -Password $w -PasswordNeverExpires | Out-Null; Add-LocalGroupMember Administrators ${WHO}; Add-LocalGroupMember 'Remote Desktop Users' ${WHO}
      $t = 'HKLM:\\System\\CurrentControlSet\\Control\\Terminal Server'; Set-ItemProperty $t fDenyTSConnections 0; Set-ItemProperty "$t\\WinStations\\RDP-Tcp" UserAuthentication 0; Start-Service TermService
      New-Item 'HKCU:\\Software\\Microsoft\\Terminal Server Client' -Force | New-ItemProperty -Name AuthenticationLevelOverride -Value 0 -PropertyType DWord -Force | Out-Null
      New-Item 'HKLM:\\Software\\Policies\\Microsoft\\Windows\\OOBE' -Force | New-ItemProperty -Name DisablePrivacyExperience -Value 1 -PropertyType DWord -Force | Out-Null
      cmdkey /generic:TERMSRV/127.0.0.2 /user:${WHO} /pass:$env:BAND_WORD | Out-Null`);
    // Installed as that person, who isn't signed in yet; the task ends and leaves nothing running.
    shell(`Register-ScheduledTask -TaskName SigmundTry -Action (New-ScheduledTaskAction -Execute '${setup}' -Argument '/S') -User ${WHO} -Password $env:BAND_WORD -RunLevel Highest -Force | Out-Null; Start-ScheduledTask SigmundTry`);
    await until(() => shell("(Get-ScheduledTask SigmundTry).State") === "Ready" && fs.existsSync(`C:\\Users\\${WHO}\\AppData\\Local\\Sigmund Server\\uninstall.exe`), "installed for that person", 120000); shell("Unregister-ScheduledTask SigmundTry -Confirm:$false"); assert.equal(his("sigmund-server"), false, "installed, and not started"); step("installed for a person who has never signed in");
    await signIn(); await until(() => his("sigmund-server"), "Windows starts him", 180000); let at = await window(); await at.says("Let's link your phone."); screen("7-first-sign-in"); step("they sign in, and Windows starts him");
    await at.page.fill("#code", (await phone({ action: "code" })).code); await at.page.getByRole("button", { name: "Link", exact: true }).click(); await at.says("On."); assert.equal((await phone()).state, "on"); await at.browser.close().catch(() => {});
    await signOut(); await until(async () => (await phone()).state === "offline", "the phone knows he is away", 90000); step("signed out: he is closed, and the phone says so");
    await signIn(); await until(async () => (await phone()).state === "on", "he is back, linked and on", 180000); at = await window(); await at.says("On."); screen("8-signed-in-again"); assert.equal((await phone()).list[0].kind, "back"); step("signed in again: he is back by himself, on, and the list says so");
    console.log("Sigmund Server after signing in: ok");
  } catch (error) {
    screen("sign-in-failed"); try { console.error(shell(`$ErrorActionPreference = 'Continue'; Get-Process -IncludeUserName | Where-Object { $_.UserName -like '*\\${WHO}' -or $_.Name -eq 'mstsc' } | Format-Table Name,Id,SessionId,UserName | Out-String; Get-ChildItem Registry::HKEY_USERS -ErrorAction SilentlyContinue | ForEach-Object { Get-ItemProperty ($_.PSPath + '\\Software\\Microsoft\\Windows\\CurrentVersion\\Run') -ErrorAction SilentlyContinue } | Out-String; exit 0`).slice(0, 5000)); } catch (reason) { console.error("no look at the machine:", reason.message.slice(0, 600)); }
    console.error("the phone said:", JSON.stringify(await phone())); throw error;
  } finally { desktop?.kill(); server.close(); server.closeAllConnections(); }
})().then(() => process.exit(0), error => { console.error(error); process.exit(1); });
