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
        Foundation::{Rect, Size, TimeSpan},
        Media::{
            Editing::{MediaClip, MediaComposition, MediaTrimmingPreference},
            Effects::VideoTransformEffectDefinition,
            MediaProperties::{MediaEncodingProfile, VideoEncodingQuality},
            Transcoding::TranscodeFailureReason,
        },
        Storage::{CreationCollisionOption, StorageFile, StorageFolder},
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
        let seen: Vec<(StorageFile, Source)> = files.iter().map(|path| look(path)).collect::<Win<_>>().map_err(|e| { eprintln!("FILE {e:?}"); "FILE" })?;
        let sources: Vec<Source> = seen.iter().map(|(_, source)| source.clone()).collect();
        let plan = plan(film, &sources)?;
        let render = || -> Win<_> {
            let composition = MediaComposition::new()?;
            let mut sound = false;
            let mut at = 0.0;
            let layer = windows::Media::Editing::MediaOverlayLayer::new()?;
            let _ = &mut at;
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
                        let way = std::env::var("WAY").unwrap_or_default();
                        eprintln!("way {way} cut {x} {y} {wide} {high} of {} {}", source.wide, source.high);
                        if way == "over" {
                            // Lies over the picture, larger than the frame: what sticks out is cut.
                            let k = plan.wide as f32 / wide as f32;
                            let put = Rect { X: -(x as f32) * k, Y: -(y as f32) * k, Width: source.wide as f32 * k, Height: source.high as f32 * k };
                            let over = windows::Media::Editing::MediaOverlay::CreateWithPositionAndOpacity(&clip, put, 1.0)?;
                            over.SetDelay(span(at))?;
                            over.SetAudioEnabled(true)?;
                            layer.Overlays()?.Append(&over)?;
                            let ground = MediaClip::CreateFromColor(windows::UI::Color { A: 255, R: 0, G: 0, B: 0 }, span(piece.until - piece.from))?;
                            composition.Clips()?.Append(&ground)?;
                            at += piece.until - piece.from;
                            continue;
                        }
                        let cut = VideoTransformEffectDefinition::new()?;
                        if way != "size" { cut.SetCropRectangle(Rect { X: x as f32, Y: y as f32, Width: wide as f32, Height: high as f32 })?; }
                        match way.as_str() { "crop" => {} "same" => cut.SetOutputSize(Size { Width: wide as f32, Height: high as f32 })?, _ => cut.SetOutputSize(Size { Width: plan.wide as f32, Height: plan.high as f32 })? }
                        if way == "algo" { cut.SetProcessingAlgorithm(windows::Media::Transcoding::MediaVideoProcessingAlgorithm::MrfCrf444)?; }
                        clip.VideoEffectDefinitions()?.Append(&cut)?;
                    }
                }
                composition.Clips()?.Append(&clip)?;
            }
            if layer.Overlays()?.Size()? > 0 { composition.OverlayLayers()?.Append(&layer)?; }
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
        let going = render().map_err(|e| { eprintln!("MAKE {e:?}"); "MAKE" })?;
        loop {
            match going.Status().map_err(|e| { eprintln!("MAKE {e:?}"); "MAKE" })? {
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
                now => { eprintln!("status {now:?} {:?}", going.ErrorCode()); return Err("MAKE") }
            }
        }
        let why = going.GetResults().map_err(|e| { eprintln!("MAKE {e:?}"); "MAKE" })?; eprintln!("why {why:?}"); if why != TranscodeFailureReason::None {
            return Err("MAKE");
        }
        Ok(Some(plan))
    }
}
