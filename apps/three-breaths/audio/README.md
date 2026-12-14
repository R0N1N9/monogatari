# Recorded instruments (optional)

Three Breaths synthesises all of its music. To use real recordings for any instrument instead,
put the files here and list them in `audio/manifest.json`:

```json
{
  "koto":  { "file": "koto-d3.mp3",  "root": 146.83 },
  "bell":  { "file": "bell.mp3",     "root": 73.42, "gain": 0.8 },
  "bowl":  { "file": "bowl.mp3",     "root": 73.42 },
  "chime": { "file": "chime.mp3",    "root": 587.33 }
}
```

- `root` is the pitch of the recording in Hz (D3 = 146.83). Each note is pitched from it.
- `gain` is optional (default 1).
- One short, dry, single-note recording per instrument works best; the game adds its own reverb.
- Anything not listed, or a missing manifest, falls back to the synthesised instrument.

Only add recordings you made yourself or whose licence allows redistribution (for example CC0),
and note the source and licence here.
