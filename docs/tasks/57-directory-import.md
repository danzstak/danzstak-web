# 57. Claude gathers the data, Code inserts it

Owner 2026-12-09: "you maintain the dbase and tell code what to add an what to pull", "the assets are the info in the dbase", "biuld that dbase up", "you get the good data and have code insert so go get the good data for the dbase".

## Who does what

- **Claude (the managing session) gathers the data**: news outlets and zines, radio stations, record shops, clubs and promoters. No lodging (owner 2026-12-12: "not so concerned with lodging", "we got apps for that"). Only public organisation information, each line from the place's own website or a page that names it, with the source address and the date checked. Never a personal email, a home address or a copied listing site (Duotrope, The Grinder, Indie Bible and other paid or members-only lists never: owner's rule). Claude writes it as data files in `data/directory/` (one file per batch: `<kind>-<region>-<yyyy-mm-dd>.json`, the same fields as `west-coast-seed.json`, plus `kind` from the club directory's kinds: club, promoter, record_store, radio, outlet).
- **Code builds the importer once**, then Claude runs it for each new file.

## The importer (Code, one PR)

- The Auth API takes a direct Lambda invoke with no HTTP route (like the eraser and SIGNAL-OFFICIAL): `{"source":"danzstak.directory-import","file":"<name>.json","dryRun":true|false}`. Only an AWS principal with lambda:InvokeFunction can send it. The data files ship inside the Auth API bundle (the deploy copies `data/directory/*.json`).
- For each line: **outlet** goes through the same reader as Admin → Outlets (`signal-outlets.mjs`: reads the outlet's own site, keeps only what the site says, works out the channel and its own role address); **record_store, radio, club, promoter** are upserted with `clubUpsert` under their kind, keyed as the directory keys them. A line of kind **room** or **lodging** is refused, never inserted, and the run reports how many were refused (lodging is not an asset, owner 2026-12-12). A line is a **candidate**: nothing is emailed, invited or shown as verified because of an import.
- **Never worse:** an existing row keeps every field it has; the import only fills empty fields, adds the source, and never touches a row the owner edited, removed, rejected, or that has booking stats. A line whose site can't be read is saved as "maybe closed", never as live.
- **Dry run first:** answers counts (new, filled, skipped and why, unreadable) and up to 20 sample lines; the real run answers the same counts and writes one admin-log line. Re-running a file changes nothing new (idempotent). At most 500 lines a call; a bigger file goes in parts (`"from": n`).
- New rows raise the "Our assets" totals (OPS-ASSETS) by kind.
- **Pull:** `{"source":"danzstak.directory-import","pull":"<id or venueKey>","reason":"..."}` marks a row removed (never deleted while it has history), for the lines Claude finds closed or wrong.
- Checks: `test-directory-import.cjs` (dry run writes nothing; never overwrites a filled field or an owner-edited row; outlet lines go through the outlet reader; unreadable site = maybe closed; idempotent; pull marks removed; an HTTP request with the same body is refused).

## Claude's routine

Every week (scheduled task "DanzStak directory research"): one new batch (a region or a kind), a check of 30 existing rows (still open, right site), a file in `data/directory/`, a PR (data only), then dry run, read the counts, real run, and the counts to the owner. Clubs with a website but no booking email are left to CLUB-CONTACT (the server reads their own sites).
