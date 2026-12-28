"use strict";
// A made-up band for the checks of setting Sigmund up (docs/tasks/89-sigmund-server-setup.md): what the finders would bring back, with no web and no mail.
module.exports = ({ kit = [], email = { email: "booking@wrecking-hymn.example", from: "https://wrecking-hymn.example/" }, facebook = "Wrecking Hymn", notes = [], slow = 0, old = false } = {}) => {
  const at = (days, ms = Date.now()) => new Date(ms + days * 86400000).toISOString().slice(0, 10);
  const act = (site, title, genre, n) => ({ site, name: "Wrecking Hymn", genre, place: n ? "" : "Oakland, California", links: [`https://www.deezer.com/artist/${n + 1}`], records: [{ title, kind: "ep", date: old ? "2023-11-20" : at(-30), url: `https://www.deezer.com/album/${n + 1}` }, { title: "First Bus Out Of A Very Long Town Name", kind: "single", date: "2024-02-02", url: `https://www.deezer.com/album/${n + 11}` }] });
  const from = "https://wrecking-hymn.example/", wait = () => new Promise(done => setTimeout(done, slow));
  return {
    find: {
      acts: async name => /nobody/i.test(name) ? [] : [act("Deezer", "Cold Hall", "Metal", 0), act("Apple Music", "Lullabies", "Folk", 1)], records: async () => [],
      pages: async () => { await wait(); return { sure: true, socials: [{ site: "Instagram", handle: "wreckinghymn", url: "https://www.instagram.com/wreckinghymn/" }, { site: "Facebook", handle: "wrecking.hymn.the.very.long.official.page", url: "https://www.facebook.com/wreckinghymnofficial" }], videos: [{ title: "Live", url: "https://www.youtube.com/watch?v=live1" }], press: [{ title: "Cold Hall", url: "https://zine.example/cold-hall", outlet: "zine.example" }], site: from, read: [from] }; },
      facts: async () => { await wait(); return { facts: { town: { text: "Oakland, California", from }, sound: { text: "metal", from }, members: { text: "Ana Roth, guitar\nBo Lind, drums", from } }, shows: [{ date: at(12), venue: "Kesselhaus", city: "Berlin", from }], upcoming: [], pages: 1 }; },
      email: async () => email
    },
    epks: async () => kit, kit: async () => ({ artistName: "Wrecking Hymn", hometown: "Oakland, California", genres: ["Sludge metal", "Doom"], shortBio: "Two people, one very loud room.", bookingEmail: "book@wrecking-hymn.example", videoLinks: [{ label: "Live", url: "https://www.youtube.com/watch?v=kit1" }], musicLinks: [{ label: "Bandcamp", url: "https://wrecking-hymn.bandcamp.com/" }] }),
    startEpk: async () => "abc", connected: async () => ({ facebook, instagram: "" }), sendNote: async note => { notes.push(note); return true; }
  };
};
