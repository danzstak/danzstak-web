// Sigmund Server for Windows: the link and Stop (docs/tasks/88-sigmund-server-link.md), and setting him up (89-sigmund-server-setup.md). It calls DanzStak every few seconds and listens to nobody.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod film;
mod laptop;
mod story;

use laptop::{Api, File, Store, Went};
use serde_json::{json, Value};
use sigmund_link::{clean_code, Link, Net, Paired, Shown};
use std::sync::{Arc, Condvar, Mutex, MutexGuard};
use std::time::{Duration, Instant};
use tauri::{menu::MenuBuilder, tray::TrayIconBuilder, AppHandle, Manager, State, WindowEvent};

const VERSION: &str = env!("CARGO_PKG_VERSION");

struct Sigmund {
    link: Mutex<Link>,
    /// True when there is something to say now rather than at the next turn.
    now: Mutex<bool>,
    wake: Condvar,
    api: Api,
    stage: story::Stage,
}

impl Sigmund {
    fn link(&self) -> MutexGuard<'_, Link> {
        self.link.lock().unwrap_or_else(|broken| broken.into_inner())
    }
    fn hurry(&self) {
        *self.now.lock().unwrap_or_else(|broken| broken.into_inner()) = true;
        self.wake.notify_all();
    }
    fn rest(&self, seconds: u64) {
        let now = self.now.lock().unwrap_or_else(|broken| broken.into_inner());
        let (mut now, _) = self.wake.wait_timeout_while(now, Duration::from_secs(seconds), |now| !*now).unwrap_or_else(|broken| broken.into_inner());
        *now = false;
    }
    /// One question and its answer. The network is never waited for while the link is locked, so Stop always answers at once.
    fn turn(&self) -> u64 {
        let ask = self.link().ask();
        match ask {
            Some(ask) => {
                let got = ask.send(&self.api);
                self.link().take(&ask, got, Instant::now())
            }
            None => 60,
        }
    }
}

type App<'a> = State<'a, Arc<Sigmund>>;

/// What the window shows, and whether Windows will start him after a restart.
#[derive(serde::Serialize)]
struct Seen {
    #[serde(flatten)]
    link: Shown,
    starts: bool,
}

fn seen(app: &App) -> Seen {
    Seen { link: app.link().shown(Instant::now()), starts: laptop::starts_with_windows() }
}

#[tauri::command]
fn shown(app: App) -> Seen {
    seen(&app)
}

#[tauri::command]
fn stop(app: App) -> Seen {
    app.link().stop();
    app.hurry();
    seen(&app)
}

#[tauri::command]
fn start(app: App) -> Seen {
    app.link().start(Instant::now());
    app.hurry();
    seen(&app)
}

/// "Start me with Windows", pressed in the window by a person.
#[tauri::command]
fn startup(app: App) -> Seen {
    laptop::switch_on();
    seen(&app)
}

#[tauri::command(async)]
fn pair(app: App, code: String) -> &'static str {
    if app.link().paired() {
        return "yes";
    }
    let got = app.api.post("/machine/pair", None, &json!({ "code": clean_code(&code), "name": laptop::name(), "version": VERSION }));
    let done = app.link().pair(got);
    match done {
        Paired::Yes => {
            // From now on he comes back by himself when Windows starts.
            laptop::start_with_windows(true);
            app.hurry();
            "yes"
        }
        Paired::WrongCode => "code",
        Paired::NoSignal => "signal",
        Paired::Closed => "closed",
        Paired::NoVault => "vault",
    }
}

/// One answer from the band while he is set up. The key stays here; the window gets the next screen, or one word on what went wrong.
#[tauri::command(async)]
fn setup(app: App, answer: Value) -> Value {
    let ask = app.link().tell(&answer);
    let mut problem = String::new();
    if let Some(ask) = ask {
        let got = ask.send(&app.api);
        problem = match &got {
            None => "SIGNAL".into(),
            Some((_, said)) => ["problem", "code"].iter().find_map(|word| said.get(word).and_then(Value::as_str)).unwrap_or_default().into(),
        };
        app.link().take(&ask, got, Instant::now());
    }
    json!({ "now": seen(&app), "problem": problem })
}

/// One job from the window. The key stays here; what comes back is the status and DanzStak's answer, or 0 when nothing was asked or heard.
#[tauri::command(async)]
fn work(app: App, job: Value) -> Value {
    let ask = app.link().work(&job, Instant::now());
    match ask.and_then(|ask| ask.send(&app.api)) {
        Some((status, data)) => json!({ "status": status, "data": data }),
        None => json!({ "status": 0, "data": {} }),
    }
}

/// The story that waits to be drawn, for the window (ui/sigmund-story.js).
#[tauri::command]
fn story(app: App) -> Option<sigmund_link::film::Film> {
    app.stage.story()
}

/// One of the pictures that story names, by its number in the story.
#[tauri::command(async)]
fn story_picture(app: App, id: String, n: usize) -> Result<tauri::ipc::Response, ()> {
    app.stage.picture(&id, n).map(tauri::ipc::Response::new).ok_or(())
}

/// The song that goes under it, so the window can hear its beat. It stays on this laptop.
#[tauri::command(async)]
fn story_song(app: App, id: String) -> Result<tauri::ipc::Response, ()> {
    app.stage.song(&id).map(tauri::ipc::Response::new).ok_or(())
}

/// The drawn film, piece by piece. It answers whether to go on.
#[tauri::command(async)]
fn story_drawn(app: App, request: tauri::ipc::Request<'_>) -> bool {
    let head = |name: &str| request.headers().get(name).and_then(|said| said.to_str().ok()).unwrap_or_default().to_string();
    let bytes: std::borrow::Cow<[u8]> = match request.body() {
        tauri::ipc::InvokeBody::Raw(bytes) => bytes.into(),
        tauri::ipc::InvokeBody::Json(list) => serde_json::from_value::<Vec<u8>>(list.clone()).unwrap_or_default().into(),
    };
    match (head("x-piece").parse(), head("x-pieces").parse()) {
        (Ok(piece), Ok(pieces)) => app.stage.drawn(&head("x-story"), piece, pieces, &bytes, head("x-from").parse().ok()),
        _ => false,
    }
}

#[tauri::command]
fn danzstak() {
    laptop::open_danzstak();
}

fn open(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.show();
        let _ = window.unminimize();
        let _ = window.set_focus();
    }
}

fn main() {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let by_windows = args.iter().any(|arg| laptop::BY_WINDOWS.contains(&arg.as_str()));
    let link = Link::new(Box::new(Store), Box::new(File::new()), &laptop::random(), VERSION, by_windows);
    let sigmund = Arc::new(Sigmund { link: Mutex::new(link), now: Mutex::new(false), wake: Condvar::new(), api: Api::new(), stage: story::Stage::default() });

    // The uninstaller asks for this: tell DanzStak he stopped, then leave nothing on the laptop. No window.
    if args.iter().any(|arg| arg == "--forget") {
        sigmund.link().stop();
        sigmund.turn();
        sigmund.link().forget();
        laptop::start_with_windows(false);
        return;
    }
    // The installer set him to start with Windows. A line that is gone or points elsewhere is put right at every start; the switch in Windows' settings is left alone.
    if sigmund.link().paired() {
        laptop::start_with_windows(true);
    }

    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _, _| open(app)))
        .manage(sigmund.clone())
        .invoke_handler(tauri::generate_handler![shown, pair, stop, start, startup, setup, work, danzstak, story, story_picture, story_song, story_drawn])
        .setup(move |app| {
            let words = laptop::tray_words();
            let menu = MenuBuilder::new(app).text("open", words[0]).text("stop", words[1]).separator().text("quit", words[2]).build()?;
            let mut tray = TrayIconBuilder::with_id("sigmund").tooltip("Sigmund Server").menu(&menu).show_menu_on_left_click(true).on_menu_event(|app, event| match event.id().as_ref() {
                "open" => open(app),
                "stop" => {
                    let sigmund = app.state::<Arc<Sigmund>>();
                    sigmund.link().stop();
                    sigmund.hurry();
                }
                "quit" => app.exit(0),
                _ => {}
            });
            if let Some(icon) = app.default_window_icon() {
                tray = tray.icon(icon.clone());
            }
            // Right after signing in Windows may not have its icons by the clock yet. He works without one, and opening him again shows the window.
            let _ = tray.build(app);
            // Also when Windows started him: the laptop is his, and nobody should have to guess whether he came back.
            open(app.handle());
            // Files from the phone have a thread of their own, so a big one never holds up Stop.
            let files = sigmund.clone();
            std::thread::spawn(move || loop {
                let next = files.link().coming(Instant::now());
                let Some(one) = next else {
                    std::thread::sleep(Duration::from_secs(2));
                    continue;
                };
                if files.api.fetch(&one, &|| files.link().may_work(Instant::now())).is_some() {
                    files.link().got(&one.id);
                    files.hurry();
                } else {
                    // Not now: tried again, with the address the next call brings.
                    std::thread::sleep(Duration::from_secs(20));
                }
            });
            // A video is made on a thread of its own: it can take a while, and nothing else waits for it.
            let films = sigmund.clone();
            let window = app.handle().clone();
            std::thread::spawn(move || loop {
                let next = films.link().filming(Instant::now());
                let Some(one) = next else {
                    std::thread::sleep(Duration::from_secs(2));
                    continue;
                };
                let act = films.link().band();
                let on = || films.link().may_work(Instant::now());
                // The window draws a story, also when it is put away. Only this one line is ever run in it from here.
                let call = || {
                    if let Some(window) = window.get_webview_window("main") {
                        let _ = window.eval("window.sigmundStory?.start()");
                    }
                };
                let draw = |film: &sigmund_link::film::Film, pictures: Vec<std::path::PathBuf>, song: Option<std::path::PathBuf>, to: &std::path::Path| films.stage.draw(film, pictures, song, to, &call, &on);
                if let Some(made) = laptop::film(&one, &act, &draw, &on) {
                    // The folder goes with it, so DanzStak knows the new one the moment it hears of it.
                    let inside = laptop::inside(&act);
                    films.link().inside(inside);
                    films.link().filmed(&one.id, made);
                    films.hurry();
                } else {
                    std::thread::sleep(Duration::from_secs(5));
                }
            });
            // What is in the Sigmund folder, and the file from it that the band asked for, on a thread of their own too.
            let folder = sigmund.clone();
            std::thread::spawn(move || loop {
                let on = || folder.link().may_work(Instant::now());
                if on() {
                    let act = folder.link().band();
                    let inside = laptop::inside(&act);
                    if folder.link().inside(inside) {
                        folder.hurry();
                    }
                }
                // A press release from the chat: laid out here, then said back.
                let paper = folder.link().pressing(Instant::now());
                if let Some(one) = paper {
                    if laptop::press(&one).is_some() {
                        folder.link().pressed(&one.id);
                        folder.hurry();
                    } else {
                        std::thread::sleep(Duration::from_secs(20));
                    }
                }
                let next = folder.link().going(Instant::now());
                let Some(one) = next else {
                    std::thread::sleep(Duration::from_secs(3));
                    continue;
                };
                match folder.api.send(&one, &on) {
                    Went::NotNow => std::thread::sleep(Duration::from_secs(20)),
                    went => {
                        folder.link().gone(&one.id, matches!(went, Went::Whole));
                        folder.hurry();
                    }
                }
            });
            std::thread::spawn(move || {
                let mut was = false;
                loop {
                    let wait = sigmund.turn();
                    let (paired, works) = {
                        let link = sigmund.link();
                        (link.paired(), link.may_work(Instant::now()))
                    };
                    laptop::stay_awake(works);
                    // A page the band asked for in the chat. Said back at once, so the phone knows it is there.
                    let page = sigmund.link().opening(Instant::now());
                    if let Some((id, address)) = page {
                        if laptop::open_page(address) {
                            sigmund.link().opened(&id);
                            sigmund.hurry();
                        }
                    }
                    if was && !paired {
                        // Taken off from the phone: he no longer starts with Windows either.
                        laptop::start_with_windows(false);
                    }
                    was = paired;
                    sigmund.rest(wait);
                }
            });
            Ok(())
        })
        // The X only puts the window away. He goes on; the icon by the clock opens it again.
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                api.prevent_close();
                let _ = window.hide();
            }
        })
        .run(tauri::generate_context!())
        .expect("Sigmund Server could not open");
}
