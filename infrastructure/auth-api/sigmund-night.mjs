// SIGMUND-NIGHT-SHIFT, part 1: the night's record and its alarms (queue row SIGMUND-NIGHT-SHIFT; owner 17 Dec 2026:
// "sigmund should night stalk and then verify the results then put the results in the dbase and the run a systems check
// every morning", "4 things every morning. night stalk, verify, insert, system check", "all before 9am so between
// 2am-9am sigmud is busy"). Pure functions, no service calls.
//
// The finder runs six times a night (rule DANZSTAK-Sigmund-Finder, cron(0 8-13 ? * * *); owner 26 Dec 2026: yes to two more runs, at
// midnight and 1 a.m.): 8:00 to 13:00 UTC, which is midnight to 5 a.m. in San Francisco in winter and 1 to 6 a.m. from March
// to November. Those hours fall on the same calendar
// day in UTC and in San Francisco, so a night is named by its UTC date and a run by its UTC hour; Admin shows each time
// in San Francisco time. Each run verifies what it finds on the place's own site and puts only verified finds into the
// directory, so the night has three steps to show: the night stalk (each run), the verify (found, verified, held) and
// the database (added, by kind). A run that didn't happen, or ran with the finder switched off, is red: owner 17 Dec, "a
// step that didn't run alarms".
//
// Nothing here holds an address, a name or a page: counts, times and the run's stop word only.

export const NIGHT_HOURS_UTC = Object.freeze([8, 9, 10, 11, 12, 13]);
export const GRACE_MS = 20 * 60 * 1000;       // a run lasts 15 minutes at most; 20 minutes after its start it is late
export const RUNS_KEPT = 12;                  // a night's runs kept on ops#sigmund (six scheduled, Run now as well)
// A run that stopped on one of these did no night stalk: the finder was off, or it couldn't read what it needs to start.
export const DID_NOT_RUN = Object.freeze(["OFF", "CONNECTORS_UNREAD", "CONNECTOR_OFF:web", "NO_BRAIN", "NO_LEDGER", "NO_SUPPRESSION_LIST"]);
export const STEPS = Object.freeze(["stalk", "verify", "insert"]);
const KINDS = Object.freeze(["club", "promoter", "record_shop", "radio", "outlet"]);
const DAY = 86400000;

const count = value => Number.isFinite(Number(value)) && Number(value) > 0 ? Math.floor(Number(value)) : 0;
const dateOf = ms => new Date(ms).toISOString().slice(0, 10);
const word = value => String(value || "").replace(/[^A-Za-z0-9_:-]/g, "").slice(0, 40);

// The night a run belongs to, from its start: { night: "YYYY-MM-DD", hour } inside the window, else null (a Run now at
// noon is not part of the night).
export function nightOf(atMs) {
  const ms = Number(atMs);
  if (!Number.isFinite(ms)) return null;
  const hour = new Date(ms).getUTCHours();
  return NIGHT_HOURS_UTC.includes(hour) ? { night: dateOf(ms), hour } : null;
}

// The night to show at a moment: today's from the first run's hour on, before that the one before.
export function nightToShow(nowMs) {
  const hour = new Date(nowMs).getUTCHours();
  return dateOf(hour >= NIGHT_HOURS_UTC[0] ? nowMs : nowMs - DAY);
}

// One run as the night keeps it, from the finder's report: counts only.
export function nightRun(report = {}) {
  const sum = group => Object.values(group || {}).reduce((total, n) => total + count(n), 0);
  const byKind = {};
  for (const [kind, n] of Object.entries(report.saved || {})) if (KINDS.includes(kind) && count(n)) byKind[kind] = count(n);
  return {
    at: new Date(Date.parse(report.at)).toISOString(), stopped: word(report.stopped), dryRun: Boolean(report.dryRun),
    found: count(report.codes?.OK), verified: sum(report.verified), held: sum(report.held), added: sum(report.saved), byKind
  };
}

// The stored night with one more run: a new night starts afresh; at most RUNS_KEPT runs, the newest kept.
export function addRun(stored, run) {
  const placed = nightOf(Date.parse(run?.at));
  if (!placed) return stored || null;
  const same = stored && stored.night === placed.night && Array.isArray(stored.runs);
  const runs = [...(same ? stored.runs : []), run].sort((a, b) => String(a.at).localeCompare(String(b.at))).slice(-RUNS_KEPT);
  return { night: placed.night, runs };
}

export function parseNight(text) {
  try {
    const value = typeof text === "string" ? JSON.parse(text) : text;
    return value && typeof value.night === "string" && Array.isArray(value.runs) ? value : null;
  } catch { return null; }
}

// The night's three steps as Admin and the morning report show them. Each scheduled hour is "done", "practice" (a dry
// run), "off" (red: it ran but did no night stalk), "missed" (red: no run by 20 minutes after its start) or "due".
export function nightLines(stored, nowMs) {
  const night = nightToShow(nowMs);
  const runs = stored && stored.night === night && Array.isArray(stored.runs) ? stored.runs : [];
  const slots = NIGHT_HOURS_UTC.map(hour => {
    const dueAt = Date.parse(`${night}T${String(hour).padStart(2, "0")}:00:00.000Z`);
    const mine = runs.filter(run => nightOf(Date.parse(run.at))?.hour === hour);
    const worked = mine.filter(run => !DID_NOT_RUN.includes(run.stopped));
    const state = worked.some(run => !run.dryRun) ? "done" : worked.length ? "practice" : mine.length ? "off" : nowMs >= dueAt + GRACE_MS ? "missed" : "due";
    return { at: new Date(dueAt).toISOString(), state, ...(mine.length && !worked.length ? { stopped: mine[mine.length - 1].stopped } : {}) };
  });
  const live = runs.filter(run => !run.dryRun && !DID_NOT_RUN.includes(run.stopped));
  const total = field => live.reduce((sum, run) => sum + count(run[field]), 0);
  const byKind = {};
  for (const run of live) for (const [kind, n] of Object.entries(run.byKind || {})) if (KINDS.includes(kind)) byKind[kind] = (byKind[kind] || 0) + count(n);
  const red = slots.filter(slot => slot.state === "missed" || slot.state === "off").length;
  const allDue = slots.every(slot => slot.state !== "due");
  const anyLive = slots.some(slot => slot.state === "done");
  const stalk = red ? "red" : slots.some(slot => slot.state === "practice") ? "amber" : allDue ? "green" : "running";
  // The verify and the database happen inside each run: they are red only when no run worked all night.
  const after = !allDue ? "running" : anyLive ? "green" : "red";
  return {
    night, red: red + (after === "red" ? 2 : 0),
    lines: [
      { step: "stalk", state: stalk, runs: slots, ran: slots.filter(slot => slot.state === "done" || slot.state === "practice").length, of: slots.length },
      { step: "verify", state: after, found: total("found"), verified: total("verified"), held: total("held") },
      { step: "insert", state: after, added: total("added"), byKind }
    ]
  };
}
