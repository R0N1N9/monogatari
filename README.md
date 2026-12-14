<p align="center"><img src="icons/icon.svg" width="96" alt=""></p>

<h1 align="center">Three Breaths</h1>

<p align="center"><b>Sit somewhere beautiful. Look at three things. Leave with three lines.</b></p>

<p align="center"><a href="https://r0n1n9.github.io/threebreaths/"><b>▶ Play in your browser</b></a></p>

A calm haiku game for peace of mind. You sit beside **Ren**, a retired ronin who traded the
sword for a brush, in a painted place. You choose what to look at, and the camera follows your
eye. You build a haiku one line at a time, and every poem you finish goes into your **Scroll**.

In **Moon Dunes**, a desert at night, a different guide sits with you: **The Rōnin**, a lone
wanderer in black with a red armband on his right upper arm and a flat, triangular black hat,
about as wide as Ren's, that rises to a sharp point.

It runs in any modern browser and installs as an app on phones and desktops (PWA). After the
first visit it works offline.

## How it plays

1. **Choose a place:** Maple Hill, Bamboo Shrine, Pine Lake or Moon Dunes.
2. **Set the scene** (optional): dawn, day, dusk or night; clear, rain, snow or falling leaves
   (clear or blowing sand in the dunes);
   no fog, light fog or thick fog. What you can write about changes with it: the moon at night,
   fireflies on clear summer nights, the fog when it rolls in.
3. **Sit and breathe** with Ren, or The Rōnin in the dunes (skippable).
4. **Line 1 (5 syllables):** pick what draws your eye. The camera moves to it, and you choose one
   of three lines about it.
5. **Line 2 (7 syllables):** look somewhere else.
6. **Line 3 (5 syllables):** look inward and pick a feeling.
7. The poem is brushed onto the sky a character at a time while the music resolves, and it is
   saved to your Scroll.

At every step you can also pick **Other lines**, **Let Ren choose**, write **In my own words**
(with a gentle syllable counter), or **Ask Ren for ideas**.

**New lines, free and offline.** After the hand-written lines, **Other lines** keeps going with
fresh lines from Ren's generator. It builds them on your device from templates and word lists
for each subject, where every word carries its syllable count. A line is kept only when it
comes to exactly 5 or 7 syllables and doesn't repeat itself. The time of day, weather and fog
shape what it says ("late at night, the old pine sways", "the red gate stands in the fog").
It needs no server or API key, so it works on GitHub Pages.

**Tap Ren or The Rōnin** to say hello: he stirs, a few leaves (or snowflakes, or grains of sand)
lift off his hat, and he says a word. Settings can hide the guides; the "with Ren" under the title goes too.

**Keepsakes.** *Keep it as a picture* turns a finished poem into a 1600 × 1000 image: the poem over
its own painted scene, with the place, the date and a small red seal. Save it, or share it where the
device allows. From the Scroll, *Picture* repaints the poem's scene first.

**See it there.** In the Scroll, *See it there* takes you back to where a poem was written, with the
same time of day, weather and fog, and reads it to you in place. *Back* returns you to where you were.

**A minute for a haiku.** In Settings, choose a time and *Add to calendar*: it downloads a daily
repeating calendar event with an alert, which any calendar app can add. (A web page on GitHub Pages
can't send notifications on a schedule by itself; the calendar does it instead.)

**Reasons to come back.**
- *Your clock:* the time of day follows the clock on your device (dawn, day, dusk, night) until you
  choose one in Scene. Moon Dunes keeps its night. Settings can turn this off.
- *In season:* each month one place is in season (Pine Lake in winter, Bamboo Shrine in early summer,
  Maple Hill in autumn, Moon Dunes in the dry months). Your first visit opens there.
- *Stories:* on each new day you sit with him, Ren (or The Rōnin) tells you one more line of his
  story. Reread what he has told you under *Stories told so far* in the Scroll.

**Look around:** press and drag (or swipe) to move your gaze, and pinch or scroll to lean in.
The view has a little weight and resists as you stray. When you let go, it drifts slowly back to
what you were looking at: the tree, the sun, the lantern. Arrow keys work too.

**Help now.** The top bar always has *Help now*: crisis lines (988 in the US and Canada, Samaritans in the
UK and Ireland, Lifeline in Australia, and a link to find one anywhere else) and a short grounding, one sense at
a time. It works offline. Three Breaths is a quiet game, not a crisis service.

## Music

All sound is generated live in the browser with Web Audio. There are no audio files unless you add
them (see `audio/README.md`: list a recording per instrument in `audio/manifest.json` and it is
pitched and played instead of the synthesised one):
- **Koto:** a plucked string (Karplus-Strong synthesis), playing short phrases with occasional
  bent notes.
- **Bamboo flute:** long breathy tones with a slide into each note and slow vibrato.
- **Temple bell:** inharmonic partials, rung now and then.
- **The finish:** a low bell and bowl, a rising koto phrase that waits on the fourth and comes home,
  and a high chime.
- **Drone:** a low, slowly breathing pad.
- **Nature:** wind, rain and drips, birds at dawn and day, insects on summer nights.

- **Also:** a singing bowl, a music-box chime and a soft low drum for the moods below; a far owl at
  night, and a wind chime by the shrine.

**Music mood** (Settings): *The scene* lets the time and weather choose, and leans toward the feeling
you pick for the last line. *Calm*, *Wistful*, *Hopeful* and *Mysterious* each set their own scale,
pace and instruments.

Melodies use Japanese pentatonic scales: *yo* in daylight, *in* (miyako-bushi) at dusk and night,
and *hirajoshi* in rain. Long silences between phrases (*ma*) are part of the design.

## Ideas from Claude (optional)

**Ask Ren for ideas** gives three noticing prompts ("Follow one leaf to the ground.") and a few
example lines you can start from and make your own. The ideas come from the first source that
is available:

1. **Claude, as a claude.ai artifact.** The request runs on the viewer's own Claude account,
   and they are asked first.
2. **Claude, through this app's server.** Use this when it is deployed with an
   `ANTHROPIC_API_KEY` (see below).
3. **Ren's notebook.** Hand-written prompts, plus lines from the built-in generator. Always works offline.

Only the scene, the chosen subject and feeling, and the lines being written are sent. The
Scroll is never sent.

## Run it

```bash
npm install
npm start                                  # http://localhost:8080, ideas from Ren's notebook
ANTHROPIC_API_KEY=sk-ant-... npm start     # ideas from Claude
```

```bash
npm test                                   # places, verses, Ren's generator, Help now
npm run test:e2e                           # plays a whole haiku in Chromium (needs Playwright)
```

For a static host (GitHub Pages, Netlify, any web server), serve the folder as-is. Everything
except Claude ideas works.

For Vercel, import the repo and set `ANTHROPIC_API_KEY` in the project's environment
variables. `api/ideas.js` becomes the `/api/ideas` function. `IDEAS_PER_HOUR` (default 30)
limits requests per visitor so a public deployment can't run up the bill.

To point the app at an ideas endpoint on another origin, set
`window.TB_IDEAS_ENDPOINT = "https://…/api/ideas"` before `js/ideas.js` loads.

## Accessibility

- Every scene subject is also a real button, so the canvas isn't needed to play.
- Ren's words are announced, and the scene has a text description.
- Text comes in three sizes.
- The first Tab stop is *Say hello to Ren* (or The Rōnin); the **H** key does the same.
- The brushed-in poem is still read as whole lines by screen readers; with gentle motion it simply fades in.
- *Gentle motion* (on automatically with the system's reduce-motion setting) uses cuts instead
  of camera moves and slows the particles.
- Sound is optional, and poems can be read aloud.
- No timers, scores or streaks.

## Project layout

```
index.html              page shell
css/style.css           interface
js/verses.js            places, guides, subjects, verse bank, feelings, Ren's lines (all hand-counted)
js/generator.js         Ren's generator: new 5- and 7-syllable lines from templates and word lists
js/scene.js             procedural painting, lighting, weather, fog, camera, look-around, Ren and The Rōnin
js/music.js             generative music and ambience
js/ideas.js             "Ask Ren for ideas": Claude (artifact or server) or Ren's notebook
js/keepsake.js          keepsake pictures (poem over the scene, saved as PNG)
js/help.js              Help now: crisis lines and a short grounding
js/app.js               flow, Scroll, settings, stories, daily reminder
audio/                  optional recorded instruments (manifest.json, README.md)
sw.js, manifest.webmanifest, icons/   installable, offline web app
lib/ideas.mjs           server-side Claude call (structured JSON output)
api/ideas.js            serverless function wrapper
server.mjs              zero-config Node server for the app and the endpoint
docs/PLAN.md            design plan and roadmap
```

The places, Ren, The Rōnin and all the art and music are original. The game is inspired by the haiku
moments in open-world samurai games, not a recreation of any of them.
