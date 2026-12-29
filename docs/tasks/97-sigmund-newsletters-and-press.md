# 97. Newsletters and press releases, made on the band's own laptop

Owner, 28 Dec 2026: "Sigmund should make newsletters and press releases on the users computer". Same evening, about a post he got instead of a newsletter: "What's this, it's not a news letter". Before that: "Whatever can be taken off AWS the better".

Status: step 1 and the first half of step 3 are built (press releases, onto The Signal); the rest is plan. Press releases first ("Press releases first", "Then distributed from the signal", "From the users computer"): Eroticon's EP Seven Judges is out on 14 February 2027, and press needs weeks.

## What the band does

1. Types it in the chat: "write a press release for Seven Judges" or "make a newsletter about the new EP".
2. He asks for the one thing that is missing, if there is one.
3. The phone shows it finished. The band changes it by typing, like a post.
4. The files are in the Sigmund folder on the laptop: `press` and `newsletters`, each with its date and title. Theirs to keep, print or send.
5. A Yes sends it. Without one it stays a file.

## Who does what

- **DanzStak:** the words (his brain runs there; a laptop like the HP can't run one that writes well), the facts he knows about the band, the Yes, and the sending.
- **The laptop:** everything else. It lays the piece out in the band's own look, takes photos from the Sigmund folder and sizes them, and makes the files: a press release as PDF and plain text with a photo folder beside it, a newsletter as a page and plain text. The app's own window draws and prints it; nothing more is installed.
- The laptop picks from set jobs (spec 93): `press` and `newsletter`. What it is given is words and names of files, never a command.
- With the laptop off, the words still come, and the files are made when it is back.

## Where it goes

- **Newsletter:** the band's own fan list, through DanzStak's newsletters (`newsletter.mjs`), with its unsubscribe link, one a day and its brake. Never from the laptop itself: mail from a home connection lands in spam, and an unsubscribe has to work when the laptop is off.
- **Press release:** published on The Signal, and sent to outlets only as a Signal send, with the price shown first and its own Yes. House accounts are never charged.
- Press lists stay where they are. He never names an outlet's address, and never says that somebody will write about it.

## Rules

- "Newsletter" is mail to fans and never a Facebook post; "press release" is a story for the press. The one door (`sigmund-turn.mjs`) gets both as jobs of their own.
- Only facts from the band, their press kit, shop and shows. A quote is the band's own words or it is left out. No blanks in anything he calls finished (`sigmund-listen.mjs`).
- The logo rule holds for DanzStak's own pieces; a band's piece wears the band's look.
- New words on the screen and on the privacy page need the owner's yes first.

## Steps

1. Press release: job in the door, words, preview on the phone, files on the laptop.
2. Newsletter the same way, then "send to my fans" with its Yes.
3. Press release to The Signal with its Yes.

Checks: a band without a laptop, a laptop that is off, a photo that is missing, a release with no date, four languages, 320 to 1280 wide, and that nothing leaves before a Yes.

## What is built

- Typed in the chat, `press` in the one door, written by `sigmund-press.mjs`. A quote, a person, a number, a town or a contact that nobody gave him is taken out in code, and he asks for what is missing, one thing at a time.
- The laptop (app 0.7.0) lays it out itself, `link/src/paper.rs`: a PDF and a text file in `Sigmund\press`, with a JPEG from the Sigmund folder when the band names one. Letters its font doesn't have mean the text file alone.
- The Signal gets it only with the wire's parts (knowledge base) and the band's tap, by the same rules as its own Publish. The contact's email and phone stay in the file.
- **Not built:** sending a story on to outlets. The Signal's wire (spec 53, part 3) doesn't exist yet. When it does, the run starts from the laptop.

## The rule for all of it

Owner, 28 Dec 2026: "The more work that Sigmund can put in the users machine the better for the platform". What a laptop can do, the band's laptop does: files, pictures, video, mail kept, fan list, sending pace. DanzStak does only what a laptop can't: the words from the AI, who may do what, the band's Yes, mail in and out, and what must work while the laptop is off.

## The band's own mailroom, not built

Owner, 28 Dec 2026: "For news letters Sigmund server should be a email server for the user to send and receive and Sigmund can read the emails with out break the Gmail rule", "And others like the band collecting their fan list", "That would keep their data on their machines".

- **The band gets its own address with DanzStak** (the owner's earlier word: "redirect to a danzstak email address for the return address"). No Gmail account is opened or read, so Google's rules for reading Gmail don't come into it.
- **The laptop is the mailroom:** mail and the fan list are kept there, encrypted, with a backup the band chooses. Sigmund reads and answers from there.
- **DanzStak is the post office:** it takes mail in while the laptop is off, hands it over at the next call and deletes its copy, and carries what goes out. A home connection can't do that part: its address changes, many providers block mail from it, and what gets through lands in spam.
- What Sigmund reads to answer passes through DanzStak and the AI that writes for him, and isn't kept there. The privacy page says so before it opens.
- **The fan list:** the sign-up form is on the band's DanzStak page; a new fan goes to the laptop and off DanzStak. DanzStak keeps only who said no, so an unsubscribe works while the laptop is off and nobody who left is mailed again. Lists the band already has at DanzStak move only with its yes.
- An email is never an order to him. Nothing goes out without the band's Yes.
- To settle first: which address, what happens when a laptop breaks without a backup, and the privacy page.
