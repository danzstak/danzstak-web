// Sigmund's connectors (docs/sigmund-training/finder.md Part 8; owner 14 Dec 2026: "store the switches so sigmund can
// travel in and out of the site give sigmund connectors"). Every outside service the finder goes out to has a switch,
// stored in his own table (DANZSTAK-Sigmund, settings / connector#<name>) and set only by the owner from Admin → Sigmund
// → Connectors (sigmund-tasks.mjs). Before he goes out to a service he reads its switch; off, he doesn't go, and the run
// says CONNECTOR_OFF:<name>. A switch holds on or off, when and who ("owner"), never a key: the keys stay in Secrets
// Manager. A switch never written is the connector's start value: the services he used before the switches existed start
// on; a connector that is locked (Google Places, off in code while Google's terms bar it, google-keep.mjs) can't be
// switched on here. The inbox (sigmund-inbox.mjs) starts off: it reads the owner's mailbox, so it waits for his own tap.
// The watch (sigmund-watch.mjs, finder.md Part 13) starts off too: it re-reads every site DanzStak has touched, about
// 240 more page reads a run, so it waits for his tap; it needs `web` on as well. The lookalike check (`brand-watch`,
// sigmund-brand.mjs, Part 13 point 5) starts off as well: it looks his own names up in crt.sh's public certificate logs
// once a day, so it waits for his tap; it needs `web` on too. The morning security check's five (SIGMUND-SECURITY,
// sigmund-security.mjs; owner 17 Dec: "Sigmund is gonna need those connecters"): `aws-audit` (his read-only audit role),
// `backups` (last night's backup jobs and the save to reports/), `github-watch` and `stripe-read` (read-only keys the
// owner pastes into Secrets Manager himself) start off until his tap; `dns` (public DNS) starts on.
// `art` (SIGMUND-ART, sigmund-art.mjs; owner 17 Dec) starts off: pictures for DanzStak's own work and members' own
// photo edits wait for his tap. The press reply
// `outreach-mail` (SIGMUND-BACKLINKS, sigmund-outreach.mjs, finder.md Part 22; owner 18 Dec) starts off: one email per
// owner's Yes, so it waits for his tap. The press reply
// `docs` (SIGMUND-DOCS, sigmund-docs.mjs; owner 18 and 21 Dec) starts off: members' files in Ask Sigmund wait for his
// tap. The press reply
// `builds` (SIGMUND-BUILDS, sigmund-builds.mjs; owner 23 Dec) starts on: Sigmund working the page for the AI EPK, AI
// profile and AI shop; off, those buttons open the screens they had before. The press reply
// store and Chrome join this list when they are built (finder.md Part 8); a connector isn't listed before it works.
// No imports: the Auth API (sigmund-tasks.mjs) and the finder (sigmund-finder-lambda.mjs) both read it.

export const CONNECTORS = Object.freeze([
  Object.freeze({ name: "web", start: true }),
  Object.freeze({ name: "web-search", start: true }),
  Object.freeze({ name: "judge", start: true }),
  Object.freeze({ name: "radio-browser", start: true }),
  Object.freeze({ name: "openstreetmap", start: true }),
  Object.freeze({ name: "google-places", start: false, locked: true }),
  Object.freeze({ name: "inbox", start: false }),
  Object.freeze({ name: "watch", start: false }),
  Object.freeze({ name: "brand-watch", start: false }),
  Object.freeze({ name: "aws-audit", start: false }),
  Object.freeze({ name: "backups", start: false }),
  Object.freeze({ name: "github-watch", start: false }),
  Object.freeze({ name: "dns", start: true }),
  Object.freeze({ name: "stripe-read", start: false }),
  Object.freeze({ name: "art", start: false }),
  Object.freeze({ name: "outreach-mail", start: false }),
  Object.freeze({ name: "docs", start: false }),
  Object.freeze({ name: "builds", start: true })
]);
export const CONNECTOR_NAMES = Object.freeze(CONNECTORS.map(connector => connector.name));
export const CONNECTOR_PK = "settings";
export const connectorKey = name => ({ pk: CONNECTOR_PK, sk: `connector#${name}` });
export const isConnector = name => CONNECTOR_NAMES.includes(name);
export const canSwitch = name => CONNECTORS.some(connector => connector.name === name && !connector.locked);

// Each connector's state from the stored switches ({ name → { on, at } }, missing: the start value). A locked connector
// is off whatever was stored.
export function connectorStates(stored = {}) {
  return CONNECTORS.map(({ name, start, locked = false }) => {
    const saved = stored?.[name];
    const on = locked ? false : typeof saved?.on === "boolean" ? saved.on : start;
    return { name, on, at: typeof saved?.at === "string" ? saved.at : "", locked };
  });
}
export const connectorsOff = states => states.filter(state => !state.on).map(state => state.name);
