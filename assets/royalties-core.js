"use strict";
// The Royalties page's rules (docs/tasks/69-royalties-page.md): which sign-ups an artist needs, what each form asks, and whether a song is
// ready. Shared by the page, the tests and Sigmund's extension. Facts were read on the date beside them; nothing here submits anything.
(root => {
  // form: the organisation's own sign-up page. fill: may Sigmund's extension fill it (its terms, read on that date).
  const ORGS = {
    ascap: { name: "ASCAP", form: "https://www.ascap.com/join", fill: false, readOn: "2026-12-26" }, // the site refused the reader: terms unread
    bmi: { name: "BMI", form: "https://www.bmi.com/join", fill: false, readOn: "2026-12-22" }, // terms bar "robots, scrapers, framing mechanisms or similar devices"
    soundexchange: { name: "SoundExchange", form: "https://register.soundexchange.com/", fill: true, readOn: "2026-12-26" },
    mlc: { name: "The MLC", form: "https://portal.themlc.com/sign-up", fill: true, readOn: "2026-12-26" },
    songtrust: { name: "Songtrust", form: "https://app.songtrust.com/signup", fill: false, readOn: "2026-12-26" }, // "any robot, spider, or other automatic device, process, or means"
    hfa: { name: "Harry Fox Agency (HFA)", form: "https://account.harryfox.com/apply", fill: false, readOn: "2026-12-26" } // "robots or intelligent agents"
  };
  const blank = () => ({ answers: {}, me: { first: "", last: "", stage: "", label: "", publisher: "", ipi: "", publisherIpi: "" }, songs: [] });
  const shareOf = value => Math.round((Number(value) || 0) * 100) / 100;
  // The questions still to ask, in order. A question only comes when an earlier answer makes it matter.
  function questions(answers) {
    const list = ["wrote", "role", "us"];
    if (answers.wrote === "yes") { list.push("pro", "admin"); if (answers.admin === "no") list.push("way"); }
    return list;
  }
  const ready = answers => questions(answers).every(name => answers[name]);
  // Every organisation once: "do", "have", "maybe" or "skip", and why.
  function plan(answers) {
    if (!ready(answers)) return [];
    const rows = [], add = (org, state, why) => rows.push({ org, state, why }), wrote = answers.wrote === "yes", alone = answers.admin === "no", self = answers.way === "self";
    if (!wrote) add("pro", "skip", "This one is for songwriters.");
    else if (answers.pro !== "none") add(answers.pro === "other" ? "pro" : answers.pro, "have", "You're with a society already. Register every new song there.");
    else if (answers.us === "yes") { add("ascap", "do", "Pick ASCAP or BMI, not both. It pays songwriters when a song is played in public. Free for songwriters."); add("bmi", "do", "Pick ASCAP or BMI, not both. It pays songwriters when a song is played in public. Free for songwriters."); }
    else add("pro", "do", "Join the songwriters' society in your own country. Ask it what it already collects for you in the United States.");
    if (answers.role === "none") add("soundexchange", "skip", "This one is for performers and owners of recordings.");
    else add("soundexchange", "do", answers.us === "yes" ? "It pays performers and owners of recordings for US digital radio. Free." : "It pays performers and owners of recordings for US digital radio. Free, and you don't have to be a US citizen. If a society at home collects from the US for you, ask it first.");
    if (!wrote) for (const org of ["mlc", "songtrust", "hfa"]) add(org, "skip", "This one is for songwriters.");
    else if (!alone) { add("mlc", "skip", "Your publisher or administrator should register your songs there. Ask them."); add("songtrust", "skip", "You already have someone who does this. Two of them can't claim the same songs."); add("hfa", "skip", "HFA is for writers who look after their own publishing."); }
    else if (self) { add("mlc", "do", "It pays songwriters for US streams and downloads. Free."); add("songtrust", "skip", "You chose to do it yourself."); add("hfa", "maybe", "Only if you want HFA to license your songs in the US: $100 to apply, and it keeps 15%. The MLC pays you without it."); }
    else { add("songtrust", "do", "It registers your songs around the world, The MLC included. $100 once per writer, and it keeps 15% of performance and 20% of other royalties."); add("mlc", "skip", "Songtrust registers your songs there. Don't claim the same songs twice."); add("hfa", "skip", "HFA is for writers who look after their own publishing."); }
    const order = { do: 0, have: 1, maybe: 2, skip: 3 };
    return rows.sort((a, b) => order[a.state] - order[b.state]);
  }
  // What stops a song from being ready, as words the page translates.
  function problems(song) {
    const out = [], total = shareOf(song.writers.reduce((sum, writer) => sum + shareOf(writer.share), 0));
    if (!song.writers.length) out.push(["Add the writers."]);
    else {
      if (song.writers.some(writer => !writer.last)) out.push(["Every writer needs a last name."]);
      if (Math.abs(total - 100) > 0.01) out.push(["The shares add up to {n}%. They have to make 100%.", { n: total }]);
      if (!song.writers.some(writer => writer.role !== "A")) out.push(["Someone has to have written the music."]);
    }
    return out;
  }
  const ROLE = { CA: "Music and words", C: "Music", A: "Words" }, PRO = { ascap: "ASCAP", bmi: "BMI" };
  const mineOf = song => shareOf(song.writers.filter(writer => writer.me).reduce((sum, writer) => sum + shareOf(writer.share), 0));
  const writerName = writer => [writer.first, writer.last].filter(Boolean).join(" ");
  // [label, value, translate the value?] for one organisation. Only what the artist typed; an empty one is left out.
  const DETAILS = {
    ascap: ["name", "stage", "publisher"], bmi: ["name", "stage", "publisher"], pro: ["name", "stage", "publisher"],
    soundexchange: ["role", "name", "stage", "label"], mlc: ["name", "publisher", "pro", "ipi", "publisherIpi"], songtrust: ["name", "stage", "pro", "ipi"], hfa: ["name", "publisher", "ipi", "publisherIpi"]
  };
  const LABEL = { name: "Legal name", stage: "Artist and band names", label: "Label name", publisher: "Publisher name", ipi: "Your writer IPI", publisherIpi: "Your publisher IPI", pro: "Your society", role: "Register as" };
  const AS = { performer: "Performer", owner: "Sound Recording Copyright Owner", both: "Both (Performer and Sound Recording Copyright Owner)" };
  const details = (org, sheet) => DETAILS[org].map(field => [LABEL[field], field === "name" ? writerName(sheet.me) : field === "pro" ? PRO[sheet.answers.pro] || "" : field === "role" ? AS[sheet.answers.role] || "" : sheet.me[field] || ""]).filter(([, value]) => value);
  // What only the artist does there. The first three come from each organisation's own pages, read 26 Dec 2026.
  const YOURS = {
    ascap: ["A government ID and a live check of your face", "The writer applies in person. A manager can't do it for you.", "Birth date, address and tax number", "The agreement, and Submit"],
    bmi: ["Birth date, address and tax number", "The agreement, and Submit"], pro: ["ID, tax and bank details", "The agreement, and Submit"],
    soundexchange: ["Photo ID, birth date and gender", "A W-9 or W-8 tax form, or it holds back 24% or 30%", "Bank details and a voided check, or a paper check by mail", "The agreement, and Submit"],
    mlc: ["The check of who you are", "Contact, payment and tax details", "The agreement, and Submit"], songtrust: ["The $100 for each writer", "Payment and tax details", "The agreement, and Submit"],
    hfa: ["The $100 fee, by PayPal", "Payment and tax details, once you're in", "The agreement, and Submit"]
  };
  const SONG = {
    ascap: ["title", "writers", "artist", "iswc"], bmi: ["title", "writers", "artist", "iswc"], pro: ["title", "writers", "artist", "iswc"], soundexchange: ["title", "artist", "isrc", "release", "label", "year"],
    mlc: ["title", "writers", "publisher", "mine", "artist", "isrc", "iswc"], songtrust: ["title", "writers", "artist", "isrc"], hfa: ["title", "writers", "publisher", "mine", "artist", "isrc"]
  };
  // t: the page's translator, for the role and the word IPI's sentence.
  function songRows(org, song, sheet, t = text => text) {
    const value = { title: song.title, artist: song.artist, isrc: song.isrc, iswc: song.iswc, release: song.release, year: song.year, label: sheet.me.label, publisher: sheet.me.publisher, mine: mineOf(song) ? `${mineOf(song)}%` : "",
      writers: song.writers.map(writer => [writerName(writer), t(ROLE[writer.role]), `${shareOf(writer.share)}%`, writer.ipi && `IPI ${writer.ipi}`].filter(Boolean).join(", ")).join("\n") };
    const name = { title: "Song title", artist: "Recorded by", isrc: "ISRC", iswc: "ISWC", release: "Release", year: "Year", label: "Label name", publisher: "Publisher name", mine: "Your share", writers: "Writers" };
    return SONG[org].map(field => [name[field], value[field]]).filter(([, words]) => words);
  }
  const needsWriters = org => org !== "soundexchange";

  // ---- The MLC's bulk file: its columns aren't published, so the artist's own blank copy says what goes where. ----
  const plain = head => String(head || "").toLowerCase().replace(/[^a-z]/g, "").replace(/(number|optional|required)$/g, "");
  const COLUMNS = [
    [/^(primary|work|song|original)?(work|song)?title$/, "title"], [/^iswc$/, "iswc"], [/^writer(last|sur)name$/, "last"], [/^writerfirst(name)?(andmiddlename)?$/, "first"], [/^writeripi(name)?$/, "ipi"], [/^writerrole(code|type)?$/, "role"],
    [/^publisher(name)?$/, "publisher"], [/^publisheripi(name)?$/, "publisherIpi"], [/^collectionshare(percentage)?$/, "mine"], [/^recordingtitle$/, "recording"], [/^recordingartist(name)?$/, "artist"], [/^(recording)?isrc$/, "isrc"]
  ];
  const fieldOf = head => COLUMNS.find(([shape]) => shape.test(plain(head)))?.[1] || "";
  function template(sheets) {
    for (const rows of sheets) for (const row of rows.slice(0, 20)) {
      const fields = row.map(fieldOf); if (!["title", "last", "mine"].every(field => fields.includes(field))) continue;
      return { fields: fields.map((field, at) => fields.indexOf(field) === at ? field : ""), unknown: row.filter((head, at) => /\*/.test(head) && !fields[at]).map(head => head.replace(/\s+/g, " ").trim()) };
    }
    return null;
  }
  const same = title => String(title).normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/[^\p{L}\p{N}]+/gu, "");
  // A cell that starts like a formula stays words in the spreadsheet.
  const cell = value => { const words = String(value ?? "").replace(/[\t\r\n]+/g, " "); return /^[=+\-@]/.test(words) ? `'${words}` : words; };
  // The rows to paste, at most 300 in one file, a title once. left: songs that aren't in it.
  function bulk({ fields }, sheet, most = 300) {
    const files = [[]], left = [], seen = new Set();
    for (const song of sheet.songs) {
      if (problems(song).length || !mineOf(song) || seen.has(same(song.title))) { left.push(song.title); continue; }
      seen.add(same(song.title));
      const rows = song.writers.map((writer, at) => fields.map(field => cell({ last: writer.last, first: writer.first, ipi: writer.ipi, role: writer.role, ...(at ? {} : { title: song.title, iswc: song.iswc, publisher: sheet.me.publisher, publisherIpi: sheet.me.publisherIpi, mine: mineOf(song), recording: song.artist ? song.title : "", artist: song.artist, isrc: song.isrc }) }[field])).join("\t"));
      if (files.at(-1).length + rows.length > most) files.push([]);
      files.at(-1).push(...rows);
    }
    return { files: files.filter(rows => rows.length).map(rows => rows.join("\n")), left };
  }
  const api = { ORGS, blank, questions, ready, plan, problems, mineOf, shareOf, writerName, details, yours: org => YOURS[org], songRows, needsWriters, template, bulk, same, ROLE };
  if (typeof module === "object" && module.exports) module.exports = api; else root.danzstakRoyalties = api;
})(typeof self === "undefined" ? this : self);
