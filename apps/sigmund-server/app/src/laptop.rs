//! What belongs to this laptop: Windows' credential store, one small file, the way out to DanzStak, and staying awake while he works.

use serde_json::{json, Value};
use sigmund_link::{by_act, file_name, media, song, Coming, Disk, Kept, Net, Vault};
use std::{fs, io::{Read, Write}, path::{Path, PathBuf}, sync::Mutex, time::{Duration, Instant}};
use ureq::{tls::{RootCerts, TlsConfig, TlsProvider}, Agent};

/// DanzStak's own address. Another one can only be built in, for the test on GitHub; nothing on the laptop can change it.
const API: &str = match option_env!("SIGMUND_API") {
    Some(at) => at,
    None => "https://api.danzstak.com",
};
const APP: &str = "com.danzstak.sigmund-server";

pub struct Api(Agent);

impl Api {
    pub fn new() -> Self {
        let tls = TlsConfig::builder().provider(TlsProvider::NativeTls).root_certs(RootCerts::PlatformVerifier).build();
        // A redirect is never followed: the key goes to DanzStak and nowhere else.
        Api(Agent::config_builder().timeout_global(Some(Duration::from_secs(15))).http_status_as_error(false).max_redirects(0).https_only(API.starts_with("https:")).tls_config(tls).build().into())
    }
}

impl Net for Api {
    fn post(&self, path: &str, key: Option<&str>, body: &Value) -> Option<(u16, Value)> {
        let mut request = self.0.post(format!("{API}{path}"));
        if let Some(key) = key {
            request = request.header("authorization", format!("Bearer {key}"));
        }
        // Reading up on the band and writing a post take DanzStak up to half a minute; everything else answers at once.
        let wait = if matches!(path, "/machine/setup" | "/machine/work") { 35 } else { 15 };
        let mut answer = request.config().timeout_global(Some(Duration::from_secs(wait))).build().send_json(body).ok()?;
        let status = answer.status().as_u16();
        Some((status, answer.body_mut().with_config().limit(6 * 1024 * 1024).read_json().unwrap_or(Value::Null)))
    }
}

impl Api {
    /// One file from the band's phone into the Sigmund folder on the desktop. It lands whole or not at all, never over a file that is there, and a Stop ends it.
    /// The laptop's key is not sent along: the address is enough, and it is only ever DanzStak's own store.
    pub fn fetch(&self, one: &Coming, on: &dyn Fn() -> bool) -> Option<()> {
        let host = one.url.strip_prefix("https://").and_then(|rest| rest.split('/').next()).unwrap_or_default();
        if !host.ends_with(".s3.us-west-1.amazonaws.com") && !(API.starts_with("http:") && one.url.starts_with(API)) {
            return None;
        }
        let (name, dir) = (file_name(&one.name)?, sigmund_folder()?);
        fs::create_dir_all(&dir).ok()?;
        let part = dir.join(format!("{}.part", one.id.chars().filter(char::is_ascii_alphanumeric).collect::<String>()));
        let done = self.save(one, &part, on).and_then(|()| {
            let (stem, kind) = name.rsplit_once('.')?;
            // A name that is taken gets a number.
            (1..1000).map(|n| dir.join(if n == 1 { name.clone() } else { format!("{stem} ({n}).{kind}") })).find(|to| !to.exists()).and_then(|to| fs::rename(&part, to).ok())
        });
        let _ = fs::remove_file(&part);
        done
    }

    fn save(&self, one: &Coming, part: &PathBuf, on: &dyn Fn() -> bool) -> Option<()> {
        let wait = |seconds| Some(Duration::from_secs(seconds));
        let mut answer = self.0.get(&one.url).config().timeout_global(None).timeout_connect(wait(20)).timeout_recv_response(wait(30)).timeout_recv_body(wait(6 * 3600)).build().call().ok()?;
        if answer.status().as_u16() != 200 {
            return None;
        }
        let (mut from, mut to) = (answer.body_mut().with_config().limit(one.size + 1).reader(), fs::File::create(part).ok()?);
        let (mut bytes, mut had) = (vec![0u8; 256 * 1024], 0u64);
        loop {
            if !on() {
                return None;
            }
            match from.read(&mut bytes).ok()? {
                0 => break,
                n => {
                    to.write_all(&bytes[..n]).ok()?;
                    had += n as u64;
                }
            }
        }
        to.sync_all().ok()?;
        (had == one.size).then_some(())
    }
}

/// One picture or clip in the Sigmund folder, or one folder down in it.
struct Found {
    name: String,
    size: u64,
    at: u64,
    path: PathBuf,
}

/// What lies there now, the newest first. Real files only: a link that leads out of the folder is left alone, and nothing is opened.
fn found() -> Vec<Found> {
    lying(media)
}
fn lying(wanted: fn(&str) -> bool) -> Vec<Found> {
    fn look(dir: &PathBuf, under: &str, wanted: fn(&str) -> bool, all: &mut Vec<Found>) {
        for one in fs::read_dir(dir).into_iter().flatten().flatten().take(5000) {
            let (Ok(kind), Ok(name)) = (one.file_type(), one.file_name().into_string()) else { continue };
            if kind.is_dir() && under.is_empty() && !name.starts_with('.') {
                look(&one.path(), &format!("{name}/"), wanted, all);
            } else if kind.is_file() && wanted(&name) {
                let Ok(about) = one.metadata() else { continue };
                let at = about.modified().ok().and_then(|at| at.duration_since(std::time::UNIX_EPOCH).ok()).map_or(0, |at| at.as_secs());
                if about.len() > 0 {
                    all.push(Found { name: format!("{under}{name}"), size: about.len(), at, path: one.path() });
                }
            }
        }
    }
    let mut all = Vec::new();
    if let Some(dir) = sigmund_folder() {
        look(&dir, "", wanted, &mut all);
    }
    all.sort_by(|a, b| b.at.cmp(&a.at).then_with(|| a.name.cmp(&b.name)));
    all.truncate(200);
    all
}

/// Their own songs: those in the Sigmund folder, and those that music programs filed under the act's name in Music, on the desktop and in Downloads. Nobody else's is named, and none is ever sent (part 3e).
fn songs(act: &str) -> Vec<Found> {
    fn take(dir: &Path, deep: u8, all: &mut Vec<Found>) {
        let under = dir.file_name().and_then(|name| name.to_str()).unwrap_or_default().to_string();
        for one in fs::read_dir(dir).into_iter().flatten().flatten().take(2000) {
            let (Ok(kind), Ok(name)) = (one.file_type(), one.file_name().into_string()) else { continue };
            if kind.is_dir() && deep > 0 && !name.starts_with('.') {
                take(&one.path(), deep - 1, all);
            } else if kind.is_file() && song(&name) {
                add(&one, format!("{under}/{name}"), all);
            }
        }
    }
    fn add(one: &fs::DirEntry, name: String, all: &mut Vec<Found>) {
        let Ok(about) = one.metadata() else { return };
        let at = about.modified().ok().and_then(|at| at.duration_since(std::time::UNIX_EPOCH).ok()).map_or(0, |at| at.as_secs());
        if about.len() > 0 && !all.iter().any(|had| had.name == name) {
            all.push(Found { name, size: about.len(), at, path: one.path() });
        }
    }
    fn look(dir: &Path, act: &str, deep: u8, all: &mut Vec<Found>) {
        for one in fs::read_dir(dir).into_iter().flatten().flatten().take(5000) {
            let (Ok(kind), Ok(name)) = (one.file_type(), one.file_name().into_string()) else { continue };
            if kind.is_dir() && by_act(&name, act) {
                take(&one.path(), 2, all);
            } else if kind.is_dir() && deep > 0 && !name.starts_with('.') {
                look(&one.path(), act, deep - 1, all);
            } else if kind.is_file() && song(&name) && by_act(&name, act) {
                add(&one, name, all);
            }
        }
    }
    let mut all = lying(song);
    for dir in music_folders() {
        look(&dir, act, 1, &mut all);
    }
    all.truncate(100);
    all
}

pub fn inside(act: &str) -> Value {
    // The music folders can be big and the disk slow: looked at once in five minutes, or when the act has another name.
    static HAD: Mutex<Option<(Instant, String, Vec<Value>)>> = Mutex::new(None);
    let mut had = HAD.lock().unwrap_or_else(|broken| broken.into_inner());
    if had.as_ref().is_none_or(|(at, name, _)| name != act || at.elapsed() > Duration::from_secs(300)) {
        *had = Some((Instant::now(), act.into(), songs(act).iter().map(said).collect()));
    }
    let music = had.as_ref().map(|(_, _, songs)| songs.clone()).unwrap_or_default();
    found().iter().map(said).chain(music).collect()
}
fn said(one: &Found) -> Value {
    json!({ "name": one.name, "size": one.size, "at": one.at })
}

pub enum Went {
    Whole,
    Missing,
    NotNow,
}

/// A file on its way out. A Stop ends it.
struct Watched<'a>(fs::File, &'a dyn Fn() -> bool);
impl Read for Watched<'_> {
    fn read(&mut self, bytes: &mut [u8]) -> std::io::Result<usize> {
        if (self.1)() { self.0.read(bytes) } else { Err(std::io::Error::other("stopped")) }
    }
}

impl Api {
    /// One file the band asked for goes to DanzStak's own store. Only one that is on the list above by this very name and size: no other place on the laptop can be named.
    pub fn send(&self, one: &Coming, on: &dyn Fn() -> bool) -> Went {
        let host = one.url.strip_prefix("https://").and_then(|rest| rest.split('/').next()).unwrap_or_default();
        let Some(file) = found().into_iter().find(|file| file.name == one.name && file.size == one.size) else { return Went::Missing };
        if !host.ends_with(".s3.us-west-1.amazonaws.com") && !(API.starts_with("http:") && one.url.starts_with(API)) {
            return Went::Missing;
        }
        let Ok(open) = fs::File::open(&file.path) else { return Went::NotNow };
        let (wait, mut body) = (|seconds| Some(Duration::from_secs(seconds)), Watched(open, on));
        let got = self.0.put(&one.url).header("content-length", one.size.to_string()).config().timeout_global(None).timeout_connect(wait(20)).timeout_send_body(wait(6 * 3600)).timeout_recv_response(wait(60)).build().send(ureq::SendBody::from_reader(&mut body));
        match got {
            Ok(answer) if answer.status().as_u16() == 200 => Went::Whole,
            _ => Went::NotNow,
        }
    }
}

/// A press release into Sigmund\press on the desktop: a PDF and the plain words. Never over a file that is there. The photo is one that lies in the Sigmund folder, by its name on the list.
pub fn press(one: &sigmund_link::paper::Paper) -> Option<()> {
    let dir = sigmund_folder()?.join("press");
    fs::create_dir_all(&dir).ok()?;
    let photo = found().into_iter().find(|file| !one.photo.is_empty() && file.name == one.photo && file.size < 20 * 1024 * 1024).and_then(|file| fs::read(file.path).ok());
    let stem = file_name(&format!("{}.txt", one.name))?.strip_suffix(".txt")?.to_string();
    let stem = (1..1000).map(|n| if n == 1 { stem.clone() } else { format!("{stem} ({n})") }).find(|stem| !dir.join(format!("{stem}.txt")).exists() && !dir.join(format!("{stem}.pdf")).exists())?;
    if let Some(pdf) = sigmund_link::paper::pdf(one, photo.as_deref()) {
        fs::write(dir.join(format!("{stem}.pdf")), pdf).ok()?;
    }
    fs::write(dir.join(format!("{stem}.txt")), sigmund_link::paper::txt(one)).ok()
}

/// Draws a story into the file it is given, from the pictures it names, and says at which second of its song it starts when it heard the song.
pub type Draw<'a> = dyn Fn(&sigmund_link::film::Film, Vec<PathBuf>, Option<PathBuf>, &Path) -> Option<Result<Option<f64>, &'static str>> + 'a;
/// A video made from what lies in the Sigmund folder, by the names on the list. The new one goes into Sigmund\video next to it, never over a file that is there. A Stop ends it.
/// None: stopped, to be made later. Err: it can't be made, and why.
pub fn film(one: &sigmund_link::film::Film, act: &str, draw: &Draw, on: &dyn Fn() -> bool) -> Option<Result<String, &'static str>> {
    let all = found();
    let told = !one.scenes.is_empty();
    let mut files: Vec<PathBuf> = one.names.iter().filter_map(|name| all.iter().find(|file| file.name == *name).map(|file| file.path.clone())).collect();
    if told && !sigmund_link::film::story(one) {
        return Some(Err("MAKE"));
    }
    if files.is_empty() && !told || files.len() != one.names.len() {
        return Some(Err("FILE"));
    }
    // Only a song that is on the list, by this very name.
    let under = if one.song.is_empty() { None } else { songs(act).into_iter().find(|file| file.name == one.song).map(|file| file.path) };
    if under.is_none() && !one.song.is_empty() {
        return Some(Err("SONG"));
    }
    let Some(dir) = sigmund_folder().map(|dir| dir.join("video")) else { return Some(Err("DISK")) };
    if fs::create_dir_all(&dir).is_err() {
        return Some(Err("DISK"));
    }
    // It lands under its own name only when it is whole.
    let part = dir.join(format!("{}.part", one.id.chars().filter(char::is_ascii_alphanumeric).collect::<String>()));
    // A story is drawn first, next to nothing of theirs; then it goes the way of any other video: the song under it, and its place in the folder.
    let id: String = one.id.chars().filter(char::is_ascii_alphanumeric).collect();
    let drawn = told.then(|| std::env::temp_dir().join(format!("sigmund-{id}.mp4")));
    let mut one = one.clone();
    if let Some(drawn) = &drawn {
        let got = draw(&one, std::mem::replace(&mut files, vec![drawn.clone()]), under.clone(), drawn);
        let Some(Ok(from)) = got else {
            let _ = fs::remove_file(drawn);
            return got.map(|got| Err(got.err().unwrap_or("MAKE")));
        };
        one.from = from.unwrap_or(one.from);
        one.names = vec!["story.mp4".into()];
    }
    let one = &one;
    let made = crate::film::make(one, &files, under.as_deref(), &part, on);
    if let Some(drawn) = &drawn {
        let _ = fs::remove_file(drawn);
    }
    // A film he drew says so to a machine too: a box at the end of the file, which players skip.
    if told && matches!(made, Ok(Some(_))) {
        let _ = fs::OpenOptions::new().append(true).open(&part).and_then(|mut file| file.write_all(&sigmund_link::film::ai_mark()));
    }
    let done = match made {
        Ok(Some(plan)) => {
            let name = file_name(&sigmund_link::film::called(one, &plan)).unwrap_or_else(|| "video.mp4".into());
            let stem = name.trim_end_matches(".mp4");
            let to = (1..1000).map(|n| if n == 1 { name.clone() } else { format!("{stem} ({n}).mp4") }).find(|name| !dir.join(name).exists());
            Some(to.filter(|name| fs::rename(&part, dir.join(name)).is_ok()).map(|name| format!("video/{name}")).ok_or("DISK"))
        }
        Ok(None) => None,
        Err(why) => Some(Err(why)),
    };
    let _ = fs::remove_file(&part);
    done
}

/// Where this person's music lies, wherever Windows keeps those folders.
fn music_folders() -> Vec<PathBuf> {
    let home = std::env::var_os("USERPROFILE").map(PathBuf::from);
    let named = |_key: &str, plain: &str| {
        #[cfg(windows)]
        if let Ok(at) = windows_registry::CURRENT_USER.open(r"Software\Microsoft\Windows\CurrentVersion\Explorer\Shell Folders").and_then(|folders| folders.get_string(_key)) {
            return Some(PathBuf::from(at));
        }
        home.as_ref().map(|home| home.join(plain))
    };
    [named("My Music", "Music"), named("Desktop", "Desktop"), named("{374DE290-123F-4565-9164-39C4925E467B}", "Downloads")].into_iter().flatten().collect()
}

/// The Sigmund folder on the desktop, wherever Windows keeps this person's desktop.
fn sigmund_folder() -> Option<PathBuf> {
    #[cfg(windows)]
    let desktop = windows_registry::CURRENT_USER.open(r"Software\Microsoft\Windows\CurrentVersion\Explorer\Shell Folders").and_then(|folders| folders.get_string("Desktop")).ok().map(PathBuf::from);
    #[cfg(not(windows))]
    let desktop: Option<PathBuf> = None;
    desktop.or_else(|| std::env::var_os("USERPROFILE").map(|home| PathBuf::from(home).join("Desktop"))).map(|at| at.join("Sigmund"))
}

/// The key, in Windows' credential store of the person who is signed in. Never in a file.
pub struct Store;

#[cfg(windows)]
impl Store {
    fn entry() -> Option<keyring::Entry> {
        keyring::Entry::new(APP, "laptop").ok()
    }
}

#[cfg(windows)]
impl Vault for Store {
    fn get(&self) -> Option<String> {
        Self::entry()?.get_password().ok()
    }
    fn set(&mut self, key: &str) -> bool {
        Self::entry().is_some_and(|entry| entry.set_password(key).is_ok())
    }
    fn clear(&mut self) {
        if let Some(entry) = Self::entry() {
            let _ = entry.delete_credential();
        }
    }
}

// Windows 11 first. Elsewhere the app opens, to look at it, and can't be paired.
#[cfg(not(windows))]
impl Vault for Store {
    fn get(&self) -> Option<String> {
        None
    }
    fn set(&mut self, _: &str) -> bool {
        false
    }
    fn clear(&mut self) {}
}

fn folder() -> Option<PathBuf> {
    std::env::var_os("LOCALAPPDATA").map(|at| PathBuf::from(at).join(APP))
}

/// One small file: a Stop DanzStak hasn't heard yet.
pub struct File(Option<PathBuf>);

impl File {
    pub fn new() -> Self {
        File(folder().map(|at| at.join("state.json")))
    }
}

impl Disk for File {
    fn load(&self) -> Kept {
        let Some(at) = &self.0 else { return Kept::default() };
        match fs::read(at) {
            // A file that can't be read is taken as a Stop: better quiet than wrong.
            Ok(bytes) => serde_json::from_slice(&bytes).unwrap_or(Kept { stop: true }),
            Err(_) => Kept::default(),
        }
    }
    fn save(&mut self, kept: &Kept) -> bool {
        let Some(at) = &self.0 else { return false };
        let next = at.with_extension("new");
        at.parent().is_some_and(|dir| fs::create_dir_all(dir).is_ok()) && serde_json::to_vec(kept).is_ok_and(|bytes| fs::write(&next, bytes).is_ok()) && fs::rename(&next, at).is_ok()
    }
}

/// DanzStak in the person's own browser, on the one page where they connect their Facebook Page.
pub fn open_danzstak() {
    open_page("https://danzstak.com/facebook-page.html");
}

/// One page in the person's own browser. Only an address written in this app gets here (sigmund_link::page). True when Windows took it.
pub fn open_page(address: &'static str) -> bool {
    #[cfg(windows)]
    {
        let wide = |text: &str| text.encode_utf16().chain([0]).collect::<Vec<u16>>();
        let (open, page) = (wide("open"), wide(address));
        // Both texts end in a zero and outlive the call.
        unsafe { windows_sys::Win32::UI::Shell::ShellExecuteW(std::ptr::null_mut(), open.as_ptr(), page.as_ptr(), std::ptr::null(), std::ptr::null(), windows_sys::Win32::UI::WindowsAndMessaging::SW_SHOWNORMAL) as isize > 32 }
    }
    #[cfg(not(windows))]
    {
        let _ = address;
        false
    }
}

pub fn name() -> String {
    std::env::var("COMPUTERNAME").unwrap_or_default()
}

pub fn random() -> String {
    let mut bytes = [0u8; 16];
    getrandom::fill(&mut bytes).expect("random numbers");
    bytes.iter().map(|byte| format!("{byte:02x}")).collect()
}

/// What Windows is told to add when it starts him, so he can tell a restart from a person opening him. Versions before 0.2.1 said --quiet.
pub const BY_WINDOWS: [&str; 2] = ["--with-windows", "--quiet"];

/// He comes back by himself after a restart: one line for the person who is signed in, never for the whole laptop, with the path in quotes. The installer
/// writes the same line (hooks.nsh); `starts_with_windows` says whether it is there.
#[cfg(windows)]
const RUN: &str = r"Software\Microsoft\Windows\CurrentVersion\Run";
/// Where Windows keeps the switch from Settings, Startup apps. An odd first byte is off; nothing there is on.
#[cfg(windows)]
const SWITCH: &str = r"Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run";
#[cfg(windows)]
const NAME: &str = "Sigmund Server";

#[cfg(windows)]
fn start_line() -> Option<String> {
    std::env::current_exe().ok().map(|exe| format!("\"{}\" {}", exe.display(), BY_WINDOWS[0]))
}

#[cfg(windows)]
pub fn start_with_windows(on: bool) {
    let Ok(run) = windows_registry::CURRENT_USER.create(RUN) else { return };
    if !on {
        let _ = run.remove_value(NAME);
    } else if let Some(line) = start_line() {
        let _ = run.set_string(NAME, line);
    }
}

#[cfg(not(windows))]
pub fn start_with_windows(_: bool) {}

/// Read back, never assumed: the line is there, it is this app, and the switch isn't off.
#[cfg(windows)]
pub fn starts_with_windows() -> bool {
    use windows_registry::CURRENT_USER;
    let line = CURRENT_USER.open(RUN).and_then(|run| run.get_string(NAME)).unwrap_or_default();
    let off = CURRENT_USER.open(SWITCH).and_then(|switch| switch.get_value(NAME)).is_ok_and(|value| value.first().is_some_and(|first| first & 1 == 1));
    !off && start_line().is_some_and(|own| own.eq_ignore_ascii_case(&line))
}

#[cfg(not(windows))]
pub fn starts_with_windows() -> bool {
    true
}

/// Somebody pressed "Start me with Windows": the line and the switch, both. Never done without that press, as the switch may be off on purpose.
pub fn switch_on() {
    #[cfg(windows)]
    if let Ok(switch) = windows_registry::CURRENT_USER.options().read().write().open(SWITCH) {
        let _ = switch.remove_value(NAME);
    }
    start_with_windows(true);
}

/// While he works the laptop doesn't fall asleep; the screen may. Asked for from one thread, the only way Windows counts it.
#[cfg(windows)]
pub fn stay_awake(works: bool) {
    use windows_sys::Win32::System::Power::{SetThreadExecutionState, ES_CONTINUOUS, ES_SYSTEM_REQUIRED};
    // SAFETY: a call with two flags and no pointers.
    unsafe {
        SetThreadExecutionState(if works { ES_CONTINUOUS | ES_SYSTEM_REQUIRED } else { ES_CONTINUOUS });
    }
}

#[cfg(not(windows))]
pub fn stay_awake(_: bool) {}

/// The menu by the clock: open, stop, quit.
pub fn tray_words() -> [&'static str; 3] {
    match language().as_str() {
        "it" => ["Apri Sigmund", "Ferma", "Esci"],
        "fr" => ["Ouvrir Sigmund", "Arrêter", "Quitter"],
        "es" => ["Abrir Sigmund", "Parar", "Salir"],
        _ => ["Open Sigmund", "Stop", "Quit"],
    }
}

#[cfg(windows)]
fn language() -> String {
    use windows_sys::Win32::Globalization::GetUserDefaultLocaleName;
    let mut name = [0u16; 85];
    // SAFETY: the buffer and its own length, as Windows asks for them.
    let long = unsafe { GetUserDefaultLocaleName(name.as_mut_ptr(), name.len() as i32) };
    if long < 3 { String::new() } else { String::from_utf16_lossy(&name[..2]).to_lowercase() }
}

#[cfg(not(windows))]
fn language() -> String {
    std::env::var("LANG").unwrap_or_default().chars().take(2).collect()
}
