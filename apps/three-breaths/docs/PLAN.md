# Three Breaths: a haiku game for peace of mind

> Sit somewhere beautiful. Look at three things. Leave with three lines.

*Three Breaths* is a standalone web game. You sit in a hand-painted place
with a quiet guide. You build a haiku by choosing what to look at, one line at a time.
Every poem you finish goes into your **Scroll**.

It takes its inspiration from the haiku moments in open-world samurai games: the camera
settles, the music falls away, you choose what to notice, and the poem comes out of
what you saw. The places, the guide, the art and the music here are all original. We
are not recreating any existing game's characters, locations or look.

It is its own project, separate from the Haiku Android companion app. It ships as an
installable, offline-capable web app (see the [README](../README.md)).

---

## 1. Who it is for, and what it should feel like

**For anyone.** You don't need to know what a haiku is, how syllables work, or how to
write. A person who taps "Let Ren choose" three times still finishes a poem, and that
counts.

**The feeling:** the exhale after a long day. Warm light, wind in grass, a koto note now
and then, nothing urgent on screen.

| Pillar | In practice |
|---|---|
| **Stillness first** | Every session opens with an optional breath. No timers, no scores, no streaks. |
| **Looking is the mechanic** | You choose *what to look at*, the camera moves there, and the line follows. You can't write without first noticing something. |
| **Choice, never a blank page** | Every line offers ready verses, *other lines*, *let Ren choose* and *in my own words*. |
| **Gentle form** | 5-7-5 is a guide. The syllable counter informs and never blocks. |
| **Yours to keep** | Every haiku goes to the Scroll, a private log you can reread, copy and export. |
| **Accessible by default** | Large text, reduced motion, captions for every sound, full keyboard and screen-reader support, one-handed play. |

## 2. The core loop (about 2 minutes)

```
Choose a place ─► Sit & breathe ─► Line 1: what draws your eye?   (5)
                                   Line 2: look again             (7)
                                   Line 3: what stirs in you?     (5)
                               ─► The poem, read back ─► saved to the Scroll
```

1. **Choose a place.** The live scene changes behind the menu as you browse.
2. **Sit.** Ren greets you, and if you like, you take two slow breaths together (4 in, 4 out).
3. **Line 1, outward.** Ren offers three things in the scene, such as *the setting sun*,
   *the old maple* or *silver grass*. Hovering or focusing one pans the camera to it.
   Choosing it brings up three 5-syllable lines about that thing.
4. **Line 2, wider.** Pick something else in the scene and get 7-syllable lines.
5. **Line 3, inward.** Ren asks what the place stirs in you: *calm*, *grateful*,
   *letting go*, *longing*, *hopeful* or *present*. You get 5-syllable lines that turn
   the poem toward you.
6. **The poem.** The camera pulls back, the haiku appears in brush type, and Ren says
   something short. It is saved automatically. You can also **Hear it** (text-to-speech),
   copy it, write another, or move to a new place.

**Ask Ren for a haiku.** On the place screen, Ren composes a full poem for you instantly.
This is for days when you only want to sit and receive one.

## 3. The guide: Ren

An original character. Ren is a retired ronin who put down the sword years ago and
picked up a brush. Ren's blade lies in the grass beside them in every scene, sheathed,
and is never mentioned.

- **Voice:** short sentences, warm, a little dry. Ren never praises the poem's quality.
  Ren praises the *noticing*: "You saw it. That is all a haiku asks."
- **Role:** a guide, not a teacher. Ren never corrects you.
- **Presence:** a seated silhouette in the foreground, watching the same view as you.
  You are sitting beside them.
- **Later:** a small arc across places, told only in what Ren says on arrival (why the sword is
  down, the teacher who said "a sword cuts, but a brush keeps"). It unfolds slowly, and
  you can't miss anything important.

## 4. Places

Each place is a small diorama with 4 to 6 *subjects* you can focus on, its own palette,
particles and soundscape.

| Place | Season / time | Subjects | Sound |
|---|---|---|---|
| **Maple Hill** | Autumn, dusk | setting sun, old maple, silver grass, far mountains | wind, leaves, low drone |
| **Bamboo Shrine** | Early summer, rain | rain, bamboo, stone lantern, mist | rain on leaves, distant bell |
| **Pine Lake** | Winter, night | full moon, old pine, frozen lake, falling snow | hush, cold wind, sparse koto |
| *Later:* Plum Garden | Spring, morning | blossoms, bush warbler, stream, stepping stones | birdsong, water |
| *Later:* Cliff Shore | Summer, noon | waves, gulls, a lone boat, sea wind | surf |
| *Later:* Your window | any | prompts you to look at your *real* surroundings | silence or ambient |

"Your window" is the bridge back to real life. It suggests a few real things to notice
around you (*something that moves*, *something old*, *a sound you hadn't noticed*), and
you write the lines yourself with Ren's help.

## 5. How new haikus are made

Three layers, from simplest to richest:

1. **Hand-written verse bank (shipped in the prototype).** Each subject has 4+ lines of
   5 syllables and 4+ of 7. Each feeling has its own closing lines. Every line is counted
   by hand and written so that *any* combination reads as a poem. With 4 places × 5
   subjects × 8 lines × 6 feelings, there are thousands of distinct poems.
2. **Ren's generator (built: `js/generator.js`).** Sentence patterns (`{np} {v} {pp}`,
   `{time}, {np} {v}`) filled from small word lists for each subject, with the syllable count
   declared on every entry, so a line is kept only when it is exactly 5 or 7. Verbs agree
   with plural subjects, time and weather phrases follow the scene, and lines that repeat a
   word are rejected. "Other lines" goes on indefinitely after the hand-written ones. It is
   free and offline.
3. **Ideas from Claude (built, see §11).** "Ask Ren for ideas" gives noticing prompts and
   example lines for this place, subject, feeling and line length. It only runs when you
   ask, sends only the scene context and current lines, never your Scroll, and the game
   stays fully playable offline without it.

**Your own words.** Every line can be typed instead. A live, forgiving syllable counter
shows "4 of 5". English syllable counting is a heuristic, so the label says it is a guide.

## 6. The Scroll (your log)

- Every finished haiku with place, date, feeling, and whether you or Ren wrote it.
- Newest first. Filter by place or feeling, and search *(later)*.
- Copy, hear, delete (with an inline confirm).
- *Later:* "From your scroll" brings back an older poem on the title screen.
- *Later:* export a poem as a postcard image (scene snapshot + brush text).
- Private by default: stored on this device only (browser storage).
- *Later:* export and import the Scroll as a file, for backups and moving devices.

## 7. Accessibility

| Need | Support |
|---|---|
| Low vision | Three text sizes. Haiku text never below 20px. High contrast on panels. Scene isn't required to play (every subject is also a labelled button). |
| Motion sensitivity | *Gentle motion* (on automatically with the OS reduce-motion setting): camera cuts instead of pans, fewer and slower particles. |
| Deaf / hard of hearing | Sound is never required. *(later)* captions for ambient cues such as "a bell, far away". |
| Blind / screen reader | Ren's words in a live region. All choices are real buttons. The canvas has a text description of the place. Poem can be read aloud. |
| Motor | Everything is reachable by keyboard and large tap targets. No timing or holding. One-handed on phones. |
| Cognitive / anxiety | One decision on screen at a time. Undo-friendly ("look elsewhere"). No failure states. Breath step is optional. |
| Language | *(later)* Localised verse banks. Haiku in each language is counted its own way (Japanese counts on/mora, not English syllables). |

## 8. Look and sound

- **Visuals:** painterly, flat-layered landscapes with aerial perspective (far layers fade
  into the sky). Wind is always visible in grass, leaves, bamboo or snow. The prototype
  draws everything procedurally on canvas, with no image assets.
  A later art pass could swap in painted layers.
- **Type:** *Shippori Mincho* for the poem and Ren's name (brush-like serif), *Zen Kaku
  Gothic New* for interface text.
- **Music:** generative and calm: a low drone, sparse plucked notes in the Japanese *in*
  scale (D, E♭, G, A, B♭), a soft echo, and place-specific nature sound. A gentle
  chime when you choose, and a short rising phrase when the poem is done.
- **Colour:** each place sets its own accent (amber for dusk, jade for rain, moon-blue
  for snow), and the interface takes on that accent.

## 9. Scene controls and looking around (built)

- **Time of day:** dawn, day, dusk or night. One lighting model tints every layer. Distant
  ridges fade into the horizon colour. The sun becomes the moon, stars come out, and the
  stone lantern's glow grows at night.
- **Weather:** clear, rain, snow or falling leaves, with matching particles and sound.
- **Fog:** none, light or thick. Drifting banks, thicker haze on the far ridges, a dimmer sky.
- **What you can write about follows the scene.** The sky subject is *first light*, *the open
  sky*, *the setting sun* or *the moon*. Rain, snow, leaves and fog become subjects when they are
  present. Fireflies appear on clear summer nights.
- Each place remembers its own settings, and you can reset it to the place's own weather.
- **Ren in the scene:** shown or hidden. Ren is drawn sitting beside you in the foreground: a
  straw kasa, an indigo haori with a small crest, a sheathed sword in the grass. Ren's sleeves
  and hat cord move in the wind, Ren breathes, and Ren turns slightly toward what you look at.
- **Looking around:** press and drag or swipe to pan, pinch or scroll to lean in, or use the
  arrow keys. The view moves with weight and resists the further you stray. When you let go, it
  pauses, then drifts slowly back to the current subject (or the wide view between lines). A one-time hint from Ren explains it.

## 10. Music (built)

Everything is synthesised live: a Karplus-Strong koto, a breathy bamboo flute with a slide into
each note and late vibrato, a temple bell built from inharmonic partials, a low drone, and a
long generated reverb. Scales change with the scene: *yo* by day, *in* at dusk and night,
*hirajoshi* in rain. Phrases are short and separated by long silences. Nature layers follow
the scene: wind, rain hiss and drips, birds at dawn and day, insects on summer nights.

## 11. Ideas from Claude (built)

"Ask Ren for ideas" returns three noticing prompts and up to three example lines at the right
syllable count. Order of sources:
1. Inside claude.ai (artifact): the `sample` capability, on the viewer's own account, with
   their consent.
2. Deployed web app: `POST /api/ideas` (a Node or serverless function holds the API key; JSON
   structured output; per-visitor hourly limit).
3. Offline: Ren's notebook, the hand-written prompts and unused bank lines.

Only scene context and the current lines are sent. The Scroll never leaves the device.

## 12. Relationship to the Haiku Android app

Three Breaths is a separate project. The Haiku app stays the companion to Monogatari and
Tsutori. Optional bridges later:
- Export a poem from the Scroll in the `monogatari.exchange/1` format (a `poems` array), so
  Haiku and Monogatari can show it in the journal.
- Wrap the web app as an Android app (Trusted Web Activity or a WebView) if a store listing is
  wanted, with no rewrite.

## 13. Roadmap

| Phase | Scope | Status |
|---|---|---|
| **0: Prototype** | Single page, 3 places, verse bank, Ren, Scroll | Done |
| **1: Web app** | Separate project, PWA + offline, time/weather/fog, look-around, visible Ren, generative koto/flute/bell, Claude ideas | Done |
| **2: Depth** | 2 more places (Plum Garden, Cliff Shore), slot-template lines, "From your scroll" on the title screen, postcard export (scene + poem as an image) | Next |
| **3: Your window** | A mode for noticing your real surroundings, with Claude ideas tuned to it | |
| **4: Ren's story** | Short arrival lines per place that slowly tell why the sword is down | |
| **5: Reach** | Localised verse banks, captions for ambient sounds, store wrapper | |

## 14. Open questions

1. **Hosting.** GitHub Pages (free, no Claude ideas) or Vercel (free tier, Claude ideas with your
   API key)?
2. **Ren.** Is the current look right, or should Ren have a portrait in the dialogue box too?
3. **More places.** Which two next?
