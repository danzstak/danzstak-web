// The window and the phone page share one look and one list of words, and DanzStak's own fonts. They are copied in here, so nothing is fetched while the
// app runs and no second copy is kept in the repository.
use std::{fs, path::Path};

fn main() {
    let (from, to) = (Path::new("../../../assets/fonts"), Path::new("../ui/fonts"));
    fs::create_dir_all(to).expect("ui/fonts");
    for name in ["archivo.woff2", "jetbrains-mono.woff2", "anton.woff2", "syne.woff2", "oswald.woff2", "special-elite.woff2"] {
        fs::copy(from.join(name), to.join(name)).expect("DanzStak's fonts");
        println!("cargo:rerun-if-changed=../../../assets/fonts/{name}");
    }
    for name in ["sigmund-server.css", "sigmund-server-words.js", "sigmund-server-setup.js", "sigmund-server-desk.js", "sigmund-server-desk.css", "photo-fix.js"] {
        fs::copy(Path::new("../../../assets").join(name), Path::new("../ui").join(name)).expect("the shared look and words");
        println!("cargo:rerun-if-changed=../../../assets/{name}");
    }
    // The logo at the end of every video he tells.
    fs::copy("../../../assets/danzstak-logo-640.webp", "../ui/danzstak-logo.webp").expect("the logo");
    println!("cargo:rerun-if-changed=../../../assets/danzstak-logo-640.webp");
    // DanzStak's products, each by its own logo as it is on the site.
    fs::create_dir_all("../ui/logos").expect("ui/logos");
    for (name, from) in [("epk", "products/epk-icon-512.png"), ("stage", "products/stage-icon-512.png"), ("sync", "sync-icon-512.png"), ("newsletters", "products/newsletters-icon-512.png"), ("bazaar", "bazaar/the-bazaar-logo.png"), ("signal", "signal/the-signal-mark.png"), ("sigmund", "sigmund-shortcut-512.png")] {
        fs::copy(Path::new("../../../assets").join(from), Path::new("../ui/logos").join(format!("{name}.png"))).expect("the products' logos");
        println!("cargo:rerun-if-changed=../../../assets/{from}");
    }
    println!("cargo:rerun-if-env-changed=SIGMUND_API");
    tauri_build::try_build(tauri_build::Attributes::new().app_manifest(tauri_build::AppManifest::new().commands(&["shown", "pair", "stop", "start", "startup", "setup", "work", "danzstak", "story", "story_picture", "story_song", "story_drawn"]))).expect("tauri build");
}
