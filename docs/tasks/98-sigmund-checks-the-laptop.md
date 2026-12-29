# 98. Sigmund checks the laptop

Owner, 28 Dec 2026: "Sigmund server should also run security checks for the user". Plan, not built. What he looks at, what DanzStak is told and every word need the owner's OK first.

## 1. What he looks at
Read only, on the band's own laptop, once a day and when they ask ("check my laptop"):
- Windows updates: is one waiting, and when was the last one.
- Protection: is Windows' own virus protection on and fresh, is the firewall on.
- The disk: how much is free; is it encrypted, where Windows lets an app without administrator rights see that.
- The Sigmund folder: is there a second copy somewhere, and how old is it.
- His own app: is it the newest one, does it start with Windows.
- Tools a job needs that aren't there (spec 95 part 3d).

## 2. What he never does
- He opens no file, mail, browser history, saved sign-in or password for it, and looks at no other computer on the network.
- He changes nothing by himself. Each finding has one next step, and the band taps it: Windows' own settings page opens.
- He never says "you're safe" or that a file, link or site is safe. He says what he looked at and what he saw.

## 3. What the band sees
- "This laptop" on the dashboard (spec 92): one line per check, what needs them first. Nothing wrong: when he last looked.
- On the phone only when something needs them. One notice for one thing, not every day.

## 4. What DanzStak is told
- Only the results, as set words and numbers ("updates: waiting", "free: 12 GB"): no file names, no programs, no network names. The newest result alone is kept, and it goes when the laptop is removed.
- The privacy page says so before the first check runs.

## 5. How it is built
- Set checks in the app, like his other jobs (spec 93: no command line, nothing DanzStak sends can add a check). A Stop holds it.
- A check Windows doesn't answer is shown as "couldn't look", never as fine.
- Tests: each check on a real Windows machine, on and off; a made-up result with extra text in it is refused by the server.
