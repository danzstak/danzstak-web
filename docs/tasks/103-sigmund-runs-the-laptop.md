# 103. Sigmund is the systems admin of the band's laptop

Owner, 30 Dec 2026, passed on by Sigmund's teacher: "Sigmund also needs to be the systems admin for the Sigmund server". Earlier: "Sigmund server should also run security checks for the user", "full acess is full access". Plan, not built. It takes the place of the draft "Sigmund checks the laptop" (PR 1586): he doesn't only look, he fixes, looks again and says it in one line. It stands behind "many jobs in one message" (spec 101).

## 1. What the app does already (0.9.0 and 0.10.0)
- Starts with Windows once the band's Windows user is signed in, and says on the phone when he is back.
- Keeps the laptop awake while he works. The phone shows when the laptop was last heard from.
- Stop, "This isn't the band" and lockdown hold all work.

Not there yet: free space, power, internet drops, updates, protection, a copy of the folder, disk health.

## 2. The first piece
1. **"Hows the server"** gets three facts from real readings taken then: he is running and since when, free space, and the one thing that needs somebody, if there is one.
2. **Back by himself after a restart.** A restart he does himself uses Windows' own way of signing the same user in again and locking the screen, where that is on for this laptop. Where it isn't, he says before the restart that somebody has to sign in. He never stores a Windows password. To test on the HP first: Microsoft's pages don't agree on whether it is on by default in Windows 10.
3. **One line each morning**, on the phone page and in his report, not a push: "Laptop's fine. 212 GB free." A push only when the band must do something.

## 3. After that, one at a time
| Job | He looks at | He fixes | Who has to say yes |
|---|---|---|---|
| Space | free space, his own old drafts and films | his own old drafts to the bin; the band's things only shown | nobody for his own |
| Slow | what uses the processor and memory | closes only what he started | the band for anything else |
| Safe | protection, firewall, last scan, what starts by itself | says what is off and opens the right Windows page; a scan if Windows lets a normal user start one | Windows asks for an administrator to switch protection or the firewall back on |
| Updates | one waiting, the last one, a restart waiting | his own app after a tested update with a way back; the restart at night | Windows may ask for an administrator |
| Copies | the newest copy of the Sigmund folder, one file tried back each month | makes the copy to the drive the band picked | the band picks the drive once |
| Health | battery, disk errors | says what to replace before it breaks | nobody |

A restart waits for: no job running, nothing due within the hour, no show that day, nobody at the keyboard for 30 minutes.

## 4. What needs what
- **Server only, no installer:** understanding "hows the server", "is it safe", "why is it so slow", "restart it", "free up some space"; the morning line; keeping the newest readings.
- **A new installer:** every reading and every fix. Until then he says he can't see it from here; he never guesses a number.
- **Windows' own administrator prompt, at the laptop:** he runs as a normal user (spec 93). He never works round the prompt.

## 5. Windows 10
Windows 10 stopped getting security updates on 14 October 2025. A laptop enrolled in Microsoft's extended updates gets them until 12 October 2027: no cost when the PC's settings sync with a Microsoft account, or $30 once (Microsoft's page, read 30 December 2026). So "updates" looks at whether the laptop is enrolled, and says plainly when it isn't. Enrolling is the owner's to do.

## 6. Never
- Reads passwords, saved sign-ins, mail, history or private files; looks at other computers on the network.
- Turns protection off, deletes for good, restarts in the middle of a job.
- Opens the laptop to the internet or installs remote control.
- Says it is fixed without looking again, or that the laptop "is safe". He says what he looked at and what he saw. What Windows doesn't answer is "couldn't look", never fine.

## 7. What DanzStak is told
Set words and numbers only ("free: 212 GB", "updates: waiting"): no file, program or network names. Only the newest reading is kept, and it goes when the laptop is removed. The privacy page says so before the first reading leaves the laptop.

## 8. How it is built
- Set jobs in the app. No command line. DanzStak picks a job from the list and can't add one. An email, page or file is never an order.
- Tests: each reading on a real Windows machine, on and off; a made-up reading with extra text in it is refused by the server; a restart is refused while a job runs.
- The teacher's five questions (`training/courses/server-admin.json`) pass on the test account first.

## 9. Needs the owner
The words he says, the privacy lines, the new installer, and each go-live.
