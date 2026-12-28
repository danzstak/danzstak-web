// The window and the phone page share one look and one list of words, and DanzStak's own fonts. They are copied in here, so nothing is fetched while the
// app runs and no second copy is kept in the repository.
use std::{fs, path::Path};

fn main() {
    let (from, to) = (Path::new("../../../assets/fonts"), Path::new("../ui/fonts"));
    fs::create_dir_all(to).expect("ui/fonts");
    for name in ["archivo.woff2", "jetbrains-mono.woff2"] {
        fs::copy(from.join(name), to.join(name)).expect("DanzStak's fonts");
        println!("cargo:rerun-if-changed=../../../assets/fonts/{name}");
    }
    for name in ["sigmund-server.css", "sigmund-server-words.js", "sigmund-server-setup.js", "sigmund-server-desk.js", "sigmund-server-desk.css", "photo-fix.js"] {
        fs::copy(Path::new("../../../assets").join(name), Path::new("../ui").join(name)).expect("the shared look and words");
        println!("cargo:rerun-if-changed=../../../assets/{name}");
    }
    println!("cargo:rerun-if-env-changed=SIGMUND_API");
    tauri_build::try_build(tauri_build::Attributes::new().app_manifest(tauri_build::AppManifest::new().commands(&["shown", "pair", "stop", "start", "startup", "setup", "work", "danzstak"]))).expect("tauri build");
}
