# 93. Drive Sigmund's laptop from your phone, and Sigmund driving it too

Owner, 28 Dec 2026: "get me doing like a screen share nad i drive the machine similar to autodesk or something", "make it like a proper client server connect"; and, about how a chat with an AI worked on his laptop and answered him while it worked: "sigmund needs to be this proficient".
Status: plan. Nothing built.

## 1. The screen link
The laptop is the server, the phone is the client, and the line between them is direct and stays open. (Today each side asks DanzStak every few seconds.)
- **Picture:** the app captures the screen (Windows Desktop Duplication or Graphics Capture) and sends it as live video over WebRTC, encrypted between the two ends.
- **Hands:** tap, drag, scroll and typing go back over the same line as small messages; the app plays them with `SendInput`.
- **Meeting point:** DanzStak only introduces the two and hands out relay details for networks that block a direct line (the relay SYNC calls use). It never stores the picture.
- **Phone screen:** full screen, pinch to zoom, drag to move the pointer, a keyboard button, Stop always there.

### Locks
- Off until the band turns it on at the laptop. Owner of the act and the admins he picks; one viewer at a time.
- Each session starts with a fresh check on the phone (passkey or code), ends after 10 quiet minutes, and is written in "Everything he did" with who and when.
- A clear bar on the laptop while somebody is looking, with one button to end it.
- "This isn't the band" and a lockdown cut the line at once. A chat message can never open it.
- Sigmund's own thinking never gets the picture unless the band asks him to look.

### What Windows won't allow
- Input can't reach a program running as administrator, or the box that asks to allow one. Those are done at the laptop.
- The lock screen: no driving until somebody has signed in. (To be tried on the real laptop.)

### Parts, each tried on the real laptop
1. See the screen on the phone, on the same Wi-Fi and on mobile data.
2. Drive it: pointer, scroll, keyboard.
3. Admins, the record, and the cut-off tested by trying to break in.

Before part 1: does WebView2 capture without its "choose what to share" box each time (not answered by Microsoft's page), or does the app capture by itself? Does an EliteBook 2560p keep up at 1280x720 and 15 pictures a second? What does the relay cost per hour?

## 2. Sigmund as good as that chat
- He works on the laptop with tools (files, pictures, documents, fixed programs), says in a line what he is doing, and answers while he works.
- He checks his own work before he shows it, and says plainly what he couldn't check.
- He asks only when the answer is the band's to give. Money, contracts, signatures, passwords and posting stay a Yes.
- Social sites stay on their official connections; he doesn't click through them.
- The owner's own test: he types "yo mofo wzup" and gets a real answer that knows what is going on, never a fixed hello.
- First job that shows it: a flyer made on the laptop from the band's own photo, while the talk stays open.

## 3. His own tools on the laptop
Owner, 28 Dec 2026: "sigmund server can install gfx software to use on the machine", "sigmund needs these type of control of the server side".
- He installs what a job needs, by himself, from a fixed list: GIMP and Inkscape (pictures, flyers), ImageMagick (sizes, formats), FFmpeg (clips), Audacity (sound), LibreOffice (documents), Tesseract (reading scans), Google Fonts.
- Each from its maker's own site or package, a fixed version, its checksum checked before it runs. Free and openly licensed only; never cracked. A program that isn't on the list needs a yes from the band and from DanzStak.
- He runs them himself, without the screen where they allow it, on files in Sigmund's own folder. The band's originals are never changed; he works on copies.
- He says what he installs and why, it is in "Everything he did", and Stop ends the work. Removing Sigmund offers to remove them too.
- No open command line: a chat, an email, a page or a file can never make the laptop run something. He picks from set jobs, and the app checks each one.
- Windows asks at the laptop before a program that needs administrator rights; versions that install without it come first.

### Any environment a job needs
Owner, 28 Dec 2026: "able to install any enviroment it needs to create the content on that machine".
- Owner, later the same day: "Sigmund should have full access to a server side able to install py environments and such". Python comes first, because the band's own flyers need it (docs/tasks/95-sigmund-makes-the-media.md part 2b). Each kind of job gets its own Python environment inside Sigmund's folder, made with `uv` from a locked list, so one job can't break another or the band's own Python. A broken one is deleted and made again.
- Looked at on the owner's laptop, 28 Dec 2026: Python 3.15.1, pip and uv 0.13.7 are there. The first flyer was made there with Python and Chrome. Another band's laptop may have none of these, so he brings his own.
- Python, Node, a video or picture toolkit, fonts, a model that writes down speech: he works out what the job needs and sets it up himself, without asking the band each time.
- Each environment stands on its own in Sigmund's folder, so one job can't break another and the band's own programs stay as they are. He can throw it away and build it again.
- Where it comes from: the maker's own site or the official package lists (python.org, PyPI, npm, winget), a fixed version with its checksum. This widens the fixed list above: something new is added by DanzStak after a check on a test laptop, and then every Sigmund Server can use it. The band never waits on a setting.
- He looks at free space and licence first. Not free, not licensed for this use, or too big for the machine: he says so and offers another way.
- What he installs has no access to the band's sign-ins, and an email, page or file can't make him install anything.

Order: (a) one tool, one job: a flyer from the band's own photo; (b) the screen link, parts 1 to 3; (c) the rest of the list, one job at a time.

## 4. Sigmund takes over the server
Owner, 28 Dec 2026: "sigmund should take over the server"; earlier: "Sigmund should have full control of that laptop". The server is the band's laptop that runs the Sigmund Server app.
- He runs that machine by himself: he starts with Windows, picks up the next job, installs the tools it needs, makes the files, keeps Sigmund's folder in order, looks after free space and his own updates, and starts again after a restart. Nobody has to sit at it.
- The band watches, stops and steps in from the Server tab. When a person takes the pointer, he waits; when they let go, he goes on.
- When something doesn't work he tries once more, then says what is wrong and what he needs, in one line on the phone.
- It never changes what stays with the band: posting before the yes, money, contracts, signatures, passwords and codes. Stop, "This isn't the band" and the lockdown end his work at once. He doesn't switch off Windows' own protection or touch files outside his folder.
- "Run it for me" (step 7 of the plan) stays switched off until the teacher's test has passed. Until then he prepares everything and asks for the yes.

## 5. Full access to the server machine
Owner, 28 Dec 2026 (typed in the teacher's chat, passed on by the teacher): "sigmund gets full access to the server machine". It is the direction, not a go-live, and it goes on the owner's own laptop first. It replaces "files outside his folder stay untouched" in part 4 once the band has said yes to it.
- **Asked for once, at setup.** "This laptop is for me and the band. I can open, change and install things on it. Don't keep your bank or private things here. You can stop me any time." Buttons "Yes, use this laptop" and "Not yet"; with "Not yet" he isn't working on it. If installing needs administrator rights, the same screen says so. The privacy page and the install page promise less today, so they change first.
- **After that he doesn't ask again for work on the machine** (owner: "full acess is full access"): installing what a job needs, printing, moving files, opening programs. A Yes stays for what goes out and what costs money. What he deletes goes to the bin.
- **Stop** from the phone ends the work on the machine at once. "Everything he did" says it in plain words.
- **Never:** reading or keeping passwords or the browser's saved sign-ins, switching off Windows' protection, signing in for the band, getting round a site's rules.
- **Orders** come only from the band's own words in his chat, from the paired account. A web page, a comment, an email or a file name is something he reads, never an order. A real safety test comes before any outside band.
- He runs as a limited Windows user, not as administrator. A job that needs more asks at the laptop.
- **What is plugged in** (owner: "and periferaila"): phone, camera, card and USB drive to take photos, clips and songs from, never to run a program from; the printer; speakers; the audio interface, whose recordings stay on the laptop. Microphone and camera are off until somebody at the laptop turns them on, with a clear sign while they are, never from the phone and never in the background.

## 6. One desk
Owner, same day, passed on by the teacher: "one computer with the server running with pages open like soundcloud, spotify, tunecore, eroticon facebook business profile", "the browser will have the extension".
- The app prepares, the extension brings it to the page the band is on, only on a tap, signed in as the same act. The two meet through the band's DanzStak account, not through a door on the laptop.
- Facebook and Instagram: official connection. Spotify for Artists and TuneCore: his text beside the page with Copy; he doesn't read or touch the page. SoundCloud the same until its terms have been checked.

## 7. The Page, connected the way a band has it
Owner, same day, passed on by the teacher: "i have it set up the way a band is gonna do it". Pass: Connect once, he shows every Page he got, the band picks its own, and DanzStak's own Page still works. Meta documents no way to ask again for a Page that was left out, except giving the whole permission back, which ends every connection made with that Facebook login. If that is needed: name what it unhooks, take his planned posts off first and keep them, connect with "Tick every Page you want me to work on", and offer the posts back only to the Page they were written for.
