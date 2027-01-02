# Nek.uno 10.1.1

[![10,000 people. Six questions. Who stays lit with you?](web/nekuno.jpg)](https://nek.uno/)

**[English](https://nek.uno/)** · **[Español](https://nek.uno/es/)** · **[中文](https://nek.uno/zh/)** · **[Door Host Kit (EN / SV / ES)](https://nek.uno/hosts/)** · **[Install on Zapstore (Android)](https://zapstore.dev/apps/app.nekuno)** · **[Download `Nekuno.html` (1.7 MB) & `Nekuno.apk` (0.9 MB)](https://github.com/iami-earth/nekuno/releases/latest)** · **MIT License** · **Nobody in the middle, zero trackers**

Find people who would have answered like you. No account, no company in the middle, no trackers, no cost. Adults (18+) only.

Fireflies find their own kind in the dark by answering each other's flash. Nek.uno does the same with questions.

<p><img src="web/shot-1.jpg" width="31%" alt="The first page: ten thousand lights and the first question"> <img src="web/shot-2.jpg" width="31%" alt="Two creatures after their duet, with a number and a name for the pair"> <img src="web/shot-3.jpg" width="31%" alt="A group of friends as a constellation"></p>

## New in 10.1.1

* **Automatic profile key-picture download on signup + clear recovery explanation.** Creating a profile now automatically saves `Nek.uno my light.jpg` (containing your full encrypted light, QR code, and two recovery sentences) to your phone/gallery on Android and desktop browsers (with a prominent one-tap save button on iOS Safari), and clearly explains right on the post-join screen that because Nek.uno has no email or password, this picture or your two sentences is the only way to open your account elsewhere or recover it.

## New in 10.1.0

* **Simple Compatibility Circle.** Every person card and profile now displays an OkCupid-inspired compatibility ring showing both your current fit (`%`) and the maximum `%` reachable with your shared answers so far (derived directly from our 24-dial engine's twin ceiling). As you answer more questions together, the locked portion of the circle opens cleanly toward 100%.
* **Omnipresent 252-questions + clothes & furniture unlock door.** Answering questions is now front and center on Home, People, Play, and every profile, showing your current match circle ceiling alongside live Dew progress toward hatching bug clothes and Hotel Potoo room furniture.
* **Curated Next Six (Q7–Q12), calmer Ask screen, & Focus Moments.** Everyone shares the same warm Next Six questions right after the Intro Six so newcomers unlock real overlap immediately; removed the default 8-second countdown, staged importance at Q7 with human labels, collapsed acceptable-answer ticks at Q13+, and added Focus Moments every 5 answers showing real circles opening.

## New in 10.0.6

* **Cleaned up leaked automated test profiles.** Removed 24 automated test profiles (`Luna` and `TestFirefly`) from the notice board and client discovery list, and guarded automated browser sessions (`navigator.webdriver`) from connecting to live public boards unless an explicit test relay is passed.

## New in 10.0.5

* **One-tap answering right on every profile.** Promoted answering another person's unanswered questions straight to the top of both the *You two* score card and the *About* summary (plus a live progress pill inside the question flow, multi-batch continuation, and a direct *"Send 5 questions"* button when you have already answered all of theirs).
* **Fixed gear overlap.** Clipped the *See how you mesh* gear animation cleanly inside its frame so it never overlaps the score card above it.

## New in 10.0.4

* **Carousel and Four Corners answers build your matches by default.** Every new question you answer on the rooftop carousel (including "reading minds" rounds when you are the star) and in Four Corners is now automatically saved for future matching, with a one-tap *"Saved for matches"* undo chip whenever you want to skip a round. Existing answers you already gave are never overwritten.

## New in 10.0.3

* **30-day discovery for everyone by default.** Removed the online-only visibility toggle from onboarding and Settings so people can reliably find each other across time zones. Individual answers can still be kept private, private Doors stay strictly sealed, and Settings still offers a full pause ("I have somebody to talk to for now").

## New in 10.0.2

* **Hardened for strict privacy browsers.** Potoo's file in the Me tab, 8-second films, keepsakes, share cards, and Door QR posters now render cleanly even when a browser blocks webfonts or Web Audio (Firefox strict, LibreWolf, Tor, Brave) or decodes SVGs asynchronously.
* **Printable Door Host Kit.** Small-group organizers (dinners, book clubs, run clubs, workshops, community nights) can open [nek.uno/hosts/](https://nek.uno/hosts/) in English, Swedish, or Spanish to print a 1-page zero-server Door and table-seating sheet in 60 seconds.
* **Live photo discovery fix (10.0.1).** The *With a photo* filter on People now catches older profiles whose photos arrive after initial discovery.

## New in 10.0: somebody is here

<p><img src="web/shot-20.jpg" width="31%" alt="People: who is online right now, and everybody else, each with their photo and their creature on its corner"> <img src="web/shot-21.jpg" width="31%" alt="The rooftop carousel: everybody answers, and sees who said the same"> <img src="web/shot-22.jpg" width="31%" alt="A page that begins with the photo"></p>

* **The rooftop carousel.** One ride for everybody who is online, eight short rounds (`src/ride.js`, `src/ui/merry.js`): everybody answers and sees who said the same, a brass ring to grab as it swings by, *who of us would...*, guessing what one of you said, something told in three pictures and a vote on it, and a podium. At the end it names the one who said the same as you most often. Nobody hosts it and no server runs it: each phone keeps the rules by itself, and the one whose number comes first only says "everybody has answered" a little earlier than the clock would. A round is told as "it began four seconds ago", so phones with a wrong clock play along. Alone, the residents of the hotel ride with you, always marked as invented.
* **A banner for whoever is online.** It says who is here or who is up there already, and one tap leads straight onto the carousel. It never takes anybody anywhere by itself, "not now" keeps it quiet for half an hour, and it can be switched off.
* **People.** Everybody from the start, best for you first. One tap each for online now, the last 24 hours, this week, with a photo, near me. What somebody hopes for is a label now and no longer a wall between people.
* **A face next to the name.** The first photo somebody shows to everybody is made small on their own phone (at most 5.6 KB) and travels inside their page, so a list never has to load a photo. Photos from before 10.0 are made small by the phone that looks. The creature sits on the corner, and a page begins with photos and words. Photos of strangers now simply show; the haze is still there in the settings, and anybody's photos can be put away for good.
* **Whom somebody likes is not for everybody.** It shows only where it is mutual: both have said whom they'd like, and each is among it (`src/here.js`). A lesbian sees it on a bisexual woman who likes women, never on a gay man. The same goes for the labels *Love* and *Something light*.
* **When somebody was here.** In hours, never in minutes. Whoever would rather not say switches it off.
## New in 9.1: tonight's question builds your profile

* **Tonight's question.** Instead of a separate writing prompt that disappears without teaching the matching engine anything, tonight's shared question is now one of the real compatibility questions (`src/line.js`). One tap permanently builds your profile, sharpens who fits you, and shows who here answered like you.
* **Optional line + I hear you.** Right after tapping your choice, you can optionally add one short line of your own so others can read it and tap "I hear you" (backwards-compatible with 9.0 phones).

## New in 9.0: to be heard by somebody

<p><img src="web/shot-16.jpg" width="31%" alt="One line tonight: the same question for everybody, and what others have answered"> <img src="web/shot-17.jpg" width="31%" alt="Who heard your line, and one of them both ways"></p>

* **One line tonight.** Everybody gets the same question and answers it in one line of their own (`src/line.js`, sixty questions, a new one every night at five in the morning). The line travels with the signed light, so there is nothing new to run and nothing to moderate centrally: whoever you block is gone with everything they say. It stands until tomorrow night.
* **I hear you.** The smallest answer there is: one tap, no words, and somebody knows that they reached a person tonight. It doesn't use up the one hello you have for a stranger. When both have done it, both are told.
* **The first page is there at once.** The page used to show nothing until all of it had arrived: 5.6 seconds on a cheap phone with a weak 4G signal, 10.8 on 3G. Now the first question comes as plain text with the first few kilobytes (`tools/shell.mjs`, `src/shell.js`), after 0.4 and 0.6 seconds, and whatever is tapped counts as soon as the app is there. The languages a visitor doesn't need come last. Still one file, still no outside request.
* **A letter counts as sent when a board has said so.** Before, a line that looked alive and led nowhere could swallow a letter. Now every board has to confirm, silent lines are noticed and called again, and letters wait for a month instead of two weeks.
* **Arrived.** Between two people who talk, a phone says when a letter has reached it. Never whether it was read, and never for a stranger's hello.
* **Your turn.** Most conversations end because a letter was read and then forgotten. It is remembered for three evenings, with one tap to let it rest. When it has been quiet for a day, Potoo has something to start from that is about the two of you.

**Errors found on the way:** Safari takes the storage away from a page that slept for long, and from then on nothing was written down until the next reload. A full disk was not noticed by the page and stopped our notice board. A wish or a line with a web address in it was thrown away by everybody who received it. A few words were still English in Spanish.

## New in 8.0: nobody comes in alone

<p><img src="web/shot-13.jpg" width="31%" alt="After six questions: your creature, and three real people who answered like you"> <img src="web/shot-14.jpg" width="31%" alt="Three people for you, the first with a reason: you both wrote about rain, in two languages"> <img src="web/shot-15.jpg" width="31%" alt="Somebody came in and knows nobody yet: you are one of five who are asked to open the door"></p>

* **Already here.** After the sixth question, before anybody has to give a name, the last page shows up to three real people who answered like you: how many answers you share, their city, and which ones. No names yet.
* **Somebody opens the door.** A light says for its first week on which day it came in. Every phone does the same small sum (`src/first.js`) and finds nearly the same five people for a newcomer: here in the last days, a language in common, the same answers. Those five are asked to say welcome. No server picks them, and nobody else is bothered.
* **Three people, with a reason.** Somebody you can talk to, who was here lately and has said something, now comes before somebody with a slightly better number. Each one comes with what you both wrote about, in any of four languages (`src/echo.js`: *Rain on a tent* finds *下雨天，一本书，一只猫*), or with the rarest thing you both said. What a third of the world says is no reason.
* **No empty page for the one who fits nobody yet.** Somebody who looks for love in a small network, and for whom nobody there looks back, used to see nothing at all. Now they read why, how many people there would like a friend, and can look for friends too with one tap. Whoever looks for several things gets people for each of them, not only for the first.
* **Letters ring while the page is closed.** See [the bell](#the-bell-boardservermjs-srcbelljs).
* **An iPhone takes its light along.** An icon on the Home Screen starts with an empty memory. Now the address it remembers carries a key, and the light follows, once.
* **An evening has an end.** After three hellos Potoo says that's plenty, and three new people wait tomorrow. And when two people have written to each other on several days, it says that this is what all of it is for, and offers to keep quiet.
* **First visits, over and over.** `test/visitors.py` sends sixteen very different people through their first minutes, on a board with a hundred invented people, and scores what they run into. `test/essence.mjs` plays through a month of a small network and counts who gets a word from somebody.

## New in 7.1 to 7.7

* **Doors with a code:** whoever scans it answers six questions and is inside, where everybody sees how well each two people fit.
* **Short links:** ten letters after the `#`.
* **A translator on the device** for English, Spanish, Chinese and German, for pages and letters.
* **The Android app rings at once** and updates itself, after checking hash and signature.
* **What stays yours:** any answer can be kept to yourself, and strangers never see your internet address.
* **Around your city:** who is near, and evenings you have in common.

## New in 7.0

<p><img src="web/shot-10.jpg" width="31%" alt="A conversation: something from a page, a voice message, a reply with a quote"> <img src="web/shot-11.jpg" width="31%" alt="The first page in Chinese"> <img src="web/shot-12.jpg" width="31%" alt="Tonight, in Spanish"></p>

* **English, Español, 中文.** The whole app in three languages from one build: 252 questions with their answers, 160 flowers, all games, the hotel, the films, the drawing game's words and the two sentences that bring a light back. People who read different languages still meet: answers travel as numbers, so everyone sees them in their own language.
* **Letters that feel like a conversation.** React with an emoji, reply with a quote, send your voice. Hold a letter down, or pull it to the right.
* **Talk about what you just read.** Hold any answer, sentence, flower or photo on somebody's page and it goes into the conversation as a quote, together with what you said yourself.
* **Forward secrecy.** The keys of letters change with every answer and the old ones are thrown away. Whoever finds your two sentences one day still can't read what came before ([how](#how-letters-forget-their-keys-srcratchetjs)).
* **A hello in your own voice** on your page, up to 20 seconds, and photos of up to 960 × 1200 pixels instead of 640 × 800.
* **iPhone.** The app on the Home Screen fills the whole glass, and the text box stays on the keyboard in Safari.

Letters to people with an older version arrive as before: a reaction or a quote becomes plain words for them.

## New in 6.0

<p><img src="web/shot-7.jpg" width="31%" alt="A lantern: a title, a time, a city, and how many people it still needs"> <img src="web/shot-8.jpg" width="31%" alt="The carousel: two people at a table, with something they both said"> <img src="web/shot-9.jpg" width="31%" alt="The roof of Hotel Potoo at midnight on New Year's Eve"></p>

* **Lanterns.** The best thing about the old days was meeting in person. Pick a day, a place and what you'd like to do, and say how many people it takes. The lantern stays dark until that many have said yes, so nobody ever stands there alone. Title, time and city travel with your light. The exact place is sealed and only opens for people you let in, once the lantern is lit. Potoo looks for an evening when people near you are free and *everybody gets along with everybody*, not only with you. When you're there, all phones of the circle blink in the same colour and rhythm so you find each other, and *Who said that?* breaks the ice: one rare answer from everybody, go and find out whose it is. Afterwards you can say secretly whom you'd like to see again. Lanterns also hang in the hotel.
* **The carousel.** A room in the hotel that turns as soon as four people are there. Everybody is seated two by two, best fits first and nobody twice, for three minutes. What is said at a table is sealed for the two at it. At the end you can say you'd like to meet again, and they only find out if they say it too. Its bell rings only on phones of people who fit somebody who is waiting.
* **The roof.** Send up a wish as a paper lantern, catch somebody else's, and answer it. The moon is tonight's real moon. On New Year's Eve midnight arrives there once an hour, all around the Earth.
* **The little one.** What two bugs would have together: it takes after both, has a name made from both, and habits to match. As a film to send. In a conversation it starts as an egg that grows on every day both of you write. Days without a word do nothing to it.
* **An omen in two halves.** You get the first half of a sentence every night. The second half only opens on the phone of whoever you send it to.
* **For groups:** awards night (everybody gets one, for whatever sets them apart from exactly these people), a photo booth in every room, and a song in which everybody present is one voice.
* **This seat is free.** Your phone as a sign on a café table. A stranger scans it, answers six questions, and you both know how well you fit.

## New in 5.0

<p><img src="web/shot-4.jpg" width="31%" alt="Fireflies in hats talking in the lobby of Hotel Potoo"> <img src="web/shot-5.jpg" width="31%" alt="Four corners: a question, and everybody runs to an answer"> <img src="web/shot-6.jpg" width="31%" alt="A page somebody made about themselves, in their own colours"></p>

* **Hotel Potoo.** Walk around as your firefly and talk with whoever is there, live. Four public rooms, a room of your own to furnish, one behind every door, and one for every two people that nobody else can work out. Ring the bell and everybody who has Nek.uno open hears it. Three games run by the clock, so nobody has to host them: *Four corners* (a question, and everybody runs to an answer), *Don't wake Potoo* (run while it sleeps, freeze when it looks), *The drawing room* (one draws, the rest guess).
* **A page of your own.** Up to three photos, longer texts, lists, two truths and a lie, a question for visitors, your flowers, your room, in your own order and one of nine moods. Every field counts how many letters are left, in every script, and the preview shows exactly what others will see.
* **Photos without a server.** They are cut, shrunk and stripped of everything the camera wrote into them on the device. They come from their owner's phone or from a public board, never through a third person. A photo can be kept for people you write with.
* **A wardrobe.** 45 things to wear and 20 for your room, all drawn by code. They come out of cocoons that open with play, never with money, and always twice: one to keep, one to give away. One scarf can only be knitted for you by somebody else.
* **Easier to find your way.** Games in three groups, a tidier page about yourself, first steps, and *Find anything* at the top of every tab that matters.

## New in 4.0

* **Play first.** The first question is on the first page, over ten thousand lights. With every answer, the ones who'd say something else go dark. Name, year of birth and network come afterwards, and only for adults.
* **Duets.** Dare a friend with a short link. They answer six questions and guess what you said, you guess back, and two creatures dance out how well you fit. No account on either side. The link is a key to a sealed note on the boards, and without a network it carries everything itself.
* **Films.** Every result can be sent as a picture or as an eight second vertical film with sound, drawn, scored and recorded on the device.
* **Everyone with everyone.** Show the code of a door in a club, a class or at a dinner. Whoever scans it answers six questions and is inside, where everybody sees how well each two people fit, the closest pairs, the whole grid, who said what, and what makes this room different. Whoever comes in this way is seen only by the people behind that door until they choose otherwise.
* **Constellations.** Drop the link to a door into a group chat. Everybody who comes in appears on one map: who belongs together, who fits everyone, who is one of a kind.
* **Potoo's file on you.** Green flags, red flags, your rarest answer, your exact opposite, and who the bird would build for you.
* **Found while you sleep.** Lights, doors and walls now also wait on public boards, so a swarm of five works even if two are never awake together. See [the limits](#honest-limits) for what that means, and Settings to switch it off.

It ships in two forms that talk directly to each other peer to peer:

* **Single-file web app (`Nekuno.html`, ~1.2 MB).** Everything (UI, Bayesian matching engine, WebAudio synth, procedural SVG artwork, secp256k1/ChaCha20 cryptography, Nostr/MQTT/WebRTC P2P mesh, and fonts) lives in one self-contained HTML file with zero external runtime dependencies. `dist/site/` adds a manifest and service worker so [https://nek.uno](https://nek.uno/) installs as an offline-capable PWA.
* **Native Android app (`Nekuno.apk`, ~0.9 MB).** Android 8 or newer, built without Gradle bloat. Discovers nearby phones on the same Wi-Fi without internet and can serve Nek.uno directly to iPhones and laptops in the same room.

## What is inside

| Scale | Features | Works with |
|---|---|---|
| One person | **Ten thousand lights**: six questions, an invented crowd as varied as real people, and who is left. **Potoo**, a bug-eyed night bird that locks its prediction face down before you answer each of 252 questions, then reveals whether it called you right. *Who says what?*: who answers like you and who never would. Five shared questions a night, the same for everyone on Earth. **The night walk**: a scroll that ends, fifteen flowers, each a thought or feeling you pick or pass. A unique procedural firefly creature, synth tune, species name, and field notes grown from your answers. A letter to someone you have not met. A jar for what people see in you. | 1 person |
| Two people | **Duets** by link: who knows whom, and how well you fit. **A secret yes** (six kinds, using private equality proofs so only mutual yeses ever open). **Secret cards** in four decks, in person, in chat, or as a `#` hash link. **What I see in you**, which opens only when both have written. Flowers. Read my mind. Two creatures as a musical duet and meshing gears. Hold your light together. | 2 people |
| A room | **Campfire**: a party game that tells on everybody. **Doors**: private circles with a wall and a constellation, invisible from outside. **Set the tables**: seats up to 120 people where they will actually get along. Lights out: phones on a table fall into step. | 2 to 120 people, works offline around an Android phone |
| Everyone | **Lanterns**: gatherings in a real place or in the hotel, lit only once enough people have said yes. **Hotel Potoo**: live rooms to walk, talk and play in, with a carousel that seats you with your best fit and a roof full of wishes. **The hunt**: fly through the dark and find people by warmth. **Invitations**, free evenings you share, what you can give and what you could use. Search by fit, likeness, shared oddness, 24 hidden personality dials, any answer, age, distance, language, or doors. Nets: saved searches that keep watching. One introduction a night, and only for a rare reason. | Grows with the P2P swarm |

There are no fake users. Optional "practice souls" are clearly labelled and can be switched off. The residents of the hotel are invented too, carry lilac names and a label, and make room as people arrive. Nobody is ever ranked by attractiveness; the engine only scores pairs, never individuals.

## Never losing a light (`src/phrase.js`, `src/keep.js`)

Because there is no account database, nobody can email you a password reset. Instead, 12 random bytes become two vivid sentences you can picture (*"Seven grey porcupines scatter a bitter postcard in the vault. Two frozen spiders photograph a long microscope under the willow."*), encoding 96 bits of entropy plus a 6-bit checksum. Your identity key, copy-sealing key, and signing key are all derived deterministically from those two sentences.

Whenever your state changes, it is compressed, padded, authenticated-encrypted, and distributed across places that cannot read what they hold:

* **Public notice boards:** Signed Nostr app-data events (`kind 30078`, tags `c0`..`c8`) and retained MQTT v5 messages. Split into 9 shards (your core profile + 8 chat drawers) so only changed shards republish.
* **Phones you meet:** Peers keep encrypted shards for people they met (up to 6 MB) and strangers (up to 3 MB).
* **A normal JPEG picture (`keep.js`):** Your two sentences, a scannable QR code, and your entire encrypted state tucked right behind the last pixel of the JPEG (appended `CYBR3` payload after JPEG EOI). Save it to your camera roll and upload it back on any browser to restore your light.
* **Direct phone-to-phone move:** Scan a QR code on a new device to transfer everything directly, merging edits automatically if two devices diverge.

## How the matching works (`src/engine.js`)

Original OkCupid compared only questions both people had answered. Nek.uno preserves mutual question weighting (your answer, acceptable answers, importance, geometric mean of both sides) and extends it:

1. **Fills in the blanks:** Every answer updates 24 latent personality dials via a Bayesian multinomial logit model (`src/facets.js`), turning unanswered questions into calibrated probabilities.
2. **Asks informative questions:** Selects the next question whose answer carries the highest expected information gain given what you already answered.
3. **Counts rarity:** "Odd in the same way" measures agreement on uncommon answers rather than trivial consensus.
4. **Intent-specific weights:** Love, friendship, 4 a.m. talks, making things together, and travel weigh the 24 dials differently.
5. **On-device learning:** Each device retrains its local model incrementally on peers it meets, plus optional private post-conversation closeness feedback.
6. **Honest uncertainty:** Reports calibrated match intervals instead of false precision.

Simulated rank correlation against the full 252-question ground truth (`node test/lab.mjs`, averaged across three synthetic worlds that deliberately violate the model's assumptions):

| Questions answered | Original overlap formula | Nek.uno Bayesian engine |
|---|---|---|
| 10 | 0.21 | 0.46 |
| 20 | 0.31 | 0.52 |
| 40 | 0.44 | 0.61 |
| 80 | 0.59 | 0.71 |
| 160 | 0.80 | 0.90 |

## How secrets stay secret (`src/veil.js`, `src/bond.js`, `src/gossip.js`)

* **Private equality (`veil.js`, `bond.js`):** For *A secret yes*, *Secret cards*, and hidden answers, two devices run a Diffie-Hellman private equality test on `secp256k1` over fixed-size padded slot vectors. Both devices blind their slots with ephemeral scalars and exchange double-blinded points; only matching slots collide. Unmatched slots are indistinguishable from "no", "unseen", or "never dealt".
* **Short links (`src/brief.js`):** `nek.uno/#` and ten letters. They stand for a sealed note on the notice boards: the letters go through scrypt and give both the place where the note hangs and the key that opens it, so a board sees neither what it says nor which link it belongs to. The letters are also a print of the key that signed the note, so nobody who has the link can hang something else in its place. The same profile or door always has the same letters, and its owner's phone keeps the note up to date. When no board can be reached, the link carries everything itself after the `#`, as before.
* **Private Doors (`gossip.js`):** A Door is a random secret key shared via link (`#` fragment, never sent to any HTTP server). Each light carries four keyed marks; holders of the Door key recognize members while outsiders see random noise. Sealed lights are only transmitted after mutual cryptographic proof of Door membership.

## How letters forget their keys (`src/ratchet.js`)

* Every phone keeps a small set of temporary keys. A new public one travels inside every sealed letter, and the next answer is sealed to it. The first letter to a stranger uses a key that rests in their light and changes every week.
* Letters are sealed to the temporary key *and* the lasting one, so a wrong or old temporary key can never be weaker than before.
* Old private keys are erased two days after their replacement was used. The two days are for letters that are still on their way.
* The temporary keys never go into sealed copies or pictures. A light that comes back on a new phone starts with fresh ones; a letter that was sealed to a lost key is asked for again by itself.
* What this doesn't do: it doesn't protect what a phone still shows. Settings can keep the words of your letters out of the copies.

## How the P2P network works (`src/board.js`, `src/rtc.js`, `src/gossip.js`, `native/`)

* **Zero central server:** [https://nek.uno](https://nek.uno/) serves static files, and next to them one small notice board (`board/`, `wss://nek.uno/board`), one of about twenty the app uses, so that phones also meet in countries that block the public ones. It carries sealed notes it cannot read, writes down no addresses and forgets every note on its date. No user accounts, no analytics scripts, and besides the board only one kind of call back: a look at `version.json` every ten minutes, to offer newer versions.
* **Cross-network discovery:** Devices announce encrypted presence on public Nostr relays (`kind 21077`), most of them volunteer-run and one small board of our own that anybody can copy (`board/`), and MQTT-over-WebSocket brokers (`src/board.js`), then upgrade to direct encrypted WebRTC DataChannels (`src/rtc.js`). If strict NAT blocks WebRTC, encrypted frames fall back seamlessly over the relays.
* **Being found while asleep (`src/shelf.js`):** Every open light rests on public boards for up to 30 days by default so people across time zones can find each other (private Doors stay sealed, and Settings offers a full pause). There are many small shelves instead of one pile: one for everyone, one per country, a few for people who answer alike, sixteen by chance. A device reads five of them, at most about 500 lights, no matter how large the swarm is. On MQTT a shelf has 64 numbered places (256 on the one for everybody, two per light), so it cannot grow. Each light carries a proof of work (about a second on a phone, bound to its content and the day), and devices turn away lights from strangers that contain web addresses or repeat somebody else's line word for word.
* **Copies and lights kept apart:** sealed copies are signed with a different key and placed at a different time, and only half of the boards ever get to see somebody's light.
* **Pages and photos (`src/album.js`):** A light has to fit in a QR code, so it only carries 16 bytes: the fingerprint of the page behind it. Whoever has the light asks its owner, or a public board, for exactly those bytes and checks them. Pieces are at most 24 KB, sealed, signed with a key of their own, and expire after 30 days. Photos are WebP or JPEG up to 71 KB; anything that isn't a real picture of a sane size is not shown. The key of a private photo travels inside a letter once both people have written. **Devices never pass on other people's pages or photos, only their own.** Version 4 clients skip the new fields and keep working.
* **The hotel (`src/hotel.js`, `src/ui/room.js`):** A room is a topic on the boards, sealed with its name (public rooms) or a key its guests hold (private ones), and it also runs over direct links and Wi-Fi. Every message is signed with the sender's light. Phones draw the same room from the same few messages: "I walk there", "I say this". Games follow from the clock: which question is up, when the bird opens its eyes, whose turn it is to draw. In the drawing room only a hash of the word travels, so nobody can peek. Each open room holds 22 guests, then another one opens, and one guest per room tells the front desk how many are there. Guests who flood a room are ignored after 22 messages in 6 seconds.
* **Offline local Wi-Fi:** Android phones discover nearby peers on the same LAN and can host a local hotspot doorway so iPhones and laptops join with zero internet.
* **Bounded gossip:** Peers exchange missing lights biased toward mutual similarity plus random exploration. In a 5,000-peer simulation where each node stores only 3% of the network (`node test/scale.mjs`), nodes discover 97% of their true top-10 closest matches within 10 gossip rounds.
* **Sealed letters:** End-to-end encrypted (`secp256k1` ECDH + `HKDF-SHA256` + `ChaCha20-Poly1305`) and waiting for up to a month on boards, and 14 days on other phones, when a recipient is offline.

## The bell (`board/server.mjs`, `src/bell.js`)

A closed page can't listen, so a letter used to wait until its owner looked in again. Now the notice board at nek.uno can ring, if somebody asks for it:

* The browser makes up an address for this device at its own push service (Apple, Google, Mozilla or Microsoft). The phone leaves that address at the board, beside the numbers of its own letter boxes, which change every week.
* When a letter for one of those numbers is hung up and nobody is listening, the board sends the address an **empty** push. No name, no text, no sender. The page shows "There is a letter for you" and fetches the letter itself.
* The board learns: this browser address wants to hear about these numbers. It doesn't learn a name and can't open a letter. The push service learns that something rang, and when. Whoever doesn't want that says no; everything else works as before.
* Only the board at nek.uno and boards that people add themselves are asked. Public ones never are. The key pair for signing is made on the first start and stays in the folder of the notes.

## Languages (`lang/`, `tools/lang.mjs`)

The source stays readable English. While building, `tools/lang.mjs` finds every text a person can read and looks it up in `lang/es.txt` and `lang/zh.txt`: the English on one line, the translation on the next. What isn't translated yet stays English.

```bash
node tools/lang.mjs              # how complete each language is
node tools/lang.mjs missing zh   # what is still missing, ready to be filled in
node tools/lang.mjs strays       # translations whose English no longer exists
NEK=zh python3 test/small.py     # every page in Chinese on two small phones: nothing cut off, no leftover English
```

`{0}` is filled in while the app runs, `<2>...</2>` has its own look; a translation may move them or leave a number out. `studio.jsx: Write` means only the *Write* in that file, `q31: Yes` only the *Yes* of question 31. Corrections from native speakers are very welcome.

To add a language: a new `lang/xx.txt`, its code in `LANGS` (`tools/lang.mjs`), its name in `src/lang.js`, its entry page in `SAY` (`tools/web.mjs`) and its two-sentence words (`src/phrase.xx.txt`, five lists of 256).

The website has one page per language: `/` follows the browser, `/es/` and `/zh/` open in their language and show the right preview in a chat. All three share the same light, because they share an address.

## Self-host in five steps

Anybody can host their own full copy of Nek.uno in five minutes with zero database and zero user accounts:

1. **Build the static site** (requires Node.js 20+):
   ```bash
   git clone https://github.com/iami-earth/nekuno.git && cd nekuno
   npm install && npm test && npm run build:web
   ```
   This outputs the self-contained single file `dist/Nekuno.html` and the installable PWA folder `dist/site/` with English (`/`), Spanish (`/es/`), and Chinese (`/zh/`).
2. **Upload `dist/site/` to any static HTTPS host** (GitHub Pages, Nginx, Caddy, Cloudflare Pages, or a simple VPS folder). Include `.nojekyll` and `.well-known/`; enable gzip or brotli compression and ensure any custom Content-Security-Policy allows `connect-src wss:`. Place `Nekuno.apk` beside `index.html` if you want Android visitors offered the native app.
3. **Optional: run your own zero-log notice board** (`board/server.mjs`, full instructions in [`board/README.md`](board/README.md)) so closed browser tabs can receive empty Web Push bells and local phones stay connected even if public relays are blocked:
   ```bash
   PORT=3127 STORE=/var/lib/nekuno-board/notes.jsonl CONTACT=https://your.domain/ node board/server.mjs
   ```
   Reverse-proxy `/board` over `wss://` with `access_log off;` and keep `notes.key.json` and `notes.bells.json` next to the store file.
4. **Verify on two devices.** Open your HTTPS URL on two phones, answer six questions on each, and confirm they discover each other under *People* within a minute.
5. **Keep your address and update safely.** To ship a newer build later, simply overwrite the static files in `dist/site/`. Every person's key stays safely in their own browser storage (and moves across domains via their two recovery sentences or JPEG backup picture).

## Quick start (build & test locally)

Requires Node.js 20+.

```bash
git clone https://github.com/iami-earth/nekuno.git
cd nekuno
npm install
npm test            # runs all Node test suites
npm run build:web   # outputs dist/Nekuno.html (~1.5 MB) and dist/site/ with /, /es/ and /zh/
```

To also build the native Android APK (`dist/Nekuno.apk`), you need JDK 17+, Python 3 with Pillow, and Android SDK `android.jar` / `d8.jar` / `apksigner.jar`:

```bash
export ANDROID_JAR=$ANDROID_HOME/platforms/android-35/android.jar
export D8_LIB=$ANDROID_JAR
export D8_JAR=$ANDROID_HOME/build-tools/35.0.0/lib/d8.jar
export APKSIG=$ANDROID_HOME/build-tools/35.0.0/lib/apksigner.jar
./build.sh
```

`build.sh` automatically generates a local PKCS12 signing key inside `signing/` (gitignored) if one is not present. Android only updates an installed app with a file signed by the **same** key, so releases must always be built where the release key lives. `web/.well-known/assetlinks.json` names the certificate of the released app, which lets links to nek.uno open in it.

The browser tests in `test/*.py` need Python with Playwright and Chrome. They only ever talk to boards on the same machine: `test/duet.py` (first minutes, dare, reply, film), `test/found.py` (found while asleep), `test/page.py` (pages, photos, parcels, version 4 neighbours), `test/hotel.py` (the hotel and its games), `test/keep.py` (losing and finding a light), `test/talk.py` (reactions, replies, voice, keys), `test/keys.py` (iPhone screen and keyboard), `test/hostile.py`, `test/small.py`, `test/welcome.py` (the door, the bell, the Home Screen) and others.

`test/shell.py` measures that nothing jumps when the app takes over the first page, `test/line.py` plays an evening with three people, `test/odd.py` takes the storage away, fills the disk, turns the clock and cuts the network, and `test/line.mjs` talks to boards that misbehave. `node tools/check.mjs` finds names that are used and don't exist.

`test/visitors.py [name of the round] [who ...]` is the loop for first impressions. Every aspect gets 0 to 100 and a line about what went wrong. Change something, run it again, compare the rounds in `/tmp/visitors/*.json`.

**Compatibility invariant for contributors:** Never reorder or delete existing questions in `src/bank*.txt`, flowers in `src/flowers.txt`, or cards in `src/decks.js`, or numbers in `src/things.js` (stored by index; append only at the end). Never alter `src/phrase.txt`, `src/phrase.es.txt` or `src/phrase.zh.txt` (users keep their two recovery sentences on paper).

## Honest limits

* **What the app doesn't show can still be read.** Whom somebody likes and when their light was last signed are part of the public light, because there is no server that could keep them back. The app shows the first only where it is mutual and lets you switch off the second, but a rebuilt app could read both. Whoever doesn't want that leaves the question about whom they like open.

* **What public boards can see.** Presence, letters, copies and everything behind a door are encrypted. A light that rests on a public board is not a secret: name, year of birth, city, languages and every answer you did not hide can be read there by anyone who takes the trouble, for up to 30 days. You can hide any individual answer, stay strictly behind private Doors, or pause discovery in Settings ("I have somebody to talk to for now").
* A board that sees both your light and your sealed copies arrive from the same internet address could guess that they belong together. It still cannot open the copies.
* Proof of work and wary devices make spam more expensive, not impossible. Anybody can invent people. "Met in person" and doors are the answer to that.
* **Photos.** A photo for everyone rests on public boards next to your light: whoever has the light can open it, and can keep a copy. Nobody checks photos, because there is nobody in the middle. That is why anybody's photos can be put away for good, why strangers' photos can stay a haze until you tap them (in the settings), and why blocking is one touch away.
* **The open rooms of the hotel are open.** Nek.uno writes nothing down, but anybody could be listening, like in any lobby. Rooms behind doors and rooms for two are sealed.
* **Meeting in person.** Nek.uno can't check who anybody is, and nobody in the middle could step in. Title, day and city of a lantern are public with the light of whoever called it; the exact place is sealed, but everyone you let in can pass it on. Meet where other people are, tell a friend, leave whenever you like.
* **Wishes** are public for three days, with the light of whoever sent them. Guests at a carousel table can remember or copy what you say, like at any table.
* Results of games are what each phone says about itself. Somebody with a changed copy could claim to be faster than they are.
* **Forward secrecy** begins once both people have version 7, and it covers letters, not doors or rooms. A letter you were sent before that keeps its old seal.
* **iPhone.** The screen and keyboard fixes were built and tested against a simulation of how iOS behaves, not on a real iPhone. An icon that was added before 7.0 keeps the old blurred strip at the top until it is removed and added again. **Save your two sentences first: removing the icon can erase the light in it.**
* **How it was tested.** With simulated phones (Chrome, and WebKit, which is Safari's engine), relays of three kinds on one machine, and the real Android code in a mock Android. Matching numbers come from simulated people. Whether two real people like each other, nobody can predict.
* A closed browser tab cannot listen by itself. With the bell our own board rings it; without, letters wait sealed on peers and boards until the page is opened again. The bell was tested with a stand-in for the push services, not with those of Apple and Google.
* The five who are asked to say welcome need version 8, and each phone only knows the part of the network it has seen. In a small one that is everybody; in a large one a few more or fewer than five are asked.
* `test/essence.mjs` is a model. How often people come back and answer is assumed there, and written down at the top of the file.
* Browser storage can be cleared by OS cleanup. Your two sentences or saved JPEG picture restore your light anywhere.
* A direct WebRTC connection shows your IP address to the other phone. Since 7.6 only people who write to each other (or have met) connect directly; everybody else is reached through the boards. Settings can widen or close this (`direct`: `known`, `all`, `none`).
* Translation runs in a worker on the device (`src/translator.js`, engine in `vendor/bergamot`). The models are fetched once from nek.uno/words, by fingerprint. Texts never leave the device.
* The app and the saved page hear about new versions from one signed note on the boards (`tools/announce.mjs`, key `MAKERS` in `src/core.js`). An update is only installed if its SHA-256 matches that note and Android accepts the signature.
* Without a central company, nobody can ban an account globally. Blocking is local per device, and "Met in person" marks help build real trust.
* Whoever holds your two sentences or backup picture controls your light.
* Public Nostr relays and MQTT brokers are volunteer infrastructure; custom relays can be configured in Settings at any time.

## License & third-party credits

Nek.uno is released under the [MIT License](LICENSE).

Third-party libraries and fonts bundled in the single-file build: Preact, `@noble/curves`, `@noble/ciphers`, `@noble/hashes`, `fflate`, `qrcode-generator` (MIT), `jsQR` (Apache 2.0), and Sansita, Sansita Swashed, and Alegreya Sans (SIL Open Font License 1.1). Full license texts are in `www/licenses.txt` and embedded inside the app.
