# A Sky Full of Us

Shubh × Mannat, New Year 2027. A 45 second animated film that is also a website.

- **Video:** `output/a-sky-full-of-us.mp4` (1080 × 1920, 30 fps, H.264 and AAC)
- **Website:** `index.html`. Plain files, nothing to build.

## Watch it on this computer

```powershell
npm start
```

Then open http://127.0.0.1:5500. (Node.js is needed for this, not for the published site.)

## Publish a change

The site is served by GitHub Pages at https://shubhparmar112.github.io/Happy_New_Year/ from the `gh-pages` branch,
which is a copy of `main`. After a change, commit it, then run:

```powershell
git push origin main main:gh-pages
```

It takes a minute or two to go live. If Pages is ever off: **Settings → Pages → Deploy from a branch → `gh-pages`, `/ (root)`**.
The page can be seen by anyone who has the link; search engines are asked not to list it.

## Change something

| What | Where |
|---|---|
| The words | `index.html` |
| Timing, movement, camera | `js/film.js` |
| How things look and are lit | `js/scene.js`, `css/style.css` |
| The music | `tools/make-music.py`, then `npm run music` (needs Python with numpy, and FFmpeg) |

The music has a bar every 3 seconds and the big moments sit on it, so if you move the flame (12 s), the release (18 s),
the heart (30 s) or the letter (36 s), move the notes too.

## Test, and export the video again

```powershell
npm install
```
```powershell
npx playwright install chromium
```
```powershell
npm test
```
```powershell
npm run video
```

The export opens the same page with `?export`, steps the same timeline through 1,350 frames, and joins them with
the music. FFmpeg must be installed.

## What is in here

```
index.html  css/  js/        the website
assets/characters/           shubh.svg, mannat.svg, the reference sheet, the original for comparison
assets/audio/                the score
assets/fonts/                Gloock, Newsreader, Caveat (SIL Open Font License)
tools/                       character extraction, music, tests, video export
output/                      the finished video
```

The characters are copied shape for shape from Cosytales by `npm run characters`. The music and sound effects are
original and synthesised by `tools/make-music.py`, so there is nothing to license. GSAP is used under its standard free licence.
