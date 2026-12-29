mod film;
use sigmund_link::film::Film;
use std::path::PathBuf;
fn main() {
    let here = std::env::current_dir().unwrap();
    let t = here.join("apps").join("sigmund-server").join("test");
    let f = |n: &str| t.join(n);
    let all: Vec<(&str, Film, Vec<PathBuf>)> = vec![
        ("plain", Film { quiet: true, ..Film::default() }, vec![f("upright.mp4")]),
        ("sound", Film { start: 1.0, ..Film::default() }, vec![f("upright.mp4")]),
        ("shape", Film { shape: "4:5".into(), ..Film::default() }, vec![f("upright.mp4")]),
        ("whole", Film { shape: "1:1".into(), whole: true, seconds: 9.0, ..Film::default() }, vec![f("upright.mp4")]),
        ("side", Film { shape: "9:16".into(), ..Film::default() }, vec![f("sideways.mp4")]),
        ("still", Film { shape: "9:16".into(), seconds: 6.0, ..Film::default() }, vec![here.join("apps").join("sigmund-server").join("ui").join("sigmund.png"), f("upright.mp4")]),
    ];
    std::fs::create_dir_all(here.join("out")).unwrap();
    for way in ["both", "crop", "size", "same", "algo", "over"] { std::env::set_var("WAY", way);
    for (name, mut one, files) in all.clone() { if !["shape", "still"].contains(&name) { continue; }
        one.id = name.into();
        one.names = files.iter().map(|x| x.file_name().unwrap().to_string_lossy().into_owned()).collect();
        for end in ["mp4"] {
            let to = here.join("out").join(format!("{name}-{way}.{end}"));
            let at = std::time::Instant::now();
            let (o, i, t) = (one.clone(), files.clone(), to.clone());
            let got = std::thread::spawn(move || film::make(&o, &i, &t, &|| true)).join();
            eprintln!("== {way} {name} .{end}: {got:?} {} bytes, {:?}", std::fs::metadata(&to).map_or(0, |m| m.len()), at.elapsed());
        }
    }
    }
}
