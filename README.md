# Nek.uno 4.0

[![10,000 people. Six questions. Who stays lit with you?](web/nekuno.jpg)](https://nek.uno/)

**[Try live at nek.uno](https://nek.uno/)** · **[Install on Zapstore (Android)](https://zapstore.dev/apps/app.nekuno)** · **[Download `Nekuno.html` (990 KB) & `Nekuno.apk` (0.5 MB)](https://github.com/iami-earth/nekuno/releases/latest)** · **MIT License** · **Zero servers, zero trackers**

Find people who would have answered like you. No account, no company in the middle, no backend server, no trackers, no cost. Adults (18+) only.

Fireflies find their own kind in the dark by answering each other's flash. Nek.uno does the same with questions.

<p><img src="web/shot-1.jpg" width="31%" alt="The first page: ten thousand lights and the first question"> <img src="web/shot-2.jpg" width="31%" alt="Two creatures after their duet, with a number and a name for the pair"> <img src="web/shot-3.jpg" width="31%" alt="A group of friends as a constellation"></p>

## New in 4.0

* **Play first.** The first question is on the first page, over ten thousand lights. With every answer, the ones who'd say something else go dark. Name, year of birth and network come afterwards, and only for adults.
* **Duets.** Dare a friend with a link of about 125 characters. They answer six questions and guess what you said, you guess back, and two creatures dance out how well you fit. No account on either side, and nothing passes through a server: everything is in the link.
* **Films.** Every result can be sent as a picture or as an eight second vertical film with sound, drawn, scored and recorded on the device.
* **Constellations.** Drop the link to a door into a group chat. Everybody who comes in appears on one map: who belongs together, who fits everyone, who is one of a kind.
* **Potoo's file on you.** Green flags, red flags, your rarest answer, your exact opposite, and who the bird would build for you.
* **Found while you sleep.** Lights, doors and walls now also wait on public boards, so a swarm of five works even if two are never awake together. See [the limits](#honest-limits) for what that means, and Settings to switch it off.

It ships in two forms that talk directly to each other peer to peer:

* **Single-file web app (`Nekuno.html`, ~990 KB).** Everything (UI, Bayesian matching engine, WebAudio synth, procedural SVG artwork, secp256k1/ChaCha20 cryptography, Nostr/MQTT/WebRTC P2P mesh, and fonts) lives in one self-contained HTML file with zero external runtime dependencies. `dist/site/` adds a manifest and service worker so [https://nek.uno](https://nek.uno/) installs as an offline-capable PWA.
* **Native Android app (`Nekuno.apk`, ~0.5 MB).** Android 8 or newer, built without Gradle bloat. Discovers nearby phones on the same Wi-Fi without internet and can serve Nek.uno directly to iPhones and laptops in the same room.

## What is inside

| Scale | Features | Works with |
|---|---|---|
| One person | **Ten thousand lights**: six questions, an invented crowd as varied as real people, and who is left. **Potoo**, a bug-eyed night bird that locks its prediction face down before you answer each of 252 questions, then reveals whether it called you right. *Who says what?*: who answers like you and who never would. Five shared questions a night, the same for everyone on Earth. **The night walk**: a scroll that ends, fifteen flowers, each a thought or feeling you pick or pass. A unique procedural firefly creature, synth tune, species name, and field notes grown from your answers. A letter to someone you have not met. A jar for what people see in you. | 1 person |
| Two people | **Duets** by link: who knows whom, and how well you fit. **A secret yes** (six kinds, using private equality proofs so only mutual yeses ever open). **Secret cards** in four decks, in person, in chat, or as a `#` hash link. **What I see in you**, which opens only when both have written. Flowers. Read my mind. Two creatures as a musical duet and meshing gears. Hold your light together. | 2 people |
| A room | **Campfire**: a party game that tells on everybody. **Doors**: private circles with a wall and a constellation, invisible from outside. **Set the tables**: seats up to 120 people where they will actually get along. Lights out: phones on a table fall into step. | 2 to 120 people, works offline around an Android phone |
| Everyone | **The hunt**: fly through the dark and find people by warmth. **Invitations**, free evenings you share, what you can give and what you could use. Search by fit, likeness, shared oddness, 24 hidden personality dials, any answer, age, distance, language, or doors. Nets: saved searches that keep watching. One introduction a night, and only for a rare reason. | Grows with the P2P swarm |

There are no fake users. Optional "practice souls" are clearly labelled and can be switched off. Nobody is ever ranked by attractiveness; the engine only scores pairs, never individuals.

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
* **Private Doors (`gossip.js`):** A Door is a random secret key shared via link (`#` fragment, never sent to any HTTP server). Each light carries four keyed marks; holders of the Door key recognize members while outsiders see random noise. Sealed lights are only transmitted after mutual cryptographic proof of Door membership.

## How the P2P network works (`src/board.js`, `src/rtc.js`, `src/gossip.js`, `native/`)

* **Zero central server:** [https://nek.uno](https://nek.uno/) serves static files only. No database, no user accounts, no analytics scripts, and after the page has loaded only one kind of call back to it: a look at `version.json` every ten minutes, to offer newer versions.
* **Cross-network discovery:** Devices announce encrypted presence on volunteer-run public Nostr relays (`kind 21077`) and MQTT-over-WebSocket brokers (`src/board.js`), then upgrade to direct encrypted WebRTC DataChannels (`src/rtc.js`). If strict NAT blocks WebRTC, encrypted frames fall back seamlessly over the relays.
* **Being found while asleep (`src/shelf.js`):** With *Let people find me while I sleep* on, a light also rests on public boards for up to 30 days. There are many small shelves instead of one pile: one for everyone, one per country, a few for people who answer alike, sixteen by chance. A device reads five of them, at most about 500 lights, no matter how large the swarm is. On MQTT a shelf has 64 numbered places (256 on the one for everybody, two per light), so it cannot grow. Each light carries a proof of work (about a second on a phone, bound to its content and the day), and devices turn away lights from strangers that contain web addresses or repeat somebody else's line word for word.
* **Copies and lights kept apart:** sealed copies are signed with a different key and placed at a different time, and only half of the boards ever get to see somebody's light.
* **Offline local Wi-Fi:** Android phones discover nearby peers on the same LAN and can host a local hotspot doorway so iPhones and laptops join with zero internet.
* **Bounded gossip:** Peers exchange missing lights biased toward mutual similarity plus random exploration. In a 5,000-peer simulation where each node stores only 3% of the network (`node test/scale.mjs`), nodes discover 97% of their true top-10 closest matches within 10 gossip rounds.
* **Sealed letters:** End-to-end encrypted (`secp256k1` ECDH + `HKDF-SHA256` + `ChaCha20-Poly1305`) and queued up to 14 days on relays and peers when a recipient is offline.

## Quick start (build & test locally)

Requires Node.js 20+.

```bash
git clone https://github.com/iami-earth/nekuno.git
cd nekuno
npm install
npm test            # runs all 7 Node test suites (net1, net2, keep, veil, seat, shelf, duet)
npm run build:web   # outputs dist/Nekuno.html (~990 KB) and dist/site/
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

The browser tests in `test/*.py` need Python with Playwright and Chrome. They only ever talk to boards on the same machine: `test/duet.py` (first minutes, dare, reply, film), `test/found.py` (found while asleep), `test/keep.py` (losing and finding a light), `test/hostile.py`, `test/small.py` and others.

**Compatibility invariant for contributors:** Never reorder or delete existing questions in `src/bank*.txt`, flowers in `src/flowers.txt`, or cards in `src/decks.js` (stored by index; append only at the end). Never alter `src/phrase.txt` (users keep their two recovery sentences on paper).

## Honest limits

* **What public boards can see.** Presence, letters, copies and everything behind a door are encrypted. A light that rests on a public board is not a secret: name, year of birth, city, languages and every answer you did not hide can be read there by anyone who takes the trouble, for up to 30 days. That is what being found means. Settings has the switch; with it off, your light only travels from device to device while Nek.uno is open.
* A board that sees both your light and your sealed copies arrive from the same internet address could guess that they belong together. It still cannot open the copies.
* Proof of work and wary devices make spam more expensive, not impossible. Anybody can invent people. "Met in person" and doors are the answer to that.
* **How it was tested.** With simulated phones (Chrome, and WebKit, which is Safari's engine), relays of three kinds on one machine, and the real Android code in a mock Android. Matching numbers come from simulated people. Whether two real people like each other, nobody can predict.
* A closed browser tab cannot listen in the background; letters wait encrypted on peers and relays and arrive when you reopen the page. The Android app checks periodically if permitted.
* Browser storage can be cleared by OS cleanup. Your two sentences or saved JPEG picture restore your light anywhere.
* Direct WebRTC reveals your IP address to connected peers; Settings includes a toggle (`hideIp`) to route exclusively through relays instead.
* Without a central company, nobody can ban an account globally. Blocking is local per device, and "Met in person" marks help build real trust.
* Whoever holds your two sentences or backup picture controls your light.
* Public Nostr relays and MQTT brokers are volunteer infrastructure; custom relays can be configured in Settings at any time.

## License & third-party credits

Nek.uno is released under the [MIT License](LICENSE).

Third-party libraries and fonts bundled in the single-file build: Preact, `@noble/curves`, `@noble/ciphers`, `@noble/hashes`, `fflate`, `qrcode-generator` (MIT), `jsQR` (Apache 2.0), and Sansita, Sansita Swashed, and Alegreya Sans (SIL Open Font License 1.1). Full license texts are in `www/licenses.txt` and embedded inside the app.
