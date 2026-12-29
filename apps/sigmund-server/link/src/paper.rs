//! A press release as a PDF, made here on the laptop (docs/tasks/97-sigmund-newsletters-and-press.md). Letter size, Helvetica, one photo at most. The words come from DanzStak
//! and only ever land in text on the page; nothing in them can become a command, a link or a script.

use serde::Deserialize;

#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
#[serde(default)]
pub struct Paper {
    pub id: String,
    pub name: String,
    pub page: Vec<Part>,
    /// The name of one JPEG in the Sigmund folder, or nothing.
    pub photo: String,
}

/// One paragraph. `kind` is top, title, text, head or end.
#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
#[serde(default)]
pub struct Part {
    pub kind: String,
    pub text: String,
}

const WIDE: f32 = 612.0;
const HIGH: f32 = 792.0;
const EDGE: f32 = 64.0;
const PLAIN: [u16; 95] = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584];
const BOLD: [u16; 95] = [278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584];

/// The letters a PDF's own Helvetica has. Anything else and there is no PDF, only the text file: better than a hole in somebody's name.
fn bytes(text: &str) -> Option<Vec<u8>> {
    text.chars()
        .map(|c| match c {
            ' '..='~' | '\u{a1}'..='\u{ff}' => Some(c as u32 as u8),
            '\u{a0}' | '\u{202f}' => Some(b' '),
            '€' => Some(128),
            '…' => Some(133),
            'Œ' => Some(140),
            '‘' => Some(145),
            '’' => Some(146),
            '“' => Some(147),
            '”' => Some(148),
            '•' => Some(149),
            '–' => Some(150),
            '—' => Some(151),
            'œ' => Some(156),
            'Š' => Some(138),
            'š' => Some(154),
            'Ž' => Some(142),
            'ž' => Some(158),
            _ => None,
        })
        .collect()
}

fn wide(text: &[u8], bold: bool, size: f32) -> f32 {
    let table = if bold { &BOLD } else { &PLAIN };
    text.iter().map(|&b| match b {
        32..=126 => table[b as usize - 32],
        133 | 140 | 151 | 198 => 1000,
        156 | 230 => 944,
        145 | 146 => 278,
        147 | 148 => 500,
        149 => 350,
        192..=223 | 138 | 142 => 778,
        _ => 611,
    } as f32).sum::<f32>() * size / 1000.0
}

fn wrap(text: &[u8], bold: bool, size: f32, most: f32) -> Vec<Vec<u8>> {
    let (mut lines, mut line) = (Vec::new(), Vec::<u8>::new());
    for word in text.split(|&b| b == b' ').filter(|word| !word.is_empty()) {
        let mut next = line.clone();
        if !next.is_empty() {
            next.push(b' ');
        }
        next.extend(word);
        if wide(&next, bold, size) <= most {
            line = next;
            continue;
        }
        if !line.is_empty() {
            lines.push(std::mem::take(&mut line));
        }
        // One word wider than the page is cut.
        for &b in word {
            line.push(b);
            if wide(&line, bold, size) > most {
                line.pop();
                lines.push(std::mem::replace(&mut line, vec![b]));
            }
        }
    }
    if !line.is_empty() {
        lines.push(line);
    }
    lines
}

/// Width, height and colours of a JPEG, from its own head. Nothing for a file that isn't one.
fn jpeg(file: &[u8]) -> Option<(u32, u32, u8)> {
    if file.get(..2)? != [0xff, 0xd8] {
        return None;
    }
    let mut at = 2;
    loop {
        let head = file.get(at..at + 4)?;
        if head[0] != 0xff {
            return None;
        }
        if head[1] == 0xff {
            at += 1;
            continue;
        }
        let long = u16::from_be_bytes([head[2], head[3]]) as usize;
        if matches!(head[1], 0xc0..=0xc2) {
            let size = file.get(at + 4..at + 10)?;
            let (high, wide) = (u16::from_be_bytes([size[1], size[2]]) as u32, u16::from_be_bytes([size[3], size[4]]) as u32);
            // Print colours come out wrong without more work, so those stay out.
            return (size[0] == 8 && high > 0 && wide > 0 && matches!(size[5], 1 | 3)).then_some((wide, high, size[5]));
        }
        at += 2 + long.max(2);
    }
}

pub fn pdf(paper: &Paper, photo: Option<&[u8]>) -> Option<Vec<u8>> {
    let photo = photo.and_then(|file| jpeg(file).map(|size| (file, size)));
    let (mut pages, mut now, mut y) = (Vec::<Vec<u8>>::new(), Vec::<u8>::new(), HIGH - EDGE);
    for part in &paper.page {
        let (bold, size, before) = match part.kind.as_str() {
            "top" => (true, 9.0, 0.0),
            "title" => (true, 22.0, 14.0),
            "head" => (true, 11.0, 14.0),
            "end" => (false, 11.0, 16.0),
            _ => (false, 11.0, 8.0),
        };
        y -= before;
        let words = bytes(&part.text)?;
        for line in wrap(&words, bold, size, WIDE - 2.0 * EDGE) {
            // A heading never stands alone at the foot of a page.
            if y - size * 1.4 < EDGE + if part.kind == "head" { 30.0 } else { 0.0 } {
                pages.push(std::mem::take(&mut now));
                y = HIGH - EDGE;
            }
            y -= size * 1.4;
            let x = if part.kind == "end" { (WIDE - wide(&line, bold, size)) / 2.0 } else { EDGE };
            now.extend(format!("BT /{} {size} Tf {x:.2} {y:.2} Td (", if bold { "B" } else { "F" }).bytes());
            for b in line {
                if matches!(b, b'(' | b')' | b'\\') {
                    now.push(b'\\');
                }
                now.push(b);
            }
            now.extend(b") Tj ET\n");
        }
        if part.kind == "title" {
            if let Some((_, (w, h, _))) = photo {
                let most = WIDE - 2.0 * EDGE;
                let scale = (most / w as f32).min(250.0 / h as f32);
                let (w, h) = (w as f32 * scale, h as f32 * scale);
                y -= 14.0 + h;
                now.extend(format!("q {w:.2} 0 0 {h:.2} {EDGE} {y:.2} cm /P Do Q\n").bytes());
                y -= 6.0;
            }
        }
    }
    pages.push(now);

    let (mut out, mut at) = (b"%PDF-1.4\n%\xe2\xe3\xcf\xd3\n".to_vec(), Vec::<usize>::new());
    let mut put = |body: &[&[u8]]| {
        at.push(out.len());
        out.extend(format!("{} 0 obj\n", at.len()).bytes());
        body.iter().for_each(|bytes| out.extend(*bytes));
        out.extend(b"\nendobj\n");
    };
    let first = 5 + photo.is_some() as usize;
    put(&[b"<< /Type /Catalog /Pages 2 0 R >>"]);
    let kids: String = (0..pages.len()).map(|n| format!("{} 0 R ", first + n * 2)).collect();
    put(&[format!("<< /Type /Pages /Count {} /Kids [{kids}] >>", pages.len()).as_bytes()]);
    put(&[b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"]);
    put(&[b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>"]);
    if let Some((file, (w, h, colours))) = photo {
        let kind = if colours == 1 { "Gray" } else { "RGB" };
        put(&[format!("<< /Type /XObject /Subtype /Image /Width {w} /Height {h} /ColorSpace /Device{kind} /BitsPerComponent 8 /Filter /DCTDecode /Length {} >>\nstream\n", file.len()).as_bytes(), file, b"\nendstream"]);
    }
    let image = if photo.is_some() { " /XObject << /P 5 0 R >>" } else { "" };
    for (n, page) in pages.iter().enumerate() {
        put(&[format!("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 {WIDE} {HIGH}] /Resources << /Font << /F 3 0 R /B 4 0 R >>{image} >> /Contents {} 0 R >>", first + n * 2 + 1).as_bytes()]);
        put(&[format!("<< /Length {} >>\nstream\n", page.len()).as_bytes(), page, b"\nendstream"]);
    }
    let table = out.len();
    out.extend(format!("xref\n0 {}\n0000000000 65535 f \n", at.len() + 1).bytes());
    at.iter().for_each(|at| out.extend(format!("{at:010} 00000 n \n").bytes()));
    out.extend(format!("trailer\n<< /Size {} /Root 1 0 R >>\nstartxref\n{table}\n%%EOF\n", at.len() + 1).bytes());
    Some(out)
}

/// The same words to copy from, as Windows writes a text file.
pub fn txt(paper: &Paper) -> String {
    paper.page.iter().map(|part| part.text.replace(['\r', '\n'], " ")).collect::<Vec<_>>().join("\r\n\r\n") + "\r\n"
}

#[cfg(test)]
mod tests {
    use super::*;

    fn paper(words: &str) -> Paper {
        let part = |kind: &str, text: &str| Part { kind: kind.into(), text: text.into() };
        Paper { id: "a".into(), name: "x".into(), photo: String::new(), page: vec![part("top", "FOR IMMEDIATE RELEASE"), part("title", "Night Tram release Paper Wolves (EP)"), part("text", words), part("head", "About"), part("text", "Two people – né à Lyon, “quoted”."), part("end", "###")] }
    }

    #[test]
    fn a_release_is_a_whole_pdf() {
        let made = pdf(&paper("Out ) Tj ET /Evil \\ February 14."), None).unwrap();
        let text = String::from_utf8_lossy(&made).into_owned();
        assert!(made.starts_with(b"%PDF-1.4") && text.ends_with("%%EOF\n"));
        assert!(text.contains("(Out \\) Tj ET /Evil \\\\ February 14.)"), "words stay words");
        let table: usize = text.rsplit("startxref\n").next().unwrap().lines().next().unwrap().parse().unwrap();
        assert!(made[table..].starts_with(b"xref"));
        assert!(pdf(&paper(&"A longer line about the record. ".repeat(260)), None).unwrap().windows(12).filter(|w| w == b"/Type /Page ").count() > 1);
        assert!(pdf(&paper("Łódź"), None).is_none(), "no letter is dropped without a word");
        assert_eq!(txt(&paper("a\nb")).matches("\r\n\r\n").count(), 5);
        if let Ok(to) = std::env::var("PAPER_OUT") {
            let photo = std::env::var("PAPER_PHOTO").ok().and_then(|at| std::fs::read(at).ok());
            std::fs::write(to, pdf(&paper(&"The duo Night Tram put out a new EP on February 14, 2027, on their own label. ".repeat(9)), photo.as_deref()).unwrap()).unwrap();
        }
    }

    #[test]
    fn a_photo_is_a_real_jpeg_or_left_out() {
        let good = [0xff, 0xd8, 0xff, 0xe0, 0, 4, 1, 1, 0xff, 0xc0, 0, 11, 8, 0, 20, 0, 40, 3, 0, 0, 0];
        assert_eq!(jpeg(&good), Some((40, 20, 3)));
        for bad in [&b"MZ"[..], &[0xff, 0xd8], &[0xff, 0xd8, 0, 0, 0, 0], &good[..14]] {
            assert_eq!(jpeg(bad), None);
            assert!(!String::from_utf8_lossy(&pdf(&paper("x"), Some(bad)).unwrap()).contains("/Image"));
        }
        assert!(String::from_utf8_lossy(&pdf(&paper("x"), Some(&good)).unwrap()).contains("/Width 40 /Height 20"));
    }
}
