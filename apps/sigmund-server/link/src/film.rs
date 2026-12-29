//! What a changed video is made of, worked out before anything is drawn (docs/tasks/95-sigmund-makes-the-media.md part 3d; owner 28 Dec 2026: "Sigmund has all the resources on the
//! server to do this work"). DanzStak sends a few numbers and the names of files that lie in the Sigmund folder; there is no command, no path and no address in it.

use serde::Deserialize;

#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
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
    let stem: String = first.rsplit_once('.').map_or(first, |(stem, _)| stem).chars().take(60).collect();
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
