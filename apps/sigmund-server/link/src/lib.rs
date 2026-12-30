//! The laptop's end of Sigmund's link (docs/tasks/88-sigmund-server-link.md). It only ever calls out; nothing can call in.
//!
//! Three rules, kept here so that no later job can forget them:
//! 1. Stop on the laptop counts at once, with or without internet, and is written to disk before anything else. DanzStak hears of it as soon as it can.
//! 2. `may_work` is the only yes. It needs an answer from DanzStak that says so and is less than a minute old. No signal, no work.
//! 3. The key goes nowhere but the vault and the one header. It is never written to a file, a log or the window.

pub mod film;
pub mod paper;

use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::time::{Duration, Instant};

/// How long DanzStak's word to work is good for.
pub const GOOD_FOR: Duration = Duration::from_secs(60);
const SLOWEST: u64 = 60;
const QUICKEST: u64 = 3;

/// Windows' own credential store on the laptop; a stand-in in the tests.
pub trait Vault: Send {
    fn get(&self) -> Option<String>;
    fn set(&mut self, key: &str) -> bool;
    fn clear(&mut self);
}

/// One request to DanzStak: the status and the answer, or `None` when it could not be reached.
pub trait Net: Send + Sync {
    fn post(&self, path: &str, key: Option<&str>, body: &Value) -> Option<(u16, Value)>;
}

/// What has to outlive a restart. Nothing secret.
pub trait Disk: Send {
    fn load(&self) -> Kept;
    fn save(&mut self, kept: &Kept) -> bool;
}

#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
pub struct Kept {
    /// Stop was pressed on this laptop and DanzStak has not heard of it yet.
    #[serde(default)]
    pub stop: bool,
}

#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
pub struct Line {
    pub at: String,
    pub kind: String,
}

/// DanzStak's answer. Anything missing or odd reads as "don't work".
#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
#[serde(default)]
pub struct Answer {
    pub band: String,
    pub on: bool,
    pub work: bool,
    pub held: bool,
    pub closed: bool,
    pub rev: u64,
    pub by: String,
    pub at: String,
    pub next: u64,
    pub list: Vec<Line>,
    /// The nine screens of setting him up (spec 89), as DanzStak sent them. The app only passes them to the window.
    pub setup: Value,
    /// Files the band sent from its phone (spec 92, "Files to the laptop"), each at an address that is good for an hour.
    pub files: Vec<Coming>,
    /// Files in the Sigmund folder that the band asked for in the chat, each with the address it goes to (docs/tasks/95-sigmund-makes-the-media.md, 3c).
    pub send: Vec<Coming>,
    /// One page the band asked for in the chat (docs/tasks/96-sigmund-opens-a-form.md): its short name, never an address.
    pub open: Option<Page>,
    /// One press release to lay out into the Sigmund folder (docs/tasks/97-sigmund-newsletters-and-press.md): words and the name of a photo that lies there.
    pub press: Option<paper::Paper>,
    /// One video to make or change here (docs/tasks/95-sigmund-makes-the-media.md, 3d): numbers and the names of files in the Sigmund folder.
    pub film: Option<film::Film>,
}

#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
#[serde(default)]
pub struct Page {
    pub id: String,
    pub page: String,
}

#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
#[serde(default)]
pub struct Coming {
    pub id: String,
    pub name: String,
    pub size: u64,
    pub url: String,
}

/// The only pages he can open in the browser here. The addresses are the app's own: DanzStak sends a short name, and a name that isn't here opens nothing.
const PAGES: [(&str, &str); 21] = [
    ("uspto-search", "https://tmsearch.uspto.gov/search/search-information"),
    ("uspto-apply", "https://trademarkcenter.uspto.gov/"),
    ("ascap", "https://www.ascap.com/join"),
    ("bmi", "https://www.bmi.com/join"),
    ("soundexchange", "https://register.soundexchange.com/"),
    ("mlc", "https://portal.themlc.com/sign-up"),
    ("songtrust", "https://app.songtrust.com/signup"),
    ("hfa", "https://account.harryfox.com/apply"),
    ("trademark-sheet", "https://danzstak.com/trademark.html"),
    ("royalty-sheet", "https://danzstak.com/royalties.html"),
    ("tunecore", "https://www.tunecore.com/"),
    ("distrokid", "https://distrokid.com/signin/"),
    ("cdbaby", "https://members.cdbaby.com/"),
    ("soundcloud", "https://soundcloud.com/"),
    ("soundcloud-artists", "https://artists.soundcloud.com/"),
    ("bandcamp", "https://bandcamp.com/login"),
    ("spotify-artists", "https://artists.spotify.com/"),
    ("apple-artists", "https://artists.apple.com/"),
    ("youtube-studio", "https://studio.youtube.com/"),
    ("mixcloud", "https://www.mixcloud.com/"),
    ("discogs", "https://www.discogs.com/"),
];
pub fn page(name: &str) -> Option<&'static str> {
    PAGES.iter().find(|(short, _)| *short == name).map(|(_, address)| *address)
}

/// What a file may be: a picture, a clip, papers or a ZIP. Never a program, whatever DanzStak says.
const KINDS: [&str; 17] = ["jpg", "jpeg", "png", "webp", "heic", "heif", "gif", "mp4", "mov", "m4v", "webm", "pdf", "txt", "csv", "docx", "xlsx", "pptx"];

/// What he may name to DanzStak, and send when the band asks for it: pictures and clips. Papers and ZIPs in the folder are never named.
const MEDIA: [&str; 10] = ["jpg", "jpeg", "png", "webp", "heic", "gif", "mp4", "mov", "m4v", "webm"];
pub fn media(name: &str) -> bool {
    !name.starts_with('.') && name.rsplit_once('.').is_some_and(|(_, kind)| MEDIA.contains(&kind.to_ascii_lowercase().as_str()))
}

/// Songs he may lay under a video here (docs/tasks/95-sigmund-makes-the-media.md, 3e). Their names go to DanzStak so the band can pick one; the song itself never does.
const SONGS: [&str; 6] = ["mp3", "m4a", "wav", "flac", "wma", "aac"];
pub fn song(name: &str) -> bool {
    !name.starts_with('.') && name.rsplit_once('.').is_some_and(|(_, kind)| SONGS.contains(&kind.to_ascii_lowercase().as_str()))
}
/// A folder or a file that carries the act's name, the way music programs file them: "Rust Choir", or "Rust Choir - Night Tram". A laptop that plays out is full of other people's records: those are never named.
pub fn by_act(name: &str, act: &str) -> bool {
    let (name, act) = (name.trim().to_lowercase(), act.trim().to_lowercase());
    act.chars().count() > 1 && name.strip_prefix(&act).is_some_and(|rest| rest.is_empty() || rest.starts_with(" - ") || rest.starts_with(" \u{2013} "))
}

/// The name a file gets here: one plain name, no way into another folder and none of Windows' own words. Nothing at all when it isn't a kind he takes.
pub fn file_name(sent: &str) -> Option<String> {
    let plain: String = sent.chars().map(|c| if c.is_control() || r#"\/:*?"<>|"#.contains(c) { ' ' } else { c }).collect();
    let (stem, kind) = plain.trim().rsplit_once('.')?;
    let kind = kind.trim().to_ascii_lowercase();
    if !KINDS.contains(&kind.as_str()) && kind != "zip" {
        return None;
    }
    let stem: String = stem.trim_matches([' ', '.']).chars().take(100).collect();
    let stem = stem.trim_end_matches([' ', '.']);
    let word = stem.split('.').next().unwrap_or_default().trim().to_ascii_uppercase();
    let own = ["CON", "PRN", "AUX", "NUL", "CONIN$", "CONOUT$"].contains(&word.as_str()) || (word.chars().count() == 4 && (word.starts_with("COM") || word.starts_with("LPT")));
    Some(if stem.is_empty() || own { format!("file {stem}.{kind}").replace(" .", ".") } else { format!("{stem}.{kind}") })
}

/// What the window shows. `state` is one word; the window has the sentences.
#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Shown {
    pub state: &'static str,
    pub band: String,
    pub by: String,
    pub at: String,
    pub list: Vec<Line>,
    /// This laptop was taken off from the phone.
    pub removed: bool,
    pub setup: Value,
}

#[derive(Debug, PartialEq)]
pub enum Paired {
    Yes,
    WrongCode,
    NoSignal,
    Closed,
    NoVault,
}

/// One question, worked out under the lock and sent without it, so Stop never waits for the network.
pub struct Ask {
    /// Which question this is. An answer that comes in after a later one's is old news.
    n: u64,
    path: &'static str,
    key: String,
    body: Value,
    stop: bool,
}

impl Ask {
    pub fn send(&self, net: &dyn Net) -> Option<(u16, Value)> {
        net.post(self.path, Some(&self.key), &self.body)
    }
}

pub struct Link {
    vault: Box<dyn Vault>,
    disk: Box<dyn Disk>,
    key: Option<String>,
    kept: Kept,
    boot: String,
    version: String,
    /// Windows started him, or a person did: DanzStak's list tells the two apart.
    by_windows: bool,
    answer: Option<Answer>,
    heard: Option<Instant>,
    start: Option<u64>,
    removed: bool,
    asked: u64,
    taken: u64,
    /// Files that are here and that DanzStak hasn't been told of yet.
    got: Vec<String>,
    /// The same for files that went to DanzStak, and for ones that aren't in the folder any more.
    sent: Vec<String>,
    lost: Vec<String>,
    /// What is in the Sigmund folder now, and what DanzStak was last told.
    folder: Value,
    told: Value,
    /// The last page he was asked to open, so one ask opens one window, and whether it did.
    turned: String,
    opened: Option<String>,
    /// The press release that is in the folder now.
    pressed: Option<String>,
    /// The last video he was asked for: its id, its name in the folder, or why there is none.
    filmed: Option<(String, Result<String, &'static str>)>,
}

impl Link {
    pub fn new(vault: Box<dyn Vault>, disk: Box<dyn Disk>, boot: &str, version: &str, by_windows: bool) -> Self {
        let (key, kept) = (vault.get(), disk.load());
        Link { vault, disk, key, kept, boot: boot.into(), version: version.into(), by_windows, answer: None, heard: None, start: None, removed: false, asked: 0, taken: 0, got: Vec::new(), sent: Vec::new(), lost: Vec::new(), folder: Value::Null, told: Value::Null, turned: String::new(), opened: None, pressed: None, filmed: None }
    }

    pub fn paired(&self) -> bool {
        self.key.is_some()
    }

    fn fresh(&self, now: Instant) -> bool {
        self.heard.is_some_and(|at| now.saturating_duration_since(at) < GOOD_FOR)
    }

    /// The only yes in the whole app. Every job asks right before it does anything.
    pub fn may_work(&self, now: Instant) -> bool {
        self.key.is_some() && !self.kept.stop && self.fresh(now) && self.answer.as_ref().is_some_and(|a| a.work && a.on && !a.held && !a.closed)
    }

    /// Stop. True at once in memory; the disk is next, and DanzStak after that.
    pub fn stop(&mut self) {
        self.start = None;
        self.kept.stop = true;
        self.disk.save(&self.kept);
    }

    /// Start him again, over the stop that is on the screen. Needs a signal, and never lifts "this isn't the band".
    pub fn start(&mut self, now: Instant) -> bool {
        match &self.answer {
            Some(a) if self.fresh(now) && !self.kept.stop && !a.held && !a.on => {
                self.start = Some(a.rev);
                true
            }
            _ => false,
        }
    }

    pub fn ask(&mut self) -> Option<Ask> {
        let key = self.key.clone()?;
        let mut body = json!({ "version": self.version, "boot": self.boot, "how": if self.by_windows { "windows" } else { "hand" } });
        if self.kept.stop {
            body["stop"] = json!(true);
        } else if let Some(rev) = self.start {
            body["start"] = json!(rev);
        }
        if !self.got.is_empty() {
            body["got"] = json!(self.got);
        }
        if !self.sent.is_empty() {
            body["sent"] = json!(self.sent);
        }
        if !self.lost.is_empty() {
            body["lost"] = json!(self.lost);
        }
        if let Some(id) = &self.opened {
            body["opened"] = json!(id);
        }
        if let Some(id) = &self.pressed {
            body["pressed"] = json!(id);
        }
        if let Some((id, made)) = &self.filmed {
            body["filmed"] = match made {
                Ok(name) => json!({ "id": id, "name": name }),
                Err(why) => json!({ "id": id, "why": why }),
            };
        }
        // Only once he is set up and at work, and only when something changed.
        if !self.kept.stop && self.folder != self.told && self.answer.as_ref().is_some_and(|a| a.work) {
            body["folder"] = self.folder.clone();
        }
        self.asked += 1;
        Some(Ask { n: self.asked, path: "/machine/beat", key, body, stop: self.kept.stop })
    }

    /// The next file to fetch, while he may work.
    pub fn coming(&self, now: Instant) -> Option<Coming> {
        let files = self.answer.as_ref().filter(|_| self.may_work(now))?;
        files.files.iter().find(|one| !one.id.is_empty() && !self.got.contains(&one.id) && one.url.starts_with("http")).cloned()
    }

    /// The page to open now, once for one ask and only while he may work.
    pub fn opening(&mut self, now: Instant) -> Option<(String, &'static str)> {
        let asked = self.answer.as_ref().filter(|_| self.may_work(now))?.open.clone()?;
        if asked.id.is_empty() || asked.id == self.turned {
            return None;
        }
        self.turned = asked.id.clone();
        page(&asked.page).map(|address| (asked.id, address))
    }

    /// Windows took it. DanzStak hears it at the next call.
    pub fn opened(&mut self, id: &str) {
        self.opened = Some(id.into());
    }

    /// The press release to make now, once and only while he may work.
    pub fn pressing(&self, now: Instant) -> Option<paper::Paper> {
        self.answer.as_ref().filter(|_| self.may_work(now))?.press.clone().filter(|one| !one.id.is_empty() && self.pressed.as_deref() != Some(one.id.as_str()))
    }

    /// It is in the folder. Kept, so the same one is never made twice.
    pub fn pressed(&mut self, id: &str) {
        self.pressed = Some(id.into());
    }

    /// The video to make now, once and only while he may work.
    pub fn filming(&self, now: Instant) -> Option<film::Film> {
        self.answer.as_ref().filter(|_| self.may_work(now))?.film.clone().filter(|one| !one.id.is_empty() && self.filmed.as_ref().is_none_or(|(id, _)| *id != one.id))
    }

    /// It is in the folder under this name, or it can't be made and why. Said to DanzStak at the next call.
    pub fn filmed(&mut self, id: &str, made: Result<String, &'static str>) {
        self.filmed = Some((id.into(), made));
    }

    /// It is here, whole. DanzStak hears it at the next call and deletes its copy.
    pub fn got(&mut self, id: &str) {
        self.got.push(id.into());
    }

    /// The act he works for, as DanzStak last said it.
    pub fn band(&self) -> String {
        self.answer.as_ref().map(|answer| answer.band.clone()).unwrap_or_default()
    }

    /// What is in the Sigmund folder. True when that is news.
    pub fn inside(&mut self, folder: Value) -> bool {
        let news = self.folder != folder;
        self.folder = folder;
        news
    }

    /// The next file the band asked for, while he may work.
    pub fn going(&self, now: Instant) -> Option<Coming> {
        let answer = self.answer.as_ref().filter(|_| self.may_work(now))?;
        answer.send.iter().find(|one| !one.id.is_empty() && !self.sent.contains(&one.id) && !self.lost.contains(&one.id) && one.url.starts_with("http")).cloned()
    }

    /// It went out whole, or it isn't in the folder any more.
    pub fn gone(&mut self, id: &str, whole: bool) {
        if whole { &mut self.sent } else { &mut self.lost }.push(id.into());
    }

    /// One answer from the band while he is set up. Only these four words go along, whatever the window sends, and none while he is stopped.
    pub fn tell(&mut self, answer: &Value) -> Option<Ask> {
        let key = self.key.clone().filter(|_| !self.kept.stop)?;
        let mut body = json!({});
        for word in ["do", "step", "turn", "value"] {
            if let Some(value) = answer.get(word) {
                body[word] = value.clone();
            }
        }
        self.asked += 1;
        Some(Ask { n: self.asked, path: "/machine/setup", key, body, stop: false })
    }

    /// One job from the window: the week of posts, a photo, a word to him (spec 92). Only these words go along. Looking works while he is stopped; anything else needs the one yes.
    pub fn work(&mut self, job: &Value, now: Instant) -> Option<Ask> {
        let key = self.key.clone()?;
        let looks = matches!(job.get("do").and_then(Value::as_str), Some("show" | "page" | "picture" | "due" | "flyer-show" | "clip" | "opened" | "press-state" | "film-state" | "board" | "jobs" | "job-show"));
        if !looks && !self.may_work(now) {
            return None;
        }
        let mut body = json!({});
        for word in ["do", "id", "text", "at", "facts", "credit", "file", "keep", "wordsOnly", "change", "said", "who", "point", "zone", "language", "data", "question"] {
            if let Some(value) = job.get(word) {
                body[word] = value.clone();
            }
        }
        Some(Ask { n: 0, path: "/machine/work", key, body, stop: false })
    }

    /// Takes the answer in. Returns how many seconds to wait before the next question.
    pub fn take(&mut self, ask: &Ask, got: Option<(u16, Value)>, now: Instant) -> u64 {
        if self.key.as_deref() != Some(ask.key.as_str()) {
            return QUICKEST;
        }
        match got {
            Some((200, value)) => {
                let answer: Answer = serde_json::from_value(value).unwrap_or_default();
                // Only a stop that was in this very question is done. One pressed while it was on its way goes with the next.
                if ask.stop {
                    self.kept.stop = false;
                    self.disk.save(&self.kept);
                } else if ask.body.get("start").is_some() {
                    self.start = None;
                }
                // Said and heard: these are done.
                for (word, list) in [("got", &mut self.got), ("sent", &mut self.sent), ("lost", &mut self.lost)] {
                    if let Some(told) = ask.body.get(word).and_then(Value::as_array) {
                        list.retain(|id| !told.iter().any(|one| one == id.as_str()));
                    }
                }
                if ask.body.get("opened").and_then(Value::as_str) == self.opened.as_deref() {
                    self.opened = None;
                }
                if let Some(folder) = ask.body.get("folder") {
                    self.told = folder.clone();
                }
                if ask.n < self.taken {
                    return QUICKEST;
                }
                self.taken = ask.n;
                let wait = answer.next.clamp(QUICKEST, SLOWEST);
                self.answer = Some(answer);
                self.heard = Some(now);
                if self.kept.stop || self.start.is_some() {
                    0
                } else {
                    wait
                }
            }
            Some((401, value)) if value.get("code").and_then(Value::as_str) == Some("REMOVED") => {
                self.forget();
                self.removed = true;
                QUICKEST
            }
            _ => 10,
        }
    }

    /// The key is off this laptop.
    pub fn forget(&mut self) {
        self.vault.clear();
        self.key = None;
        self.answer = None;
        self.heard = None;
        self.start = None;
        self.kept = Kept::default();
        self.disk.save(&self.kept);
    }

    /// The answer to a pairing code.
    pub fn pair(&mut self, got: Option<(u16, Value)>) -> Paired {
        match got {
            Some((200, value)) => match value.get("token").and_then(Value::as_str) {
                Some(key) if self.vault.set(key) => {
                    self.key = Some(key.into());
                    self.kept = Kept::default();
                    self.disk.save(&self.kept);
                    self.answer = None;
                    self.heard = None;
                    self.removed = false;
                    self.told = Value::Null;
                    Paired::Yes
                }
                Some(_) => Paired::NoVault,
                None => Paired::NoSignal,
            },
            Some((404, value)) if value.get("code").and_then(Value::as_str) == Some("CODE") => Paired::WrongCode,
            Some((503, value)) if value.get("code").and_then(Value::as_str) == Some("LOCKDOWN") => Paired::Closed,
            _ => Paired::NoSignal,
        }
    }

    pub fn shown(&self, now: Instant) -> Shown {
        let a = self.answer.clone().unwrap_or_default();
        let state = if self.key.is_none() {
            "pair"
        } else if a.held {
            "held"
        } else if self.kept.stop {
            "stopped"
        } else if self.answer.is_none() && self.heard.is_none() {
            "waiting"
        } else if !self.fresh(now) {
            "offline"
        } else if !a.on {
            "stopped"
        } else if a.closed {
            "closed"
        } else {
            "on"
        };
        let own = self.kept.stop && !a.held;
        Shown { state, band: a.band, by: if own { "laptop".into() } else { a.by }, at: if own { String::new() } else { a.at }, list: a.list, removed: self.removed, setup: a.setup }
    }
}

/// The code as people type it: any case, with spaces or a dash.
pub fn clean_code(typed: &str) -> String {
    typed.chars().filter(char::is_ascii_alphanumeric).take(12).collect::<String>().to_ascii_uppercase()
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::{Arc, Mutex};

    #[derive(Clone, Default)]
    struct Box1(Arc<Mutex<(Option<String>, Kept)>>);
    impl Vault for Box1 {
        fn get(&self) -> Option<String> {
            self.0.lock().unwrap().0.clone()
        }
        fn set(&mut self, key: &str) -> bool {
            self.0.lock().unwrap().0 = Some(key.into());
            true
        }
        fn clear(&mut self) {
            self.0.lock().unwrap().0 = None;
        }
    }
    impl Disk for Box1 {
        fn load(&self) -> Kept {
            self.0.lock().unwrap().1.clone()
        }
        fn save(&mut self, kept: &Kept) -> bool {
            self.0.lock().unwrap().1 = kept.clone();
            true
        }
    }
    fn link(b: &Box1) -> Link {
        Link::new(Box::new(b.clone()), Box::new(b.clone()), "boot-0001", "0.1.0", true)
    }
    fn says(on: bool, rev: u64) -> Option<(u16, Value)> {
        Some((200, json!({ "band": "B", "on": on, "work": on, "rev": rev, "next": 10, "list": [] })))
    }
    fn on(b: &Box1, now: Instant) -> Link {
        let mut l = link(b);
        assert_eq!(l.pair(Some((200, json!({ "token": "k" })))), Paired::Yes);
        let ask = l.ask().unwrap();
        assert_eq!(l.take(&ask, says(true, 1), now), 10);
        l
    }

    #[test]
    fn pairs_and_works_only_on_a_fresh_yes() {
        let (b, now) = (Box1::default(), Instant::now());
        let mut l = link(&b);
        assert!(l.ask().is_none() && !l.may_work(now));
        assert_eq!(l.shown(now).state, "pair");
        assert_eq!(l.pair(Some((404, json!({ "code": "CODE" })))), Paired::WrongCode);
        assert_eq!(l.pair(Some((404, json!({})))), Paired::NoSignal);
        assert_eq!(l.pair(Some((503, json!({ "code": "LOCKDOWN" })))), Paired::Closed);
        assert_eq!(l.pair(None), Paired::NoSignal);
        l = on(&b, now);
        assert!(l.may_work(now));
        assert_eq!(l.shown(now).state, "on");
        let later = now + GOOD_FOR;
        assert!(!l.may_work(later));
        assert_eq!(l.shown(later).state, "offline");
        for odd in [json!({}), json!([]), json!({ "on": true }), json!({ "on": true, "work": true, "held": true }), json!({ "on": true, "work": true, "closed": true }), json!({ "on": "yes", "work": 1 })] {
            let ask = l.ask().unwrap();
            l.take(&ask, Some((200, odd)), later);
            assert!(!l.may_work(later));
        }
    }

    #[test]
    fn stop_counts_at_once_and_outlives_a_restart() {
        let (b, now) = (Box1::default(), Instant::now());
        let mut l = on(&b, now);
        l.stop();
        assert!(!l.may_work(now));
        assert_eq!((l.shown(now).state, l.shown(now).by.as_str()), ("stopped", "laptop"));
        let ask = l.ask().unwrap();
        l.take(&ask, None, now);
        assert!(!l.start(now), "not over a stop DanzStak hasn't heard");
        // Switched off and on again with no internet: still stopped, and the stop is the first thing DanzStak hears.
        let mut l = link(&b);
        assert_eq!(l.shown(now).state, "stopped");
        let ask = l.ask().unwrap();
        assert_eq!(ask.body["stop"], json!(true));
        l.take(&ask, says(false, 2), now);
        assert!(!b.0.lock().unwrap().1.stop);
        assert_eq!(l.shown(now).state, "stopped");
        assert!(l.start(now));
        let ask = l.ask().unwrap();
        assert_eq!(ask.body["start"], json!(2));
        l.take(&ask, says(true, 3), now);
        assert!(l.may_work(now));
    }

    #[test]
    fn a_stop_pressed_while_an_answer_is_on_its_way_wins() {
        let (b, now) = (Box1::default(), Instant::now());
        let mut l = on(&b, now);
        let ask = l.ask().unwrap();
        l.stop();
        assert_eq!(l.take(&ask, says(true, 1), now), 0, "ask again right away");
        assert!(!l.may_work(now));
        assert_eq!(l.ask().unwrap().body["stop"], json!(true));
        let ask = l.ask().unwrap();
        l.take(&ask, says(false, 2), now);
        assert!(l.start(now));
        let ask = l.ask().unwrap();
        l.stop();
        l.take(&ask, says(true, 3), now);
        assert!(!l.may_work(now) && l.ask().unwrap().stop);
    }

    #[test]
    fn held_cannot_be_started_and_a_removed_laptop_forgets() {
        let (b, now) = (Box1::default(), Instant::now());
        let mut l = on(&b, now);
        let ask = l.ask().unwrap();
        l.take(&ask, Some((200, json!({ "held": true, "on": false, "rev": 2, "by": "himself" }))), now);
        assert_eq!(l.shown(now + GOOD_FOR).state, "held");
        assert!(!l.start(now) && !l.may_work(now));
        for other in [Some((401, json!({}))), Some((500, json!({}))), Some((503, json!({ "code": "TRY_AGAIN" }))), None] {
            let ask = l.ask().unwrap();
            l.take(&ask, other, now);
            assert!(l.paired(), "only DanzStak's own word takes the key away");
        }
        let ask = l.ask().unwrap();
        l.take(&ask, Some((401, json!({ "code": "REMOVED" }))), now);
        assert!(!l.paired() && l.shown(now).removed && b.0.lock().unwrap().0.is_none());
        // A late answer to the old key changes nothing.
        l.take(&ask, says(true, 9), now);
        assert!(!l.may_work(now));
    }

    #[test]
    fn a_job_needs_the_yes_and_looking_does_not() {
        let (b, now) = (Box1::default(), Instant::now());
        assert!(link(&b).work(&json!({ "do": "show" }), now).is_none(), "not linked");
        let mut l = on(&b, now);
        let ask = l.work(&json!({ "do": "yes", "id": "a", "stop": true, "facebook": {}, "messages": [] }), now).unwrap();
        assert_eq!((ask.path, &ask.body), ("/machine/work", &json!({ "do": "yes", "id": "a" })));
        assert!(l.work(&json!({ "do": "yes" }), now + GOOD_FOR).is_none(), "no word from DanzStak, no work");
        l.stop();
        for job in ["set", "write", "yes", "photo", "say", "back", "shown", ""] {
            assert!(l.work(&json!({ "do": job }), now).is_none(), "{job} while stopped");
        }
        assert!(l.work(&json!({}), now).is_none() && l.work(&json!({ "do": "show" }), now).is_some());
    }

    #[test]
    fn the_bands_answers_go_out_with_the_key_and_old_news_is_dropped() {
        let (b, now) = (Box1::default(), Instant::now());
        assert!(link(&b).tell(&json!({ "do": "name" })).is_none(), "not linked");
        let mut l = on(&b, now);
        let slow = l.tell(&json!({ "do": "read", "step": 3, "turn": 4, "stop": true, "start": 9 })).unwrap();
        assert_eq!((slow.path, &slow.body), ("/machine/setup", &json!({ "do": "read", "step": 3, "turn": 4 })));
        let beat = l.ask().unwrap();
        l.take(&beat, Some((200, json!({ "on": true, "setup": { "step": 2 } }))), now);
        l.take(&slow, Some((200, json!({ "on": true, "setup": { "step": 3 } }))), now);
        assert_eq!(l.shown(now).setup, json!({ "step": 2 }), "the later question's answer stays");
        // Stop while an answer is on its way: he stays stopped, and says nothing more for the band.
        let last = l.tell(&json!({ "do": "next" })).unwrap();
        l.stop();
        l.take(&last, Some((200, json!({ "on": true, "work": true, "setup": { "step": 4 } }))), now);
        assert!(!l.may_work(now) && l.shown(now).state == "stopped" && l.tell(&json!({ "do": "next" })).is_none());
        assert_eq!(l.ask().unwrap().body["stop"], json!(true));
    }

    #[test]
    fn files_come_only_while_he_may_work_and_only_as_plain_names() {
        let (b, now) = (Box1::default(), Instant::now());
        let mut l = on(&b, now);
        assert!(l.coming(now).is_none());
        let with = || Some((200, json!({ "on": true, "work": true, "rev": 1, "next": 10, "files": [{ "id": "a1", "name": "x.mp4", "size": 5, "url": "https://x" }] })));
        let ask = l.ask().unwrap();
        l.take(&ask, with(), now);
        assert_eq!(l.coming(now).unwrap().id, "a1");
        assert!(l.coming(now + GOOD_FOR).is_none());
        l.got("a1");
        assert!(l.coming(now).is_none());
        // Not heard: said again. Heard: said once.
        let ask = l.ask().unwrap();
        assert_eq!(ask.body["got"], json!(["a1"]));
        l.take(&ask, None, now);
        let ask = l.ask().unwrap();
        assert_eq!(ask.body["got"], json!(["a1"]));
        l.take(&ask, says(true, 1), now);
        assert!(l.ask().unwrap().body.get("got").is_none());
        l.stop();
        assert!(l.coming(now).is_none());
        for (sent, here) in [("Tour clip.MP4", "Tour clip.mp4"), ("..\\..\\Startup\\a.jpg", "Startup a.jpg"), ("C:/x/y.pdf", "C  x y.pdf"), ("con.txt", "file con.txt"), ("LPT1.a.txt", "file LPT1.a.txt"), (".jpg", "file.jpg"), ("Größe ✓.png", "Größe ✓.png"), ("a. .zip", "a.zip")] {
            assert_eq!(file_name(sent).as_deref(), Some(here), "{sent}");
        }
        for never in ["a.exe", "a.jpg.lnk", "a.docm", "a", "a.mp3", "a.jpg:x.exe", "a.jpg ::$DATA", ""] {
            assert_eq!(file_name(never), None, "{never}");
        }
    }

    #[test]
    fn the_folder_is_named_once_and_a_file_goes_only_when_asked_for() {
        let (b, now) = (Box1::default(), Instant::now());
        let mut l = on(&b, now);
        let list = json!([{ "name": "video/seven-judges.mp4", "size": 9, "at": 1 }]);
        assert!(l.inside(list.clone()) && !l.inside(list.clone()));
        let ask = l.ask().unwrap();
        assert_eq!(ask.body["folder"], list);
        l.take(&ask, None, now);
        let ask = l.ask().unwrap();
        assert_eq!(ask.body["folder"], list, "not heard: said again");
        l.take(&ask, Some((200, json!({ "on": true, "work": true, "rev": 1, "next": 10, "send": [{ "id": "c1", "name": "video/seven-judges.mp4", "size": 9, "url": "https://x" }] }))), now);
        assert!(l.ask().unwrap().body.get("folder").is_none(), "heard: said once");
        assert_eq!(l.going(now).unwrap().id, "c1");
        assert!(l.going(now + GOOD_FOR).is_none());
        l.gone("c1", true);
        assert!(l.going(now).is_none());
        let ask = l.ask().unwrap();
        assert_eq!(ask.body["sent"], json!(["c1"]));
        l.take(&ask, says(true, 1), now);
        assert!(l.ask().unwrap().body.get("sent").is_none());
        l.inside(json!([]));
        l.stop();
        assert!(l.ask().unwrap().body.get("folder").is_none(), "stopped, he names nothing");
        for (name, yes) in [("a.MP4", true), ("b.jpg", true), ("tax.pdf", false), ("song.mp3", false), ("all.zip", false), (".hidden.jpg", false), ("x.part", false), ("jpg", false)] {
            assert_eq!(media(name), yes, "{name}");
        }
        for (name, yes) in [("a.MP3", true), ("b.wav", true), ("c.mp4", false), ("d.ogg", false), (".e.mp3", false), ("mp3", false)] {
            assert_eq!(song(name), yes, "{name}");
        }
        for (name, act, yes) in [("Rust Choir", "rust choir ", true), ("Rust Choir - Night Tram.mp3", "Rust Choir", true), ("Rust Choirs", "Rust Choir", false), ("Big Star - Rust Choir Mix", "Rust Choir", false), ("anything", "", false), ("X", "X", false)] {
            assert_eq!(by_act(name, act), yes, "{name}");
        }
    }

    #[test]
    fn a_page_opens_once_by_its_short_name_and_only_while_he_may_work() {
        let (b, now) = (Box1::default(), Instant::now());
        let mut l = on(&b, now);
        let with = |id: &str, page: &str| Some((200, json!({ "on": true, "work": true, "rev": 1, "next": 10, "open": { "id": id, "page": page } })));
        let ask = l.ask().unwrap();
        l.take(&ask, with("p1", "uspto-apply"), now);
        assert!(l.opening(now + GOOD_FOR).is_none(), "no word from DanzStak, nothing opens");
        assert_eq!(l.opening(now), Some(("p1".into(), "https://trademarkcenter.uspto.gov/")));
        assert!(l.opening(now).is_none(), "one ask, one window");
        l.opened("p1");
        let ask = l.ask().unwrap();
        assert_eq!(ask.body["opened"], json!("p1"));
        l.take(&ask, None, now);
        let ask = l.ask().unwrap();
        assert_eq!(ask.body["opened"], json!("p1"), "not heard: said again");
        l.take(&ask, with("p2", "https://evil.example/"), now);
        assert!(l.ask().unwrap().body.get("opened").is_none());
        assert!(l.opening(now).is_none(), "an address is not a name");
        for odd in [json!("uspto-apply"), json!({ "id": 5 }), json!({ "id": "p3", "page": "file:///C:/" })] {
            let ask = l.ask().unwrap();
            l.take(&ask, Some((200, json!({ "on": true, "work": true, "rev": 1, "open": odd }))), now);
            assert!(l.opening(now).is_none());
        }
        let ask = l.ask().unwrap();
        l.take(&ask, with("p4", "bmi"), now);
        l.stop();
        assert!(l.opening(now).is_none());
        assert!(PAGES.iter().all(|(_, address)| address.starts_with("https://")));
    }

    #[test]
    fn a_press_release_is_made_once_and_only_while_he_may_work() {
        let (b, now) = (Box1::default(), Instant::now());
        let mut l = on(&b, now);
        let ask = l.ask().unwrap();
        l.take(&ask, Some((200, json!({ "on": true, "work": true, "rev": 1, "next": 10, "press": { "id": "r1", "name": "2026-12-28 News", "page": [{ "kind": "title", "text": "News" }], "photo": "band.jpg" } }))), now);
        assert!(l.pressing(now + GOOD_FOR).is_none());
        assert_eq!(l.pressing(now).unwrap().page[0].text, "News");
        assert!(l.pressing(now).is_some(), "not made yet: still to do");
        l.pressed("r1");
        assert!(l.pressing(now).is_none());
        assert_eq!(l.ask().unwrap().body["pressed"], json!("r1"));
        l.stop();
        assert!(l.pressing(now).is_none());
    }

    #[test]
    fn a_video_is_made_once_and_only_while_he_may_work() {
        let (b, now) = (Box1::default(), Instant::now());
        let mut l = on(&b, now);
        let ask = l.ask().unwrap();
        l.take(&ask, Some((200, json!({ "on": true, "work": true, "rev": 1, "next": 10, "film": { "id": "v1", "names": ["video/a.mp4"], "shape": "4:5", "seconds": 15 } }))), now);
        assert!(l.filming(now + GOOD_FOR).is_none());
        assert_eq!(l.filming(now).unwrap().seconds, 15.0);
        l.filmed("v1", Ok("video/a 4x5 15s.mp4".into()));
        assert!(l.filming(now).is_none());
        assert_eq!(l.ask().unwrap().body["filmed"], json!({ "id": "v1", "name": "video/a 4x5 15s.mp4" }));
        l.filmed("v0", Err("FILE"));
        assert_eq!(l.ask().unwrap().body["filmed"], json!({ "id": "v0", "why": "FILE" }));
        l.stop();
        assert!(l.filming(now).is_none());
    }

    #[test]
    fn codes_as_people_type_them() {
        assert_eq!(clean_code(" abcd-2345 \n"), "ABCD2345");
        assert_eq!(clean_code("é<b>"), "B");
    }
}
