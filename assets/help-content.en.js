// DanzStak Help: what each product does today, in plain words (owner 2026-11-29: "need a knowledge base on how danzstak
// works each product and the way it functions"; for members, as Help in the app).
//
// Written from the code, not from plans: every answer was checked against the screen it describes on 2026-11-29. When a
// product changes, change its answer here in the same pull request. A block is a string (a paragraph), {steps:[…]}
// (numbered steps), {list:[…]} (bullets) or {soon:"…"} (something that is not open yet; never describe it as working).
// Translations live in help-content.<language>.js with the same section and article ids.
(function () {
  "use strict";
  const sections = [
    { id: "products", title: "How DanzStak works", articles: [
      { id: "epk", q: "What is the EPK builder?", a: [
        { price: "Free" },
        "Build your electronic press kit step by step: bio, photos, video, releases, shows, stage plot and rider. Publish it and share its link and QR code. Building it, editing it and sending it yourself are free, always." ] },
      { id: "aiEpk", q: "What is the AI EPK?", a: [
        { price: "$6.30" },
        "DanzStak's AI finds your own pages (Discogs, YouTube, streaming and more), asks \"Is this you?\" so you tick only yours, and writes a draft EPK from your whole career. You check every word before anything is published. As many AI redesigns of it as you want are included, 3 every 24 hours." ] },
      { id: "aiRedesign", q: "What is the AI redesign?", a: [
        { price: "Free" },
        "The AI rewrites and restyles an EPK it built for you. Nothing changes until you have checked it. It comes with your AI EPK: as many as you want, 3 every 24 hours. Each one opens again 24 hours after you used it, and the screen says when the next one opens. It isn't sold on its own." ] },
      { id: "aiProfile", q: "What is the AI profile?", a: [
        { price: "$6.30" },
        "The AI sets up your DanzStak profile (cover, picture, name, about, shop band) from the pages you confirm. You check it first. You pay once, then draft it as many times as you want, 3 every 24 hours." ] },
      { id: "aiShop", q: "What is the AI shop?", a: [
        { price: "$6.30" },
        "The AI sets up your shop and writes up to 10 listings from your photos and pages. You check each listing before it goes live." ] },
      { id: "shopManager", q: "What is Shop Manager AI?", a: [
        { price: "$21.20" },
        "The same as the AI shop for up to 250 listings in one go.",
        { soon: "Shop Manager AI isn't on sale yet." } ] },
      { id: "email", q: "What does a booking email cost?", a: [
        { price: "$3.65" },
        "From The Stage you pick clubs, record shops, radio or press, and each gets a one-to-one email with a private link to your EPK. Replies come back to you in SYNC.",
        "One email is one credit. The credit is spent only when the venue opens your EPK; if it isn't opened in 30 days, it comes back." ] },
      { id: "packs", q: "What are the Starter, Club and Tour Packs?", a: [
        { price: "$22.20+" },
        { list: ["Starter Pack: an AI EPK and 11 booking emails, $22.20.", "Club Pack: an AI EPK and 21 booking emails, $34.98.", "Tour Pack: an AI EPK, 31 booking emails and the Tour Itinerary, $45.05."] },
        "The emails stay on your account until you send them.",
        { soon: "The packs aren't on sale yet. Single booking emails are." } ] },
      { id: "trackLists", q: "How do track lists for royalties work?", a: [
        { price: "Free" },
        "Menu → Track lists. Write down the show and what you played: title, artist, and the writers if you know them. A list only, never audio.",
        "You can paste a list, choose a text or CSV file, or copy a past list.",
        "For a show in the Netherlands, DanzStak suggests BumaStemra. You sign in to your own MijnBumaStemra account and submit the list there. DanzStak doesn't submit it for you.",
        "You don't have to be a BumaStemra member. You need a free MijnBumaStemra account, and it does not make you a member. Royalties go to the writers of the works played, and DanzStak can't promise a payment.",
        "For a show in the United States, DanzStak suggests BMI. BMI Live is only for BMI songwriters who performed at the show, and you type the show in there yourself. With ASCAP, SESAC or another society, report it there.",
        "Upload the list from your DJ software: rekordbox, Serato, Traktor, Engine DJ, VirtualDJ, djay or Mixxx (TXT, CSV, M3U, M3U8, NML, XML, JSON, HTML or PLS), or an Excel file (XLSX). The file is read on your device, and audio files are refused.",
        "Save your own songs once under My songs. BMI songwriters can use the catalog file from their BMI account (Works Catalog, Reports, Export All to CSV). After a gig, tap the songs you played, and DanzStak puts them in the order BMI Live asks for. DanzStak never needs your BMI login.",
        "The day after a gig on your calendar, DanzStak reminds you once, and once more on day 3 if there is no list. You can turn this off at the bottom of Track lists.",
        "Track lists → My songs → Royalty check compares your society's own list of your works with My songs. You download or copy that list yourself, and it's read on your device and not kept. You see what isn't on it, titles that are nearly the same, and songs you can add. It compares titles only, and changes nothing at your society."
      ] },
      { id: "royalties", q: "How do I sign up for royalties?", a: [
        { price: "Free" },
        "Music HQ → Royalties (it's in the Menu). A few questions show which sign-ups you need: ASCAP or BMI, SoundExchange, The MLC, Songtrust or the Harry Fox Agency, or your own country's society.",
        "Type your details and your songs once, with each writer and share. Every organization's page then gives you its form's link, your answers to copy, and what only you can do.",
        "With Sigmund's browser extension, he puts names, titles and codes into the SoundExchange and The MLC forms with you. The other sites' rules don't allow it, or he couldn't read them, so there you copy.",
        "ID, tax, bank, signature and Submit are always yours. DanzStak never asks for a Social Security number, a bank number or a password. Royalties are never promised: a sign-up lets you collect what is due.",
        "Once a day Sigmund looks for your new records on Deezer and Apple Music, from your published EPK. When one is out, a notice opens his chat and he shows you how to fill out the forms. You can switch it off on the Royalties page." ] },
      { id: "postGig", q: "How do I post a gig?", a: [
        { price: "Free" },
        "Type \"post a gig\" to Sigmund, or go to The Stage → Open calls → Post a gig. Anyone with a free account can: a bar, a festival, a promoter, a wedding.",
        "Say what you need in your own words and Sigmund fills the form, or fill it in yourself. You say what the act gets paid and whether it has to pay anything. Sigmund checks it, then it joins the open calls, also on the public list at danzstak.com/gigs.html.",
        "Bands pitch to you on DanzStak. Your bell tells you, and you read the pitches on Post a gig. Your own name, email and phone are never shown. Close the gig any time; it closes by itself after its last day.",
        "A gig a member posted is marked, because DanzStak hasn't checked who is behind it. Never send money or bank details to get a gig. If something looks wrong, tap Report." ] },
      { id: "facebookPage", q: "Can Sigmund fix my Facebook Page?", a: [
        { price: "Free" },
        "Music HQ → Your Facebook Page (it's in the Menu). Pick what the Page should do for you, then show it to Sigmund: paste what it says, add screenshots when that's offered, or use your EPK. He looks at it like a publicist: what people see first, what to keep and what to change.",
        "He writes the line under your name, your About, a post to pin and three more posts. Read them and change anything.",
        "With his browser extension, open your Page in Chrome on a computer, tap in the box you want to change, then tap Sigmund. He puts the words in and can take them back. You tap Save or Post. Without it, copy each part.",
        "When you see Connect Facebook, you can press Allow once on Facebook. Then Sigmund looks at your Page, shows every change, and makes them after your yes. Without that he never reads your Page or posts for you. Each look uses one of your questions for the day." ] },
      { id: "social", q: "Can Sigmund write to people on social networks?", a: [
        { price: "Free" },
        "Music HQ → Social messages (it's in the Menu). Say who it's for and what it's about. Sigmund writes a short message from your words and your EPK, and you can change any of it.",
        "You send it yourself, one person at a time. With Sigmund's browser extension, open someone's chat on Facebook, TikTok or Bluesky, type their name and he puts the message in the box. On other networks he copies it. For Telegram, a link opens the chat with the words ready.",
        "Sigmund never taps Send, never reads your chats and never messages everyone on a page. He stops at 20 a day, because networks block accounts that look like spam. To reach all your fans at once, send a newsletter.",
        "Each message he writes uses one of your questions for the day. DanzStak doesn't keep the message or anyone's name." ] },
      { id: "beforeSign", q: "How do I check an agreement before I sign?", a: [
        { price: "Free" },
        "Ask Sigmund about any part you're unsure of: paste the words, up to 1,000 characters at a time. He explains them simply and suggests what to ask for. Each time uses one of your questions for the day.",
        "Look for five things: fees, paying to play, who keeps the rights, how long it lasts and how to leave.",
        "These are suggestions, not legal advice, and he never tells you to sign or not to sign. He can miss things. Have a music lawyer read it all before you sign.",
        "Giving him the whole agreement as a file is part of the paid Sigmund. It isn't on sale yet." ] },
      { id: "numbers", q: "How does My Numbers work?", a: [
        { price: "Free" },
        "Music HQ → My Numbers shows the records you sold over 7, 30 or 90 days, by release, by format and by day.",
        "Two counts sit side by side and are never added together. Bazaar counts paid orders; test orders don't count, and a full refund takes the sale back out. At shows is what you type in after a gig, marked as reported by the artist.",
        "Add your releases, then match each Bazaar listing to one. DanzStak can suggest a match, and you say yes. A listing that isn't matched yet isn't counted.",
        "A count nobody has given shows as --, not 0. Only you see your numbers, unless you put a release on the DanzStak Chart - Weekly.",
        "DanzStak Chart - Weekly is in The Signal. It's off for every release until you open the release on My Numbers and turn it on. It ranks records sold on the Bazaar from Friday to Thursday, at most 4 for each buyer. Sales you report from shows stand beside it and don't change the place. There is no chart in a week when too few releases qualify. You can take a release off at any time, and it leaves past weeks too.",
        "For streams, add your own report: download it from Spotify for Artists, DistroKid, TuneCore, CD Baby or another distributor with the site's own button, then choose the file. It's read on your device. Money columns are never sent, kept or shown. You check it before it's added, months stay months, and the same report twice isn't counted twice. Each source stands on its own.",
        "Add the link of your own YouTube videos to see the views YouTube shows right now. DanzStak doesn't store those counts, add them up or compare them. When a record sells much more on the Bazaar than its usual week, you get one notice, one a day at most; the switch is on My Numbers. Signed in, you can ask Sigmund about your own numbers. Nobody else can." ] },
      { id: "signal", q: "What is The Signal?", a: [
        { price: "Free" },
        "The Signal is DanzStak's music magazine: news about records, tours and videos, told by the people making it.",
        "Open it from Menu → The Signal, or at danzstak.com/signal. Any member can publish a story there free, and it gets its own page to share." ] },
      { id: "newsletter", q: "How do newsletters work?", a: [
        { price: "Free" },
        "Anyone on DanzStak can have a list and send newsletters, with or without an EPK: a New Year's update, a show, any news. Fans join your email list from the mail button on your profile, or say yes right after they follow you. In Music HQ → Newsletters you write to them: start from a template (new release, show, tour dates, merch, thank you) or a blank page, add a preview line, up to 4 pictures, up to 4 track links, a video and one button, send yourself a test, then send. It goes out as a designed email from \"<your act> via DanzStak\" with an issue number and each fan's own unsubscribe link. Writing and sending are free, one newsletter a day.",
        "Start from a template: New release, Show coming up, Tour dates, Merch drop, New video or Thank you. Fill in a few boxes (title, date, link, cover or flyer) and DanzStak writes the subject, preview line, message, pictures and button; change anything before you send. Save as my template keeps your own (up to 12) for next time. Pick a design for the email: Backstage, Poster, Zine, Studio, Neon or Festival.",
        "Let Sigmund write it for $6.30 a newsletter (free if you have an AI EPK), with as many new versions as you want, 3 every 24 hours. A label, manager or agency you add by @username can send for you, and you see who sent each one.",
        "You see counts only (sent, bounced, spam reports), never a fan's address." ] },
      { id: "tour", q: "What do the Tour Manager and the Tour Itinerary do?", a: [
        { price: "Free" },
        "Once your pitches are out, the Tour Manager shows offered, held and confirmed dates on a calendar, puts the gigs in a line on the map and adds up the costs. It is free.",
        "The Tour Itinerary ($6.30) is the printable tour book with the route and a day sheet for every show, for the whole band. It is free for tours with 20 or more confirmed shows.",
        { soon: "The Tour Itinerary isn't on sale yet." } ] },
      { id: "unlock", q: "What is a venue contact unlock?", a: [
        { price: "$1.80" },
        "It shows one venue's booking contact, so you can write to them directly." ] },
      { id: "sync", q: "What is SYNC?", a: [
        { price: "Free" },
        "Messages, voice calls and video calls between members, like your phone's own messenger. Texting works on any device. Calls and voice messages need this device checked once, with a text code to your phone or a DS number." ] },
      { id: "ds", q: "What is a DS number?", a: [
        { price: "$4.18" },
        "For members who don't want to give a phone number: a DanzStak-only number that checks this device for SYNC calls. It isn't a real phone number: no texts, no outside calls, no emergency calls." ] },
      { id: "translate", q: "What does SYNC Translation cost?", a: [
        { price: "$6.30+" },
        "Live subtitles in your own language during a SYNC call. Every account gets 10 free test minutes, once. Then: 30 minutes for $6.30, 90 minutes for $11.60 or 240 minutes for $22.20. Minutes are used across calls and never run out.",
        "Captions are machine translation and can be wrong: confirm prices, dates and deals in writing. DanzStak doesn't check what a translation says.",
        { soon: "Translation minutes aren't on sale yet, so after the 10 free minutes live translation stops." } ] },
      { id: "bazaar", q: "How do the Bazaar and shops work?", a: [
        { price: "6%" },
        "Any member can open a shop on their profile, and its items also show in the Bazaar. The buyer pays the price plus the DanzStak fee (6%, plus $1 on orders under $30). The seller gets their full price plus shipping once the item arrives.",
        "Payments are real: buyers pay by card through Stripe." ] },
      { id: "tickets", q: "How do event tickets work?", a: [
        { price: "6%" },
        "A promoter posts an event with a flyer or a 15-second video and sells tickets on DanzStak, or links an outside ticket site. Each ticket carries the buyer's name unless the promoter turns that off. Ticket money is held until after the show. The promoter keeps the full ticket price; the buyer pays the price plus the DanzStak fee (6%, plus $1 on orders under $30).",
        "Payments are real: buyers pay by card through Stripe." ] },
      { id: "pivot", q: "What is Pivot?", a: [
        { price: "Free" },
        "Bring your posts, photos and videos over from Facebook and other platforms with your own downloaded data, invite your people, and export or delete everything any time." ] }
    ] },
    { id: "start", title: "Getting started", articles: [
      { id: "what", q: "What is DanzStak?", a: [
        "DanzStak is a digital clubhouse for music: artists build a press kit (an EPK), send it to clubs and get booked. Around that there is a feed (Mix), messages and calls (SYNC), Tribes, events and member shops.",
        "Your posts are shown in time order. Nothing is ranked, there are no ads in Mix, and you can download your data whenever you want." ] },
      { id: "join", q: "How do I join?", a: [
        { steps: ["Open danzstak.com and tick the box to accept the Terms of Service and the Privacy Policy.", "Tap Sign Up and create your account with an email and a password.", "Choose your name and your @username. Everyone picks these before using DanzStak; both must be unique.", "DanzStak then offers to set up SYNC on this device. You can do it now or tap \"Later — text only\"."] },
        "Anyone can join. DanzStak is still in testing, so some things may change." ] },
      { id: "founding", q: "What is the founding member gift?", a: [
        "Founding members get a free AI EPK and AI profile. Sign up free.",
        "It comes by itself when you join, and members who were already in get it too. The bell tells you, and Mix shows a card until you build your AI EPK or close the card.",
        "The AI EPK comes with what a bought one comes with: its AI redesigns and one booking email." ] },
      { id: "install", q: "How do I put DanzStak on my phone?", a: [
        { list: ["Android: open danzstak.com in Chrome and tap Install for Android (or Chrome's ⋮ menu, then Install app).", "iPhone and iPad: open danzstak.com in Safari, tap Share, then Add to Home Screen."] },
        "DuckDuckGo and the browsers inside Facebook, Instagram or TikTok can't install the app. DanzStak shows Open in Chrome (Android) or Copy link (iPhone, then paste it in Safari).",
        "The app updates itself; there is nothing to download from an app store." ] },
      { id: "language", q: "How do I change the language?", a: [
        "Menu → Settings → Language. DanzStak starts in your phone's language when it has it." ] },
      { id: "alerts", q: "How do I get notifications?", a: [
        "DanzStak asks once (\"Never miss a DanzStak call\"). Tap Enable alerts and allow notifications when your phone asks.",
        "If you blocked them, allow notifications for danzstak.com in your browser's site settings. Without them, calls can't ring while the app is closed." ] }
    ] },
    { id: "mix", title: "Mix, Dailies and The Roll", articles: [
      { id: "post", q: "How do I post?", a: [
        { steps: ["Open Mix and tap the box that says \"What's on your mind?\".", "Write up to 5,000 characters. Tap Photo to add up to 20 photos, or Video for one video (MP4, WebM or MOV, under 100 MB).", "Choose who sees it: Public, Friends or Just me. You can add a location.", "Tap Post."] },
        "Post only what you made yourself. A video may carry your own music; audio files on their own can't be uploaded." ] },
      { id: "dailies", q: "What are Dailies?", a: [
        "Every photo or video you post also goes into your Dailies for 24 hours. There is no separate upload.",
        "Your tile is first in the strip at the top of Mix. Tap it to watch your Dailies full screen and swipe left or right. The clapper shows TAKE and a number: every Daily you have ever posted. It never goes down." ] },
      { id: "roll", q: "What is The Roll?", a: [
        "The Roll is the strip of videos in Mix. Every video you post goes in automatically and stays until you delete it.",
        "Tap a video to open it full screen, then swipe up or down. Videos start without sound; once you turn sound on, the next videos keep it on." ] },
      { id: "cards", q: "What are the cards between posts?", a: [
        "After every four posts, one card takes a turn: an item for sale in the Bazaar, a new EPK, or an artist who just got verified, with the page they verified on.",
        "They change each time you come back. Members' own items and pages only: never paid, never an ad." ] },
      { id: "viewer", q: "How do I see a photo or video full screen?", a: [
        "Tap it. Swipe up or down to move through that member's other photos (from a photo) or videos (from a video). Pinch to zoom a photo. Tap ✕, swipe down or press Back to close." ] },
      { id: "react", q: "How do reactions, comments and saving work?", a: [
        "Under each post you can react (Like, Dislike, Love, Laugh, Wow, Sad, Fire), comment (up to 2,000 characters) and reply to a comment. Comments are shown newest or oldest first, never ranked.",
        "Save keeps a post for you. Saved videos go in a Saved videos folder on your profile's Videos tab, and saved photos in Saved photos on the Photos tab. Only you see these folders. Menu → Saved opens Saved videos. Tap Saved again on a post to take it out." ] },
      { id: "share", q: "How do I share a post?", a: [
        "Tap Share on the post. You can share it to Your Mix or to a Tribe you joined, or copy its link and send it to SFScoop, WhatsApp, Facebook and other apps.",
        "Only Public posts can be shared outside DanzStak. The original author always stays credited." ] },
      { id: "editpost", q: "How do I edit, hide or delete my post?", a: [
        "Tap ⋯ on your post: Edit post, Delete post, Edit privacy, Who can comment?, Pin post, Move to archive.",
        "If a post was shared, deleting offers Remove from here (only this place) or Delete everywhere (the original and every share inside DanzStak). Screenshots and copies outside DanzStak can't be recalled." ] },
      { id: "tag", q: "How do I tag friends?", a: [
        "On your own photo or video post tap ⋯ → Tag people or location. You can tag up to 10 friends who allow tagging. Anyone can remove their own tag." ] },
      { id: "order", q: "Why do I see posts in this order?", a: [
        "Mix is in time order, newest first. More posts load as you scroll, and at the end it says \"You're caught up\". DanzStak doesn't rank posts or suggest posts to keep you scrolling." ] }
    ] },
    { id: "profile", title: "Your profile and friends", articles: [
      { id: "edit", q: "How do I edit my profile?", a: [
        "Open your profile and tap Edit. You can change your name, @username, bio (160 characters), your story, location, work and website, then tap Save.",
        "Tap your cover or your picture to change it. Photos can be JPG, PNG, WebP or GIF, up to 15 MB." ] },
      { id: "fit", q: "My picture is cut off. How do I fix it?", a: [
        "Use Move to fit: drag the picture with your finger and pinch or slide to zoom, then Save. It works for the cover, the profile picture and the photo under your name." ] },
      { id: "albums", q: "How do albums work?", a: [
        "Photos and videos you post land in Mobile uploads or Computer uploads by themselves. On the Photos and Videos tabs you can create your own albums, rename them, move photos between them and choose who sees each album." ] },
      { id: "shareprofile", q: "How do I share my profile?", a: [
        "Open your profile → Share. Tap an app (Facebook, WhatsApp, X and more), or copy the link and send it anywhere. You decide whether your photo and name show in the link's preview." ] },
      { id: "cleanup", q: "How do I clean up my profile?", a: [
        "Tap Clean up my profile in Edit profile, or type \"clean up my profile\" to Sigmund. He looks through your own posts and profile and shows what is worth fixing: posts you made twice or more, posts with no picture (only words, or a link that shows nothing), a comment waiting for a reply, what your profile is missing, a music post only friends can see, and a show you haven't posted about. Each one shows the post it is about.",
        "It's free. Sigmund never deletes, posts or makes anything public himself: you tap each change, and Remove asks you first, also when you clear several at once. When the list is done, he offers to share your profile. Asking him to rewrite your bio and story is the AI profile, and uses 1 of its 3 drafts every 24 hours." ] },
      { id: "aiprofile", q: "What is \"Write it with AI\"?", a: [
        "It drafts your bio and profile details from a few questions. You check every word before you save. Pay once, then draft as often as you like, 3 every 24 hours.",
        "It costs $6.30 once ($5 + fee). Payments are real: your card is charged." ] },
      { id: "friends", q: "How do I add friends?", a: [
        { steps: ["Tap the search in the top bar, or Friends → Find friends, and type a name or @username.", "Open the profile and tap Add Friend.", "They accept or decline. Requests you receive are at the top of your Friends screen."] },
        "To invite someone who isn't on DanzStak, use the person icon on your Friends screen." ] },
      { id: "follow", q: "How do I follow someone?", a: [
        "Open their profile and tap the radio icon. You follow them straight away. The icon turns into orange sound bars; tap them to stop.",
        "A profile shows headphones with how many follow it, and a radio with how many it follows. Tap them for the lists.",
        "Following is one-way and friends are two-way. Following someone doesn't show you their Friends-only posts, and Mix stays newest first." ] },
      { id: "block", q: "How do I block or report someone?", a: [
        "On their profile or in your chat with them, choose Block. They can't find or contact you and are not told. You can unblock under Settings → Blocked members.",
        "To report a post, tap ⋯ on it → Report post. For anything else, use Menu → Support." ] }
    ] },
    { id: "tribes", title: "Tribes", articles: [
      { id: "whatis", q: "What is a Tribe?", a: [
        "A Tribe is a community around a scene, a band, a venue or a cause. Members are called The Crew; the people who run it are Elders." ] },
      { id: "joinTribe", q: "How do I join or leave a Tribe?", a: [
        "Menu → Tribes → Discover, open a Tribe and tap Join. To leave, tap the Joined chip → Leave Tribe. You can join again any time." ] },
      { id: "create", q: "How do I create a Tribe?", a: [
        { steps: ["Menu → Tribes → Create Tribe.", "Give it a name (3 to 75 characters) and pick a category.", "Add a short description if you like and accept the Community Standards.", "Tap Create. You are its first Elder."] },
        { soon: "Private and hidden Tribes are not open yet: every Tribe is public for now." } ] },
      { id: "postTribe", q: "How do I post in a Tribe?", a: [
        "Join it, then use the box \"Write something to…\" on the Tribe's page. Photos and videos work the same as in Mix." ] }
    ] },
    { id: "sync", title: "SYNC: messages and calls", articles: [
      { id: "chat", q: "Who can I message?", a: [
        "Your friends, and members who share a Tribe with you. Open SYNC and tap Start a new chat.",
        "You can send text (2,000 characters), photos and videos, reply to a message, react, forward, edit a message for 15 minutes and delete it for you or for everyone." ] },
      { id: "verify", q: "Why do I have to verify my phone?", a: [
        "Texting works right away. Phone and video calls need this device verified once, so nobody can call or answer as you from another device.",
        { steps: ["In SYNC tap Verify.", "Enter your mobile number and tap Send code.", "Type the 6-digit code from the text message. On Android it can fill in by itself."] },
        "The code is valid for 10 minutes. You can resend once after 60 seconds. Your number stays private: nobody on DanzStak can see or search it." ] },
      { id: "calls", q: "How do I make a call?", a: [
        "Open the chat and tap Phone call or Video call. During the call you have Speaker, Video, Mute, More, Share and End. You can shrink the call to keep using DanzStak." ] },
      { id: "ring", q: "Why didn't my phone ring?", a: [
        { list: ["Notifications must be allowed for DanzStak. SYNC shows \"Turn on call alerts\" when they are off.", "This device must be verified.", "DuckDuckGo and browsers inside other apps can't ring when SYNC is closed. Use Chrome on Android or Safari on iPhone.", "When SYNC is closed, your phone plays its notification sound, not a ringtone."] } ] },
      { id: "translate", q: "How does live translation in calls work?", a: [
        { steps: ["During a call tap More → Live translation.", "Choose your language and tap Start.", "The other person is asked to allow it. Then each of you reads what the other says, in your own language."] },
        "It works in 13 languages. Nothing that is said is stored. Every account gets 10 free minutes, once; after that it stops until minutes are on sale.",
        "Captions are machine translation and can be wrong: confirm prices, dates and deals in writing. DanzStak doesn't check what a translation says." ] },
      { id: "note", q: "What is the text note in a call?", a: [
        "More → Text note sends a short note (280 characters) that appears on the other person's call screen. It is gone when the call ends." ] },
      { id: "syncapp", q: "Can SYNC be its own app?", a: [
        { steps: ["On Android: touch and hold the DanzStak icon on your home screen.", "SYNC shows in the list. Hold it and drag it out onto your home screen.", "The SYNC icon opens straight in your chats, with the same account."] },
        "Or, in SYNC, choose \"Get SYNC as its own app\"." ] },
      { id: "several", q: "Can I use one phone for several accounts?", a: [
        "Yes. One mobile number can verify up to 10 DanzStak accounts. When you sign in with another account on a verified phone, SYNC asks whether to use this phone for that account too." ] },
      { id: "inviteCall", q: "Can I call someone who isn't on DanzStak?", a: [
        "Use Invite a friend to send a call link. It works once, for 24 hours. Your friend taps Answer, joins DanzStak, verifies their phone and is connected." ] },
      { id: "voice", q: "Can I send voice messages?", a: [
        { soon: "Voice messages are not open yet." } ] }
    ] },
    { id: "epk", title: "Your EPK (press kit)", articles: [
      { id: "whatEpk", q: "What is an EPK?", a: [
        "An electronic press kit: one page a club or promoter opens to see who you are, hear and watch you, and find out how to book you. Building one on DanzStak is free." ] },
      { id: "build", q: "How do I build my EPK?", a: [
        { steps: ["Menu → EPK Builder. The guide takes five steps: name, pitch or bio, a music link, a press photo, a booking contact.", "Add what else you have: releases, shows, video links, press files, stage plot and riders.", "Pick a look: Techno, Punk, Metal, House / EDM, or a holiday or season look (Seasonal, which changes with the calendar, Christmas, New Year's Eve, Valentine's and more). Changing the look never changes your words.", "Tap Save private draft whenever you like. Nobody sees a draft."] },
        "DanzStak doesn't host music: add links to Bandcamp, SoundCloud, Spotify, YouTube and others.",
        "Under Releases, Find covers on my links pulls each record's cover from your Spotify, Apple Music, Tidal, Deezer and other release links. Tick that they're yours and they go on their releases.", "A release whose name matches one of your Listen links gets a play button on its sleeve: it opens that site's own player (Bandcamp, Spotify, Apple Music, SoundCloud, Deezer, Tidal). DanzStak never stores your music.",
        "For Bandcamp, paste its own player code under Music links: on your record's page there, choose Share / Embed, then Embed, and copy the whole code. Without it your Bandcamp record shows as a link. Add its cover yourself in Press files.",
        "Got press? In the EPK Builder, put each quote on its own line under Press quotes: the quote, the source and the link, with | between them. Copy it word for word." ] },
      { id: "verifyAct", q: "Why can't I publish yet?", a: [
        "An act must be verified before its EPK goes public, so nobody can publish under your name. Pick one way:",
        { list: ["Your own website: add the short tag DanzStak gives you.", "A code on a public page: paste the code into your SoundCloud, Instagram or YouTube bio.", "Editor review: send a link to a gig listing, a label page or a press mention."] },
        "DanzStak never asks for ID or a selfie. A verified EPK shows \"Verified artist on DanzStak\"." ] },
      { id: "publish", q: "How do I publish and share it?", a: [
        "Tap Publish EPK. You get a public link to copy. On the public page you also have Press PDF, Full PDF and a QR code.",
        "After publishing, your changes are a draft again: venues keep seeing the last version you published until you publish again. Published versions lists them, and you can bring one back." ] },
      { id: "private", q: "Can I show it to someone before publishing?", a: [
        "Yes. Create private link gives you a secret link. Anyone with it sees the whole kit, including private files. Copy it when it is shown; you can replace or revoke it at any time." ] },
      { id: "several", q: "Can I have more than one EPK?", a: [
        "Yes: up to 5 for one artist name (for example a live set and a DJ set). Use My EPKs → + New EPK. Each has its own link." ] },
      { id: "fromFacebook", q: "Can I fill my EPK from my Facebook download?", a: [
        { steps: ["On Facebook: Settings → Download your information. Choose 3 to 5 years, or fewer if you post a lot, and JSON format (HTML, Facebook's default, works too). Each file must be smaller than 2 GB. Then download every .zip file when Facebook emails you.", "In the EPK Builder, Start here → Bring it from Facebook → Fill from my Facebook download. Pick all the .zip files at once, on your phone or your computer.", "Your device reads the download (a 2.5 GB download takes about a minute) and works out what each file holds: your profile, posts on your timeline, posts on a Page you run, posts in Facebook communities, photo albums and events.", "The AI reads a short text of those posts and events and picks out your shows, upcoming dates, releases, line-up, bio and press quotes. Music and video links and photos from your posts are found on your device.", "The AI ticks only the links and videos that show you best, so the kit isn't cluttered; the rest wait under Show more. Tick what goes in your EPK and tap Add to my EPK. Empty boxes are filled, lists get only the new lines, and nothing you wrote is changed. Photos go in only when you tick that they are yours to use. Then check and Save.", "Videos you posted of your gigs, your own sound system or you making a song: the AI ticks those too (up to 6), and they play in your EPK under Watch. Only their captions go to the AI; the videos go from your device straight into your EPK.", "The AI also looks at your photos: it picks your best press photo (for a band the whole line-up, for a DJ you at the decks) and makes it your EPK's top picture, and it sorts out logos, record covers and flyers so each goes in its own place. In Press files, Pick my best press photo does the same with the photos already in your EPK."] },
        "The download itself is never uploaded. Messages, friends, comments, searches, logins, ads and location are never opened. It is free, 3 times a day." ] },
      { id: "plot", q: "Can I add a stage plot and tech rider?", a: [
        "Yes. Upload a PDF or a photo, or build the plot and the input list on the page. DJs get a booth plot. Riders stay private unless you choose to show them." ] },
      { id: "aiEpk", q: "What does \"Let AI build it\" do?", a: [
        "You give your act name and home town. The AI searches the web, opens and reads the pages it finds and the links in your Facebook posts, decides which are really you (not another act with the same name) and writes the whole kit from them. Add your Facebook download too and it also uses your own posts and events. You don't tick anything; every AI section is marked so you can fix anything wrong before you publish.",
        "It includes 3 rewrites, as many redesigns as you want (3 every 24 hours) and one booking email.",
        "It also shows the pictures it found on your pages: record jackets, photos and your logo. Tap any you don't want, tick that they are yours to use, and they go into your kit. You can change them later in Press files.",
        "It digs past the first page: every record, track and mix your pages link to (SoundCloud, Mixcloud, Spotify, Apple Music, Deezer, Tidal, Beatport) gives its cover or artwork, and every video you tick gives a still.",
        "It also looks on YouTube and Vimeo for your live sets, videos and channel. The ones that are yours fill your EPK's Video section, live sets first.",
        "It looks on Mixcloud and many stores and streaming sites too. To take out a wrong page, tap Something wrong? Check the pages before you build.",
        "It costs $6.30 ($5 + fee). Payments are real: your card is charged." ] }
    ] },
    { id: "booking", title: "The Stage", articles: [
      { id: "how", q: "How does booking work?", a: [
        { steps: ["Menu → The Stage. Say where you want to play, in one sentence, and tap Plan my run.", "Tap Find clubs and add the ones you like to your booking list.", "Open Review selected clubs. For each club, apply a pitch, fill it in and tap Preview exact email.", "Tap Approve and send. Each email carries a private link to your EPK for that club."] },
        "You need a published EPK with a name, a photo, a bio, a music link, a live video or photo and a booking contact. Nothing is ever sent without your approval." ] },
      { id: "opencalls", q: "Where do I find gigs to apply for?", a: [
        "Music HQ → Open calls, or Menu → The Stage → Open calls. Sigmund looks every night for festivals, venues, open mics and contests that are taking bands and DJs, and reads each one on the organiser's own page. You see the closing date, and in red when an act has to pay. Your own list sits at the top: tap Add a gig, or read one from a festival's page with Sigmund's browser extension, check it and save it. Only you see it.",
        "Apply opens the organiser's page, and you apply there. Pitching is free: Pitch for free writes a short pitch with your EPK link, you change what you like, and it is copied for the organiser's form. DanzStak sends nothing for you. A call leaves the list when its date passes or its page stops showing it." ] },
      { id: "credits", q: "What does a booking email cost?", a: [
        "One booking email uses one credit. A credit is $3.65 all-in ($2.50 plus the DanzStak fee). Tap Buy credits at the top of The Stage or your booking dashboard to buy 1, 5, 10 or 20.",
        "If the club doesn't open your EPK within 30 days, or the address bounces, the credit comes back to your balance." ] },
      { id: "limits", q: "Are there limits on sending?", a: [
        { list: ["At most 20 new pitches in 24 hours.", "The same contact can't get a new pitch for 30 days.", "One follow-up per pitch, after 5 days with no reply. Only you can send it."] },
        "This keeps DanzStak's mail out of spam folders, which helps every artist." ] },
      { id: "replies", q: "Where do replies arrive?", a: [
        "In SYNC, under Bookings. Music HQ also shows how many replies are waiting. Venues can reply without having a DanzStak account." ] },
      { id: "opened", q: "How do I know a club looked at my EPK?", a: [
        "Each club's card shows how many times its private EPK link was opened. DanzStak counts link opens only; it doesn't track whether an email was opened." ] },
      { id: "unlock", q: "What is a contact unlock?", a: [
        "Some clubs' direct email and phone are hidden. Unlock booking contact shows them for $1.80 all-in. It can't be refunded once shown. You can unlock up to 20 clubs in one order: the fee is charged once per order, so 10 clubs are $8.95." ] },
      { id: "stores", q: "Can I reach record stores?", a: [
        "Menu → Record Stores finds independent shops near home or on your route and helps you write to them. Those emails go from your own email app, so there is no DanzStak fee." ] }
    ] },
    { id: "tour", title: "Tour Manager and Music HQ", articles: [
      { id: "tm", q: "What does the Tour Manager do?", a: [
        "It keeps your run in one place: each club's status from Not contacted to Confirmed and Played, a calendar of dated shows with a warning for open nights, and a budget (fuel, hotels, meals, crew) against confirmed fees.",
        "When replies are in, Suggest dates proposes an order that keeps the driving short. Nothing changes until you tap Accept these dates." ] },
      { id: "hq", q: "What is Music HQ?", a: [
        "Your dashboard: next gigs, booking replies waiting for an answer, EPK opens, email credits and follow-ups due. Its main button is always your next step: Build EPK, Publish EPK or Send a pitch. Its calendar shows your gigs: a DanzStak booking appears by itself once it has a date and is offered or confirmed. Tap Add a show to put your own dates there too (date, venue, times, fee, ticket link); they are marked Booked outside DanzStak and nothing is sent to the venue. Add to calendar saves them to your phone. From Events (the calendar tab), My calendar opens it." ] }
    ] },
    { id: "events", title: "Events and tickets", articles: [
      { id: "createEvent", q: "How do I post an event?", a: [
        { steps: ["Open Events and tap +.", "Add the flyer: an image, or a video of 15 seconds or less.", "Enter the name, the start date and time and the venue. Lineup, end time and address are optional.", "Choose who can see it and tap Create event. It is also posted in Mix."] } ] },
      { id: "sell", q: "How do I sell tickets?", a: [
        "Turn on Sell tickets on DanzStak and set a price and a number of tickets for each section. You keep the full ticket price; the buyer pays the fee. Ticketed events must be Public.",
        "Or paste an outside ticket link (Eventbrite, Resident Advisor and so on). Those sales follow that service's terms.",
        "Ticket sales are real: buyers pay by card through Stripe." ] },
      { id: "named", q: "What are named tickets?", a: [
        "By default each ticket carries the attendee's legal name and can't be transferred, to stop scalping. Bring a matching photo ID. The promoter can turn this off for an event." ] },
      { id: "door", q: "How does the door work?", a: [
        "Buyers get an email with a QR code and a short code they can say out loud. The promoter has a door list on the event page: search a name or a code, tap Check in, or print the list." ] }
    ] },
    { id: "bazaar", title: "Bazaar and your shop", articles: [
      { id: "open", q: "How do I open a shop?", a: [
        { steps: ["Open the Bazaar and tap My Shop.", "Name your shop and save. It starts as a private draft.", "Add a shop front photo and your products.", "Set \"Who can see it?\" to Published on my profile when you are ready."] },
        "Your shop shows on your profile and its items in the Bazaar." ] },
      { id: "list", q: "How do I list an item?", a: [
        "Add a product: name, description, one photo, price ($0.50 or more), shipping and how many you have. As you type you see what the buyer pays and what you get.",
        "Only physical goods can be listed. Shipping can't be higher than the price. DanzStak never hosts music files." ] },
      { id: "buy", q: "Can I buy and sell now?", a: [
        "Yes. Payments are real: buyers pay by card through Stripe. To sell, first tap Get paid with Stripe in My Shop." ] },
      { id: "paid", q: "How will I be paid?", a: [
        "Through Stripe. Tap Get paid with Stripe in My Shop; Stripe checks your ID and bank details and DanzStak never sees them. You receive your full price plus your shipping." ] },
      { id: "movein", q: "Can I bring my stock from another shop?", a: [
        "Yes. Moving Day imports a Discogs, eBay or Shopify export, or your own list, 100 items at a time, as drafts or published. It is free." ] },
      { id: "shopicon", q: "Can My shop have its own icon?", a: [
        { steps: ["On Android: touch and hold the DanzStak icon on your home screen.", "My shop shows in the list. Hold it and drag it out onto your home screen.", "The My shop icon opens straight in your shop manager."] } ] },
      { id: "aiShop", q: "What does \"Draft it with AI\" do?", a: [
        "It drafts your shop's name and description and 10 listings from your photos. You check every word and set every price.",
        "It costs $6.30 ($5 + fee). Payments are real: your card is charged." ] }
    ] },
    { id: "money", title: "Fees, payments and refunds", articles: [
      { id: "fee", q: "What is the DanzStak fee?", a: [
        "6% of the price, plus $1 when the order is under $30. The buyer pays it and always sees the total before paying. It is never charged on shipping. Sellers and promoters keep their full price." ] },
      { id: "pay", q: "How do I pay?", a: [
        "By card through Stripe. Before you pay, DanzStak shows the price, the fee, the total and the refund rule, and you tick a box to continue." ] },
      { id: "refund", q: "Can I get a refund?", a: [
        "Something you haven't used is refunded at the price minus Stripe's processing fee. DanzStak shows the exact amount first and sends it only after you accept. Once you use what you bought (a booking email is sent, a contact is shown, an AI draft is made) there is no refund.",
        "Unused booking credits: Tour Manager → Request refund. For anything else, write to Support." ] },
      { id: "test", q: "Is real money taken today?", a: [
        "Yes. Payments are real: everything you buy on DanzStak is charged to your card through Stripe." ] }
    ] },
    { id: "pivot", title: "Pivot: bring your things over", articles: [
      { id: "whatPivot", q: "What is Pivot?", a: [
        "Pivot moves your posts and photos from another platform to DanzStak, using the export file that platform gives you. DanzStak never asks for your password there and never logs in for you." ] },
      { id: "facebook", q: "How do I bring my Facebook posts?", a: [
        { steps: ["On Facebook, download your information in JSON format. Ask for 3 to 5 years, or fewer if you post a lot. Each file must be smaller than 2 GB.", "On DanzStak tap the Pivot icon in the top bar and choose Facebook export.", "Pick the file. DanzStak reads it on your phone and shows what is inside.", "Choose what to bring. If some posts were shared from somewhere else, include them or leave them out with one tap. Then tap Import selected."] },
        "Imported posts keep their original dates and start as Just me. Audio files are never imported. Your Facebook account is not changed." ] },
      { id: "others", q: "What about Instagram and other platforms?", a: [
        { soon: "Only Facebook (posts) and Discogs, eBay and Shopify (shop stock) work today. Instagram and others are not open yet." } ] }
    ] },
    { id: "data", title: "Your data, privacy and safety", articles: [
      { id: "own", q: "Who owns what I post?", a: [
        "You do. DanzStak only has the permission it needs to show your content, and that ends when you delete it." ] },
      { id: "download", q: "How do I download my data?", a: [
        "Menu → Settings → Download my data gives you one file with your posts, comments, reactions and messages. Keep your original photos and videos in your own backup too." ] },
      { id: "delete", q: "How do I delete my account?", a: [
        "Menu → Settings → Delete my account, or Edit profile → Your data. Type DELETE to confirm: you are signed out everywhere and the account is erased after 7 days.",
        "Log in within those 7 days and tap Keep my account to keep it. After that your posts, photos, videos, messages (for the other person too), EPK and shop are erased; a Tribe you founded goes to another Elder; ticket and sale records stay without your name. Download my data first if you want a copy." ] },
      { id: "privacy", q: "What can I control?", a: [
        { list: ["Who sees each post, each album and each event.", "Who can post on your profile and whether friends can tag you.", "Whether you show as online, and read receipts in SYNC.", "Blocked members, data saver and reduced motion."] },
        "These are under Menu → Settings and in SYNC's own settings." ] },
      { id: "music", q: "Why can't I upload a song?", a: [
        "DanzStak never hosts music files, to protect artists' rights. Link to where your music lives. Videos you made yourself are fine." ] },
      { id: "support", q: "How do I get help from a person?", a: [
        "Menu → Support. Choose a category, say what happened and send. You get a ticket number. Never include passwords, codes or card details." ] }
    ] }
  ];
  const ui = {
    title: "Help", search: "Search Help", back: "Back", empty: "Nothing found. Try another word, or write to Support.", support: "Write to Support",
    soon: "Not open yet", topics: "Topics", results: "Results", checked: "Checked against the app on 29 Nov 2026",
    share: "Share How DanzStak works", shareText: "Every DanzStak product and its all-in price.", copied: "Link copied. Paste it anywhere.",
    showMe: "Show me how", guideSteps: "{n} steps", guidePrev: "Previous step", guideNext: "Next step", guideStep: "Step {n} of {total}",
    guideNote: "Pictures from a DanzStak test booking with a made-up band and club. Email addresses are blurred."
  };
  window.danzstakHelp = window.danzstakHelp || {};
  window.danzstakHelp.en = { ui, sections };
})();
