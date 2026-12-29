//! Makes and changes videos with what Windows itself brings (Windows.Media.Editing, Windows 10 and 11): nothing to download, nothing to license, no program started, no command.
//! Only the files laptop.rs hands over are read, and only `part` is written.

use sigmund_link::film::{Film, Plan};
use std::path::{Path, PathBuf};

#[cfg(not(windows))]
pub fn make(_: &Film, _: &[PathBuf], _: &Path, _: &dyn Fn() -> bool) -> Result<Option<Plan>, &'static str> {
    Err("HERE")
}

#[cfg(windows)]
pub use here::make;

#[cfg(windows)]
mod here {
    use super::*;
    use sigmund_link::film::{middle, plan, Source};
    use std::time::Duration;
    use windows_future::AsyncStatus;
    use windows::{
        core::{Result as Win, HSTRING},
        Foundation::{Rect, TimeSpan},
        Media::{
            Editing::{MediaClip, MediaComposition, MediaOverlay, MediaOverlayLayer, MediaTrimmingPreference},
            MediaProperties::{MediaEncodingProfile, VideoEncodingQuality},
            Transcoding::TranscodeFailureReason,
        },
        Storage::{CreationCollisionOption, StorageFile, StorageFolder},
        UI::Color,
    };

    const TICKS: f64 = 10_000_000.0;
    fn span(seconds: f64) -> TimeSpan {
        TimeSpan { Duration: (seconds * TICKS).round() as i64 }
    }

    /// The size as it is seen: a phone's upright video lies on its side in the file, with a note to turn it.
    fn look(path: &Path) -> Win<(StorageFile, Source)> {
        let file = StorageFile::GetFileFromPathAsync(&HSTRING::from(path))?.join()?;
        let kind = path.extension().and_then(|kind| kind.to_str()).unwrap_or_default().to_ascii_lowercase();
        if matches!(kind.as_str(), "mp4" | "mov" | "m4v" | "webm") {
            let about = file.Properties()?.GetVideoPropertiesAsync()?.join()?;
            let turned = matches!(about.Orientation()?.0, 90 | 270);
            let (wide, high) = if turned { (about.Height()?, about.Width()?) } else { (about.Width()?, about.Height()?) };
            Ok((file, Source { wide, high, long: Some(about.Duration()?.Duration as f64 / TICKS) }))
        } else {
            let about = file.Properties()?.GetImagePropertiesAsync()?.join()?;
            let turned = matches!(about.Orientation()?.0, 5..=8);
            let (wide, high) = if turned { (about.Height()?, about.Width()?) } else { (about.Width()?, about.Height()?) };
            Ok((file, Source { wide, high, long: None }))
        }
    }

    /// The plan it was made to, or nothing when a Stop came in between.
    pub fn make(film: &Film, files: &[PathBuf], part: &Path, on: &dyn Fn() -> bool) -> Result<Option<Plan>, &'static str> {
        let seen: Vec<(StorageFile, Source)> = files.iter().map(|path| look(path)).collect::<Win<_>>().map_err(|_| "FILE")?;
        let sources: Vec<Source> = seen.iter().map(|(_, source)| source.clone()).collect();
        let plan = plan(film, &sources)?;
        let render = || -> Win<_> {
            let composition = MediaComposition::new()?;
            let (mut sound, mut at, layer) = (false, 0.0, MediaOverlayLayer::new()?);
            for piece in &plan.pieces {
                let (file, source) = &seen[piece.source];
                let clip = match source.long {
                    Some(long) => {
                        let clip = MediaClip::CreateFromFileAsync(file)?.join()?;
                        clip.SetTrimTimeFromStart(span(piece.from))?;
                        clip.SetTrimTimeFromEnd(span((long - piece.until).max(0.0)))?;
                        sound |= clip.EmbeddedAudioTracks()?.Size()? > 0;
                        clip
                    }
                    None => MediaClip::CreateFromImageFileAsync(file, span(piece.until - piece.from))?.join()?,
                };
                if film.quiet {
                    clip.SetVolume(0.0)?;
                }
                if !film.whole {
                    let (x, y, wide, high) = middle(source, plan.wide, plan.high);
                    if (wide, high) != (source.wide, source.high) {
                        // It lies over a plain ground, larger than the frame, so what sticks out is cut. Windows' own crop effect fails on a machine without video hardware for it (0xC00DA7FC, seen 29 Dec 2026).
                        let grow = plan.wide as f32 / wide as f32;
                        let put = Rect { X: -(x as f32) * grow, Y: -(y as f32) * grow, Width: source.wide as f32 * grow, Height: source.high as f32 * grow };
                        let over = MediaOverlay::CreateWithPositionAndOpacity(&clip, put, 1.0)?;
                        over.SetDelay(span(at))?;
                        over.SetAudioEnabled(!film.quiet)?;
                        layer.Overlays()?.Append(&over)?;
                        composition.Clips()?.Append(&MediaClip::CreateFromColor(Color { A: 255, R: 0, G: 0, B: 0 }, span(piece.until - piece.from))?)?;
                        at += piece.until - piece.from;
                        continue;
                    }
                }
                composition.Clips()?.Append(&clip)?;
                at += piece.until - piece.from;
            }
            if layer.Overlays()?.Size()? > 0 {
                composition.OverlayLayers()?.Append(&layer)?;
            }
            let profile = MediaEncodingProfile::CreateMp4(VideoEncodingQuality::HD1080p)?;
            let video = profile.Video()?;
            video.SetWidth(plan.wide)?;
            video.SetHeight(plan.high)?;
            video.SetBitrate(plan.bitrate)?;
            video.FrameRate()?.SetNumerator(30)?;
            video.FrameRate()?.SetDenominator(1)?;
            if !sound || film.quiet {
                profile.SetAudio(None)?;
            }
            let folder = StorageFolder::GetFolderFromPathAsync(&HSTRING::from(part.parent().unwrap_or(part)))?.join()?;
            let to = folder.CreateFileAsync(&HSTRING::from(part.file_name().unwrap_or_default()), CreationCollisionOption::ReplaceExisting)?.join()?;
            composition.RenderToFileWithProfileAsync(&to, MediaTrimmingPreference::Precise, &profile)
        };
        let going = render().map_err(|_| "MAKE")?;
        loop {
            match going.Status().map_err(|_| "MAKE")? {
                AsyncStatus::Started if on() => std::thread::sleep(Duration::from_millis(300)),
                AsyncStatus::Started => {
                    let _ = going.Cancel();
                    // Windows lets go of the file a moment later.
                    for _ in 0..50 {
                        if going.Status().map_or(true, |now| now != AsyncStatus::Started) {
                            break;
                        }
                        std::thread::sleep(Duration::from_millis(200));
                    }
                    return Ok(None);
                }
                AsyncStatus::Completed => break,
                _ => return Err("MAKE"),
            }
        }
        if going.GetResults().map_err(|_| "MAKE")? != TranscodeFailureReason::None {
            return Err("MAKE");
        }
        Ok(Some(plan))
    }
}
