//! A video that tells something is drawn by the app's own window (ui/sigmund-story.js) and handed back here in pieces (docs/tasks/95-sigmund-makes-the-media.md part 3f).
//! The window gets one story at a time: its lines, a few numbers, and the pictures it names, which laptop.rs found on the list. It can write nothing but this one film.

use sigmund_link::film::Film;
use std::{fs, io::Write, path::{Path, PathBuf}, sync::{Mutex, MutexGuard}, time::{Duration, Instant}};

struct Job {
    film: Film,
    pictures: Vec<PathBuf>,
    song: Option<PathBuf>,
    from: Option<f64>,
    to: PathBuf,
    pieces: u32,
    size: usize,
    done: Option<bool>,
    seen: Instant,
}

/// The one story that is being drawn, if there is one.
#[derive(Default)]
pub struct Stage(Mutex<Option<Job>>);

/// No sign of life from the window for this long: it won't come any more.
const GONE: Duration = Duration::from_secs(90);
/// A song bigger than this isn't listened to: the film is made without its beat.
const SONG: u64 = 120 * 1024 * 1024;
/// Three minutes at the drawing's own rate, twice over.
const MOST: usize = 400 * 1024 * 1024;

impl Stage {
    fn job(&self) -> MutexGuard<'_, Option<Job>> {
        self.0.lock().unwrap_or_else(|broken| broken.into_inner())
    }
    pub fn story(&self) -> Option<Film> {
        let mut job = self.job();
        let job = job.as_mut().filter(|job| job.done.is_none())?;
        job.seen = Instant::now();
        Some(job.film.clone())
    }
    pub fn picture(&self, id: &str, n: usize) -> Option<Vec<u8>> {
        let path = {
            let mut job = self.job();
            let job = job.as_mut().filter(|job| job.film.id == id)?;
            job.seen = Instant::now();
            job.pictures.get(n)?.clone()
        };
        fs::read(path).ok()
    }
    pub fn song(&self, id: &str) -> Option<Vec<u8>> {
        let path = {
            let mut job = self.job();
            let job = job.as_mut().filter(|job| job.film.id == id)?;
            job.seen = Instant::now();
            job.song.clone()?
        };
        fs::metadata(&path).ok().filter(|file| file.len() <= SONG)?;
        fs::read(path).ok()
    }
    /// Piece 1, 2, 3 of the film, in order. No bytes: "still wanted?" (0 of 0), or "it can't be drawn" (1 of 0). The answer says whether to go on.
    pub fn drawn(&self, id: &str, piece: u32, pieces: u32, bytes: &[u8], from: Option<f64>) -> bool {
        let mut job = self.job();
        let Some(job) = job.as_mut().filter(|job| job.film.id == id && job.done.is_none()) else { return false };
        job.seen = Instant::now();
        if pieces == 0 {
            if piece > 0 {
                job.done = Some(false);
            }
            return piece == 0;
        }
        let first = piece == 1 && job.pieces == 0;
        job.size += bytes.len();
        let open = || if first { fs::File::create(&job.to) } else { fs::OpenOptions::new().append(true).open(&job.to) };
        if piece != job.pieces + 1 || piece > pieces || job.size > MOST || open().and_then(|mut file| file.write_all(bytes)).is_err() {
            job.done = Some(false);
            return false;
        }
        job.pieces = piece;
        job.from = from.filter(|at| at.is_finite() && (0.0..86400.0).contains(at));
        if piece == pieces {
            job.done = Some(true);
        }
        true
    }
    /// Waits here until the window has drawn it into `to`, and says where in the song it starts. None: a Stop came in between.
    pub fn draw(&self, film: &Film, pictures: Vec<PathBuf>, song: Option<PathBuf>, to: &Path, call: &dyn Fn(), on: &dyn Fn() -> bool) -> Option<Result<Option<f64>, &'static str>> {
        *self.job() = Some(Job { film: film.clone(), pictures, song, from: None, to: to.into(), pieces: 0, size: 0, done: None, seen: Instant::now() });
        let mut called: Option<Instant> = None;
        let got = loop {
            if !on() {
                break None;
            }
            // Called again now and then: the window may not have been ready the first time, and it takes a story up only once.
            if called.is_none_or(|at| at.elapsed() > Duration::from_secs(5)) {
                call();
                called = Some(Instant::now());
            }
            let (done, gone, from) = self.job().as_ref().map_or((Some(false), true, None), |job| (job.done, job.seen.elapsed() > GONE, job.from));
            match done {
                Some(true) => break Some(Ok(from)),
                Some(false) => break Some(Err("MAKE")),
                None if gone => break Some(Err("MAKE")),
                None => std::thread::sleep(Duration::from_millis(250)),
            }
        };
        *self.job() = None;
        got
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn stage(to: &Path) -> Stage {
        let film = Film { id: "a1".into(), ..Film::default() };
        Stage(Mutex::new(Some(Job { film, pictures: vec![], song: None, from: None, to: to.into(), pieces: 0, size: 0, done: None, seen: Instant::now() })))
    }

    #[test]
    fn the_film_comes_in_order_and_only_for_the_story_that_waits() {
        let to = std::env::temp_dir().join(format!("sigmund-test-{}.mp4", std::process::id()));
        let here = stage(&to);
        assert_eq!(here.story().unwrap().id, "a1");
        assert!(here.drawn("a1", 0, 0, b"", None) && !here.drawn("b2", 1, 2, b"x", None));
        assert!(here.drawn("a1", 1, 2, b"one", None) && here.drawn("a1", 2, 2, b"two", Some(61.5)));
        assert_eq!(here.job().as_ref().unwrap().from, Some(61.5));
        assert!(here.song("a1").is_none());
        assert_eq!(fs::read(&to).unwrap(), b"onetwo");
        assert!(here.story().is_none() && !here.drawn("a1", 3, 3, b"more", None) && here.picture("a1", 0).is_none());
        let jumped = stage(&to);
        assert!(!jumped.drawn("a1", 2, 2, b"two", None) && jumped.story().is_none());
        let failed = stage(&to);
        assert!(!failed.drawn("a1", 1, 0, b"", None) && failed.story().is_none());
        let _ = fs::remove_file(&to);
    }

    #[test]
    fn a_stop_ends_the_wait() {
        let called = std::cell::Cell::new(0);
        let here = Stage::default();
        assert!(here.draw(&Film::default(), vec![], None, Path::new("x"), &|| called.set(1), &|| called.get() == 0).is_none());
        assert!(here.story().is_none() && called.get() == 1);
    }
}
