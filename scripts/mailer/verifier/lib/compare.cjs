"use strict";
// The proof: our answers next to Bouncer's, per Bouncer status and per provider. Counts only, no addresses.
const { normalize } = require("./address.cjs");
const { groupOfBouncerProvider } = require("./providers.cjs");

const STATUSES = ["deliverable", "risky", "undeliverable", "unknown"];
const PROVIDERS = ["Gmail", "Outlook", "Yahoo", "other"];

// Same seed, same sample. Mulberry32.
function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// n addresses, the same share of each Bouncer status as the whole file, but at least `floor` of each (so the
// rare statuses can be judged at all).
function sample(bouncerRows, n, seed = 1, floor = 25) {
  const rand = rng(seed);
  const byStatus = new Map(STATUSES.map(s => [s, []]));
  for (const row of bouncerRows) if (normalize(row.email).ok && byStatus.has(row.status)) byStatus.get(row.status).push(row);
  for (const rows of byStatus.values()) for (let i = rows.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [rows[i], rows[j]] = [rows[j], rows[i]]; }
  const total = [...byStatus.values()].reduce((s, r) => s + r.length, 0);
  const want = new Map(STATUSES.map(s => [s, Math.min(byStatus.get(s).length, Math.max(floor, Math.round((byStatus.get(s).length / total) * n)))]));
  let over = [...want.values()].reduce((a, b) => a + b, 0) - n; // trim the biggest group back to n
  const biggest = STATUSES.reduce((a, b) => (want.get(a) >= want.get(b) ? a : b));
  if (over > 0) want.set(biggest, want.get(biggest) - over);
  return STATUSES.flatMap(s => byStatus.get(s).slice(0, want.get(s)));
}

function compare(bouncerRows, ourRows) {
  const ours = new Map();
  for (const row of ourRows) { const n = normalize(row.email ?? row.Email ?? ""); if (n.ok) ours.set(n.key, row); }
  const cells = new Map(); // `${bStatus}|${provider}` -> { n, agreed, ours: {status: n} }
  const acceptAll = new Map(); // `${bouncer}|${ours}` -> n
  let both = 0, agreed = 0, decided = 0, decidedAgreed = 0, wouldBounce = 0, wouldDrop = 0;
  for (const b of bouncerRows) {
    const n = normalize(b.email);
    if (!n.ok || !ours.has(n.key) || !STATUSES.includes(b.status)) continue;
    const o = ours.get(n.key);
    const mine = o.verify_status || "unknown";
    const provider = PROVIDERS.includes(o.provider) ? o.provider : groupOfBouncerProvider(b.provider);
    const id = `${b.status}|${provider}`;
    if (!cells.has(id)) cells.set(id, { n: 0, agreed: 0, ours: Object.fromEntries(STATUSES.map(s => [s, 0])) });
    const cell = cells.get(id);
    cell.n++; cell.ours[mine] = (cell.ours[mine] || 0) + 1;
    both++;
    if (mine === b.status) { cell.agreed++; agreed++; }
    if (mine !== "unknown") { decided++; if (mine === b.status) decidedAgreed++; }
    if (b.status === "undeliverable" && mine === "deliverable") wouldBounce++;
    if (b.status === "deliverable" && mine === "undeliverable") wouldDrop++;
    const aa = `${b.acceptAll || "unknown"}|${o.accept_all || "unknown"}`;
    acceptAll.set(aa, (acceptAll.get(aa) || 0) + 1);
  }
  return { cells, acceptAll, both, agreed, decided, decidedAgreed, wouldBounce, wouldDrop };
}

const pct = (a, b) => (b ? `${((100 * a) / b).toFixed(1)}%` : "–");

function markdown(r) {
  const out = [`# Verifier vs Bouncer (${r.both} addresses in both files)`, "",
    `Same status as Bouncer: **${r.agreed} of ${r.both} (${pct(r.agreed, r.both)})**. Leaving out the ones we couldn't answer (unknown): ${r.decidedAgreed} of ${r.decided} (${pct(r.decidedAgreed, r.decided)}).`, "",
    "| Bouncer status | Provider | Addresses | Same as Bouncer | Agree | We said deliverable | risky | undeliverable | unknown |",
    "|---|---|---:|---:|---:|---:|---:|---:|---:|"];
  for (const status of STATUSES) {
    const total = { n: 0, agreed: 0, ours: Object.fromEntries(STATUSES.map(s => [s, 0])) };
    for (const provider of PROVIDERS) {
      const c = r.cells.get(`${status}|${provider}`);
      if (!c) continue;
      total.n += c.n; total.agreed += c.agreed; for (const s of STATUSES) total.ours[s] += c.ours[s] || 0;
      out.push(`| ${status} | ${provider} | ${c.n} | ${c.agreed} | ${pct(c.agreed, c.n)} | ${STATUSES.map(s => c.ours[s] || 0).join(" | ")} |`);
    }
    if (total.n) out.push(`| **${status}** | **all** | **${total.n}** | **${total.agreed}** | **${pct(total.agreed, total.n)}** | ${STATUSES.map(s => `**${total.ours[s]}**`).join(" | ")} |`);
  }
  out.push("", "## Accept-all", "", "| Bouncer acceptAll | We said yes | no | unknown |", "|---|---:|---:|---:|");
  for (const b of ["yes", "no", "unknown"]) out.push(`| ${b} | ${["yes", "no", "unknown"].map(o => r.acceptAll.get(`${b}|${o}`) || 0).join(" | ")} |`);
  out.push("", "## The mistakes that cost something", "",
    `- Bouncer said undeliverable, we said deliverable (these would bounce): **${r.wouldBounce}**`,
    `- Bouncer said deliverable, we said undeliverable (good contacts we'd drop): **${r.wouldDrop}**`, "",
    "Bouncer is not the truth either: the real send is. Where the two disagree, the send result decides.");
  return out.join("\n") + "\n";
}

module.exports = { sample, compare, markdown, rng, STATUSES, PROVIDERS };
