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

Order: (a) one tool, one job: a flyer from the band's own photo; (b) the screen link, parts 1 to 3; (c) the rest of the list, one job at a time.
