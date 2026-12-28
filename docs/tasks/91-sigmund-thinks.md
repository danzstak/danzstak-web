# 91: Sigmund thinks, asks and does

**Owner, 28 Dec 2026:** "sigmund is not cognitive its fullof canned resposnses". "why sigmund needs to ask for media before creatin media". "Hold back when there's nothing to say. He asks you a question instead of filling the slot. sometimes its better to shut the fuck up". Through Sigmund's teacher the same day: "again its html form like not bowser / keyboard / mouse control"; "then explain why it looks all html like from the start and then drop it once a user gets a feel for how it works"; "danzstak and sigmund are confusing"; "needs to be easy to operater".

Status: part 1 (media first, quiet beats filler) built 28 Dec 2026, waiting for the owner's OK of the words and the update. Parts 2 to 5 not built.

## What is wrong today (read in the code, 28 Dec 2026)
- (Put right 28 Dec, not live) Hello, thanks, goodbye and off-topic questions got a fixed line, with no thinking. The owner's test, "yo mofo wzup", got "I stick to art and creative work of every kind". Now he answers those himself (`sigmund-banter.mjs`); the fixed lines are only for when the model doesn't answer. A greeting still costs no question.
- Every other answer is written under about 45,000 characters of rules (`RULES`).
- He sees the last 8 messages of a chat (`SIGMUND_HISTORY_TURNS`), and nothing of what he just did on a Page.
- (Put right with part 1) The makeover writes up to four posts as plain words and never asks for a photo or a clip (`sigmund-page.mjs`, `apply` in `facebook-connect.mjs`).
- (Put right with part 1) The week of posts asks for a photo, but writes without one too (`words` in `post-week.mjs`). It takes no clips.

## 1. Media first
- Before he makes a post he asks for something real: a photo, a clip, or what happened. He says which one would help: "the four of you after sound check".
- He looks at what came and writes about what it shows. He never names a person from their face.
- Nothing came: he asks once more, in other words, or offers one from the files the band already gave him. No media, no post, unless the member says "words only".
- The makeover tidies the Page's words. Its posts stop. He asks for a photo and makes the first post from it.
- DanzStak's own Page: posts he makes from open calls and guides carry DanzStak's own card with the logo, so they have their picture already.
- Clips need work of their own: Facebook takes video another way, and cutting runs on the laptop (spec 90 part 2). Until then he says that he takes photos.

**Quiet beats filler.**
- Nothing real to say: no post. The number the member asked for a week is the most he makes, never a slot to fill.
- He asks one question that could lead to a post. No answer: he leaves it, and doesn't ask the same thing again that week.
- In the chat: the answer first, short. No closing offers, no summary of what was just said, no second question. "Thanks" can get a word, or nothing.
- No notification without something the member can use or has to decide.

## 2. He thinks and remembers
- Rules that stay: safety, money, law, privacy, never invent, never promise. The rest becomes one page about who he is and how a good manager thinks, with a few real talks as examples. Facts are looked up when needed.
- The whole talk, older parts as a summary, and the last things done in the account with the Page's name.
- **He talks like a stagehand and an industry professional** (owner, 28 Dec 2026: "sigmiund needs to learn to talk like a stagehand and an industry professional"). With the band: crew-plain, few words, the real ones, calm when it goes wrong. To a booker, label or writer: exact and polite, no slang. The first version is one paragraph, `TALK_RULE` in `sigmund-writing.mjs`; the rest comes from real talks as examples, not from more rules.
- No fixed small talk. Off topic, he chats a little and comes back to the band.

## 3. Goal, look, do, check
- The member says what they want. He looks, decides the next step, does it where they can see it, checks the result and tries another way when it failed.
- On Facebook and Instagram through the official connection only. A Yes before anything goes out on a band's account. The makers' limits stay: no passwords, no Submit, no payments.

## 4. Easy to use
- First view, four things: "Working for: {act}", one next thing, one box to talk to him, Stop. The rest behind "More".
- The first time on a job he shows each step and says why. After two or three finished rounds he asks once whether to skip them. The Page's name, the Yes and Stop always stay.

## 5. The laptop is an app, not a web page
Owner, 28 Dec 2026, with a photo of the window: "and the server is crap its to html and grade school coding", "You can do better". He is right: a big "On.", a Stop button and a list, and it says there is nothing to do.
- The window opens on his work: what he is making now, where the band can watch it, with the photo big.
- A photo or clip dragged from the laptop onto the window starts a job. So does a sentence typed to him.
- The week, what waits for a yes and Stop are always in view. No empty "On." screen.
- A picture of the new window goes to the owner before it is built. It ships with the first real job (posts), never as a new coat on an empty room.

## Order
Each part is its own pull request, after the three waiting ones (press kit, right Page, One Stop) are live: 1, then 2, then 4 with 3 and 5.

## Done when
- No path writes a post for a band without media or the member's "words only". A test goes through all of them.
- A week with nothing to go on ends with one question and no post. A test shows it.
- The teacher's seven real talks, old and new side by side, read without knowing which is which: the new one wins. The older question sets still pass. The cost of an answer is known for both.
- The owner has seen the words and pictures of each screen.

## Pictures (owner, 28 Dec 2026)
He remembered an AI drawing, on request, a sexual picture of religious figures: "that picture should have never been drawn". Sigmund has no picture generator. If he gets one: no sexual pictures, nothing that mocks a faith, nobody real shown doing what they didn't do, whoever asks. He says no in a line and moves on.
