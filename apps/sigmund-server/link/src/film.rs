//! What a changed video is made of, worked out before anything is drawn (docs/tasks/95-sigmund-makes-the-media.md part 3d; owner 28 Dec 2026: "Sigmund has all the resources on the
//! server to do this work"). DanzStak sends a few numbers and the names of files that lie in the Sigmund folder; there is no command, no path and no address in it.

use serde::{Deserialize, Serialize};

/// One line on the screen and what is drawn with it (part 3f). `n` is the picture in `names`, or -1; `logo` one of DanzStak's products; `clip` a piece of film from the app itself,
/// before the scene or, when `draw` says so, as the scene.
#[derive(Clone, Debug, Default, PartialEq, Deserialize, Serialize)]
#[serde(default)]
pub struct Scene {
    pub draw: String,
    pub words: String,
    pub n: i32,
    pub logo: String,
    pub clip: String,
}

/// Which colours, letters, places and moves this one has: numbers into the app's own lists.
#[derive(Clone, Debug, Default, PartialEq, Deserialize, Serialize)]
#[serde(default)]
pub struct Look {
    pub colour: u32,
    pub face: u32,
    pub place: u32,
    #[serde(rename = "move")]
    pub moves: u32,
    pub cut: u32,
    pub style: u32,
    pub seed: u32,
}

#[derive(Clone, Debug, Default, PartialEq, Deserialize, Serialize)]
#[serde(default)]
pub struct Film {
    pub id: String,
    /// Videos and pictures in the Sigmund folder, by their names on the list, in the order they play.
    pub names: Vec<String>,
    /// "9:16", "4:5", "1:1", "16:9", or nothing: the first one's own shape.
    pub shape: String,
    /// The whole picture with bars around it, instead of filling the shape.
    pub whole: bool,
    /// Seconds off the front and off the back.
    pub start: f64,
    pub end: f64,
    /// How long it has to be. Nothing: as long as it is. Longer than there is: it goes round again.
    pub seconds: f64,
    pub quiet: bool,
    /// One of the band's own songs to lay under it, by its name on the list (part 3e), and the second of the song it starts at. Nothing: no song.
    pub song: String,
    pub from: f64,
    /// The video keeps its own sound under the song. Otherwise the song takes its place.
    pub both: bool,
    /// A video that tells something: what is drawn, one scene after the other. Empty: one made of the files alone.
    pub scenes: Vec<Scene>,
    pub look: Look,
    pub title: String,
    pub act: String,
}

/// What the app can draw. The same list as in ui/sigmund-story.js; a test holds them together.
pub const DRAWS: [&str; 19] = ["type", "pulse", "wave", "city", "machine", "record", "kit", "map", "chat", "stage", "tunnel", "shop", "calendar", "radio", "road", "mixer", "photo", "logo", "clip"];
/// The logos and the pieces of film that lie in the app (app/build.rs, ui/clips). Nothing else is ever opened by a name that came from outside.
pub const LOGOS: [&str; 8] = ["epk", "stage", "sync", "newsletters", "bazaar", "signal", "sigmund", "danzstak"];
pub const CLIPS: [&str; 15] = ["sleeves", "needle", "spin", "lathe", "shine", "desk", "horn", "ring", "fountains", "glow", "road", "city", "bay", "neon", "rays"];

/// The mark a machine looks for in a film that was made with AI (docs/tasks/105-ai-label.md): an XMP box of its own, with IPTC's name for it. Players skip a box they don't know.
pub fn ai_mark() -> Vec<u8> {
    const XMP: [u8; 16] = [0xBE, 0x7A, 0xCF, 0xCB, 0x97, 0xA9, 0x42, 0xE8, 0x9C, 0x71, 0x99, 0x94, 0x91, 0xE3, 0xAF, 0xAC];
    let note = concat!(r#"<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description rdf:about="" xmlns:Iptc4xmpExt="http://iptc.org/std/Iptc4xmpExt/2008-02-29/" "#,
        r#"Iptc4xmpExt:DigitalSourceType="http://cv.iptc.org/newscodes/digitalsourcetype/compositeWithTrainedAlgorithmicMedia"/></rdf:RDF></x:xmpmeta>"#);
    let mut out = ((24 + note.len()) as u32).to_be_bytes().to_vec();
    out.extend(b"uuid");
    out.extend(XMP);
    out.extend(note.bytes());
    out
}

/// A story this app can draw: known drawings, short lines, pictures only, five seconds to three minutes.
pub fn story(film: &Film) -> bool {
    let picture = |name: &String| name.rsplit_once('.').is_some_and(|(_, kind)| ["jpg", "jpeg", "png", "webp", "gif"].contains(&kind.to_ascii_lowercase().as_str()));
    (1..=20).contains(&film.scenes.len()) && (5.0..=180.0).contains(&film.seconds) && film.names.len() <= MOST_FILES && film.names.iter().all(picture)
        && film.scenes.iter().all(|one| DRAWS.contains(&one.draw.as_str()) && one.words.chars().count() <= 120 && one.n < film.names.len() as i32
            && (one.logo.is_empty() && one.draw != "logo" || LOGOS.contains(&one.logo.as_str())) && (one.clip.is_empty() && one.draw != "clip" || CLIPS.contains(&one.clip.as_str())))
}

/// The song under a video of `want` seconds: stretches of the song, one after the other. One that is shorter goes round again from its beginning.
pub fn song(film: &Film, want: f64, long: f64) -> Result<Vec<(f64, f64)>, &'static str> {
    if !(film.from.is_finite() && film.from >= 0.0 && long.is_finite() && film.from + 0.5 <= long) {
        return Err("SONG");
    }
    let (mut line, mut left, mut from) = (Vec::new(), want, film.from);
    while left >= LEAST {
        if line.len() == MOST_PIECES {
            return Err("LONG");
        }
        let until = long.min(from + left);
        line.push((from, until));
        left -= until - from;
        from = 0.0;
    }
    Ok(line)
}

/// One file as it lies there. A picture has no length.
#[derive(Clone, Debug, PartialEq)]
pub struct Source {
    pub wide: u32,
    pub high: u32,
    pub long: Option<f64>,
}

/// One stretch of one file: `from` and `until` in seconds of that file; for a picture, how long it stands.
#[derive(Clone, Debug, PartialEq)]
pub struct Piece {
    pub source: usize,
    pub from: f64,
    pub until: f64,
}

#[derive(Clone, Debug, PartialEq)]
pub struct Plan {
    pub wide: u32,
    pub high: u32,
    pub pieces: Vec<Piece>,
    pub seconds: f64,
    pub bitrate: u32,
}

pub const MOST_FILES: usize = 20;
const MOST_PIECES: usize = 2000;
const STANDS: f64 = 4.0;
/// Less than this is not a stretch anybody sees.
const LEAST: f64 = 0.1;

/// The part of the picture that stays when it has to fill another shape: the middle. x, y, wide, high.
pub fn middle(source: &Source, wide: u32, high: u32) -> (u32, u32, u32, u32) {
    let (w, h) = (source.wide as f64, source.high as f64);
    let k = (w / wide as f64).min(h / high as f64);
    let even = |n: f64| ((n as u32) & !1).max(2);
    let (cw, ch) = (even(wide as f64 * k).min(source.wide), even(high as f64 * k).min(source.high));
    ((source.wide - cw) / 2, (source.high - ch) / 2, cw, ch)
}

/// Filling the shape with this one would cut off more than a fifth of it: a name at the edge, half a poster. Among several files it is shown whole instead.
pub fn cuts(source: &Source, wide: u32, high: u32) -> bool {
    let (_, _, w, h) = middle(source, wide, high);
    ((w as f64 / source.wide as f64) * (h as f64 / source.high as f64)) < 0.8
}

/// Everything they asked for gets its share of the seconds: the short ones whole, the long ones the same part each.
fn shares(longs: &[f64], want: f64) -> Vec<f64> {
    let (mut out, mut left, mut open) = (longs.to_vec(), want, longs.len());
    let mut order: Vec<usize> = (0..longs.len()).collect();
    order.sort_by(|a, b| longs[*a].total_cmp(&longs[*b]));
    for one in order {
        out[one] = longs[one].min(left / open as f64);
        left -= out[one];
        open -= 1;
    }
    out
}

pub fn plan(film: &Film, sources: &[Source]) -> Result<Plan, &'static str> {
    if sources.is_empty() || sources.len() > MOST_FILES || sources.len() != film.names.len() || sources.iter().any(|one| one.wide < 2 || one.high < 2 || one.long.is_some_and(|long| !(long.is_finite() && long > 0.0))) {
        return Err("FILE");
    }
    if [film.start, film.end, film.seconds].iter().any(|n| !n.is_finite() || *n < 0.0) {
        return Err("TIME");
    }
    let (wide, high) = match film.shape.as_str() {
        "9:16" => (1080, 1920),
        "4:5" => (1080, 1350),
        "1:1" => (1080, 1080),
        "16:9" => (1920, 1080),
        _ => {
            let first = sources.iter().find(|one| one.long.is_some()).unwrap_or(&sources[0]);
            let k = (1920.0 / first.wide.max(first.high) as f64).min(1.0);
            let even = |n: u32| (((n as f64 * k).round() as u32) & !1).max(2);
            (even(first.wide), even(first.high))
        }
    };
    // Pictures share what the videos leave of the length they asked for.
    let filmed: f64 = sources.iter().filter_map(|one| one.long).sum();
    let pictures = sources.iter().filter(|one| one.long.is_none()).count();
    let share = (film.seconds + film.start + film.end - filmed) / pictures.max(1) as f64;
    let stands = if film.seconds > 0.0 && share >= 1.0 { share } else { STANDS };
    let (mut line, mut at) = (Vec::new(), 0.0);
    let all: f64 = sources.iter().map(|one| one.long.unwrap_or(stands)).sum();
    for (source, one) in sources.iter().enumerate() {
        let long = one.long.unwrap_or(stands);
        let (from, until) = ((film.start - at).max(0.0), (all - film.end - at).min(long));
        if until - from >= LEAST {
            line.push(Piece { source, from, until });
        }
        at += long;
    }
    let had: f64 = line.iter().map(|one| one.until - one.from).sum();
    if line.len() > 1 && film.seconds > 0.0 && film.seconds < had {
        let longs: Vec<f64> = line.iter().map(|one| one.until - one.from).collect();
        for (one, long) in line.iter_mut().zip(shares(&longs, film.seconds)) {
            one.until = one.from + long;
        }
        line.retain(|one| one.until - one.from >= LEAST);
    }
    if had < 0.5 {
        return Err("SHORT");
    }
    let want = if film.seconds > 0.0 { film.seconds } else { had };
    let (mut pieces, mut left) = (Vec::new(), want);
    for piece in line.iter().cycle() {
        if left < LEAST {
            break;
        }
        if pieces.len() == MOST_PIECES {
            return Err("LONG");
        }
        let long = (piece.until - piece.from).min(left);
        pieces.push(Piece { until: piece.from + long, ..piece.clone() });
        left -= long;
    }
    // Small enough to go to their Page in one go for as long as that can look good; a longer one is just bigger.
    let bitrate = (52.0 * 1024.0 * 1024.0 * 8.0 / want - 160_000.0).clamp(3_000_000.0, 8_000_000.0) as u32;
    Ok(Plan { wide, high, pieces, seconds: want, bitrate })
}

/// What the new one is called: the first one's name, its shape and its length. The one it was made from is never written over.
pub fn called(film: &Film, plan: &Plan) -> String {
    let first = film.names.first().map(|name| name.rsplit('/').next().unwrap_or(name)).unwrap_or("video");
    let stem = if film.title.is_empty() { first.rsplit_once('.').map_or(first, |(stem, _)| stem) } else { film.title.as_str() };
    let stem: String = stem.chars().take(60).collect();
    let shape = if film.shape.is_empty() { String::new() } else { format!(" {}", film.shape.replace(':', "x")) };
    let song = film.song.rsplit('/').next().unwrap_or_default();
    let song: String = song.rsplit_once('.').map_or(song, |(stem, _)| stem).chars().take(25).collect();
    let song = if song.is_empty() { song } else { format!(" + {}", song.trim()) };
    format!("{stem}{shape}{song} {}s.mp4", plan.seconds.round().max(1.0) as u64)
}

#[cfg(test)]
mod tests {
    use super::*;
    fn film(names: usize) -> Film {
        Film { id: "f".into(), names: (0..names).map(|n| format!("video/seven judges {n}.mp4")).collect(), ..Film::default() }
    }
    fn upright(long: f64) -> Source {
        Source { wide: 1080, high: 1920, long: Some(long) }
    }
    fn long(plan: &Plan) -> f64 {
        plan.pieces.iter().map(|one| one.until - one.from).sum()
    }

    #[test]
    fn a_new_shape_keeps_the_middle_and_the_whole_length() {
        let film = Film { shape: "4:5".into(), ..film(1) };
        let plan = plan(&film, &[upright(15.0)]).unwrap();
        assert_eq!((plan.wide, plan.high, long(&plan)), (1080, 1350, 15.0));
        assert_eq!(middle(&upright(15.0), 1080, 1350), (0, 285, 1080, 1350));
        assert_eq!(middle(&Source { wide: 1920, high: 1080, long: None }, 1080, 1080), (420, 0, 1080, 1080));
        assert_eq!(called(&film, &plan), "seven judges 0 4x5 15s.mp4");
    }

    #[test]
    fn it_is_cut_from_both_ends_shortened_and_goes_round_again() {
        let cut = plan(&Film { start: 5.0, end: 2.0, ..film(1) }, &[upright(15.0)]).unwrap();
        assert_eq!(cut.pieces, [Piece { source: 0, from: 5.0, until: 13.0 }]);
        assert_eq!(plan(&Film { seconds: 6.0, start: 1.0, ..film(1) }, &[upright(15.0)]).unwrap().pieces, [Piece { source: 0, from: 1.0, until: 7.0 }]);
        let round = plan(&Film { seconds: 40.0, ..film(1) }, &[upright(15.0)]).unwrap();
        assert_eq!((round.pieces.len(), long(&round)), (3, 40.0));
        assert_eq!(plan(&Film { start: 15.0, ..film(1) }, &[upright(15.0)]), Err("SHORT"));
        // Any length: it is their machine.
        assert_eq!(plan(&Film { seconds: 3600.0, ..film(1) }, &[upright(15.0)]).unwrap().pieces.len(), 240);
        assert_eq!(plan(&Film { seconds: 1e9, ..film(1) }, &[upright(15.0)]), Err("LONG"));
    }

    #[test]
    fn several_play_after_each_other_and_pictures_share_the_time() {
        let two = plan(&Film { start: 12.0, ..film(2) }, &[upright(10.0), upright(8.0)]).unwrap();
        assert_eq!(two.pieces, [Piece { source: 1, from: 2.0, until: 8.0 }]);
        let still = Source { wide: 4000, high: 3001, long: None };
        let show = plan(&Film { seconds: 15.0, ..film(3) }, &[still.clone(), still.clone(), still.clone()]).unwrap();
        assert_eq!((show.wide, show.high, show.pieces.len(), show.pieces[2].until), (1920, 1440, 3, 5.0));
        assert_eq!(long(&plan(&Film { seconds: 20.0, ..film(2) }, &[still, upright(8.0)]).unwrap()), 20.0);
    }

    #[test]
    fn every_file_they_asked_for_is_in_it() {
        // 29 Dec 2026: "still9" was asked for and never came, because the ones before it filled the seconds.
        let four = plan(&Film { seconds: 20.0, ..film(4) }, &[upright(15.0), upright(15.0), upright(3.0), upright(15.0)]).unwrap();
        assert_eq!(four.pieces.iter().map(|one| one.source).collect::<Vec<_>>(), [0, 1, 2, 3]);
        assert!((long(&four) - 20.0).abs() < 0.001 && four.pieces[2].until == 3.0);
        let still = Source { wide: 1080, high: 1080, long: None };
        let last = plan(&Film { seconds: 15.0, ..film(2) }, &[upright(15.0), still]).unwrap();
        assert_eq!(last.pieces.len(), 2);
        // The wide one on an upright film keeps the band's name: whole, with bars.
        assert!(cuts(&Source { wide: 1920, high: 1080, long: None }, 1080, 1920) && !cuts(&upright(3.0), 1080, 1920) && !cuts(&Source { wide: 1080, high: 1350, long: None }, 1080, 1250));
    }

    #[test]
    fn the_mark_is_one_whole_box() {
        let mark = ai_mark();
        assert_eq!(u32::from_be_bytes(mark[..4].try_into().unwrap()) as usize, mark.len());
        assert_eq!(&mark[4..8], b"uuid");
        assert!(String::from_utf8_lossy(&mark[24..]).contains("compositeWithTrainedAlgorithmicMedia"));
    }

    #[test]
    fn a_story_is_only_what_this_app_can_draw() {
        let scene = |draw: &str| Scene { draw: draw.into(), words: "Out on the road.".into(), n: -1, ..Scene::default() };
        let told: Film = serde_json::from_str(r#"{"id":"s1","names":[],"shape":"9:16","seconds":20,"title":"Out There","look":{"colour":3,"move":4,"seed":99},"scenes":[{"draw":"road","words":"Out on the road.","n":-1},{"draw":"stage","words":"Doors at eight.","n":-1}]}"#).unwrap();
        assert!(story(&told) && told.look.moves == 4 && serde_json::to_value(&told).unwrap()["look"]["move"] == 4);
        for bad in [Film { scenes: vec![scene("hologram")], ..told.clone() }, Film { scenes: vec![], ..told.clone() }, Film { seconds: 600.0, ..told.clone() }, Film { names: vec!["video/a.mp4".into()], ..told.clone() }, Film { scenes: vec![Scene { n: 0, ..scene("photo") }], ..told.clone() }] {
            assert!(!story(&bad));
        }
        for (one, good) in [(Scene { logo: "epk".into(), clip: "needle".into(), ..scene("logo") }, true), (Scene { clip: "road".into(), ..scene("clip") }, true), (scene("logo"), false), (scene("clip"), false), (Scene { logo: "../x".into(), ..scene("logo") }, false), (Scene { clip: "https://x".into(), ..scene("road") }, false)] {
            assert_eq!(story(&Film { scenes: vec![one], ..told.clone() }), good);
        }
        let plan = plan(&Film { names: vec!["x.mp4".into()], ..told.clone() }, &[upright(20.0)]).unwrap();
        assert_eq!(called(&told, &plan), "Out There 9x16 20s.mp4");
    }

    #[test]
    fn a_song_covers_the_whole_video_and_goes_round_again() {
        let with = Film { song: "Rust Choir/Night Tram.mp3".into(), from: 60.0, ..film(1) };
        assert_eq!(song(&with, 15.0, 240.0).unwrap(), [(60.0, 75.0)]);
        assert_eq!(song(&with, 15.0, 70.0).unwrap(), [(60.0, 70.0), (0.0, 5.0)]);
        assert_eq!(song(&with, 15.0, 60.0), Err("SONG"));
        assert_eq!(song(&Film { from: f64::NAN, ..with.clone() }, 15.0, 60.0), Err("SONG"));
        assert_eq!(called(&with, &plan(&with, &[upright(15.0)]).unwrap()), "seven judges 0 + Night Tram 15s.mp4");
    }

    #[test]
    fn nonsense_makes_nothing_and_a_minute_still_fits_their_page() {
        assert_eq!(plan(&film(1), &[]), Err("FILE"));
        assert_eq!(plan(&Film { start: f64::NAN, ..film(1) }, &[upright(3.0)]), Err("TIME"));
        assert_eq!(plan(&film(1), &[Source { wide: 0, high: 10, long: None }]), Err("FILE"));
        let minute = plan(&film(1), &[upright(60.0)]).unwrap();
        assert!(minute.bitrate as f64 / 8.0 * 60.0 < 58.0 * 1024.0 * 1024.0);
    }
}
