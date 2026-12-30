# Anshul Raj Portfolio

A small static portfolio site built with plain HTML, CSS, and JavaScript, deployed
on Cloudflare Pages at https://anshulraj.lucidlab.app/

## Design

A dramatic entrance, then a quiet page. The boot screen and the Keeper are a black game screen
in VT323. The page behind it is one narrow column of Geist Mono: grey text, white names, and one
large bold line for the published paper. Blue is the only accent and marks
what matters: the tagline, the paper, its 93% result and the top three projects. All colours are tokens
at the top of `styles.css`.

## Game-style intro

Once per browser session:

1. **Boot screen** — BIOS-style log that reports the live GitHub project count.
   Any key or click skips it.
2. **The Keeper** — a hooded pixel-art warrior before an eclipse (`images/keeper.png`, eight
   220px frames) offers the site's sections as a menu. Arrow keys / W·S / J·K to choose, Enter or
   1–5 to select, Esc to close. Choosing an option lights up that section.

The menu can be reopened any time from **Call the Keeper** at the bottom of the page. Visitors who prefer reduced
motion skip the boot and intro and land on the page directly.

**Sound** plays on the boot and Keeper screens only, and fades out as the page appears. It is on
by default, but browsers block audio until the first click, tap or key press, so it starts then.
**M**, or the button in the menu, turns it off, and the choice is remembered in that browser.

## Projects

Three projects and the paper are written into `index.html`. Below them, `script.js` shows the three
most recently updated others from the GitHub API (cached in `sessionStorage` for 30 minutes). A repo
qualifies if it is listed in `OVERRIDES` in `script.js`, or if it is public and has the `portfolio`
topic on GitHub, in which case no code change is needed. If GitHub is unreachable, the saved rows in
`index.html` stay.

## Files

- `index.html` page content, metadata, boot screen markup, saved project rows.
- `styles.css` design tokens, both themes, layout, boot screen, responsive rules.
- `script.js` GitHub pull, boot sequence, theme toggle, copy.
- `sound.js` menu sounds, synthesised with Web Audio, and playback of the music loop. On
  by default; the loop is downloaded at the first click, tap or key press.
- `audio/loop.mp3` original 38 second synth loop, made by `tools/music.py`.
- `tools/` Python that draws the Keeper and renders the loop (numpy, scipy, pillow).
- `_headers` security and caching headers, read automatically by Cloudflare Pages.

## Run locally

Open `index.html` in a browser, or serve the folder with any static server.

```bash
uv run python -m http.server 8000
```

Then visit `http://localhost:8000`.
